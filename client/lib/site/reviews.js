/* =====================================================================
   REVIEWS — the layout follows how many reviews there are:
     none  → only the "Celebrated with us?" form (no empty box, no demo reviews)
     one   → a single large spotlight card
     a few → a centred row of cards that tilt under the cursor; on narrow
             screens it becomes a swipe carousel with arrows
     many  → cards drifting in a loop (two rows in opposite directions once
             there are enough to fill both). Scrolling speeds them up and
             leans them; hover, drag, swipe or the arrows to explore.
   On reveal the headline rises, the rating counts up and the stars fill.
   ===================================================================== */
import {api} from '../api';
import {$, clamp, esc} from './util';

// each card's accent; all but red follow the theme (see the colours at the top of site.css)
const HUES = [[200, 16, 46], ['var(--gold-rgb)'], ['var(--green-rgb)'], ['var(--ink-rgb)'], ['var(--pink-rgb)']];
const initials = n => n.split(/[\s&]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const stars = n => '★'.repeat(n) + '<i>' + '★'.repeat(5 - n) + '</i>';

// shown only when the server confirmed the reviewer's Google account (publicReview → verified)
const VERIFIED = `<span class="rv-vf" title="Written from a verified Google account" aria-label="Verified Google account"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>VERIFIED</span>`;

function cardHTML(r, i) {
  const hue = HUES[i % HUES.length].join(',');
  return `<figure class="rv-card" style="--h:${hue}">
    <div class="rv-top"><span class="rv-q" aria-hidden="true">“</span><span class="rv-st" aria-label="${r.rating} out of 5">${stars(r.rating)}</span></div>
    <blockquote>${esc(r.text)}</blockquote>
    <figcaption><span class="rv-av">${esc(initials(r.name))}</span><span class="rv-by"><b>${esc(r.name)}</b><em>${esc(r.event).toUpperCase()}</em></span>${r.verified ? VERIFIED : ''}</figcaption>
  </figure>`;
}

export function startReviews({reviews, googleId, gsap, ScrollTrigger, signal}) {
  let list = reviews || [], part = null, ac = null;
  const mount = (fresh = false) => {
    ac = new AbortController();
    part = startList({reviews:list, gsap, ScrollTrigger, signal:ac.signal, fresh});
  };
  // a verified review shows up at once: rebuild the cards with it first
  const form = startReviewForm({G:gsap, signal, googleId, onPosted:r => {
    if (signal.aborted) return;
    part.destroy(); ac.abort();
    list = [r, ...list.filter(x => x.id !== r.id)];
    mount(true);
  }});
  mount();
  // no reviews yet and no way to write one: the section isn't shown at all
  const sec = document.getElementById('reviews');
  if (sec) sec.style.display = !googleId && !list.length ? 'none' : '';
  signal.addEventListener('abort', () => ac.abort(), {once:true});
  return {destroy() { form.destroy(); part.destroy(); ac.abort(); }};
}

// fresh: rebuilt after a visitor's review — the headline is already in, only the new card arrives
function startList({reviews, gsap:G, ScrollTrigger, signal, fresh = false}) {
  const on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, {...o, signal});
  const sec = $('reviews'), host = $('rvRows'), head = sec.querySelector('.rv-head'), ctrl = sec.querySelector('.rv-ctrl');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none)').matches;
  const list = reviews || [], n = list.length;
  if (!n) {
    // nothing to show yet: only the form, so the first families can write
    head.hidden = host.hidden = ctrl.hidden = true;
    sec.classList.add('rv-empty');
    return {destroy() {}};
  }
  head.hidden = host.hidden = false;
  sec.classList.remove('rv-empty');

  /* ---------- rating summary ---------- */
  const avg = list.reduce((s, r) => s + r.rating, 0) / n;
  $('rvCount').textContent = `AVERAGE OF ${String(n).padStart(2, '0')} REVIEW${n > 1 ? 'S' : ''}`;

  /* ---------- choose the layout ---------- */
  const gap = () => innerWidth < 761 ? 10 : 16;
  function cardWidth() {
    const p = document.createElement('figure'); p.className = 'rv-card'; p.style.cssText = 'position:absolute;visibility:hidden';
    sec.append(p); const w = p.getBoundingClientRect().width; p.remove(); return w;
  }
  function pickMode() {
    if (n === 1) return 'solo';
    const one = n * (cardWidth() + gap()), room = innerWidth * 1.15;
    if (n >= 5 && one > room) return n >= 8 && one / 2 > room ? 'marquee2' : 'marquee1';
    return 'deck';
  }

  let mode = '', rows = [], deck = null;
  let drag = null, exploreUntil = 0, raf = 0, last = 0, lastY = scrollY, vel = 0, visible = false;
  const marquee = () => mode.startsWith('marquee');

  function build() {
    mode = pickMode(); rows = []; deck = null;
    host.className = 'rv-rows is-' + (marquee() ? 'marquee' : mode);
    if (mode === 'solo') host.innerHTML = `<div class="rv-solo">${cardHTML(list[0], 1)}</div>`;
    else if (mode === 'deck') {
      host.innerHTML = `<div class="rv-deck"><div class="rv-set">${list.map(cardHTML).join('')}</div></div>`;
      deck = host.firstElementChild;
      on(deck, 'scroll', updateCtrl, {passive:true});
    } else {
      host.replaceChildren();
      const split = mode === 'marquee2' ? [list.filter((_, i) => i % 2 === 0), list.filter((_, i) => i % 2 === 1)] : [list];
      rows = split.map((items, k) => {
        const row = document.createElement('div'), track = document.createElement('div');
        row.className = 'rv-row'; track.className = 'rv-track';
        track.innerHTML = `<div class="rv-set">${items.map((r, i) => cardHTML(r, i * 2 + k)).join('')}</div>`;
        row.append(track); host.append(row);
        const r = {row, track, dir:k % 2 ? 1 : -1, x:0, setW:0, speed:1, hold:false, push:0};
        rowEvents(r);
        return r;
      });
      fill();
      if (visible && !raf && !still) { last = 0; raf = requestAnimationFrame(loop); }
    }
    if (!marquee()) host.querySelectorAll('.rv-card').forEach(tilt);
    updateCtrl();
  }
  // marquee: repeat each row's cards until it is wide enough to loop without a gap
  function fill() {
    for (const r of rows) {
      const first = r.track.firstElementChild;
      r.track.replaceChildren(first);
      r.setW = first.getBoundingClientRect().width;
      const copies = still ? 1 : Math.max(2, Math.ceil(innerWidth * 2 / Math.max(1, r.setW)) + 1);
      for (let i = 1; i < copies; i++) { const c = first.cloneNode(true); c.setAttribute('aria-hidden', 'true'); r.track.append(c); }
      r.x = r.dir > 0 ? -r.setW : 0;
    }
  }
  // arrows and hint only where there is something to explore
  function updateCtrl() {
    let show = marquee(), atStart = false, atEnd = false;
    if (deck) {
      const over = deck.scrollWidth > deck.clientWidth + 2;
      deck.classList.toggle('scrolls', over); show = over;
      atStart = deck.scrollLeft < 4; atEnd = deck.scrollLeft > deck.scrollWidth - deck.clientWidth - 4;
    }
    ctrl.hidden = !show;
    $('rvPrev').disabled = atStart; $('rvNext').disabled = atEnd;
    $('rvHint').textContent = marquee() ? (touch ? 'SWIPE OR USE THE ARROWS TO EXPLORE' : 'DRAG OR USE THE ARROWS TO EXPLORE') : 'SWIPE OR USE THE ARROWS FOR MORE';
  }

  /* ---------- a few cards: gentle 3D tilt under the cursor ---------- */
  function tilt(card) {
    if (!G || still) return;
    on(card, 'pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      const b = card.getBoundingClientRect(), px = (e.clientX - b.left) / b.width - .5, py = (e.clientY - b.top) / b.height - .5;
      G.to(card, {rotateY:px * 9, rotateX:-py * 9, y:-6, transformPerspective:900, duration:.45, ease:'power2.out', overwrite:'auto'});
    });
    on(card, 'pointerleave', () => G.to(card, {rotateY:0, rotateX:0, y:0, duration:.7, ease:'elastic.out(1,.6)', overwrite:'auto'}));
  }
  // spotlight that follows the cursor across any card
  on(host, 'pointermove', e => {
    const c = e.target.closest('.rv-card'); if (!c) return;
    const b = c.getBoundingClientRect();
    c.style.setProperty('--mx', `${e.clientX - b.left}px`); c.style.setProperty('--my', `${e.clientY - b.top}px`);
  });

  /* ---------- many cards: hold a row still, drag or swipe it ---------- */
  function rowEvents(r) {
    on(r.row, 'pointerenter', e => { if (e.pointerType === 'mouse') r.hold = true; });
    on(r.row, 'pointerleave', () => { if (!drag) r.hold = false; });
    on(r.row, 'pointerdown', e => {
      r.hold = true;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = {r, id:e.pointerId, x0:e.clientX, y0:e.clientY, lx:e.clientX, lt:performance.now(), v:0, on:false};
    });
    // sideways moves explore; vertical swipes still scroll the page
    on(r.row, 'pointermove', e => {
      if (!(drag && drag.r === r && drag.id === e.pointerId)) return;
      const ax = Math.abs(e.clientX - drag.x0), ay = Math.abs(e.clientY - drag.y0);
      if (!drag.on && ax > 6 && ax > ay) { drag.on = true; try { r.row.setPointerCapture(e.pointerId); } catch {} r.row.classList.add('drag'); }
      if (drag.on) {
        const now = performance.now(), dx = e.clientX - drag.lx;
        r.x += dx; wrap(r); paint(r);
        drag.v = drag.v * .6 + dx / Math.max(1, now - drag.lt) * .4; // px per ms
        drag.lx = e.clientX; drag.lt = now;
        explored();
      }
    });
    const end = e => {
      if (drag && drag.r === r && drag.id === e.pointerId) {
        if (drag.on) { r.push += clamp(drag.v * 280, -900, 900); setTimeout(() => r.row.classList.remove('drag')); explored(); } // flick keeps it gliding
        drag = null;
      }
      if (e.pointerType !== 'mouse' || e.type === 'pointercancel') r.hold = false;
    };
    on(r.row, 'pointerup', end); on(r.row, 'pointercancel', end);
    on(r.row, 'click', e => { if (r.row.classList.contains('drag')) e.preventDefault(); }, {capture:true});
  }

  /* ---------- arrows ---------- */
  const step = () => { const c = host.querySelector('.rv-card'); return c ? c.getBoundingClientRect().width + gap() : 300; };
  function nudge(d) {
    if (deck) { deck.scrollBy({left:d * step(), behavior:still ? 'auto' : 'smooth'}); return; }
    if (still) { rows.forEach(r => r.row.scrollBy({left:d * step(), behavior:'smooth'})); return; }
    rows.forEach(r => { r.push -= d * step(); });
    explored();
    if (!raf && visible) { last = 0; raf = requestAnimationFrame(loop); }
  }
  on($('rvPrev'), 'click', () => nudge(-1));
  on($('rvNext'), 'click', () => nudge(1));
  on(sec, 'keydown', e => {
    if (e.target.closest('form') || mode === 'solo') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); nudge(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-1); }
  });

  /* ---------- many cards: drift + scroll boost + lean ---------- */
  // after someone explores by hand, the rows wait a moment before drifting again
  function explored() { exploreUntil = performance.now() + 3500; }
  function wrap(r) { if (!r.setW) return; while (r.x <= -r.setW) r.x += r.setW; while (r.x > 0) r.x -= r.setW; }
  function paint(r, lean = 0) { r.track.style.transform = `translate3d(${r.x.toFixed(2)}px,0,0) skewX(${lean.toFixed(2)}deg)`; }
  function loop(t) {
    raf = 0;
    if (!visible || signal.aborted || !marquee()) return;
    const BASE = innerWidth < 761 ? 26 : 38; // px per second
    const dt = Math.min(.05, last ? (t - last) / 1000 : 0); last = t;
    // scroll speed (px/s), smoothed: drives the boost and the lean
    const dy = scrollY - lastY; lastY = scrollY;
    vel += ((dt ? dy / dt : 0) - vel) * .12;
    const boost = clamp(Math.abs(vel) * .35, 0, 900), lean = clamp(-vel * .0028, -5, 5);
    for (const r of rows) {
      const busy = r.hold || t < exploreUntil;
      r.speed += ((busy ? 0 : 1) - r.speed) * .08;
      if (!(drag && drag.r === r && drag.on)) {
        r.x += r.dir * (BASE + boost) * r.speed * dt;
        const m = Math.abs(r.push) < .5 ? r.push : r.push * .12; // arrow / flick glide
        r.x += m; r.push -= m;
      }
      wrap(r); paint(r, lean * r.speed);
    }
    raf = requestAnimationFrame(loop);
  }
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !raf && !still && marquee()) { last = 0; lastY = scrollY; raf = requestAnimationFrame(loop); }
  }, {rootMargin:'100px 0px'});
  io.observe(sec);

  build();
  // a different screen width can call for a different layout
  let rt;
  const relayout = () => { if (signal.aborted) return; if (pickMode() !== mode) build(); else { if (marquee()) fill(); updateCtrl(); } };
  on(window, 'resize', () => { clearTimeout(rt); rt = setTimeout(relayout, 150); });
  document.fonts.ready.then(relayout);

  /* ---------- reveal ---------- */
  const tweens = [];
  const showScore = p => {
    $('rvNum').textContent = (avg * p).toFixed(1);
    $('rvFill').style.width = `${avg / 5 * 100 * p}%`;
  };
  if (fresh) {
    showScore(1);
    const card = host.querySelector('.rv-card');
    if (G && card && !still) tweens.push(G.from(card, {y:40, opacity:0, scale:.94, duration:1, delay:.2, ease:'power3.out', clearProps:'transform,opacity'}));
  } else if (G && ScrollTrigger && !still) {
    showScore(0);
    const st = {trigger:'#reviews', start:'top 75%', once:true}, cards = {trigger:'#rvRows', start:'top 85%', once:true};
    tweens.push(
      G.from('#reviews .rv-head .g-kick', {y:20, opacity:0, duration:.7, ease:'power3.out', scrollTrigger:st}),
      G.from('#reviews .rv-title .ln > span', {yPercent:110, duration:1.1, ease:'power4.out', stagger:.12, scrollTrigger:st}),
      G.from('#reviews .rv-score', {x:40, opacity:0, duration:.9, ease:'power3.out', scrollTrigger:st}),
      G.to({p:0}, {p:1, duration:1.8, ease:'power2.out', delay:.25, scrollTrigger:st, onUpdate() { showScore(this.targets()[0].p); }}),
      marquee()
        ? G.from('#reviews .rv-row', {y:60, opacity:0, duration:1.1, ease:'power3.out', stagger:.15, clearProps:'transform,opacity', scrollTrigger:cards})
        : G.from('#rvRows .rv-card', {y:70, opacity:0, rotateX:-14, transformPerspective:900, duration:1.1, ease:'power3.out',
            stagger:mode === 'solo' ? 0 : .12, scrollTrigger:cards}));
    if (mode === 'solo') tweens.push(G.from('#rvRows .rv-solo blockquote', {y:24, opacity:0, duration:1, delay:.35, ease:'power3.out', scrollTrigger:cards}));
  } else showScore(1);

  return {destroy() {
    io.disconnect(); cancelAnimationFrame(raf); clearTimeout(rt);
    // finish any reveal first, so a rebuild never starts from a half-faded headline
    tweens.forEach(t => { t.scrollTrigger && t.scrollTrigger.kill(); t.progress(1).kill(); });
    host.replaceChildren();
  }};
}

/* =====================================================================
   REVIEW FORM — a customer rates their day and writes a few words.
   Signed in with Google, it shows on the website straight away; the studio
   can still hide or delete it from the media manager.
   ===================================================================== */
const RATE_WORDS = ['', 'NOT FOR US', 'IT WAS OKAY', 'GOOD', 'LOVED IT', 'UNFORGETTABLE'];

// Google sign-in goes by redirect: the visitor slides, signs in on Google's own page and comes
// straight back here. (Popups get lost in in-app browsers like Instagram's or WhatsApp's.)
const G_KEY = 'vivah-review-google', G_STATE = 'vivah-review-state';
const ss = {get:k => { try { return sessionStorage.getItem(k); } catch { return null; } },
  set:(k, v) => { try { sessionStorage.setItem(k, v); } catch {} }, del:k => { try { sessionStorage.removeItem(k); } catch {} }};
// coming back from Google: the token is in the address after '#'. Take it and clean the address.
function takeGoogleReturn() {
  const h = location.hash;
  if (!/(^#|&)(access_token|error)=/.test(h)) return null;
  const q = new URLSearchParams(h.slice(1)), want = ss.get(G_STATE);
  ss.del(G_STATE);
  history.replaceState(null, '', location.pathname + location.search + '#reviews');
  if (!want || q.get('state') !== want) return {error:'state'};
  if (q.get('error')) return {error:q.get('error')};
  return {token:q.get('access_token'), exp:Date.now() + (Number(q.get('expires_in')) || 3600) * 1000};
}

function startReviewForm({G, signal, googleId, onPosted}) {
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  const panel = $('rvPanel'), f = $('rvForm'), rate = $('rvRate'), pick = $('rvPick'), word = $('rvRateT');
  const stars = [...pick.querySelectorAll('button')], glyphs = stars.map(b => b.querySelector('.s'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, A = G && !calm ? G : null;
  let rating = 0, shown = -1;

  // which stars are lit, how far they lift, and the word beside them
  function show(n, lift) {
    if (n === shown) return;              // only react when the number really changes — no flicker
    shown = n;
    stars.forEach((b, i) => { b.classList.toggle('on', i < n); b.setAttribute('aria-checked', String(i + 1 === rating)); });
    pick.style.setProperty('--glow', String(n / 5));
    const w = n ? RATE_WORDS[n] : 'TAP TO RATE';
    if (word.textContent !== w) {
      word.textContent = w;
      A && A.fromTo(word, {y:8, opacity:0}, {y:0, opacity:1, duration:.35, ease:'power3.out', overwrite:true});
    }
    if (A) glyphs.forEach((g, i) => A.to(g, {
      scale:i < n ? (lift ? 1.22 : 1.06) : 1, y:i < n && lift ? -4 : 0, rotate:0,
      duration:.32, ease:'back.out(2.2)', delay:lift ? i * .025 : 0, overwrite:'auto'}));
  }
  // the whole row is one target: the rating comes from where the pointer is along it
  const at = x => {
    const r = pick.getBoundingClientRect(), cell = r.width / 5, f = (x - r.left) / cell;
    const n = Math.min(5, Math.max(1, Math.ceil(f)));
    // a small dead zone on the line between two stars, so a resting hand doesn't flip them
    if (shown > 0 && Math.abs(n - shown) === 1 && Math.abs(f - Math.round(f)) * cell < 4) return shown;
    return n;
  };
  on(pick, 'pointermove', e => { if (e.pointerType === 'mouse') show(at(e.clientX), true); });
  on(pick, 'pointerleave', () => show(rating, false));

  // a little burst of gold from a star
  function burst(i, big) {
    if (!A) return;
    const pr = rate.getBoundingClientRect(), sr = stars[i].getBoundingClientRect();
    const cx = sr.left - pr.left + sr.width / 2, cy = sr.top - pr.top + sr.height / 2;
    const ring = document.createElement('i'); ring.className = 'rv-ring';
    ring.style.left = cx + 'px'; ring.style.top = cy + 'px'; rate.append(ring);
    A.fromTo(ring, {scale:.2, opacity:.9}, {scale:big ? 3.2 : 2.2, opacity:0, duration:.7, ease:'power2.out', onComplete:() => ring.remove()});
    const n = big ? 14 : 8;
    for (let k = 0; k < n; k++) {
      const p = document.createElement('i'); p.className = 'rv-spark' + (k % 3 ? '' : ' st');
      if (!(k % 3)) p.textContent = '★';
      p.style.left = cx + 'px'; p.style.top = cy + 'px'; rate.append(p);
      const ang = (k / n) * Math.PI * 2 + Math.random() * .5, dist = (big ? 46 : 30) + Math.random() * (big ? 34 : 18);
      A.fromTo(p, {x:0, y:0, scale:.4 + Math.random() * .5, opacity:1, rotate:0},
        {x:Math.cos(ang) * dist, y:Math.sin(ang) * dist - 6, scale:0, opacity:0, rotate:(Math.random() - .5) * 240,
         duration:.75 + Math.random() * .35, ease:'power3.out', onComplete:() => p.remove()});
    }
  }
  function choose(v) {
    rating = v; shown = -1; show(v, false);
    f.querySelector('.cp-err').textContent = '';
    if (!A) return;
    // the chosen stars jump in a wave, the picked one bursts; five stars fire them all
    A.fromTo(glyphs.slice(0, v), {scale:.55, rotate:-30, y:6}, {scale:1.06, rotate:0, y:0, duration:.6, ease:'back.out(3.2)', stagger:.06, overwrite:'auto'});
    if (v === 5) {
      glyphs.forEach((g, i) => setTimeout(() => burst(i, true), i * 70));
      A.fromTo(pick, {scale:1}, {scale:1.06, duration:.18, yoyo:true, repeat:1, ease:'power2.out', delay:.3});
    } else burst(v - 1, v >= 4);
  }
  stars.forEach((b, i) => on(b, 'click', () => choose(i + 1)));
  on(pick, 'keydown', e => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!d) return;
    e.preventDefault(); const n = Math.min(5, Math.max(1, (rating || 0) + d)); choose(n); stars[n - 1].focus();
  });
  const ta = f.querySelector('textarea');
  on(ta, 'input', () => { $('rvLeft').textContent = `${ta.value.length} / 600`; });

  /* ---------- Google sign-in, for the review form only ---------- */
  const gate = $('rvGate'), gerr = $('rvGErr');
  let cred = '';
  const steps = $('rvSteps');
  function step(n) { // 0 verify, 1 rate & write, 2 shared
    steps.style.setProperty('--s', n);
    [...steps.children].forEach((li, i) => { if (li.tagName === 'LI') { li.classList.toggle('on', i === n); li.classList.toggle('done', i < n); } });
  }
  function signedIn(token, p) {
    cred = token;
    const name = String(p.name || p.email || '').slice(0, 80);
    $('rvWhoN').textContent = name;
    const av = $('rvWhoAv');
    if (p.picture) { const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = p.picture; img.onerror = () => { av.textContent = initials(name || '?'); }; av.replaceChildren(img); }
    else av.textContent = initials(name || '?');
    const nm = f.elements.namedItem('name'); if (!nm.value && p.name) nm.value = String(p.name).slice(0, 80);
    gerr.textContent = ''; step(1);
    swap(gate, f, () => {
      if (A) A.fromTo(glyphs, {scale:0, rotate:-90}, {scale:1, rotate:0, duration:.6, ease:'back.out(2.5)', stagger:.07, delay:.15});
    });
  }
  function signOut(msg = '') {
    // "Not you?" forgets this sign-in, and the next slide lets them pick another account
    if (cred) { fetch('https://oauth2.googleapis.com/revoke?token=' + encodeURIComponent(cred), {method:'POST', mode:'no-cors'}).catch(() => {}); pickAccount = true; }
    cred = ''; ss.del(G_KEY);
    gerr.textContent = msg; step(0); resetSlide(false);
    swap(f, gate);
  }
  // one panel slides away, the other rises in
  function swap(from, to, then) {
    if (!A) { from.hidden = true; to.hidden = false; then && then(); return; }
    A.to(from, {y:-14, opacity:0, duration:.28, ease:'power2.in', onComplete() {
      from.hidden = true; A.set(from, {clearProps:'all'}); to.hidden = false;
      A.fromTo(to.children, {y:22, opacity:0}, {y:0, opacity:1, duration:.55, ease:'power3.out', stagger:.05, clearProps:'transform,opacity'});
      then && then();
    }});
  }
  on($('rvWhoX'), 'click', () => signOut());

  /* ---------- slide to verify ---------- */
  const wrap = $('rvGWrap'), knob = $('rvKnob'), label = $('rvSlideT'), IDLE = 'Slide to continue with Google';
  let x = 0, max = 0, drag = null, busy = false, pickAccount = false, glide = null;
  const measure = () => { const pad = parseFloat(getComputedStyle(knob).left) || 6; max = Math.max(0, wrap.clientWidth - knob.offsetWidth - pad * 2); };
  function setX(v) {
    x = clamp(v, 0, max);
    wrap.style.setProperty('--x', `${x}px`); wrap.style.setProperty('--p', max ? (x / max).toFixed(3) : 0);
    wrap.classList.toggle('idle', x < 1 && !busy);
  }
  function glideTo(to, d, ease, done) {
    glide && glide.kill();
    if (!A) { setX(to); done && done(); return; }
    glide = A.to({v:x}, {v:to, duration:d, ease, onUpdate() { setX(this.targets()[0].v); }, onComplete:done});
  }
  function resetSlide(spring = true) {
    busy = false; wrap.classList.remove('go', 'ok'); label.textContent = IDLE; measure();
    glideTo(0, spring ? .9 : .4, spring ? 'elastic.out(1,.5)' : 'power3.out');
  }
  // fully slid: off to Google's sign-in page, which sends them straight back here
  function open() {
    if (busy) return;
    if (!googleId) { resetSlide(); return; }
    // Google only signs people in on https:// pages (or localhost while developing)
    if (location.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) {
      gerr.textContent = 'Google sign-in needs the secure (https://) address of this site. Please open the site’s https link to write a review.';
      resetSlide(); return;
    }
    busy = true; gerr.textContent = ''; wrap.classList.add('go'); wrap.classList.remove('idle'); label.textContent = 'Opening Google…';
    measure(); glideTo(max, .3, 'power3.out');
    const state = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
    ss.set(G_STATE, state);
    const u = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    u.search = new URLSearchParams({client_id:googleId, redirect_uri:location.origin + '/', response_type:'token',
      scope:'openid email profile', state, include_granted_scopes:'true', ...(pickAccount ? {prompt:'select_account'} : {})});
    setTimeout(() => location.assign(u), A ? 380 : 0);
  }
  // back from Google with the browser's back button: reset the slider
  on(window, 'pageshow', e => { if (e.persisted) resetSlide(false); });
  on(knob, 'pointerdown', e => {
    if (busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); measure(); glide && glide.kill();
    drag = {dx:e.clientX - x, x0:e.clientX, moved:false, mouse:e.pointerType === 'mouse'};
    try { knob.setPointerCapture(e.pointerId); } catch {}
    wrap.classList.add('drag'); wrap.classList.remove('idle');
  });
  on(knob, 'pointermove', e => {
    if (!drag) return;
    if (Math.abs(e.clientX - drag.x0) > 3) drag.moved = true;
    setX(e.clientX - drag.dx);
    // reached the end: a mouse opens Google right away; on touch screens the browser only
    // allows the window when the finger lifts, so it says "release"
    if (x >= max * .985 && !busy) { drag = null; wrap.classList.remove('drag'); open(); } // reached the end: go
  });
  on(knob, 'pointerup', () => {
    if (!drag) return;
    const moved = drag.moved; drag = null; wrap.classList.remove('drag');
    if (x >= max * .8) open();                       // let go near the end: it finishes the slide
    else if (!moved) { glideTo(Math.min(46, max), .25, 'power2.out', () => resetSlide()); } // a tap: show it slides
    else resetSlide();                                 // not far enough: springs back
  });
  on(knob, 'pointercancel', () => { if (drag) { drag = null; wrap.classList.remove('drag'); resetSlide(); } });
  on(knob, 'keydown', e => { if (['Enter', ' ', 'ArrowRight'].includes(e.key)) { e.preventDefault(); open(); } });
  on(knob, 'click', e => e.preventDefault());
  on(window, 'resize', () => { measure(); setX(busy ? max : x); });

  async function welcome(token, exp) {
    let p = null;
    try {
      const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {headers:{Authorization:`Bearer ${token}`}});
      if (r.ok) p = await r.json();
    } catch {}
    if (signal.aborted) return;
    if (!p) { ss.del(G_KEY); gerr.textContent = 'Google sign-in didn’t finish — please slide again.'; return; }
    ss.set(G_KEY, JSON.stringify({token, exp}));
    busy = true; measure(); setX(max); wrap.classList.add('ok'); label.textContent = 'Verified';
    setTimeout(() => signedIn(token, p), A ? 650 : 0);
  }
  // Google sign-in isn't set up: no half-working form — the "share your story" part stays out of sight
  if (!googleId) { const box = panel.closest('.rv-write'); if (box) box.style.display = 'none'; }
  else {
    const back = takeGoogleReturn();
    // right back to the review form (again a moment later, once the photos above have their height)
    if (back) { requestAnimationFrame(() => panel.scrollIntoView({block:'center'})); setTimeout(() => panel.scrollIntoView({block:'center', behavior:'smooth'}), 900); }
    if (back && back.token) welcome(back.token, back.exp);
    else if (back) gerr.textContent = back.error === 'access_denied' ? 'Google sign-in was cancelled — slide again whenever you’re ready.' : 'Google sign-in didn’t finish — please slide again.';
    else {
      // still signed in from earlier in this visit
      try { const k = JSON.parse(ss.get(G_KEY) || 'null'); if (k && k.exp > Date.now() + 60e3) welcome(k.token, k.exp); else ss.del(G_KEY); } catch {}
    }
  }

  const err = msg => { const el = f.querySelector('.cp-err'); el.textContent = msg; G && G.fromTo(el, {x:-8}, {x:0, duration:.5, ease:'elastic.out(1,.3)'}); };
  on(f, 'submit', async e => {
    e.preventDefault();
    const v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    if (!rating) { err('Please choose how many stars.'); G && G.fromTo(glyphs, {y:0}, {y:-7, duration:.18, yoyo:true, repeat:1, stagger:.05, ease:'power2.out'}); return; }
    if (!v.name) { f.querySelector('.cp-err').textContent = ''; f.reportValidity(); return; }
    if (v.text.length < 10) { err('Please write a few words about your day.'); return; }
    if (!cred) { signOut('Please sign in with Google first.'); return; }
    const btn = f.querySelector('.cp-send'); btn.disabled = true; btn.textContent = 'SENDING…';
    let sent;
    try { sent = await api('/reviews', {method:'POST', body:{name:v.name, event:v.event, text:v.text, rating, website:v.website, accessToken:cred}}); }
    catch (x) {
      btn.disabled = false; btn.innerHTML = 'TRY AGAIN &nbsp;→';
      // the sign-in ran out (Google's tokens last an hour): sign in again, the review stays filled in
      if (x.status === 401) { btn.innerHTML = 'SEND YOUR REVIEW &nbsp;→'; signOut(x.message); return; }
      err(x.status && x.status !== 500 ? x.message : 'Could not send — please try again.'); return;
    }
    step(2); gate.remove(); f.remove();
    panel.insertAdjacentHTML('beforeend', `<div class="cp-ok"><svg viewBox="0 0 54 54" aria-hidden="true"><circle cx="27" cy="27" r="25"/><path d="M16 28l7.5 7.5L39 20"/></svg>
      <span class="tag rv-tag">${'★'.repeat(rating)} REVIEW SENT</span>
      <h3 class="cp-date">Thank you,<br>${esc(v.name.split(' ')[0])}.</h3>
      <p class="cp-txt">Your words mean the world to us. Your review is now live on this page.</p></div>`);
    // put the new card on the page, then glide up to it
    if (sent && sent.review && onPosted) {
      onPosted(sent.review);
      setTimeout(() => { if (!signal.aborted) $('rvRows').scrollIntoView({behavior:'smooth', block:'center'}); }, 1600);
    }
    if (G) {
      const paths = panel.querySelectorAll('.cp-ok circle, .cp-ok path');
      paths.forEach(el => { const L = el.getTotalLength(); el.style.strokeDasharray = L; el.style.strokeDashoffset = L; });
      G.timeline().to(paths, {strokeDashoffset:0, duration:.7, ease:'power2.inOut', stagger:.25})
        .from(panel.querySelectorAll('.cp-ok > :not(svg)'), {y:16, opacity:0, duration:.5, stagger:.06, ease:'power3.out'}, '-=.5');
    }
  });

  const tweens = [];
  if (G && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const st = {trigger:'.rv-write', start:'top 80%', once:true};
    tweens.push(
      G.from('.rv-write-head > *', {y:36, opacity:0, duration:.9, ease:'power3.out', stagger:.1, scrollTrigger:st}),
      G.from('.rv-panel', {y:50, opacity:0, duration:1, ease:'power3.out', scrollTrigger:st}),
      G.from('#rvSteps', {opacity:0, y:12, duration:.7, ease:'power3.out', delay:.25, scrollTrigger:st}),
      G.from('#rvSteps .rv-steps-bar', {scaleX:0, transformOrigin:'0 50%', duration:1, ease:'power3.inOut', delay:.5, clearProps:'transform', scrollTrigger:st}),
      G.from('#rvGate > :not(.rv-trust)', {y:24, opacity:0, duration:.7, ease:'power3.out', stagger:.08, delay:.35, scrollTrigger:st}),
      G.from('#rvGate .rv-trust li', {y:10, opacity:0, duration:.6, ease:'power3.out', stagger:.12, delay:.9, scrollTrigger:st}));
  }
  return {destroy() {
    tweens.forEach(t => { t.scrollTrigger && t.scrollTrigger.kill(); t.kill(); });
  }};
}
