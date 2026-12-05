/* =====================================================================
   GALLERY — filters, a first page of works, LOAD MORE, and CLOSE GALLERY
   once everything is open. Ported 1:1 from the original page.
   ===================================================================== */
import {$, progressive} from './util';

const PAGE = 8; // gallery items shown at first, and added by each "Load more"

export function startGallery({items:ALL, openLB, gsap, signal}) {
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  let filter = 'All', shown = PAGE, list = ALL;
  const cats = ['All', ...new Set(ALL.map(x => x.category).filter(Boolean))];
  const grid$ = $('ggrid');
  // nothing on the website yet: the gallery and the links to it stay out of sight until the first upload
  const none = !ALL.length;
  $('gallery').style.display = none ? 'none' : '';
  document.querySelectorAll('a[href="#gallery"], a[href="/#gallery"]').forEach(a => { a.style.display = none ? 'none' : ''; });
  // near the screen: start loading the next quality step; films play only while in view
  const playIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting && e.target._wake) e.target._wake();
    const v = e.target.querySelector('video'); if (!v) return;
    e.isIntersecting ? v.play().catch(() => {}) : v.pause();
  }), {rootMargin:'300px 0px'});
  const revealIO = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); }
  }), {rootMargin:'0px 0px -40px'});

  function drawFilters() {
    $('filters').innerHTML = '';
    for (const c of cats) {
      const b = document.createElement('button');
      b.className = 'pill' + (c === filter ? ' on' : ''); b.textContent = c.toUpperCase();
      b.onclick = () => { filter = c; shown = PAGE; drawFilters(); drawGallery(); };
      $('filters').appendChild(b);
    }
  }
  function itemEl(item, i) {
    const fig = document.createElement('figure');
    fig.className = 'g-item';
    const m = progressive(item);
    fig.appendChild(m.el); fig._wake = m.wake;
    const cap = document.createElement('figcaption');
    cap.innerHTML = `<span></span><em></em>`;
    cap.firstChild.textContent = item.title || ''; cap.lastChild.textContent = (item.category || '').toUpperCase();
    fig.appendChild(cap);
    fig.onclick = () => openLB(i, list);
    playIO.observe(fig); revealIO.observe(fig);
    return fig;
  }
  // only `shown` items are ever in the page; Load more adds the next few,
  // Close gallery folds it back to the first few once everything is open
  function galleryFoot() {
    const all = shown >= list.length;
    $('more').hidden = all;
    $('gclose').hidden = !all || list.length <= PAGE;
    $('gshown').textContent = list.length ? `SHOWING ${String(Math.min(shown, list.length)).padStart(2, '0')} OF ${String(list.length).padStart(2, '0')}` : '';
    $('gcount').textContent = `/ ${String(list.length).padStart(2, '0')} WORKS`;
  }
  // masonry with real column boxes, filled left to right. (CSS `columns` would be
  // simpler, but iPhone Safari draws videos and animated cards inside CSS columns in
  // the wrong place — ghost boxes spill down the page.)
  let els = [], cols = [];
  const colCount = () => {
    const w = grid$.clientWidth, small = innerWidth <= 760, min = small ? 140 : 280, gap = small ? 8 : 14;
    return Math.max(1, Math.min(small ? 2 : 3, Math.floor((w + gap) / (min + gap))));
  };
  function layout() {
    cols = Array.from({length:colCount()}, () => { const c = document.createElement('div'); c.className = 'g-col'; return c; });
    els.forEach((el, i) => cols[i % cols.length].append(el));
    grid$.replaceChildren(...cols);
  }
  on(window, 'resize', () => { if (colCount() !== cols.length) layout(); });
  function drawGallery() {
    list = filter === 'All' ? ALL : ALL.filter(x => x.category === filter);
    els.forEach(n => playIO.unobserve(n));
    els = list.slice(0, shown).map(itemEl);
    layout();
    galleryFoot();
  }
  on($('more'), 'click', () => {
    const from = els.length;
    shown = Math.min(list.length, shown + PAGE);
    const add = list.slice(from, shown).map((item, k) => itemEl(item, from + k));
    add.forEach((el, k) => cols[(from + k) % cols.length].append(el));
    els.push(...add);
    add.forEach(n => n.classList.add('in'));
    if (gsap) gsap.from(add, {y:50, opacity:0, duration:.8, ease:'power3.out', stagger:.06, clearProps:'transform,opacity'});
    galleryFoot();
  });
  on($('gclose'), 'click', () => {
    const extra = els.slice(PAGE);
    const done = () => {
      extra.forEach(n => { playIO.unobserve(n); n.remove(); });
      els = els.slice(0, PAGE);
      shown = PAGE; galleryFoot();
    };
    $('gallery').scrollIntoView({behavior:'smooth'});
    if (gsap) gsap.to(extra, {opacity:0, y:30, duration:.35, ease:'power2.in', stagger:{amount:.2, from:'end'}, onComplete:done});
    else done();
  });
  drawFilters(); drawGallery();

  return {destroy() { playIO.disconnect(); revealIO.disconnect(); grid$.replaceChildren(); }};
}
