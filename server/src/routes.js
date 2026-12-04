import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {OAuth2Client} from 'google-auth-library';
import {del as blobDel} from '@vercel/blob';
import {handleUpload} from '@vercel/blob/client';
import {SAMPLES, SLOTS, CATEGORIES, EVENTS, typeOf, extOf, view, srcOf, thumbOf, iso, mins, slotsOf, DAY,
  sampleCalendar, normalizeCalendar, publicReview} from '@vivah/shared';
import {broadcast, eventsHandler} from './events.js';

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/, HM_RE = /^\d{2}:\d{2}$/;
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const newId = () => crypto.randomUUID();
const changed = (req, scope = 'media') => broadcast(req.get('x-client-id'), scope);
// async route errors go to the error handler (Express 5 does this itself; kept explicit for clarity)
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, error, code = 400) => res.status(code).json({error});

export function createApi({store, uploadsDir, adminKey, maxUploadMb, googleClientId = '', blob = false, live = true, keyRequired = false}) {
  // reviews can only be written from a signed-in Google account (the rest of the site needs no sign-in)
  const google = googleClientId ? new OAuth2Client(googleClientId) : null;
  // the website sends the access token from Google's sign-in window; Google tells us whose it is
  // and which site it was made for — a token made for any other app is refused
  async function googleUser(accessToken) {
    if (!google || typeof accessToken !== 'string' || accessToken.length > 4096) return null;
    try {
      const t = await google.getTokenInfo(accessToken);
      if (t.aud !== googleClientId && t.azp !== googleClientId) return null;
      return t.sub && t.email && String(t.email_verified) === 'true' ? {sub:t.sub, email:t.email} : null;
    } catch { return null; } // forged, expired or revoked
  }
  const api = express.Router();

  /* ---------- data helpers ---------- */
  async function seed(force = false) {
    if (!force && await store.getMeta('seeded')) return;
    if (force) {
      const urls = (await store.listMedia()).flatMap(m => [m.blob ? m.url : '', m.thumbUrl || '']).filter(Boolean);
      await store.clearAll();
      if (urls.length) await blobDel(urls).catch(e => console.error('blob delete', e));
      if (!blob) for (const f of await fs.readdir(uploadsDir).catch(() => [])) if (f !== '.gitkeep') await fs.rm(path.join(uploadsDir, f), {force:true});
    }
    for (const it of SAMPLES) await store.insertMedia({...it, added:Date.now()});
    await store.setMeta('featured', SAMPLES.map(x => x.id));
    await store.setMeta('seeded', true);
  }
  async function getCalendar() {
    const c = await store.getMeta('calendar');
    if (!c) { const s = sampleCalendar(); await store.setMeta('calendar', s); return s; }
    const cal = normalizeCalendar(c);
    if (c.v !== 2) await store.setMeta('calendar', cal);
    return cal;
  }
  // customer reviews: only real ones (demo reviews from an earlier version are dropped)
  // a review from a verified Google account goes live at once; the studio can still hide or delete it.
  // (reviews sent while approval was needed are published the same way)
  const getReviews = async () => ((await store.getMeta('reviews')) || []).filter(r => !r.sample)
    .map(r => r.pending && r.google ? (({pending, ...x}) => ({...x, show:true, fresh:true}))(r) : r);
  async function getFeatured(media) {
    const f = (await store.getMeta('featured')) || [];
    const ids = new Set((media || await store.listMedia()).map(m => m.id));
    return Array.from({length:SLOTS}, (_, i) => ids.has(f[i]) ? f[i] : null);
  }
  const adminView = m => ({id:m.id, title:m.title, category:m.category, type:m.type, src:srcOf(m), inGallery:!!m.inGallery,
    order:m.order, name:m.name, size:m.size, added:m.added, sample:!!m.url && !m.blob,
    thumb:thumbOf(m) || null, lqip:m.lqip || null, w:m.w || 0, h:m.h || 0});
  async function usage() {
    if (blob) return (await store.listMedia()).reduce((n, m) => n + (m.blob ? m.size || 0 : 0), 0);
    let n = 0;
    for (const f of await fs.readdir(uploadsDir).catch(() => [])) n += (await fs.stat(path.join(uploadsDir, f)).catch(() => ({size:0}))).size;
    return n;
  }

  /* ---------- admin sign-in ----------
     The studio signs in once with the ADMIN_KEY password and gets a signed pass (no password
     travels with each request). Passes expire on their own, and changing ADMIN_KEY ends them all.
     Five wrong passwords from one place lock sign-in there for 15 minutes. */
  const keyBuf = adminKey ? Buffer.from(adminKey) : null;
  const secret = adminKey ? crypto.createHash('sha256').update('vivah-admin-session:' + adminKey).digest() : null;
  const sign = exp => crypto.createHmac('sha256', secret).update(String(exp)).digest('base64url');
  const makePass = hours => { const exp = Date.now() + hours * 3600e3; return {token:`${exp}.${sign(exp)}`, expires:exp}; };
  const passOk = t => {
    const [exp, sig] = String(t || '').split('.');
    if (!secret || !exp || !sig || !(+exp > Date.now())) return false;
    const a = Buffer.from(sig), b = Buffer.from(sign(exp));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  // compare hashes so the check takes the same time whatever the length of the guess
  const keyMatches = k => {
    const a = crypto.createHash('sha256').update(String(k || '')).digest(), b = crypto.createHash('sha256').update(keyBuf).digest();
    return crypto.timingSafeEqual(a, b);
  };
  const fails = new Map(); // ip -> {n, until}
  const LOCK_MIN = 15, MAX_TRIES = 5;
  function requireAdmin(req, res, next) {
    // on the live site a password is a must: without one, the admin stays locked
    if (!keyBuf) return keyRequired ? bad(res, 'Set ADMIN_KEY in the Vercel project to open the admin', 503) : next();
    if (passOk(req.get('x-admin-token'))) return next();
    bad(res, 'Please sign in again', 401);
  }
  api.get('/auth', (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({needsPassword:!!keyBuf, missingPassword:!keyBuf && keyRequired, signedIn:!keyBuf ? !keyRequired : passOk(req.get('x-admin-token'))});
  });
  api.post('/auth/login', h(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (!keyBuf) return keyRequired ? bad(res, 'The admin password (ADMIN_KEY) is not set up yet.', 503) : res.json({token:null});
    const ip = req.ip || '', f = fails.get(ip) || {n:0, until:0}, now = Date.now();
    if (f.until > now) return bad(res, `Too many wrong passwords. Try again in ${Math.ceil((f.until - now) / 60e3)} minutes.`, 429);
    if (!keyMatches((req.body || {}).password)) {
      f.n = f.until && f.until <= now ? 1 : f.n + 1; f.until = 0;
      if (f.n >= MAX_TRIES) { f.until = now + LOCK_MIN * 60e3; f.n = 0; }
      fails.set(ip, f);
      await new Promise(r => setTimeout(r, 500)); // slows down guessing
      const left = MAX_TRIES - f.n;
      return bad(res, f.until ? `Too many wrong passwords. Try again in ${LOCK_MIN} minutes.` : `That password isn’t right. ${left} ${left === 1 ? 'try' : 'tries'} left.`, f.until ? 429 : 401);
    }
    fails.delete(ip);
    res.json(makePass((req.body || {}).remember ? 24 * 30 : 12));
  }));

  /* ---------- public: website ---------- */
  api.get('/health', (req, res) => res.json({ok:true, storage:store.kind}));
  // live updates need a server that stays up; a serverless function doesn't, so on Vercel
  // the answer is "204 no content", which tells the browser not to keep reconnecting
  api.get('/events', live ? eventsHandler : (req, res) => res.status(204).end());

  // HERO → the featured cards; GALLERY → everything marked "show in gallery", in order
  api.get('/site', h(async (req, res) => {
    const media = await store.listMedia(), byId = new Map(media.map(m => [m.id, m]));
    const featured = (await store.getMeta('featured')) || [];
    res.set('Cache-Control', 'no-store');
    res.json({hero:featured.map(id => byId.get(id)).filter(Boolean).map(view), gallery:media.filter(m => m.inGallery).map(view),
      reviews:(await getReviews()).filter(r => r.show).map(publicReview), googleClientId:googleClientId || null});
  }));

  // the website only needs to know which dates have a request waiting (and a first name to show)
  api.get('/calendar', h(async (req, res) => {
    const requests = (await store.listRequests()).filter(r => r.status === 'pending')
      .map(r => ({id:r.id, date:r.date, status:r.status, name:str(r.name, 80).split(/\s+/)[0]}));
    res.set('Cache-Control', 'no-store');
    res.json({calendar:await getCalendar(), requests});
  }));

  // a visitor asks for a date; the studio calls them and decides full or half day
  const recent = new Map(); // ip -> timestamps (simple flood guard)
  const flood = (req, kind, max) => {
    const now = Date.now(), key = kind + (req.ip || ''), hits = (recent.get(key) || []).filter(t => now - t < 10 * 60e3);
    if (hits.length >= max) return true;
    hits.push(now); recent.set(key, hits); return false;
  };

  // a customer writes a review; signed in with Google, it shows on the website straight away
  api.post('/reviews', h(async (req, res) => {
    const b = req.body || {}, name = str(b.name, 80), event = str(b.event, 60), text = str(b.text, 600), rating = Math.round(+b.rating);
    if (str(b.website, 200)) return res.status(201).json({ok:true}); // honeypot field: bots fill it, people never see it
    if (!google) return bad(res, 'Reviews open soon — Google sign-in is not set up yet.', 503);
    const who = await googleUser(b.accessToken);
    if (!who) return bad(res, 'Please sign in with Google again to send your review.', 401);
    if (!name) return bad(res, 'Please tell us your name.');
    if (!(rating >= 1 && rating <= 5)) return bad(res, 'Please choose a star rating.');
    if (text.length < 10) return bad(res, 'Please write a few words about your day.');
    if (flood(req, 'review:', 5)) return bad(res, 'Too many reviews from here — please try again later.', 429);
    const reviews = await getReviews();
    // one review per Google account
    if (reviews.some(r => r.google && r.google.sub === who.sub)) return bad(res, 'You have already shared a review with this Google account — thank you!', 409);
    const r = {id:newId(), name, event:EVENTS.includes(event) ? event : '', rating, text, show:true, fresh:true, created:Date.now(), google:who};
    await store.setMeta('reviews', [r, ...reviews]);
    changed(req, 'reviews');
    res.status(201).json({ok:true, review:publicReview(r)});
  }));
  api.post('/requests', h(async (req, res) => {
    const now = Date.now(), ip = req.ip || '', hits = (recent.get(ip) || []).filter(t => now - t < 10 * 60e3);
    if (hits.length >= 8) return bad(res, 'Too many requests — please try again later.', 429);
    const b = req.body || {}, date = str(b.date, 10), name = str(b.name, 80), phone = str(b.phone, 20), event = str(b.event, 40), note = str(b.note, 600);
    if (!ISO_RE.test(date) || isNaN(new Date(date + 'T00:00:00'))) return bad(res, 'Please pick a date.');
    if (!name) return bad(res, 'Please tell us your name.');
    if (phone.replace(/\D/g, '').length < 7) return bad(res, 'Please enter a phone number we can call.');
    if (!EVENTS.includes(event)) return bad(res, 'Please choose the celebration.');
    // past dates can't be booked (a day of slack for visitors in other time zones)
    const y = new Date(now - 864e5);
    if (date < iso(y)) return bad(res, 'Past dates can’t be booked.');
    const cal = await getCalendar();
    if (cal.leave[date] || slotsOf(cal.booked[date]).some(s => s.full)) return bad(res, 'This date is no longer available — please pick another.', 409);
    hits.push(now); recent.set(ip, hits);
    const r = {id:now.toString(36) + crypto.randomBytes(3).toString('hex'), date, status:'pending', created:now, name, phone, event, note};
    await store.insertRequest(r);
    changed(req, 'bookings');
    res.status(201).json({request:r});
  }));

  /* ---------- media manager (admin) ---------- */
  const admin = express.Router();
  admin.use(requireAdmin);

  admin.get('/state', h(async (req, res) => {
    await seed();
    const media = await store.listMedia();
    res.set('Cache-Control', 'no-store');
    res.json({media:media.map(adminView), featured:await getFeatured(media), usage:await usage(), storage:store.kind, uploads:blob ? 'blob' : 'disk'});
  }));

  const upload = multer({
    // (with Vercel Blob nothing is written here; multer would create the folder, and a function's disk is read-only)
    storage:blob ? multer.memoryStorage() : multer.diskStorage({
      destination:uploadsDir,
      filename:(req, f, cb) => cb(null, newId() + '.' + (extOf(f.originalname).replace(/[^a-z0-9]/g, '') || 'bin')),
    }),
    limits:{fileSize:maxUploadMb * 1048576, files:1},
    fileFilter:(req, f, cb) => cb(null, !!typeOf(f)),
  });
  const nextOrder = media => media.reduce((m, x) => Math.max(m, x.order), -1) + 1;
  // Vercel Blob: the media manager uploads the file straight to Blob storage (big films
  // can't pass through a serverless function), after asking here for a one-time token
  admin.post('/blob-upload', h(async (req, res) => {
    if (!blob) return bad(res, 'Uploads are stored on this server', 400);
    const out = await handleUpload({body:req.body, request:req,
      onBeforeGenerateToken:async () => ({
        allowedContentTypes:['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
        maximumSizeInBytes:maxUploadMb * 1048576, addRandomSuffix:true})});
    res.json(out);
  }));
  // …then tells us where it landed
  async function addBlobMedia(req, res) {
    const b = req.body || {}, url = str(b.url, 1000);
    let host = '';
    try { host = new URL(url).hostname; } catch {}
    if (!/\.public\.blob\.vercel-storage\.com$/.test(host)) return bad(res, 'Upload to Vercel Blob first');
    const type = typeOf({type:str(b.mime, 100), name:str(b.name, 200)});
    if (!type) return bad(res, 'Only photos (JPG, PNG, WEBP), GIFs and videos (MP4, WEBM)', 415);
    const media = await store.listMedia();
    const it = {id:newId(), title:str(b.title, 120) || 'Untitled', category:str(b.category, 40) || CATEGORIES[0], type,
      url, blob:true, name:str(b.name, 200), size:Math.max(0, Number(b.size) || 0), mime:str(b.mime, 100),
      inGallery:!!b.inGallery, order:nextOrder(media), added:Date.now()};
    await store.insertMedia(it);
    changed(req);
    res.status(201).json({item:adminView(it)});
  }
  admin.post('/media', (req, res, next) => (req.is('application/json') ? h(addBlobMedia)(req, res, next) : next()), upload.single('file'), h(async (req, res) => {
    const f = req.file;
    if (!f) return bad(res, 'Only photos (JPG, PNG, WEBP), GIFs and videos (MP4, WEBM)', 415);
    const media = await store.listMedia(), b = req.body || {};
    const it = {id:newId(), title:str(b.title, 120) || 'Untitled', category:str(b.category, 40) || CATEGORIES[0], type:typeOf(f),
      file:f.filename, name:str(f.originalname, 200), size:f.size, mime:f.mimetype, inGallery:b.inGallery === '1' || b.inGallery === 'true',
      order:nextOrder(media), added:Date.now()};
    await store.insertMedia(it);
    changed(req);
    res.status(201).json({item:adminView(it)});
  }));

  admin.patch('/media/:id', h(async (req, res) => {
    const b = req.body || {}, patch = {};
    if ('title' in b) patch.title = str(b.title, 120) || 'Untitled';
    if ('category' in b) patch.category = str(b.category, 40);
    if ('inGallery' in b) patch.inGallery = !!b.inGallery;
    const it = await store.updateMedia(req.params.id, patch);
    if (!it) return bad(res, 'Not found', 404);
    changed(req);
    res.json({item:adminView(it)});
  }));

  /* quick previews: the media manager makes them in the browser while uploading (a small
     picture, or a film's poster frame, plus a tiny blurred one) and hands them over here */
  const BLOB_HOST = /\.public\.blob\.vercel-storage\.com$/;
  const blobUrlOk = u => { try { return BLOB_HOST.test(new URL(u).hostname); } catch { return false; } };
  async function dropThumb(it) {
    if (it.thumbFile) await fs.rm(path.join(uploadsDir, path.basename(it.thumbFile)), {force:true});
    if (it.thumbUrl) await blobDel(it.thumbUrl).catch(e => console.error('blob delete', e));
  }
  const thumbUpload = multer({
    storage:blob ? multer.memoryStorage() : multer.diskStorage({destination:uploadsDir, filename:(req, f, cb) => cb(null, 'thumb-' + newId() + '.jpg')}),
    limits:{fileSize:3 * 1048576, files:1},
    fileFilter:(req, f, cb) => cb(null, /^image\/(jpeg|webp|png)$/.test(f.mimetype)),
  });
  admin.put('/media/:id/preview', thumbUpload.single('thumb'), h(async (req, res) => {
    const b = req.body || {}, lqip = str(b.lqip, 6000), w = Math.round(+b.w) || 0, h2 = Math.round(+b.h) || 0;
    const fail = async (msg, code) => { if (req.file && req.file.path) await fs.rm(req.file.path, {force:true}); return bad(res, msg, code); };
    if (!/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(lqip)) return fail('Bad preview');
    const old = (await store.listMedia()).find(m => m.id === req.params.id);
    if (!old) return fail('Not found', 404);
    const patch = {lqip, ...(w > 0 && h2 > 0 && w < 20000 && h2 < 20000 ? {w, h:h2} : {})};
    if (req.file && req.file.filename) Object.assign(patch, {thumbFile:req.file.filename, thumbUrl:''});
    else if (b.thumbUrl) {
      if (!blobUrlOk(str(b.thumbUrl, 1000))) return fail('Upload the preview to Vercel Blob first');
      Object.assign(patch, {thumbUrl:str(b.thumbUrl, 1000), thumbFile:''});
    }
    if ((patch.thumbFile && old.thumbFile !== patch.thumbFile) || (patch.thumbUrl && old.thumbUrl !== patch.thumbUrl)) await dropThumb(old);
    const it = await store.updateMedia(req.params.id, patch);
    changed(req);
    res.json({item:adminView(it)});
  }));

  admin.delete('/media/:id', h(async (req, res) => {
    const it = await store.deleteMedia(req.params.id);
    if (!it) return bad(res, 'Not found', 404);
    await dropThumb(it);
    if (it.file) await fs.rm(path.join(uploadsDir, path.basename(it.file)), {force:true});
    if (it.blob) await blobDel(it.url).catch(e => console.error('blob delete', e));
    const f = (await store.getMeta('featured')) || [];
    await store.setMeta('featured', f.map(id => id === it.id ? null : id));
    changed(req);
    res.json({ok:true});
  }));

  admin.put('/media-order', h(async (req, res) => {
    const ids = req.body && req.body.ids;
    if (!Array.isArray(ids) || ids.some(x => typeof x !== 'string')) return bad(res, 'ids must be a list');
    await store.setOrder(ids);
    changed(req);
    res.json({ok:true});
  }));

  admin.put('/featured', h(async (req, res) => {
    const f = req.body && req.body.featured;
    if (!Array.isArray(f) || f.length > SLOTS || f.some(x => x !== null && typeof x !== 'string')) return bad(res, 'featured must be a list of ids');
    await store.setMeta('featured', Array.from({length:SLOTS}, (_, i) => f[i] || null));
    changed(req);
    res.json({featured:await getFeatured()});
  }));

  admin.get('/bookings', h(async (req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({calendar:await getCalendar(), requests:await store.listRequests()});
  }));

  admin.put('/calendar', h(async (req, res) => {
    const c = req.body || {}, booked = {}, leave = {};
    for (const [k, v] of Object.entries(c.booked || {})) {
      if (!ISO_RE.test(k)) continue;
      const s = slotsOf(v).map(x => x.full ? {label:str(x.label, 80) || 'Booked', full:true}
        : HM_RE.test(x.from) && HM_RE.test(x.to) && mins(x.to) > mins(x.from) ? {label:str(x.label, 80) || 'Booked', from:x.from, to:x.to} : null).filter(Boolean);
      if (s.length) booked[k] = s;
    }
    for (const [k, v] of Object.entries(c.leave || {})) if (ISO_RE.test(k)) leave[k] = str(v, 80) || 'Studio leave';
    const cal = {v:2, booked, leave};
    await store.setMeta('calendar', cal);
    changed(req, 'bookings');
    res.json({calendar:cal});
  }));

  admin.patch('/requests/:id', h(async (req, res) => {
    const b = req.body || {}, patch = {};
    if ('status' in b) { if (!['pending', 'approved', 'declined'].includes(b.status)) return bad(res, 'Bad status'); patch.status = b.status; }
    if ('cover' in b) { if (!['full', 'half'].includes(b.cover)) return bad(res, 'Bad cover'); patch.cover = b.cover; }
    for (const k of ['from', 'to']) if (k in b) { if (!HM_RE.test(b[k]) || mins(b[k]) < mins(DAY.from) || mins(b[k]) > mins(DAY.to)) return bad(res, 'Bad time'); patch[k] = b[k]; }
    const r = await store.updateRequest(req.params.id, patch);
    if (!r) return bad(res, 'Not found', 404);
    changed(req, 'bookings');
    res.json({request:r});
  }));

  admin.delete('/requests/:id', h(async (req, res) => {
    if (!(await store.deleteRequest(req.params.id))) return bad(res, 'Not found', 404);
    changed(req, 'bookings');
    res.json({ok:true});
  }));

  admin.get('/reviews', h(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({reviews:await getReviews()}); }));
  admin.put('/reviews', h(async (req, res) => {
    const list = req.body && req.body.reviews;
    if (!Array.isArray(list) || list.length > 200) return bad(res, 'reviews must be a list');
    const stored = new Map((await getReviews()).map(r => [r.id, r]));
    const reviews = list.map(r => ({id:str(r.id, 64) || newId(), name:str(r.name, 80), event:str(r.event, 60), rating:Math.min(5, Math.max(1, Math.round(+r.rating) || 5)),
      text:str(r.text, 600), show:r.show !== false, ...(r.pending && r.show === false ? {pending:true} : {}),
      ...(r.fresh ? {fresh:true} : {}), ...(r.created ? {created:+r.created || 0} : {}),
      ...(stored.get(r.id)?.google ? {google:stored.get(r.id).google} : {})})).filter(r => r.name && r.text);
    // keep reviews customers sent after the manager loaded its list (it didn't know them yet)
    const known = new Set(Array.isArray(req.body.known) ? req.body.known : reviews.map(r => r.id));
    const arrived = (await getReviews()).filter(r => !known.has(r.id) && !reviews.some(x => x.id === r.id));
    reviews.unshift(...arrived);
    await store.setMeta('reviews', reviews);
    changed(req);
    res.json({reviews});
  }));

  // back to the samples: deletes uploads, requests and calendar changes
  admin.post('/reset', h(async (req, res) => { await seed(true); changed(req); res.json({ok:true}); }));

  api.use('/admin', admin);
  return {api, seed};
}
