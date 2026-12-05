/* =====================================================================
   VIVAH shared helpers — used by the Express API (server/) and the
   Next.js website + media manager (client/). Same rules as the original
   single-page version: sample media, media types, and the booking calendar.
   ===================================================================== */

export const R2 = 'https://pub-86dc5b5484314368ac5436a674b0d919.r2.dev/';
export const SLOTS = 8, GRID_SLOTS = 6;
// the gallery always shows the newest upload first; older ones sink to the bottom
export const byNewest = (a, b) => (b.added || 0) - (a.added || 0) || (a.order || 0) - (b.order || 0);
// the homepage showcase never runs empty: a spot the studio hasn't chosen shows the next
// photo or film from the gallery (then anything in the library), repeating if there are
// only a few, so the opening animation always has its full set of cards
export function fillShowcase(featured, media) {
  const ids = new Set(media.map(m => m.id)), chosen = Array.from({length:SLOTS}, (_, i) => ids.has(featured[i]) ? featured[i] : null);
  const sorted = [...media].sort(byNewest);
  const pool = [...sorted.filter(m => m.inGallery), ...sorted.filter(m => !m.inGallery)].map(m => m.id);
  if (!pool.length) return chosen.map(id => ({id, auto:false}));
  const spare = pool.filter(id => !chosen.includes(id));
  let k = 0;
  return chosen.map(id => id ? {id, auto:false} : {id:spare.length ? spare[k++ % spare.length] : pool[k++ % pool.length], auto:true});
}
export const CATEGORIES = ['Weddings', 'Pre-Wedding', 'Baby Shower', 'Films', 'Portraits', 'Events'];
export const EVENTS = ['Wedding', 'Pre-wedding shoot', 'Engagement', 'Reception', 'Baby shower', 'Other celebration'];

export const SAMPLES = [
  ['Sample 01', 'Weddings',    'designs/roadster-3d-car-landing.mp4'],
  ['Sample 02', 'Pre-Wedding', 'aaaf/living-portrait-hero.mp4'],
  ['Sample 03', 'Films',       'aaaf/oraciteslArea.mp4'],
  ['Sample 04', 'Baby Shower', 'aaaf/medusa-jellyfish-hero.mp4'],
  ['Sample 05', 'Weddings',    'designs/ink-reveal-hover.mp4'],
  ['Sample 06', 'Films',       'designs/space-voyage-video.mp4'],
  ['Sample 07', 'Pre-Wedding', 'designs/helion-dispatch-landing.mp4'],
  ['Sample 08', 'Baby Shower', 'designs/honey-bee-melli-landing.mp4'],
].map(([title, category, path], i) => ({id:'sample-' + (i + 1), title, category, type:'video', url:R2 + path, inGallery:true, order:i}));

/* ---------- customer reviews ----------
   Only real reviews: written by clients on the website (approved by the studio)
   or added by the studio in the media manager. There are no demo reviews. */
// the email of a Google-verified reviewer never leaves the server; only the fact it was verified
export const publicReview = r => ({id:r.id, name:r.name, event:r.event, rating:r.rating, text:r.text, verified:!!r.google});

/* ---------- media types ---------- */
export const EXT = {jpg:'image', jpeg:'image', png:'image', webp:'image', avif:'image', gif:'gif', mp4:'video', webm:'video', mov:'video', m4v:'video', ogv:'video'};
export const extOf = name => (String(name).split(/[?#]/)[0].split('.').pop() || '').toLowerCase();
// works from the MIME type, or from the file name when the type is missing
export function typeOf(file) {
  const t = (file.type || file.mimetype || '').toLowerCase();
  if (t === 'image/gif') return 'gif';
  if (t.startsWith('video/')) return 'video';
  if (t.startsWith('image/') && !/hei[cf]/.test(t)) return 'image';
  return EXT[extOf(file.name || file.originalname || '')] || null;
}
// what the website needs to show a media item
export const srcOf = it => it.url || (it.file ? '/uploads/' + it.file : '');
export const thumbOf = it => it.thumbUrl || (it.thumbFile ? '/uploads/' + it.thumbFile : '');
// what the website gets: the full file, plus (when made) a small preview, a tiny blurred
// placeholder shown instantly, and the size so the space is kept before anything loads
export const view = it => ({id:it.id, title:it.title, category:it.category, type:it.type, src:srcOf(it),
  ...(thumbOf(it) ? {thumb:thumbOf(it)} : {}), ...(it.lqip ? {lqip:it.lqip} : {}), ...(it.w && it.h ? {w:it.w, h:it.h} : {})});
export const siteFallback = () => ({hero:SAMPLES.map(view), gallery:SAMPLES.map(view), reviews:[]});

/* ---------- booking calendar ----------
   calendar: {v:2, booked:{'YYYY-MM-DD': [slot, ...]}, leave:{'YYYY-MM-DD': label}}
     slot = {label, full:true}                    — the whole day
          | {label, from:'HH:MM', to:'HH:MM'}     — part of the day (half day)
   requests: [{id, date, name, phone, event, note, status:'pending'|'approved'|'declined', created, cover?, from?, to?}]
     the customer doesn't choose full/half day — the studio calls them and sets it when approving */
export const DAY = {from:'07:00', to:'23:00'};          // studio hours that a "full day" covers
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const mins = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + (m || 0); };
export const hhmm = n => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
export const t12 = t => { const n = mins(t), h = Math.floor(n / 60) % 24, m = n % 60; return `${h % 12 || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
export const slotsOf = v => !v ? [] : typeof v === 'string' ? [{label:v, full:true}] : Array.isArray(v) ? v : [v];
export const slotText = x => x.full ? `Full day (${t12(DAY.from)} – ${t12(DAY.to)})` : `${t12(x.from)} – ${t12(x.to)}`;
// does from–to overlap anything already booked on that day?
export const clashes = (v, from, to) => slotsOf(v).some(x => x.full || (mins(from) < mins(x.to) && mins(x.from) < mins(to)));
// free stretches of at least an hour left inside studio hours (optionally not before `after`)
export function freeWindows(v, after) {
  const s = slotsOf(v); if (s.some(x => x.full)) return [];
  const busy = s.map(x => [mins(x.from), mins(x.to)]).sort((a, b) => a[0] - b[0]);
  const out = []; let cur = Math.max(mins(DAY.from), after ? mins(after) : 0);
  for (const [a, b] of busy) { if (a - cur >= 60) out.push([cur, a]); cur = Math.max(cur, b); }
  if (mins(DAY.to) - cur >= 60) out.push([cur, mins(DAY.to)]);
  return out.map(([a, b]) => ({from:hhmm(a), to:hhmm(b)}));
}
export function samplePartials() {
  const t = new Date(), at = (mo, d) => iso(new Date(t.getFullYear(), t.getMonth() + mo, d)), out = {};
  [[0, 11, 'Haldi — Joshi', '08:00', '13:00'], [0, 18, 'Maternity shoot', '16:00', '20:00'],
   [1, 12, 'Birthday — Sen', '10:00', '14:00'], [1, 21, 'Mehendi — Bose', '15:00', '21:00']]
    .forEach(([mo, d, label, from, to]) => out[at(mo, d)] = [{label, from, to}]);
  return out;
}
export function sampleCalendar() {
  const t = new Date(), at = (mo, d) => iso(new Date(t.getFullYear(), t.getMonth() + mo, d)), booked = samplePartials(), leave = {};
  [[0, 6, 'Sharma wedding'], [0, 13, 'Mehta reception'], [0, 14, 'Mehta wedding'], [0, 20, 'Baby shower — Kapoor'],
   [0, 27, 'Pre-wedding shoot'], [1, 3, 'Iyer wedding'], [1, 10, 'Engagement — Rao'], [1, 17, 'Gupta wedding'],
   [1, 18, 'Gupta reception'], [1, 24, 'Baby shower — Das'], [2, 7, 'Verma wedding'], [2, 14, 'Pre-wedding shoot']]
    .forEach(([mo, d, label]) => booked[at(mo, d)] = [{label, full:true}]);
  [[0, 24, 'Studio holiday'], [0, 25, 'Studio holiday'], [1, 1, 'Studio holiday'], [2, 21, 'Team leave']]
    .forEach(([mo, d, n]) => leave[at(mo, d)] = n);
  return {v:2, booked, leave};
}
// clean up a stored calendar (older single-label days become full-day slots)
export function normalizeCalendar(c) {
  const booked = {};
  for (const [k, v] of Object.entries((c && c.booked) || {})) { const s = slotsOf(v); if (s.length) booked[k] = s; }
  const cal = {v:2, booked, leave:(c && c.leave) || {}};
  if (c && c.v !== 2) // data from before half days existed: add the half-day samples once
    for (const [k, s] of Object.entries(samplePartials())) if (!booked[k] && !cal.leave[k]) booked[k] = s;
  return cal;
}
