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

// a photo or film element for the gallery and the lightbox
export function mediaEl(item, inLightbox) {
  let el;
  if (kindOf(item) === 'video') {
    el = document.createElement('video');
    // gallery clips download nothing until they come near the screen (playIO starts them)
    Object.assign(el, {muted:true, loop:true, playsInline:true, preload:inLightbox ? 'auto' : 'none', src:item.src});
    el.setAttribute('playsinline', '');
    if (inLightbox) { el.autoplay = true; el.controls = true; }
  } else {
    el = document.createElement('img');
    el.src = item.src; el.alt = item.title || ''; el.decoding = 'async';
    if (!inLightbox) el.loading = 'lazy';
  }
  return el;
}
