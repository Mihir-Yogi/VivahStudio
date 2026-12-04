export const $ = id => document.getElementById(id);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = t => t * t * (3 - 2 * t);
export const out = t => 1 - (1 - t) ** 3;
export const span = (p, a, b) => clamp((p - a) / (b - a));
export const kindOf = item => {
  if (item.type) return item.type;
  const ext = item.src.split(/[?#]/)[0].split('.').pop().toLowerCase();
  return ['mp4', 'webm', 'mov', 'm4v', 'ogv'].includes(ext) ? 'video' : ext === 'gif' ? 'gif' : 'image';
};
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));

/* ---------- loading in steps ----------
   1. a tiny blurred picture (inside the page data, so it shows instantly)
   2. a small preview (800px — a film's poster frame), fetched only near the screen
   3. full quality, a couple of files at a time, in the order they come into view */
const hiQ = [];
let hiBusy = 0;
function pump() {
  while (hiBusy < 2 && hiQ.length) { hiBusy++; hiQ.shift()().finally(() => { hiBusy--; pump(); }); }
}
export const loadHi = job => { hiQ.push(job); pump(); };
export const preload = src => new Promise(ok => {
  const i = new Image(); i.decoding = 'async';
  i.onload = () => (i.decode ? i.decode().catch(() => {}) : Promise.resolve()).then(() => ok(true));
  i.onerror = () => ok(false); i.src = src;
});

// a gallery tile: blurred placeholder → preview → full quality. wake() is called when it nears the screen.
export function progressive(item) {
  const box = document.createElement('div'), kind = kindOf(item);
  box.className = 'g-media';
  if (item.w && item.h) { box.style.aspectRatio = `${item.w} / ${item.h}`; box.classList.add('sized'); }
  if (item.lqip) { box.style.setProperty('--lq', `url("${item.lqip}")`); box.classList.add('lq'); }
  let el, woke = false;
  if (kind === 'video') {
    el = document.createElement('video');
    // nothing is downloaded until the tile comes near the screen; the poster shows meanwhile
    Object.assign(el, {muted:true, loop:true, playsInline:true, preload:'none'});
    el.setAttribute('playsinline', '');
    if (item.thumb) el.poster = item.thumb;
    const shown = () => box.classList.add('ready');
    if (item.thumb) preload(item.thumb).then(shown); else el.addEventListener('loadeddata', shown, {once:true});
  } else {
    el = document.createElement('img');
    el.alt = item.title || ''; el.decoding = 'async'; el.loading = 'lazy';
    el.addEventListener('load', () => box.classList.add('ready'), {once:true});
    el.src = item.thumb || item.src;
  }
  box.append(el);
  return {el:box, media:el, wake() {
    if (woke) return; woke = true;
    if (kind === 'video') { if (!el.src) el.src = item.src; return; }
    if (!item.thumb || item.thumb === item.src) return;
    // full quality waits for its turn, then swaps in without a flash (it's already decoded)
    const go = () => loadHi(() => preload(item.src).then(ok => { if (ok) { el.src = item.src; box.classList.add('hq'); } }));
    if (el.complete) go(); else el.addEventListener('load', go, {once:true});
  }};
}

// a photo or film for the lightbox: the preview at once, full quality as soon as it arrives
export function mediaEl(item, inLightbox) {
  let el;
  if (kindOf(item) === 'video') {
    el = document.createElement('video');
    Object.assign(el, {muted:true, loop:true, playsInline:true, preload:inLightbox ? 'auto' : 'none', src:item.src});
    el.setAttribute('playsinline', '');
    if (item.thumb) el.poster = item.thumb;
    if (inLightbox) { el.autoplay = true; el.controls = true; }
  } else {
    el = document.createElement('img');
    el.alt = item.title || ''; el.decoding = 'async';
    if (!inLightbox) el.loading = 'lazy';
    if (item.thumb && item.thumb !== item.src) {
      el.src = item.thumb;
      preload(item.src).then(ok => { if (ok) el.src = item.src; });
    } else el.src = item.src;
  }
  return el;
}
