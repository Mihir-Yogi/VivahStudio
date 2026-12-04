/* =====================================================================
   BOOKING CALENDAR — booked dates (classic red), half days, studio leave,
   free dates, and booking requests. Dates and leave are set in the media
   manager (/admin); requests are sent to the API. Animated with GSAP.
   Ported 1:1 from the original page.
   ===================================================================== */
import {iso, slotsOf, slotText, freeWindows, EVENTS} from '@vivah/shared';
import {api} from '../api';
import {$, esc} from './util';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const LABEL = {free:'Available', part:'Half day', booked:'Booked', leave:'Studio leave', req:'Requested', past:'Date passed'};
const pad2 = n => String(n).padStart(2, '0');
const parseISO = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const fmt = (d, o) => d.toLocaleDateString('en-IN', o);

export function startBooking({calendar, requests, gsap:G, ScrollTrigger, signal}) {
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  let calData = calendar || {booked:{}, leave:{}}, reqs = requests || [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const FIRST = new Date(today.getFullYear(), today.getMonth(), 1), LAST = new Date(today.getFullYear(), today.getMonth() + 18, 1);
  let view = new Date(FIRST), sel = null, calBusy = false;

  // today's date and time come from the visitor's device
  const isToday = d => +d === +today;
  // earliest start still possible today: an hour from now, rounded up to the next half hour
  const nowMin = () => { const n = new Date(); return Math.ceil((n.getHours() * 60 + n.getMinutes() + 60) / 30) * 30; };
  const hm = n => `${pad2(Math.floor(n / 60))}:${pad2(n % 60)}`;
  // free stretches left on a day (≥ 1 hour), never earlier than now for today
  const windowsFor = d => freeWindows(calData.booked[iso(d)], isToday(d) ? hm(Math.min(nowMin(), 24 * 60 - 1)) : null);
  function stateOf(d) {
    const k = iso(d);
    if (d < today) return 'past';
    if (calData.leave[k]) return 'leave';
    const slots = slotsOf(calData.booked[k]), wins = windowsFor(d);
    if (slots.some(s => s.full) || (slots.length && !wins.length)) return 'booked';
    if (!wins.length) return 'past';                      // today, but too late in the day
    if (reqs.some(r => r.date === k && r.status === 'pending')) return 'req';
    return slots.length ? 'part' : 'free';
  }
  function drawMonth() {
    const y = view.getFullYear(), m = view.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7, grid = $('calGrid');
    $('calM').textContent = MONTHS[m]; $('calY').textContent = y;
    grid.innerHTML = '';
    let free = 0, booked = 0, part = 0;
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - lead + i), inM = d.getMonth() === m, st = stateOf(d), k = iso(d), b = document.createElement('button');
      b.type = 'button'; b.dataset.date = k;
      b.className = 'day ' + (inM ? st : 'out') + (+d === +today ? ' today' : '') + (sel && inM && k === iso(sel) ? ' sel' : '');
      b.innerHTML = `<span class="n">${d.getDate()}</span>` + (inM && st !== 'free' && st !== 'past' ? `<span class="t">${LABEL[st].toUpperCase()}</span>` : '');
      if (!inM) { b.disabled = true; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true'); }
      else {
        const busy = st === 'part' ? ' — booked ' + slotsOf(calData.booked[k]).map(slotText).join(', ') : '';
        b.setAttribute('aria-label', `${fmt(d, {weekday:'long', day:'numeric', month:'long'})}: ${LABEL[st]}${busy}`);
        if (busy) b.title = 'Booked ' + slotsOf(calData.booked[k]).map(slotText).join(', ');
        b.onclick = () => pick(d, b);
        if (st === 'free') free++; else if (st === 'booked') booked++; else if (st === 'part') part++;
      }
      grid.appendChild(b);
    }
    $('calStat').textContent = `${pad2(free)} FREE · ${pad2(part)} HALF · ${pad2(booked)} BOOKED`;
    $('calPrev').disabled = +view <= +FIRST; $('calNext').disabled = +view >= +LAST;
  }
  function changeMonth(target, after) {
    target = new Date(target.getFullYear(), target.getMonth(), 1);
    if (+target === +view || target < FIRST || target > LAST || calBusy) { if (+target === +view) { drawMonth(); after && after(); } return; }
    const dir = target > view ? 1 : -1; view = target;
    if (!G) { drawMonth(); after && after(); return; }
    calBusy = true;
    G.to('#calGrid .day', {opacity:0, x:-dir * 18, duration:.2, ease:'power2.in', stagger:{amount:.12, from:dir > 0 ? 'start' : 'end'}, onComplete() {
      drawMonth();
      G.fromTo('.cal-month .mt', {yPercent:dir * 100, opacity:0}, {yPercent:0, opacity:1, duration:.55, ease:'power3.out'});
      // animate from hidden to each cell's own styling (past / other-month days stay dimmed)
      G.from('#calGrid .day', {opacity:0, x:dir * 22, duration:.5, ease:'power3.out', clearProps:'opacity,transform',
        stagger:{grid:[6, 7], from:dir > 0 ? 'start' : 'end', amount:.28}, onComplete() { calBusy = false; }});
      after && after();
    }});
  }
  function pick(d, cell) {
    if (cell && calBusy) return; // ignore taps while the month is still changing
    sel = d;
    $('calGrid').querySelectorAll('.day.sel').forEach(x => x.classList.remove('sel'));
    cell = cell || $('calGrid').querySelector(`[data-date="${iso(d)}"]`);
    if (cell) { cell.classList.add('sel'); G && G.fromTo(cell, {scale:.84}, {scale:1, duration:.65, ease:'back.out(3)', clearProps:'transform'}); }
    drawPanel(true);
    if (innerWidth < 761) setTimeout(() => $('calPanel').scrollIntoView({behavior:'smooth', block:'start'}), 150);
  }
  const jump = d => changeMonth(d, () => pick(d));
  function nextFree(from, n = 3) {
    const out = [], s = from < today ? today : from;
    for (let i = 1; i < 500 && out.length < n; i++) { const x = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i); if (x <= LAST && stateOf(x) === 'free') out.push(x); }
    return out;
  }
  const chips = from => `<div class="cp-chips">${nextFree(from).map(d => `<button type="button" class="chip" data-date="${iso(d)}">${fmt(d, {weekday:'short', day:'numeric', month:'short'}).toUpperCase()}</button>`).join('')}</div>`;
  // customers only say who they are and what the celebration is; the studio calls
  // them and decides full day or half day (and the hours) in the media manager
  const formHTML = () => `<form class="cp-form" novalidate>
    <div class="f2"><label>Your name<input name="name" required autocomplete="name" maxlength="80"></label>
    <label>Phone<input name="phone" type="tel" inputmode="tel" required minlength="7" maxlength="20" autocomplete="tel"></label></div>
    <label>Celebration<select name="event" required><option value="">Choose…</option>${EVENTS.map(e => `<option>${e}</option>`).join('')}</select></label>
    <label>Anything we should know? <i>(optional)</i><textarea name="note" rows="3" maxlength="600"></textarea></label>
    <p class="cp-err" role="alert"></p>
    <button class="pill solid cp-send" type="submit">SEND BOOKING REQUEST &nbsp;→</button>
    <p class="cp-fine">We'll call you to talk through timings and confirm. Your request goes straight to the studio's media manager.</p>
  </form>`;
  function drawPanel(anim) {
    const p = $('calPanel');
    if (!sel) {
      p.innerHTML = `<p class="cp-kick">SELECT A DATE</p><h3 class="cp-date">When is the<br>big day?</h3>
        <p class="cp-txt">Tap any free date on the calendar to request it. Our next open dates:</p>${chips(today)}`;
    } else {
      const st = stateOf(sel), k = iso(sel);
      const head = `<span class="tag ${st}">${LABEL[st].toUpperCase()}</span>
        <h3 class="cp-date">${fmt(sel, {day:'numeric', month:'long'})}<em>${fmt(sel, {weekday:'long'})}, ${sel.getFullYear()}</em></h3>`;
      if (st === 'free') p.innerHTML = head + formHTML();
      else if (st === 'part') p.innerHTML = head + `<p class="cp-txt">Part of this day is already booked (<b>${slotsOf(calData.booked[k]).map(slotText).join(', ')}</b>). The rest of the day is open — send a request and we'll call you to work out the timing.</p>` + formHTML();
      else if (st === 'booked') p.innerHTML = head + `<p class="cp-txt">This date is already booked — we cover one celebration a day so every family gets our whole team. The nearest open dates:</p>` + chips(sel);
      else if (st === 'leave') p.innerHTML = head + `<p class="cp-txt">The studio is closed on this day${calData.leave[k] ? ` (${esc(calData.leave[k]).toLowerCase()})` : ''}. The nearest open dates:</p>` + chips(sel);
      else if (st === 'req') {
        const r = reqs.find(x => x.date === k && x.status === 'pending');
        p.innerHTML = head + `<p class="cp-txt">A booking request for this date is waiting for the studio's reply${r ? ` (from <b>${esc(r.name)}</b>)` : ''}. Want a backup date?</p>` + chips(sel);
      } else p.innerHTML = head + `<p class="cp-txt">${isToday(sel) ? 'It is too late to book anything for today.' : 'This date has passed — past dates can\'t be booked.'} Pick an upcoming date:</p>` + chips(today);
    }
    p.querySelectorAll('.chip').forEach(c => c.onclick = () => jump(parseISO(c.dataset.date)));
    const f = p.querySelector('form'); if (f) f.onsubmit = sendRequest;
    if (anim && G) G.fromTo(p.children, {y:18, opacity:0}, {y:0, opacity:1, duration:.5, stagger:.05, ease:'power3.out'});
  }
  async function sendRequest(e) {
    e.preventDefault();
    const f = e.target, v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    const err = msg => { const el = f.querySelector('.cp-err'); el.textContent = msg; G && G.fromTo(el, {x:-8}, {x:0, duration:.5, ease:'elastic.out(1,.3)'}); };
    if (!v.name || !v.phone || !v.event) { f.querySelector('.cp-err').textContent = ''; f.reportValidity(); return; }
    if (v.phone.replace(/\D/g, '').length < 7) { err('Please enter a phone number we can call.'); return; }
    // re-check against the clock and the calendar at the moment of sending
    if (sel < today) { err('Past dates can’t be booked.'); return; }
    const btn = f.querySelector('.cp-send'); btn.disabled = true; btn.textContent = 'SENDING…';
    let r;
    try { ({request:r} = await api('/requests', {method:'POST', body:{date:iso(sel), name:v.name, phone:v.phone, event:v.event, note:v.note}})); }
    catch (x) { btn.disabled = false; btn.textContent = 'TRY AGAIN'; if (x.status && x.status !== 500) err(x.message); return; }
    reqs = [...reqs, {id:r.id, date:r.date, status:r.status, name:r.name.split(/\s+/)[0]}];
    const p = $('calPanel');
    p.innerHTML = `<div class="cp-ok"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25"/><path d="M16 28l7.5 7.5L39 20"/></svg>
      <span class="tag req">REQUEST SENT</span>
      <h3 class="cp-date">Thank you,<br>${esc(r.name.split(' ')[0])}.</h3>
      <p class="cp-txt">We've pencilled in <b>${fmt(sel, {weekday:'long', day:'numeric', month:'long', year:'numeric'})}</b> for your ${esc(r.event.toLowerCase())}. The studio will call <b>${esc(r.phone)}</b> within 24 hours to talk through the timings and confirm.</p>
      <button class="pill" type="button" id="cpAgain">PICK ANOTHER DATE</button></div>`;
    $('cpAgain').onclick = () => { sel = null; drawMonth(); drawPanel(true); };
    drawMonth();
    const nc = $('calGrid').querySelector(`[data-date="${r.date}"]`);
    if (G) {
      const paths = p.querySelectorAll('.cp-ok circle, .cp-ok path');
      paths.forEach(el => { const L = el.getTotalLength(); el.style.strokeDasharray = L; el.style.strokeDashoffset = L; });
      G.timeline().to(paths, {strokeDashoffset:0, duration:.7, ease:'power2.inOut', stagger:.25})
        .from(p.querySelectorAll('.cp-ok > :not(svg)'), {y:16, opacity:0, duration:.5, stagger:.06, ease:'power3.out'}, '-=.5');
      nc && G.fromTo(nc, {scale:.8}, {scale:1, duration:.7, ease:'elastic.out(1,.5)', clearProps:'transform'});
    }
  }
  on($('calPrev'), 'click', () => changeMonth(new Date(view.getFullYear(), view.getMonth() - 1, 1)));
  on($('calNext'), 'click', () => changeMonth(new Date(view.getFullYear(), view.getMonth() + 1, 1)));
  on($('calToday'), 'click', () => changeMonth(FIRST));
  drawMonth(); drawPanel(false);
  // live "today" line from the visitor's clock; if the date rolls over, redraw so that day becomes past
  const tickNow = () => {
    const n = new Date();
    $('calNow').textContent = `TODAY · ${fmt(n, {weekday:'short', day:'numeric', month:'short', year:'numeric'}).toUpperCase()} · ${n.toLocaleTimeString('en-IN', {hour:'numeric', minute:'2-digit'}).toUpperCase()}`;
    const t0 = new Date(n); t0.setHours(0, 0, 0, 0);
    if (+t0 !== +today) location.reload();
  };
  tickNow(); const clock = setInterval(tickNow, 20000);
  // reveal when the section scrolls into view
  const tweens = [];
  if (G && ScrollTrigger) {
    tweens.push(
      G.from('.cal-head > *', {y:40, opacity:0, duration:.9, ease:'power3.out', stagger:.12, scrollTrigger:{trigger:'#booking', start:'top 78%', once:true}}),
      G.from('.cal-top, .cal-dow, .cal-legend', {y:20, opacity:0, duration:.7, ease:'power3.out', stagger:.08, scrollTrigger:{trigger:'.cal', start:'top 82%', once:true}}),
      G.from('#calGrid .day', {opacity:0, y:18, scale:.9, duration:.6, ease:'power3.out', clearProps:'opacity,transform', stagger:{grid:[6, 7], from:'center', amount:.55},
        scrollTrigger:{trigger:'.cal', start:'top 82%', once:true}}),
      G.from('.cal-panel', {x:40, opacity:0, duration:.9, ease:'power3.out', scrollTrigger:{trigger:'.cal', start:'top 82%', once:true}}));
    document.fonts.ready.then(() => ScrollTrigger.refresh());
  }
  return {destroy() { clearInterval(clock); tweens.forEach(t => { t.scrollTrigger && t.scrollTrigger.kill(); t.kill(); }); }};
}
