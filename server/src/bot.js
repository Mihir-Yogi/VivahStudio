/* =====================================================================
   MAHENDRA'S ASSISTANT — Telegram bot
   • He taps "Menu" (or types "tomorrow", "14 feb", "next booking"…) and
     gets the answer from the live calendar (bot-brain.js). Only the
     Telegram IDs in TELEGRAM_ADMIN_IDS get answers.
   • The evening before every booked day (8 PM, India time) a reminder
     with the family, event, timings and phone number arrives on Telegram.
   Free and needs no business documents. See BOT-SETUP.md.
   ===================================================================== */
import crypto from 'node:crypto';
import {slotsOf, slotText, clashes, mins, t12} from '@vivah/shared';
import {answer, reminderFor, todayIn, addDays, choose, menu, isGreeting, NOT_UNDERSTOOD, BUTTON, followUps, nice, kicker, clean} from './bot-brain.js';

const env = k => (process.env[k] || '').trim();

export function botConfig() {
  const token = env('TELEGRAM_BOT_TOKEN');
  return {
    token,
    admins:env('TELEGRAM_ADMIN_IDS').split(/[,\s]+/).filter(id => /^-?\d{3,20}$/.test(id)),
    // Telegram sends this with every update, so nobody else can post to the webhook
    hookSecret:token ? crypto.createHmac('sha256', token).update('vivah-telegram-webhook').digest('hex').slice(0, 48) : '',
    tz:env('STUDIO_TIMEZONE') || 'Asia/Kolkata', reminderHour:Math.min(23, Math.max(0, Number(env('REMINDER_HOUR') || 20))),
    cronSecret:env('CRON_SECRET'),
    // the admin's private address (same setting the website uses), for the "See on calendar" button
    adminPath:(p => /^[A-Za-z0-9_-]{6,80}$/.test(p) && p.toLowerCase() !== 'admin' ? '/' + p : '/admin')(env('ADMIN_PATH').replace(/^\/+|\/+$/g, '')),
    get telegram() { return !!this.token; },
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
// the answers are written with light marks — `LABEL` (the site's mono caps), *bold*, _italic_ and
// "> " lines for a quote — and reach Telegram as HTML
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const toHtml = s => esc(s)
  .replace(/`([^`\n]+)`/g, '<code>$1</code>')
  .replace(/\*([^*\n]+)\*/g, '<b>$1</b>')
  .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:]|$)/gm, '$1<i>$2</i>')
  // a quote is its own block, so the line break after it is dropped (else it shows as an extra gap)
  .replace(/(?:^&gt; .*(?:\n|$))+/gm, m => `<blockquote>${m.replace(/^&gt; /gm, '').replace(/\n$/, '')}</blockquote>`)
  .replace(/\n+$/, '');
const keyboard = ids => ({inline_keyboard:[ids.slice(0, 3).map(id => ({text:BUTTON[id], callback_data:id}))]});
const sendTg = (cfg, chat, text, markup) => tg(cfg, 'sendMessage', {chat_id:chat, text:toHtml(text).slice(0, 4000), parse_mode:'HTML',
  disable_web_page_preview:true, ...(markup ? {reply_markup:markup} : {})});

// a menu from bot-brain (list of rows with live previews) -> one quiet overview with a button per option
function sendMenu(cfg, chat, list, intro) {
  const rows = list.action.sections.flatMap(s => s.rows);
  // the overview shows live facts only; "Months" and "Summary" are just buttons
  const facts = rows.filter(r => !['months', 'summary'].includes(r.id));
  const text = [intro || list.body.text, '', ...facts.map(r => `*${r.title}* — ${r.description}`), ...(list.footer && !intro ? ['', list.footer.text] : [])].join('\n');
  const buttons = [];
  for (let i = 0; i < rows.length; i += 2) buttons.push(rows.slice(i, i + 2).map(r => ({text:r.title, callback_data:r.id.slice(0, 60)})));
  return sendTg(cfg, chat, text, {inline_keyboard:buttons});
}

// half-day choices offered in Telegram (other hours can be set in the admin)
const HALVES = {m:['09:00', '13:00', 'Morning'], a:['13:00', '18:00', 'Afternoon'], e:['18:00', '23:00', 'Evening']};
const hours = (f, t) => `${t12(f)} – ${t12(t)}`;

export function botRoutes(api, {store, getCalendar, onChange = () => {}}) {
  const cfg = botConfig();
  const live = async () => ({calendar:await getCalendar(), requests:await store.listRequests(), today:todayIn(cfg.tz)});

  /* ---------- date requests: a card with Approve / Decline / Calendar ---------- */
  const site = async () => { const s = await store.getMeta('telegram:site'); return typeof s === 'string' && /^[a-z0-9.-]+(:\d+)?$/i.test(s) ? s : ''; };
  async function calendarButton(date) {
    const host = await site();
    return host ? {text:'📅 Calendar', url:`https://${host}${cfg.adminPath}?date=${date}#bookings`} : {text:'📅 This day', callback_data:'rq:day:' + date};
  }
  // what else is on that date: bookings, leave, and other families waiting for the same day
  function clashLines(r, {calendar, requests}) {
    const out = [], slots = slotsOf(calendar.booked[r.date]);
    if (calendar.leave[r.date]) out.push(`🌴 *On leave*${/^(studio )?leave$/i.test(calendar.leave[r.date]) ? '' : ` — ${clean(calendar.leave[r.date])}`}`);
    for (const x of slots) out.push(`*${x.full ? 'Full day' : slotText(x)}* — ${clean(x.label || 'Booked')}`);
    for (const x of requests.filter(x => x.kind !== 'message' && x.id !== r.id && x.date === r.date && x.status === 'pending'))
      out.push(`⏳ _Request waiting_ — ${clean(x.name)}, ${clean(x.event)} · ${clean(x.phone)}`);
    return out.length ? ['', '⚠️ `ALSO ON THIS DATE`', ...out] : [];
  }
  // label: the kicker on top ("New request", "Request", "Approved"…); end: what follows the card
  const ICON = {'New request':'🔔', Request:'⏳', Approved:'✅', Declined:'❌'};
  function requestText(r, ctx, {label = 'New request', end} = {}) {
    const lines = [kicker(label, ICON[label]), `*${nice(r.date)}*`, clean(r.event), '', `*${clean(r.name)}*`, `📞 ${clean(r.phone)}`];
    if (r.note) lines.push(`> ${clean(r.note)}`);
    if (end) lines.push('', end);
    else lines.push(...clashLines(r, ctx), '', '_Call them, then choose below._');
    return lines.join('\n');
  }
  const mainButtons = async r => ({inline_keyboard:[
    [{text:'✅ Approve · full day', callback_data:'rq:full:' + r.id}, {text:'🕘 Approve · half day', callback_data:'rq:half:' + r.id}],
    [{text:'❌ Decline', callback_data:'rq:no:' + r.id}, await calendarButton(r.date)]]});

  // "Requests": every request still waiting gets its own card with the same buttons as the alert
  const MAX_CARDS = 10;
  async function sendPending(chat) {
    const ctx = await live();
    const list = ctx.requests.filter(r => r.kind !== 'message' && r.status === 'pending' && r.date >= ctx.today).sort((a, b) => a.date.localeCompare(b.date));
    if (!list.length) return sendTg(cfg, chat, [kicker('Requests'), 'No requests waiting. All caught up.'].join('\n'), keyboard(['menu', 'tomorrow', 'next']));
    await sendTg(cfg, chat, [kicker('Requests', '⏳'), `*${list.length} waiting for your call*`, '_Call each family, then approve or decline below._',
      ...(list.length > MAX_CARDS ? [`_The first ${MAX_CARDS} by date are below; the rest are in the admin._`] : [])].join('\n'));
    for (const r of list.slice(0, MAX_CARDS)) await sendTg(cfg, chat, requestText(r, ctx, {label:'Request'}), await mainButtons(r));
    return sendTg(cfg, chat, '_That’s everything._', keyboard(['menu', 'tomorrow', 'next']));
  }
  const asksForRequests = text => /\b(request|requests|pending|waiting|approve)\b/i.test(text) && !/\b(message|messages|msg|enquir|inquir|contact)/i.test(text);

  async function notifyRequest(r) {
    if (!cfg.telegram || !cfg.admins.length) return;
    const ctx = await live(), text = requestText(r, ctx), markup = await mainButtons(r);
    await Promise.all(cfg.admins.map(chat => sendTg(cfg, chat, text, markup).catch(e => console.error('telegram alert', e.message))));
  }

  // the same steps as Approve in the admin: put it on the calendar, then mark the request approved
  async function approve(r, cover, from, to, force) {
    const cal = await getCalendar(), slots = slotsOf(cal.booked[r.date]);
    const clash = !!cal.leave[r.date] || (cover === 'half' ? clashes(cal.booked[r.date], from, to) : slots.length > 0);
    if (clash && !force) return false;
    const label = `${r.event} — ${r.name}`.slice(0, 80);
    delete cal.leave[r.date];
    cal.booked[r.date] = cover === 'half' ? [...(clash ? [] : slots.filter(x => !x.full)), {label, from, to}].sort((a, b) => mins(a.from) - mins(b.from)) : [{label, full:true}];
    await store.setMeta('calendar', {v:2, booked:cal.booked, leave:cal.leave});
    await store.updateRequest(r.id, {status:'approved', cover, ...(cover === 'half' ? {from, to} : {})});
    onChange();
    return true;
  }

  const edit = (tap, text, markup) => tg(cfg, 'editMessageText', {chat_id:tap.message.chat.id, message_id:tap.message.message_id,
    text:toHtml(text).slice(0, 4000), parse_mode:'HTML', disable_web_page_preview:true, reply_markup:markup || {inline_keyboard:[]}}).catch(e => {
    if (!/not modified/i.test(e.message)) throw e;
  });
  async function onRequestTap(tap, data) {
    const chat = tap.message.chat.id;
    const [, act, a, b] = data.split(':'); // rq:<act>:<id>  or  rq:hs:<slot>:<id>
    if (act === 'day') return sendTg(cfg, chat, answer(a, await live()), keyboard(['menu', 'requests', 'next']));
    const id = act === 'hs' || act === 'hsok' ? b : a;
    const ctx = await live(), r = ctx.requests.find(x => x.id === id && x.kind !== 'message');
    if (!r) return edit(tap, [kicker('Request'), 'This request was deleted.'].join('\n'));
    const cal = {inline_keyboard:[[await calendarButton(r.date)]]};
    if (r.status !== 'pending') return edit(tap, requestText(r, ctx, r.status === 'approved'
      ? {label:'Approved', end:`_Already approved — ${r.cover === 'half' ? hours(r.from, r.to) : 'full day'}._`}
      : {label:'Declined', end:'_Already declined._'}), cal);
    const back = {text:'↩ Back', callback_data:'rq:back:' + r.id};
    const ask = (q, rows) => edit(tap, requestText(r, ctx, {label:'Request', end:q}), {inline_keyboard:rows});
    if (act === 'back') return edit(tap, requestText(r, ctx, {label:'Request'}), await mainButtons(r));
    if (act === 'half') return ask('*Which part of the day?*', [
      ...Object.entries(HALVES).map(([k, [f, t, name]]) => [{text:`${name} · ${hours(f, t)}`, callback_data:`rq:hs:${k}:${r.id}`}]), [back]]);
    if (act === 'no') return ask(`*Decline ${clean(r.name)}’s request?*\n_The date stays open on the website._`, [[{text:'❌ Yes, decline', callback_data:'rq:nook:' + r.id}, back]]);
    if (act === 'nook') {
      await store.updateRequest(r.id, {status:'declined'}); onChange();
      return edit(tap, requestText(r, ctx, {label:'Declined', end:'_Declined — the date stays open on the website._'}), cal);
    }
    const half = act === 'hs' || act === 'hsok', slot = half && HALVES[a];
    if (half && !slot) return;
    if (act === 'full' || act === 'fullok' || half) {
      const [from, to] = half ? slot : [];
      const done = await approve(r, half ? 'half' : 'full', from, to, act === 'fullok' || act === 'hsok');
      if (!done) return ask('⚠️ *These hours are already taken.*\n_Approve anyway and replace what is on the calendar for this date?_',
        [[{text:'⚠️ Replace and approve', callback_data:half ? `rq:hsok:${a}:${r.id}` : 'rq:fullok:' + r.id}, back]]);
      return edit(tap, requestText(r, ctx, {label:'Approved', end:`*Booked* — ${half ? `${slot[2].toLowerCase()}, ${hours(from, to)}` : 'full day'}.\n_The date now shows as booked on the website._`}), cal);
    }
  }

  /* ---------- messages and button taps from Telegram ---------- */
  async function onText(chat, raw) {
    const ctx = await live(), text = String(raw || '').replace(/^\/+/, '').replace(/@\w+$/, '').slice(0, 500);
    if (!text || isGreeting(text)) return sendMenu(cfg, chat, menu(ctx));
    if (asksForRequests(text)) return sendPending(chat);
    // "/tomorrow", "/next", "/free" … work as commands
    if (/^(today|tomorrow|next|week|nextweek|free|requests|messages|summary|months)$/i.test(text.trim())) {
      const picked = choose(text.toLowerCase().trim(), ctx);
      return picked.list ? sendMenu(cfg, chat, picked.list) : sendTg(cfg, chat, picked.text, keyboard(picked.buttons));
    }
    const a = answer(text, ctx);
    if (a.startsWith(NOT_UNDERSTOOD)) return sendMenu(cfg, chat, menu(ctx), `${kicker('Assistant')}\n*${NOT_UNDERSTOOD}*\n_Pick an option below, or type a date like 14 feb._`);
    return sendTg(cfg, chat, a, keyboard(['menu', 'tomorrow', 'next']));
  }
  async function onTap(chat, id) {
    if (id === 'requests') return sendPending(chat);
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
          if (tap && String(tap.data || '').startsWith('rq:') && tap.message) await onRequestTap(tap, String(tap.data).slice(0, 64));
          else if (tap) await onTap(chat, tap.data || 'menu');
          else if (msg) await onText(chat, msg.text);
        } else if (chat && msg && !cfg.admins.length) {
          // setup: until his ID is saved, the bot tells him what it is (nothing private is shown)
          await sendTg(cfg, chat, [kicker('Setup'), '*Almost ready.*', `Your Telegram ID is \`${from}\``, '_Add it in Vercel as TELEGRAM_ADMIN_IDS, then redeploy._'].join('\n'));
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
        {command:'summary', description:'Summary'},
      ]}).catch(() => {});
      // the bot's own profile: what shows before "Start" and on its profile page
      await tg(cfg, 'setMyDescription', {description:'VIVAH by Mahendra Yogi — wedding and baby shower photography & films.\n\n'
        + 'A private booking assistant: the calendar at a glance, new date requests to approve or decline, and a reminder the evening before every booking.'}).catch(() => {});
      await tg(cfg, 'setMyShortDescription', {short_description:'VIVAH by Mahendra Yogi · private booking assistant'}).catch(() => {});
      await store.setMeta('telegram:site', host.toLowerCase()); // for the "See on calendar" button in alerts
      res.json({ok:true, connected:url, admins:cfg.admins.length});
    } catch (e) { console.error('telegram connect', e.message); res.status(502).json({error:'Telegram did not accept the connection — check TELEGRAM_BOT_TOKEN'}); }
  });

  /* ---------- the evening-before reminder ---------- */
  // once per booked day, so a second run never sends a duplicate
  async function sendReminders({force = false} = {}) {
    if (!cfg.telegram) return {sent:0, reason:'TELEGRAM_BOT_TOKEN is not set'};
    if (!cfg.admins.length) return {sent:0, reason:'TELEGRAM_ADMIN_IDS is not set'};
    const tomorrow = addDays(todayIn(cfg.tz), 1);
    const r = reminderFor(tomorrow, await live());
    if (!r) return {sent:0, reason:'nothing booked', date:tomorrow};
    if (!force && await store.getMeta('remind:tg:' + tomorrow)) return {sent:0, reason:'already sent', date:tomorrow};
    let sent = 0;
    for (const chat of cfg.admins) {
      try { await sendTg(cfg, chat, r.text, keyboard(['menu', 'next', 'requests'])); sent++; } catch (e) { console.error('telegram reminder', e.message); }
    }
    if (sent) await store.setMeta('remind:tg:' + tomorrow, Date.now());
    return sent ? {sent, date:tomorrow} : {sent:0, reason:'not delivered', date:tomorrow};
  }

  // Vercel Cron calls this every evening (see vercel.json); it carries the CRON_SECRET
  api.get('/cron/reminders', async (req, res) => {
    const auth = String(req.get('authorization') || ''), want = `Bearer ${cfg.cronSecret}`;
    if (!cfg.cronSecret || auth.length !== want.length || !crypto.timingSafeEqual(Buffer.from(auth), Buffer.from(want))) return res.status(401).json({error:'Not allowed'});
    try { res.json(await sendReminders()); } catch (e) { console.error('reminders', e); res.status(500).json({error:'Reminder failed'}); }
  });

  return {sendReminders, notifyRequest, cfg};
}

// on a computer that stays on (not Vercel), check every few minutes whether it's reminder time
export function startReminderClock(sendReminders, cfg) {
  if (!cfg.telegram || !cfg.admins.length) return;
  const tick = () => {
    const h = +new Intl.DateTimeFormat('en-GB', {timeZone:cfg.tz, hour:'2-digit', hour12:false}).format(new Date());
    if (h >= cfg.reminderHour) sendReminders().catch(e => console.error('reminders', e.message));
  };
  setInterval(tick, 5 * 60e3).unref();
  tick();
}
