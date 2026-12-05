/* =====================================================================
   MAHENDRA'S ASSISTANT — Telegram bot + WhatsApp reminders (CallMeBot)
   • Telegram: he taps "Menu" (or types "tomorrow", "14 feb", "next
     booking"…) and gets the answer from the live calendar (bot-brain.js).
     Only the Telegram IDs in TELEGRAM_ADMIN_IDS get answers.
   • The evening before every booked day (8 PM, India time) a reminder
     with the family, event, timings and phone number goes to Telegram
     and, through CallMeBot, to his own WhatsApp.
   Both are free and need no business documents. See BOT-SETUP.md.
   ===================================================================== */
import crypto from 'node:crypto';
import {answer, reminderFor, todayIn, addDays, choose, menu, isGreeting, NOT_UNDERSTOOD, BUTTON, followUps} from './bot-brain.js';

const env = k => (process.env[k] || '').trim();

export function botConfig() {
  const token = env('TELEGRAM_BOT_TOKEN');
  return {
    token,
    admins:env('TELEGRAM_ADMIN_IDS').split(/[,\s]+/).filter(id => /^-?\d{3,20}$/.test(id)),
    // Telegram sends this with every update, so nobody else can post to the webhook
    hookSecret:token ? crypto.createHmac('sha256', token).update('vivah-telegram-webhook').digest('hex').slice(0, 48) : '',
    waPhone:env('CALLMEBOT_PHONE').replace(/[^\d+]/g, ''), waKey:env('CALLMEBOT_APIKEY'),
    tz:env('STUDIO_TIMEZONE') || 'Asia/Kolkata', reminderHour:Math.min(23, Math.max(0, Number(env('REMINDER_HOUR') || 20))),
    cronSecret:env('CRON_SECRET'),
    get telegram() { return !!this.token; },
    get whatsapp() { return !!(this.waPhone && this.waKey); },
  };
}

/* ---------- Telegram ---------- */
async function tg(cfg, method, body) {
  const r = await fetch(`https://api.telegram.org/bot${cfg.token}/${method}`, {
    method:'POST', headers:{'content-type':'application/json'}, body:JSON.stringify(body), signal:AbortSignal.timeout(15000),
  });
  const data = await r.json().catch(() => ({}));
  if (!data.ok) throw new Error(`Telegram ${method}: ${data.description || r.status}`);
  return data.result;
}
// the answers are written with WhatsApp-style *bold* and _italic_; Telegram gets them as HTML
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const toHtml = s => esc(s).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:]|$)/gm, '$1<i>$2</i>');
const keyboard = ids => ({inline_keyboard:[ids.slice(0, 3).map(id => ({text:BUTTON[id], callback_data:id}))]});
const sendTg = (cfg, chat, text, markup) => tg(cfg, 'sendMessage', {chat_id:chat, text:toHtml(text).slice(0, 4000), parse_mode:'HTML',
  disable_web_page_preview:true, ...(markup ? {reply_markup:markup} : {})});

// a menu from bot-brain (list of rows with live previews) -> one message with a button per option
function sendMenu(cfg, chat, list, intro) {
  const rows = list.action.sections.flatMap(s => s.rows);
  const text = [intro || list.body.text, '', ...rows.map(r => `*${r.title}* — ${r.description}`)].join('\n');
  const buttons = [];
  for (let i = 0; i < rows.length; i += 2) buttons.push(rows.slice(i, i + 2).map(r => ({text:r.title, callback_data:r.id.slice(0, 60)})));
  return sendTg(cfg, chat, text, {inline_keyboard:buttons});
}

/* ---------- WhatsApp to his own number, through CallMeBot ---------- */
async function sendWhatsApp(cfg, text) {
  const u = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(cfg.waPhone)}&text=${encodeURIComponent(text.slice(0, 1500))}&apikey=${encodeURIComponent(cfg.waKey)}`;
  const r = await fetch(u, {signal:AbortSignal.timeout(20000)});
  const body = await r.text().catch(() => '');
  if (!r.ok || /error|invalid|not (been )?activated/i.test(body.slice(0, 500))) throw new Error(`CallMeBot ${r.status}`);
}

export function botRoutes(api, {store, getCalendar}) {
  const cfg = botConfig();
  const live = async () => ({calendar:await getCalendar(), requests:await store.listRequests(), today:todayIn(cfg.tz)});

  /* ---------- messages and button taps from Telegram ---------- */
  async function onText(chat, raw) {
    const ctx = await live(), text = String(raw || '').replace(/^\/+/, '').replace(/@\w+$/, '').slice(0, 500);
    if (!text || isGreeting(text)) return sendMenu(cfg, chat, menu(ctx));
    // "/tomorrow", "/next", "/free" … work as commands
    if (/^(today|tomorrow|next|week|nextweek|free|requests|messages|summary|months)$/i.test(text.trim())) {
      const picked = choose(text.toLowerCase().trim(), ctx);
      return picked.list ? sendMenu(cfg, chat, picked.list) : sendTg(cfg, chat, picked.text, keyboard(picked.buttons));
    }
    const a = answer(text, ctx);
    if (a.startsWith(NOT_UNDERSTOOD)) return sendMenu(cfg, chat, menu(ctx), `${NOT_UNDERSTOOD} Pick an option below instead:`);
    return sendTg(cfg, chat, a, keyboard(['menu', 'tomorrow', 'next']));
  }
  async function onTap(chat, id) {
    const r = choose(String(id).slice(0, 40), await live());
    return r.list ? sendMenu(cfg, chat, r.list) : sendTg(cfg, chat, r.text, keyboard(r.buttons || followUps(id)));
  }

  const seen = new Map(); // update id -> time (Telegram can deliver the same update twice)
  api.post('/telegram/webhook', async (req, res) => {
    const got = String(req.get('x-telegram-bot-api-secret-token') || '');
    if (!cfg.hookSecret || got.length !== cfg.hookSecret.length || !crypto.timingSafeEqual(Buffer.from(got), Buffer.from(cfg.hookSecret))) return res.status(403).end();
    try {
      const u = req.body || {}, now = Date.now();
      for (const [id, t] of seen) if (now - t > 3600e3) seen.delete(id);
      if (u.update_id != null && !seen.has(u.update_id)) {
        seen.set(u.update_id, now);
        const msg = u.message, tap = u.callback_query;
        const from = String((msg && msg.from && msg.from.id) || (tap && tap.from && tap.from.id) || '');
        const chat = (msg && msg.chat && msg.chat.id) || (tap && tap.message && tap.message.chat && tap.message.chat.id);
        if (tap) await tg(cfg, 'answerCallbackQuery', {callback_query_id:tap.id}).catch(() => {});
        if (chat && cfg.admins.includes(from)) {
          if (tap) await onTap(chat, tap.data || 'menu');
          else if (msg) await onText(chat, msg.text);
        } else if (chat && msg && !cfg.admins.length) {
          // setup: until his ID is saved, the bot tells him what it is (nothing private is shown)
          await sendTg(cfg, chat, `👋 Almost ready! Your Telegram ID is *${from}*.\nAdd it in Vercel as TELEGRAM_ADMIN_IDS, then redeploy.`);
        } // anyone else gets no reply at all
      }
    } catch (e) { console.error('telegram webhook', e.message); }
    res.sendStatus(200); // always "received", so Telegram doesn't keep retrying
  });

  // points the Telegram bot at this website. Opening https://YOUR-SITE/api/telegram/connect once
  // after setting TELEGRAM_BOT_TOKEN is enough; it only ever connects the bot to this same site.
  api.get('/telegram/connect', async (req, res) => {
    if (!cfg.telegram) return res.status(503).json({error:'TELEGRAM_BOT_TOKEN is not set'});
    const host = String(req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host) || /vercel-infra|localhost|127\.0\.0\.1/.test(host)) return res.status(400).json({error:'Open this link on the live website address'});
    try {
      const url = `https://${host}/api/telegram/webhook`;
      await tg(cfg, 'setWebhook', {url, secret_token:cfg.hookSecret, allowed_updates:['message', 'callback_query'], drop_pending_updates:true});
      await tg(cfg, 'setMyCommands', {commands:[
        {command:'menu', description:'Show the menu'}, {command:'today', description:'Today'}, {command:'tomorrow', description:'Tomorrow'},
        {command:'next', description:'Next booking'}, {command:'free', description:'Free dates (next 30 days)'}, {command:'requests', description:'Requests waiting'},
      ]}).catch(() => {});
      res.json({ok:true, connected:url, admins:cfg.admins.length});
    } catch (e) { console.error('telegram connect', e.message); res.status(502).json({error:'Telegram did not accept the connection — check TELEGRAM_BOT_TOKEN'}); }
  });

  /* ---------- the evening-before reminder ---------- */
  // once per booked day on each channel, so a second run never sends a duplicate
  async function sendReminders({force = false} = {}) {
    if (!cfg.telegram && !cfg.whatsapp) return {sent:0, reason:'no Telegram or WhatsApp reminder set up'};
    const tomorrow = addDays(todayIn(cfg.tz), 1);
    const r = reminderFor(tomorrow, await live());
    if (!r) return {sent:0, reason:'nothing booked', date:tomorrow};
    let sent = 0;
    if (cfg.telegram && cfg.admins.length && (force || !await store.getMeta('remind:tg:' + tomorrow))) {
      let ok = 0;
      for (const chat of cfg.admins) {
        try { await sendTg(cfg, chat, r.text, keyboard(['menu', 'next', 'requests'])); ok++; } catch (e) { console.error('telegram reminder', e.message); }
      }
      if (ok) { await store.setMeta('remind:tg:' + tomorrow, Date.now()); sent += ok; }
    }
    if (cfg.whatsapp && (force || !await store.getMeta('remind:wa:' + tomorrow))) {
      try { await sendWhatsApp(cfg, r.text); await store.setMeta('remind:wa:' + tomorrow, Date.now()); sent++; }
      catch (e) { console.error('whatsapp reminder', e.message); }
    }
    return sent ? {sent, date:tomorrow} : {sent:0, reason:'already sent or not delivered', date:tomorrow};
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
  if (!cfg.telegram && !cfg.whatsapp) return;
  const tick = () => {
    const h = +new Intl.DateTimeFormat('en-GB', {timeZone:cfg.tz, hour:'2-digit', hour12:false}).format(new Date());
    if (h >= cfg.reminderHour) sendReminders().catch(e => console.error('reminders', e.message));
  };
  setInterval(tick, 5 * 60e3).unref();
  tick();
}
