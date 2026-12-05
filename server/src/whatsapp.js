/* =====================================================================
   WHATSAPP FOR THE STUDIO (Meta WhatsApp Cloud API)
   • The studio texts the bot — "tomorrow", "14 feb", "next booking"… —
     and gets the answer from the live calendar (whatsapp-brain.js).
   • The evening before every booked day (8 PM, studio time) it sends a
     reminder with the family, event, timings and phone number.
   Only the numbers in WHATSAPP_ADMIN_NUMBERS get answers; every message
   from Meta is checked against WHATSAPP_APP_SECRET first.
   ===================================================================== */
import crypto from 'node:crypto';
import {answer, reminderFor, todayIn, addDays, choose, menu, quickButtons, isGreeting, NOT_UNDERSTOOD} from './whatsapp-brain.js';

const env = k => (process.env[k] || '').trim();

export function whatsappConfig() {
  const admins = env('WHATSAPP_ADMIN_NUMBERS').split(/[,\s]+/).map(n => n.replace(/\D/g, '')).filter(n => n.length >= 8);
  return {
    token:env('WHATSAPP_TOKEN'), phoneId:env('WHATSAPP_PHONE_ID'), verifyToken:env('WHATSAPP_VERIFY_TOKEN'),
    appSecret:env('WHATSAPP_APP_SECRET'), admins, template:env('WHATSAPP_REMINDER_TEMPLATE'),
    templateLang:env('WHATSAPP_TEMPLATE_LANG') || 'en', version:env('WHATSAPP_API_VERSION') || 'v23.0', base:env('WHATSAPP_API_URL') || 'https://graph.facebook.com',
    tz:env('STUDIO_TIMEZONE') || 'Asia/Kolkata', reminderHour:Math.min(23, Math.max(0, Number(env('REMINDER_HOUR') || 20))),
    cronSecret:env('CRON_SECRET'),
    get ready() { return !!(this.token && this.phoneId && this.admins.length); },
  };
}

// send one WhatsApp message; Meta answers with an error code when it can't be delivered
async function send(cfg, to, payload) {
  const r = await fetch(`${cfg.base}/${cfg.version}/${cfg.phoneId}/messages`, {
    method:'POST', headers:{Authorization:`Bearer ${cfg.token}`, 'content-type':'application/json'},
    body:JSON.stringify({messaging_product:'whatsapp', recipient_type:'individual', to, ...payload}),
    signal:AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error((data.error && data.error.message) || `WhatsApp error ${r.status}`); e.code = data.error && data.error.code; throw e; }
  return data;
}
const sendText = (cfg, to, body) => send(cfg, to, {type:'text', text:{preview_url:false, body:body.slice(0, 4096)}});
const sendInteractive = (cfg, to, interactive) => send(cfg, to, {type:'interactive', interactive});
// an answer with tap buttons under it; a long answer goes as text first, then the buttons
async function sendAnswer(cfg, to, text, buttons) {
  if (text.length <= 1024) return sendInteractive(cfg, to, quickButtons(text, buttons));
  await sendText(cfg, to, text);
  return sendInteractive(cfg, to, quickButtons('Anything else?', buttons));
}

export function whatsappRoutes(api, {store, getCalendar}) {
  const cfg = whatsappConfig();
  const live = async () => ({calendar:await getCalendar(), requests:await store.listRequests(), today:todayIn(cfg.tz)});

  /* ---------- Meta checks the webhook address once, when you connect it ---------- */
  api.get('/whatsapp/webhook', (req, res) => {
    const q = req.query || {};
    const tok = String(q['hub.verify_token'] || ''), ok = cfg.verifyToken && tok.length === cfg.verifyToken.length &&
      crypto.timingSafeEqual(Buffer.from(tok), Buffer.from(cfg.verifyToken));
    if (q['hub.mode'] === 'subscribe' && ok) return res.type('text/plain').send(String(q['hub.challenge'] || '').slice(0, 200));
    res.status(403).end();
  });

  /* ---------- messages to the bot ----------
     "hi" (or anything it doesn't understand) → the tap-to-choose menu with live previews;
     a tapped option or button → its answer, with quick buttons under it;
     a typed question ("14 feb", "next week") still works too. */
  async function reply(to, m) {
    const ctx = await live();
    const picked = m.type === 'interactive' && m.interactive
      ? (m.interactive.list_reply || m.interactive.button_reply || {}).id
      : m.type === 'button' ? (m.button && (m.button.payload || m.button.text)) : null;
    if (picked) {
      const r = choose(String(picked).slice(0, 40), ctx);
      return r.list ? sendInteractive(cfg, to, r.list) : sendAnswer(cfg, to, r.text, r.buttons);
    }
    const text = m.type === 'text' && m.text ? String(m.text.body || '').slice(0, 500) : '';
    if (!text || isGreeting(text)) return sendInteractive(cfg, to, menu(ctx));
    const a = answer(text, ctx);
    if (a.startsWith(NOT_UNDERSTOOD)) {
      const list = menu(ctx);
      list.body.text = `${NOT_UNDERSTOOD} Pick an option below instead:`;
      return sendInteractive(cfg, to, list);
    }
    return sendAnswer(cfg, to, a);
  }

  const seen = new Map(); // message id -> time (Meta can deliver the same message twice)
  api.post('/whatsapp/webhook', async (req, res) => {
    // only Meta knows the app secret: anything not signed with it is refused
    const sig = String(req.get('x-hub-signature-256') || ''), raw = req.rawBody;
    if (!cfg.appSecret || !raw) return res.status(403).end();
    const want = 'sha256=' + crypto.createHmac('sha256', cfg.appSecret).update(raw).digest('hex');
    if (sig.length !== want.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(want))) return res.status(403).end();
    try {
      const msgs = (req.body.entry || []).flatMap(e => (e.changes || []).flatMap(c => (c.value && c.value.messages) || []));
      const now = Date.now();
      for (const [id, t] of seen) if (now - t > 3600e3) seen.delete(id);
      for (const m of msgs.slice(0, 5)) {
        const from = String(m.from || '').replace(/\D/g, '');
        if (!m.id || seen.has(m.id) || !cfg.admins.includes(from)) continue; // strangers get no reply at all
        seen.set(m.id, now);
        if (!cfg.ready) continue;
        await reply(from, m).catch(e => console.error('whatsapp reply', e.message));
      }
    } catch (e) { console.error('whatsapp webhook', e.message); }
    res.sendStatus(200); // always "received", so Meta doesn't keep retrying
  });

  /* ---------- the evening-before reminder ---------- */
  // sends once per booked day, to every studio number. Free inside WhatsApp's 24-hour window;
  // outside it WhatsApp only allows an approved template (WHATSAPP_REMINDER_TEMPLATE).
  async function sendReminders({force = false} = {}) {
    if (!cfg.ready) return {sent:0, reason:'WhatsApp is not set up'};
    const tomorrow = addDays(todayIn(cfg.tz), 1), key = 'waReminded:' + tomorrow;
    if (!force && await store.getMeta(key)) return {sent:0, reason:'already sent', date:tomorrow};
    const r = reminderFor(tomorrow, await live());
    if (!r) return {sent:0, reason:'nothing booked', date:tomorrow};
    let sent = 0;
    for (const to of cfg.admins) {
      try { await sendInteractive(cfg, to, quickButtons(r.text, ['menu', 'next', 'requests'])); sent++; }
      catch (e) {
        // 131047: more than 24 hours since the studio last wrote to the bot → use the template
        if (!cfg.template) { console.error('whatsapp reminder', e.message, '— set WHATSAPP_REMINDER_TEMPLATE'); continue; }
        try {
          await send(cfg, to, {type:'template', template:{name:cfg.template, language:{code:cfg.templateLang},
            components:[{type:'body', parameters:[{type:'text', text:r.date}, {type:'text', text:r.summary}]}]}});
          sent++;
        } catch (e2) { console.error('whatsapp reminder template', e2.message); }
      }
    }
    if (sent) await store.setMeta(key, Date.now());
    return {sent, date:tomorrow};
  }

  // Vercel Cron calls this every evening (see vercel.json); it carries the CRON_SECRET
  api.get('/cron/reminders', async (req, res) => {
    const auth = String(req.get('authorization') || ''), want = `Bearer ${cfg.cronSecret}`;
    if (!cfg.cronSecret || auth.length !== want.length || !crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(want))) return res.status(401).json({error:'Not allowed'});
    try { res.json(await sendReminders()); } catch (e) { console.error('reminders', e); res.status(500).json({error:'Reminder failed'}); }
  });

  return {sendReminders, cfg};
}

// on a computer that stays on (not Vercel), check every few minutes whether it's reminder time
export function startReminderClock(sendReminders, cfg) {
  if (!cfg.ready) return;
  const tick = () => {
    const h = +new Intl.DateTimeFormat('en-GB', {timeZone:cfg.tz, hour:'2-digit', hour12:false}).format(new Date());
    if (h >= cfg.reminderHour) sendReminders().catch(e => console.error('reminders', e.message));
  };
  setInterval(tick, 5 * 60e3).unref();
  tick();
}
