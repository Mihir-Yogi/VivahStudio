/* =====================================================================
   QUICK PREVIEWS — made in the browser while the studio uploads, so the
   website can show something instantly and load full quality step by step:
     lqip  — a tiny ~32px picture, kept inline (≈1 KB), shown blurred at once
     thumb — an 800px WebP (a film's poster frame), loads fast on any phone
             (JPEG on the few browsers that can't make WebP)
   Works from a File being uploaded, or from an existing item's address.
   ===================================================================== */
import {api, adminHeaders} from '../api';

const THUMB = 800, TINY = 32;

function canvasOf(src, sw, sh, max) {
  const s = Math.min(1, max / Math.max(sw, sh)), cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.round(sw * s)); cv.height = Math.max(1, Math.round(sh * s));
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, cv.width, cv.height);
  return cv;
}
const encode = (cv, type, q) => new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('preview failed')), type, q));
// WebP is about a third smaller than JPEG; a browser that can't write it hands back PNG, so fall back to JPEG
async function toBlob(cv, q) {
  const w = await encode(cv, 'image/webp', q).catch(() => null);
  return w && w.type === 'image/webp' ? w : encode(cv, 'image/jpeg', q - .04); // (iPhone Safari can't make WebP)
}
function tinyURL(cv) {
  const w = cv.toDataURL('image/webp', .5);
  return w.startsWith('data:image/webp') ? w : cv.toDataURL('image/jpeg', .55);
}

// a still frame from a film, a little way in (the very first frame is often black)
function videoFrame(src) {
  return new Promise((ok, no) => {
    const v = document.createElement('video'), done = (fn, x) => { clearTimeout(t); fn(x); };
    const t = setTimeout(() => done(no, new Error('video preview timed out')), 25000);
    Object.assign(v, {muted:true, playsInline:true, preload:'auto', crossOrigin:'anonymous'});
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, (v.duration || 2) * .1); };
    v.onseeked = () => done(ok, v);
    v.onerror = () => done(no, new Error('video could not be read'));
    v.src = src;
  });
}

async function imageOf(source) {
  const blob = source instanceof Blob ? source : await (await fetch(source, {mode:'cors'})).blob();
  return createImageBitmap(blob); // for a GIF: its first frame
}

export async function makePreview(source, type) {
  let el, w, h, url = null;
  if (type === 'video') {
    if (source instanceof Blob) url = URL.createObjectURL(source);
    try { el = await videoFrame(url || source); } finally { if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); }
    w = el.videoWidth; h = el.videoHeight;
  } else {
    el = await imageOf(source); w = el.width; h = el.height;
  }
  if (!w || !h) throw new Error('empty preview');
  const thumb = await toBlob(canvasOf(el, w, h, THUMB), .74); // looks the same on screen, about a third lighter than .8
  const lqip = tinyURL(canvasOf(el, w, h, TINY));
  if (el.close) el.close();
  return {thumb, lqip, w, h};
}

// store the preview next to the item (Vercel Blob on the live site, the server's disk locally)
export async function savePreview(id, p, uploadsTo) {
  if (uploadsTo === 'blob') {
    const {upload} = await import('@vercel/blob/client');
    const ext = p.thumb.type === 'image/webp' ? 'webp' : 'jpg';
    const b = await upload(`media/thumb-${Date.now().toString(36)}.${ext}`, p.thumb, {access:'public',
      handleUploadUrl:'/api/admin/blob-upload', headers:adminHeaders(), contentType:p.thumb.type});
    return (await api(`/admin/media/${encodeURIComponent(id)}/preview`, {method:'PUT', admin:true,
      body:{lqip:p.lqip, w:p.w, h:p.h, thumbUrl:b.url}})).item;
  }
  const form = new FormData();
  form.append('lqip', p.lqip); form.append('w', p.w); form.append('h', p.h);
  form.append('thumb', p.thumb, p.thumb.type === 'image/webp' ? 'thumb.webp' : 'thumb.jpg');
  return (await api(`/admin/media/${encodeURIComponent(id)}/preview`, {method:'PUT', admin:true, form})).item;
}
