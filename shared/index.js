/* =====================================================================
   VIVAH shared helpers — used by the Express API (server/) and the
   Next.js website + media manager (client/). Same rules as the original
   single-page version: media types, the homepage showcase and the booking calendar.
   ===================================================================== */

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


/* ---------- customer reviews ----------
   Only real reviews: written by clients on the website or added by the studio in the media manager. */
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
  ...(thumbOf(it) ? {thumb:thumbOf(it)} : {}), ...(it.lqip ? {lqip:it.lqip} : {}), ...(it.w && it.h ? {w:it.w, h:it.h} : {}),
  ...(it.frame ? {frame:it.frame} : {})});
/* how a photo sits in its homepage card (set by him in the media manager; the gallery always
   shows the original). fit:true = the whole picture with a blurred copy around it; otherwise it
   fills the card, zoomed in by z (1–4) around the point x,y (0–1 across and down the picture).
   null = not set: the automatic rule (wide pictures fill the card from the middle,
   portrait and square ones are shown whole). */
export const FRAME_ZOOM = 4;
export function cleanFrame(f) {
  if (!f || typeof f !== 'object') return null;
  const n = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000 : d; };
  return f.fit ? {fit:true} : {fit:false, x:n(f.x, 0, 1, .5), y:n(f.y, 0, 1, .5), z:n(f.z, 1, FRAME_ZOOM, 1)};
}
// the API can't be reached: the page still shows, just without works
export const siteFallback = () => ({hero:[], gallery:[], reviews:[]});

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
// clean up a stored calendar (older single-label days become full-day slots)
export function normalizeCalendar(c) {
  const booked = {};
  for (const [k, v] of Object.entries((c && c.booked) || {})) { const s = slotsOf(v); if (s.length) booked[k] = s; }
  return {v:2, booked, leave:(c && c.leave) || {}};
}

/* ---------- contact details & YouTube films ----------
   Filled in by the admin (Contact tab) and shown on the website: footer, contact
   section and the photographer's section. Anything left empty is simply not shown. */
export const MAX_VIDEOS = 12;
// the 11-character id from any YouTube video address (watch, youtu.be, shorts, live, embed)
export function youtubeId(url) {
  const s = String(url || '').trim();
  const m = s.match(/^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|live\/|embed\/|v\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#/].*)?$/);
  return m ? m[1] : '';
}
const isYouTube = u => /^https:\/\/(?:www\.|m\.)?youtube\.com\/[^\s<>"']{1,200}$/.test(u);
export function cleanProfile(p) {
  p = p && typeof p === 'object' ? p : {};
  const s = (v, max) => String(v ?? '').trim().slice(0, max);
  const digits = v => s(v, 40).replace(/\D/g, '');
  const phone = s(p.phone, 30), ph = digits(phone);
  let wa = digits(p.whatsapp); if (wa.length === 10) wa = '91' + wa; // an Indian mobile number without the country code
  let yt = s(p.youtube, 200); if (yt && !/^https?:\/\//i.test(yt)) yt = 'https://' + yt.replace(/^\/+/, '');
  yt = yt.replace(/^http:/i, 'https:');
  const ig = s(p.instagram, 120).replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/^@/, '').replace(/[/?#].*$/, '');
  const email = s(p.email, 120);
  const seen = new Set();
  const videos = (Array.isArray(p.videos) ? p.videos : []).map(v => ({id:youtubeId(v && (v.url || v.id && 'https://youtu.be/' + v.id)), title:s(v && v.title, 100)}))
    .filter(v => v.id && !seen.has(v.id) && seen.add(v.id)).slice(0, MAX_VIDEOS);
  return {
    phone: ph.length >= 7 && ph.length <= 15 && /^[+\d][\d\s()-]*$/.test(phone) ? phone : '',
    whatsapp: wa.length >= 8 && wa.length <= 15 ? wa : '',
    email: /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']{2,}$/.test(email) ? email : '',
    city: s(p.city, 60),
    instagram: /^[A-Za-z0-9._]{1,30}$/.test(ig) ? ig : '',
    youtube: isYouTube(yt) ? yt : '',
    videos,
  };
}
export const youtubeWatch = id => `https://www.youtube.com/watch?v=${id}`;
export const youtubeThumb = id => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
