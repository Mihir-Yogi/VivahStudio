/* =====================================================================
   WHATSAPP ANSWERS — understands the studio's own questions and answers
   them from the live calendar and requests. No AI service: plain rules.

   Understands, in any order or wording:
     today · tomorrow · day after tomorrow · a weekday ("saturday", "next sat")
     a date ("14 feb", "feb 14", "14/2", "14-02-2027", "2027-02-14", "14th february 2027")
     this week · next week · this month · next month · a month ("march", "march 2027")
     next booking / upcoming · free dates (+ any range) · requests / pending
     messages · leave · summary / status · help
   ===================================================================== */
import {slotsOf, slotText} from '@vivah/shared';

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MAX_LINES = 40; // keeps a reply well inside WhatsApp's 4096-character limit

/* ---------- dates as 'YYYY-MM-DD' strings, counted in the studio's time zone ---------- */
export const todayIn = (tz, now = new Date()) => new Intl.DateTimeFormat('en-CA', {timeZone:tz, year:'numeric', month:'2-digit', day:'2-digit'}).format(now);
const toD = k => new Date(k + 'T00:00:00Z');
const toK = d => d.toISOString().slice(0, 10);
export const addDays = (k, n) => { const d = toD(k); d.setUTCDate(d.getUTCDate() + n); return toK(d); };
const dow = k => toD(k).getUTCDay();
const valid = (y, m, d) => { const k = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return toK(toD(k)) === k ? k : null; };
const monthEnd = (y, m) => toK(new Date(Date.UTC(y, m, 0))); // m is 1-12
export const nice = k => toD(k).toLocaleDateString('en-IN', {weekday:'long', day:'numeric', month:'long', year:'numeric', timeZone:'UTC'});
const short = k => toD(k).toLocaleDateString('en-IN', {weekday:'short', day:'numeric', month:'short', timeZone:'UTC'});
const range = (from, to) => { const out = []; for (let k = from; k <= to && out.length < 400; k = addDays(k, 1)) out.push(k); return out; };
const monthIdx = w => MONTHS.findIndex(m => w.length >= 3 && m.startsWith(w));
const dayIdx = w => DAYS.findIndex(d => w.length >= 3 && d.startsWith(w));

// a month and day without a year means the next time that date comes round
function nextOf(today, m, d, y) {
  if (y) return valid(y < 100 ? 2000 + y : y, m, d);
  const ty = +today.slice(0, 4), k = valid(ty, m, d);
  if (k && k >= today) return k;
  return valid(ty + 1, m, d) || (k && valid(ty + 4, m, d));
}

/* ---------- what is the question about? -> {from, to, label, single} ---------- */
export function parseWhen(text, today) {
  const t = ` ${text.toLowerCase().replace(/[,?!;:"'()]/g, ' ').replace(/\.(?=\s|$)/g, ' ').replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ')} `;
  const one = (k, label) => k ? {from:k, to:k, label:label || nice(k), single:true} : {invalid:true};

  if (/__next30/.test(t)) return {from:today, to:addDays(today, 30), label:'the next 30 days'};
  if (/\bday after tomorrow\b|\bparso\b/.test(t)) return one(addDays(today, 2));
  if (/\btomorrow\b|\btmrw\b|\btmr\b|\bkal\b/.test(t)) return one(addDays(today, 1));
  if (/\btoday\b|\btonight\b|\baaj\b/.test(t)) return one(today);

  let m;
  // 2027-02-14
  if ((m = t.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/))) return one(valid(+m[1], +m[2], +m[3]));
  // 14/2, 14-02, 14.02.2027 (day first, as written in India)
  if ((m = t.match(/\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2,4}))?\b/))) { if (+m[2] <= 12) return one(nextOf(today, +m[2], +m[1], m[3] && +m[3])); }
  // 14 feb (2027) / feb 14 (2027)
  if ((m = t.match(/\b(\d{1,2}) ([a-z]{3,9})(?: (\d{4}))?\b/)) && monthIdx(m[2]) >= 0) return one(nextOf(today, monthIdx(m[2]) + 1, +m[1], m[3] && +m[3]));
  if ((m = t.match(/\b([a-z]{3,9}) (\d{1,2})(?! ?:)(?: (\d{4}))?\b/)) && monthIdx(m[1]) >= 0 && +m[2] <= 31) return one(nextOf(today, monthIdx(m[1]) + 1, +m[2], m[3] && +m[3]));

  // weeks (Monday to Sunday)
  const monday = addDays(today, -((dow(today) + 6) % 7));
  if (/\bnext week\b/.test(t)) return {from:addDays(monday, 7), to:addDays(monday, 13), label:'next week'};
  if (/\bthis week\b|\bweek\b/.test(t)) return {from:today, to:addDays(monday, 6), label:'the rest of this week'};
  if (/\bweekend\b/.test(t)) { const sat = addDays(today, (6 - dow(today) + 7) % 7); return {from:sat < today ? today : sat, to:addDays(sat, 1), label:'this weekend'}; }

  // months
  const y = +today.slice(0, 4), mo = +today.slice(5, 7);
  if (/\bnext month\b/.test(t)) { const ny = mo === 12 ? y + 1 : y, nm = mo === 12 ? 1 : mo + 1; return {from:valid(ny, nm, 1), to:monthEnd(ny, nm), label:MONTHS[nm - 1].replace(/^./, c => c.toUpperCase()) + ' ' + ny}; }
  if (/\bthis month\b|\bmonth\b/.test(t)) return {from:today, to:monthEnd(y, mo), label:'the rest of this month'};
  for (const w of t.trim().split(' ')) {
    const i = monthIdx(w);
    if (w === 'may' && !/\bin may\b|\bmay \d{4}\b|^ may $/.test(t)) continue; // "may I…" isn't the month
    if (i < 0 || (w.length < 4 && !['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'sept', 'oct', 'nov', 'dec'].includes(w))) continue;
    const yr = (t.match(new RegExp(`\\b${w} (\\d{4})\\b`)) || [])[1], mm = i + 1;
    const yy = yr ? +yr : (mm < mo ? y + 1 : y);
    const from = yy === y && mm === mo ? today : valid(yy, mm, 1);
    return {from, to:monthEnd(yy, mm), label:MONTHS[i].replace(/^./, c => c.toUpperCase()) + ' ' + yy};
  }
  // weekdays: "saturday" = the coming one, "next saturday" = the one after this week's
  for (const w of t.trim().split(' ')) {
    const i = dayIdx(w);
    if (i < 0 || w === 'sun' && !/\bsun(day)?\b/.test(t)) continue;
    let k = addDays(today, (i - dow(today) + 7) % 7);
    if (new RegExp(`next ${w}`).test(t) && k <= addDays(monday, 6)) k = addDays(k, 7);
    return one(k);
  }
  return null;
}

/* ---------- reading the live data ---------- */
function dayInfo(k, cal, requests) {
  const slots = slotsOf(cal.booked[k]), leave = cal.leave[k];
  const approved = requests.filter(r => r.kind !== 'message' && r.date === k && r.status === 'approved');
  const pending = requests.filter(r => r.kind !== 'message' && r.date === k && r.status === 'pending');
  return {k, slots, leave, approved, pending, busy:!!(slots.length || leave), full:!!leave || slots.some(s => s.full)};
}
// the phone number of the family behind a booking, when it came from a website request
const phoneFor = (slot, approved) => {
  const r = approved.find(x => slot.label && slot.label.includes(x.name)) || (approved.length === 1 ? approved[0] : null);
  return r && r.phone ? ` · 📞 ${r.phone}` : '';
};
function dayLines(d, {withFree = true} = {}) {
  const out = [];
  if (d.leave) out.push(`🌴 On leave${d.leave && !/^(studio )?leave$/i.test(d.leave) ? ` — ${d.leave}` : ''}`);
  for (const s of d.slots) out.push(`📸 ${s.full ? 'FULL DAY' : slotText(s)} — ${s.label || 'Booked'}${phoneFor(s, d.approved)}`);
  for (const r of d.pending) out.push(`⏳ Request waiting — ${r.name}, ${r.event} · 📞 ${r.phone}`);
  if (!out.length && withFree) out.push('✅ Free — no bookings.');
  else if (!d.full && d.slots.length && withFree) out.push('✅ The rest of the day is free.');
  return out;
}
const cap = lines => lines.length > MAX_LINES ? [...lines.slice(0, MAX_LINES), `…and ${lines.length - MAX_LINES} more. Ask about a shorter range to see them.`] : lines;

export const NOT_UNDERSTOOD = '🤔 Sorry, I didn’t catch that.';
export const isGreeting = q => !String(q || '').trim() || /^(hi|hii+|hello|hey|hy|help|menu|start|options|\?|namaste)\b/i.test(String(q).trim());

export const HELP = [
  '👋 *VIVAH Studio assistant*',
  'Ask me in your own words, for example:',
  '• _tomorrow_ · _today_ · _saturday_',
  '• _do I have anything on 14 feb?_',
  '• _this week_ · _next week_ · _march_',
  '• _next booking_',
  '• _free dates next month_',
  '• _requests_ (waiting for your reply)',
  '• _messages_ (from the contact form)',
  '• _summary_',
].join('\n');

/* ---------- the reply ---------- */
export function answer(text, {calendar, requests, today}) {
  const q = String(text || '').trim().toLowerCase();
  const cal = {booked:calendar.booked || {}, leave:calendar.leave || {}};
  const live = requests;
  if (!q || /^(hi|hii+|hello|hey|help|menu|start|\?|namaste)\b/.test(q)) return HELP;

  const pendingReqs = live.filter(r => r.kind !== 'message' && r.status === 'pending' && r.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const newMsgs = live.filter(r => r.kind === 'message' && r.status === 'pending').sort((a, b) => (b.created || 0) - (a.created || 0));
  const bookedDays = Object.keys(cal.booked).filter(k => k >= today && slotsOf(cal.booked[k]).length).sort();

  if (/\b(message|messages|msg|msgs|enquir|inquir|contact)/.test(q)) {
    if (!newMsgs.length) return '📭 No new messages from the contact form.';
    return cap([`💬 *${newMsgs.length} new message${newMsgs.length > 1 ? 's' : ''}*`, ...newMsgs.flatMap(r =>
      [``, `*${r.name}*${r.event ? ` — ${r.event}` : ''} · ${r.email || r.phone}`, `“${r.note}”`])]).join('\n');
  }
  if (/\b(request|requests|pending|waiting|approve)/.test(q)) {
    if (!pendingReqs.length) return '✅ No booking requests waiting. All caught up!';
    return cap([`⏳ *${pendingReqs.length} request${pendingReqs.length > 1 ? 's' : ''} waiting for your call*`, ...pendingReqs.map(r =>
      `• ${short(r.date)} — ${r.name}, ${r.event} · 📞 ${r.phone}${r.note ? ` · “${r.note}”` : ''}`), '', 'Approve them in the admin after the call.']).join('\n');
  }
  if (/\b(summary|status|overview|update|report)\b/.test(q)) {
    const next = bookedDays[0];
    return [`📋 *Studio summary — ${nice(today)}*`, '',
      `Today: ${dayLines(dayInfo(today, cal, live)).join(' / ')}`,
      `Tomorrow: ${dayLines(dayInfo(addDays(today, 1), cal, live)).join(' / ')}`,
      next ? `Next booking: ${short(next)} — ${slotsOf(cal.booked[next]).map(s => s.label || 'Booked').join(', ')}` : 'Next booking: none on the calendar',
      `Bookings in the next 30 days: ${bookedDays.filter(k => k <= addDays(today, 30)).length}`,
      `Requests waiting: ${pendingReqs.length}`, `New messages: ${newMsgs.length}`].join('\n');
  }

  const when = parseWhen(q, today);
  const wantsFree = /\b(free|available|availability|open|empty|khali)\b/.test(q);
  const wantsLeave = /\bleave|holiday|off\b/.test(q) && !wantsFree;

  if (!when && /\b(next|upcoming|coming|soon)\b/.test(q)) {
    if (!bookedDays.length) return '📅 No upcoming bookings on the calendar yet.';
    const k = bookedDays[0], d = dayInfo(k, cal, live);
    const after = bookedDays.slice(1, 4);
    return [`📅 *Next booking: ${nice(k)}*${k === today ? ' (today)' : k === addDays(today, 1) ? ' (tomorrow)' : ''}`, ...dayLines(d, {withFree:false}),
      ...(after.length ? ['', 'After that:', ...after.map(x => `• ${short(x)} — ${slotsOf(cal.booked[x]).map(s => s.label || 'Booked').join(', ')}`)] : [])].join('\n');
  }
  if (when && when.invalid) return '🤔 That date doesn’t exist — please check the day and month (e.g. _14 feb_ or _14/2_).';
  if (!when && wantsFree) return answer(q + ' this month', {calendar, requests, today});
  // "my bookings", "any shoots?", "schedule" with no date: the coming 30 days
  if (!when && /\b(booking|bookings|booked|schedule|shoot|shoots|event|events|dates|calendar|work|busy)\b/.test(q))
    return answer(q + ' __next30', {calendar, requests, today});
  if (!when) return `${NOT_UNDERSTOOD}\n\n${HELP}`;

  if (when.single) {
    const d = dayInfo(when.from, cal, live), past = when.from < today;
    return [`📅 *${nice(when.from)}*${when.from === today ? ' (today)' : when.from === addDays(today, 1) ? ' (tomorrow)' : ''}${past ? ' — this date has passed' : ''}`, ...dayLines(d)].join('\n');
  }

  const days = range(when.from, when.to).map(k => dayInfo(k, cal, live));
  if (wantsFree) {
    const free = days.filter(d => !d.full && !d.leave);
    if (!free.length) return `😮 No free dates in ${when.label}.`;
    // runs of completely free days are shortened to "Fri, 1 Jan – Sat, 9 Jan"
    const lines = [], plain = d => !d.slots.length && !d.pending.length;
    for (let i = 0; i < free.length; i++) {
      const d = free[i];
      if (!plain(d)) { lines.push(`• ${short(d.k)}${d.slots.length ? ' — part free' : ''}${d.pending.length ? ' — request waiting' : ''}`); continue; }
      let j = i;
      while (j + 1 < free.length && plain(free[j + 1]) && free[j + 1].k === addDays(free[j].k, 1)) j++;
      lines.push(j > i ? `• ${short(d.k)} – ${short(free[j].k)}` : `• ${short(d.k)}`);
      i = j;
    }
    return cap([`✅ *Free dates in ${when.label}* (${free.length} day${free.length === 1 ? '' : 's'})`, ...lines]).join('\n');
  }
  if (wantsLeave) {
    const lv = days.filter(d => d.leave);
    return lv.length ? cap([`🌴 *Leave in ${when.label}*`, ...lv.map(d => `• ${short(d.k)} — ${d.leave}`)]).join('\n') : `No studio leave in ${when.label}.`;
  }
  const busy = days.filter(d => d.busy || d.pending.length);
  if (!busy.length) return `✅ Nothing booked in ${when.label} — every day is free.`;
  const nBooked = days.filter(d => d.slots.length).length;
  return cap([`📅 *${when.label.replace(/^./, c => c.toUpperCase())}* — ${nBooked} booked day${nBooked === 1 ? '' : 's'}`,
    ...busy.flatMap(d => ['', `*${short(d.k)}*`, ...dayLines(d, {withFree:false})])]).join('\n');
}

/* ---------- the evening-before reminder ---------- */
export function reminderFor(k, {calendar, requests}) {
  const cal = {booked:calendar.booked || {}, leave:calendar.leave || {}};
  const d = dayInfo(k, cal, requests);
  if (!d.slots.length) return null; // nothing booked: no message
  return {
    text:[`⏰ *Reminder: booking tomorrow*`, `*${nice(k)}*`, ...dayLines(d, {withFree:false}), '', 'Tap a button below for more, or send _hi_ for the menu.'].join('\n'),
    // one line for the approved WhatsApp template (templates can't hold line breaks)
    summary:d.slots.map(s => `${s.full ? 'Full day' : slotText(s)}: ${s.label || 'Booked'}${phoneFor(s, d.approved)}`).join(' | ').replace(/\s+/g, ' ').slice(0, 900),
    date:nice(k),
  };
}

/* =====================================================================
   TAP-TO-ASK MENUS — "hi" opens a list of options, each showing a live
   preview (e.g. "Tomorrow · Full day: Wedding — Shah"). Tapping one sends
   its id back; every answer ends with quick buttons. Nothing to type.
   WhatsApp limits: 10 rows, titles 24 chars, descriptions 72, buttons 3 × 20.
   ===================================================================== */
const MONTH_NAMES = MONTHS.map(m => m[0].toUpperCase() + m.slice(1));
const fit = (s, n) => (s = String(s).replace(/[ \t]+/g, ' ').trim()).length > n ? s.slice(0, n - 1) + '…' : s;
const oneLine = s => String(s).replace(/\s+/g, ' ');
const dayPreview = (k, cal, requests) => {
  const d = dayInfo(k, cal, requests);
  if (d.leave) return 'On leave';
  if (d.slots.length) return d.slots.map(x => `${x.full ? 'Full day' : slotText(x)}: ${x.label || 'Booked'}`).join(' · ');
  return d.pending.length ? `Free · ${d.pending.length} request waiting` : 'Free';
};

// what each option asks (the same questions the studio could type)
const QUESTIONS = {today:'today', tomorrow:'tomorrow', next:'next booking', week:'this week', nextweek:'next week',
  free:'free __next30', requests:'requests', messages:'messages', summary:'summary'};

export function menu({calendar, requests, today}) {
  const cal = {booked:calendar.booked || {}, leave:calendar.leave || {}};
  const upcoming = Object.keys(cal.booked).filter(k => k >= today && slotsOf(cal.booked[k]).length).sort();
  const monday = addDays(today, -((dow(today) + 6) % 7));
  const count = (from, to) => upcoming.filter(k => k >= from && k <= to).length;
  const nBooked = n => n ? `${n} booked day${n === 1 ? '' : 's'}` : 'Nothing booked';
  const pending = requests.filter(r => r.kind !== 'message' && r.status === 'pending' && r.date >= today).length;
  const msgs = requests.filter(r => r.kind === 'message' && r.status === 'pending').length;
  const free30 = range(today, addDays(today, 30)).filter(k => !dayInfo(k, cal, requests).full).length;
  const row = (id, title, description) => ({id, title:fit(oneLine(title), 24), description:fit(oneLine(description), 72)});
  return {
    type:'list',
    header:{type:'text', text:'VIVAH Studio assistant'},
    body:{text:`📋 What would you like to see? Tap *Choose* and pick an option.\n_Live from your calendar · ${short(today)}_`},
    footer:{text:'Tip: you can also type a date, e.g. 14 feb'},
    action:{button:'Choose', sections:[
      {title:'Bookings', rows:[
        row('today', '📅 Today', dayPreview(today, cal, requests)),
        row('tomorrow', '🌙 Tomorrow', dayPreview(addDays(today, 1), cal, requests)),
        row('next', '⏭️ Next booking', upcoming[0] ? `${short(upcoming[0])} · ${slotsOf(cal.booked[upcoming[0]]).map(x => x.label || 'Booked').join(', ')}` : 'None on the calendar'),
        row('week', '🗓️ This week', nBooked(count(today, addDays(monday, 6)))),
        row('nextweek', '➡️ Next week', nBooked(count(addDays(monday, 7), addDays(monday, 13)))),
        row('months', '📆 Pick a month', 'See any month’s bookings'),
      ]},
      {title:'Studio', rows:[
        row('free', '✅ Free dates', `${free30} free day${free30 === 1 ? '' : 's'} in the next 30 days`),
        row('requests', '⏳ Requests waiting', pending ? `${pending} waiting for your call` : 'All caught up'),
        row('messages', '💬 New messages', msgs ? `${msgs} from the contact form` : 'No new messages'),
        row('summary', '📊 Summary', 'Today, tomorrow and what needs you'),
      ]},
    ]},
  };
}

// the next 10 months, each with how many days are booked
export function monthsMenu({calendar, today}) {
  const cal = {booked:calendar.booked || {}};
  let y = +today.slice(0, 4), m = +today.slice(5, 7);
  const rows = [];
  for (let i = 0; i < 10; i++) {
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const n = Object.keys(cal.booked).filter(k => k.startsWith(key) && k >= today && slotsOf(cal.booked[k]).length).length;
    rows.push({id:'m:' + key, title:`${MONTH_NAMES[m - 1]} ${y}`, description:n ? `${n} booked day${n === 1 ? '' : 's'}` : 'Nothing booked yet'});
    if (++m > 12) { m = 1; y++; }
  }
  return {type:'list', body:{text:'📆 Which month would you like to see?'}, action:{button:'Pick a month', sections:[{title:'Months', rows}]}};
}

// quick buttons under every answer (WhatsApp allows up to 3)
const BUTTON = {menu:'📋 Menu', tomorrow:'🌙 Tomorrow', next:'⏭️ Next booking', requests:'⏳ Requests', today:'📅 Today', months:'📆 Pick a month'};
export const quickButtons = (text, ids = ['menu', 'tomorrow', 'next']) =>
  ({type:'button', body:{text:fit(text, 1024)}, action:{buttons:ids.slice(0, 3).map(id => ({type:'reply', reply:{id, title:BUTTON[id]}}))}});
// the buttons that make sense after an answer (never the one just shown)
export const followUps = id => ({tomorrow:['menu', 'next', 'today'], next:['menu', 'tomorrow', 'requests'], requests:['menu', 'tomorrow', 'next'],
  months:['menu', 'months', 'next']}[id] || (/^m:/.test(id) ? ['menu', 'months', 'next'] : ['menu', 'tomorrow', 'next']));

// a tapped option -> {list} to show a menu, or {text, buttons} to answer
export function choose(id, ctx) {
  if (id === 'menu') return {list:menu(ctx)};
  if (id === 'months') return {list:monthsMenu(ctx)};
  const mm = /^m:(\d{4})-(\d{2})$/.exec(id);
  if (mm && +mm[2] >= 1 && +mm[2] <= 12) return {text:answer(`${MONTHS[+mm[2] - 1]} ${mm[1]}`, ctx), buttons:followUps(id)};
  if (QUESTIONS[id]) return {text:answer(QUESTIONS[id], ctx), buttons:followUps(id)};
  return {list:menu(ctx)};
}
