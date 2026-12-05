import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {OAuth2Client} from 'google-auth-library';
import {del as blobDel} from '@vercel/blob';
import {handleUpload} from '@vercel/blob/client';
import {SLOTS, fillShowcase, byNewest, CATEGORIES, EVENTS, typeOf, extOf, view, srcOf, thumbOf, iso, mins, slotsOf, DAY,
  normalizeCalendar, publicReview, cleanProfile, youtubeId, youtubeWatch, cleanFrame} from '@vivah/shared';
import {removeDemo} from './remove-demo.js';
import {broadcast, eventsHandler} from './events.js';
import {botRoutes} from './bot.js';

const ISO_RE = /^\d{4}-\d{2}-\d{2}$/, HM_RE = /^\d{2}:\d{2}$/;
const str = (v, max) => String(v ?? '').trim().slice(0, max);
const newId = () => crypto.randomUUID();
const changed = (req, scope = 'media') => broadcast(req.get('x-client-id'), scope);
// async route errors go to the error handler (Express 5 does this itself; kept explicit for clarity)
const h = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const bad = (res, error, code = 400) => res.status(code).json({error});

/* scrypt password hashes: scrypt$N$r$p$salt$hash (salt and hash in base64url) */
export const HASH_N = 32768, HASH_R = 8, HASH_P = 1;
const scryptAsync = (pw, salt, len, o) => new Promise((ok, no) => crypto.scrypt(pw, salt, len, {...o, maxmem:256 * 1048576}, (e, k) => e ? no(e) : ok(k)));
export async function hashPassword(pw) {
  const salt = crypto.randomBytes(16), key = await scryptAsync(pw.normalize('NFKC'), salt, 32, {N:HASH_N, r:HASH_R, p:HASH_P});
  return ['scrypt', HASH_N, HASH_R, HASH_P, salt.toString('base64url'), key.toString('base64url')].join('$');
}
function parseHash(s) {
  const m = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([A-Za-z0-9_-]{16,})\$([A-Za-z0-9_-]{32,})$/.exec(String(s || '').trim());
  if (!m) return null;
  const [N, r, p] = [+m[1], +m[2], +m[3]];
  if (N < 16384 || N > 1048576 || (N & (N - 1)) || r < 1 || r > 32 || p < 1 || p > 16) return null;
  return {N, r, p, salt:Buffer.from(m[4], 'base64url'), key:Buffer.from(m[5], 'base64url')};
}
async function verifyHash(pw, h) {
  const k = await scryptAsync(pw.normalize('NFKC'), h.salt, h.key.length, {N:h.N, r:h.r, p:h.p});
  return crypto.timingSafeEqual(k, h.key);
}

export function createApi({store, uploadsDir, adminKey, adminHash = '', maxUploadMb, googleClientId = '', blob = false, live = true, keyRequired = false}) {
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
  // the demo content of the first versions is removed once; nothing is ever added in its place
  let prepared = null;
  const prepare = () => (prepared ||= removeDemo(store).catch(e => { prepared = null; console.error('demo clean-up', e); }));
  async function getCalendar() {
    const c = await store.getMeta('calendar');
    if (!c) return {v:2, booked:{}, leave:{}};
    const cal = normalizeCalendar(c);
    if (c.v !== 2) await store.setMeta('calendar', cal);
    return cal;
  }
  // customer reviews: only real ones (demo reviews from an earlier version are dropped)
  // a review from a verified Google account goes live at once; the studio can still hide or delete it.
  // (reviews sent while approval was needed are published the same way)
  const getReviews = async () => ((await store.getMeta('reviews')) || []).filter(r => !r.sample)
    .map(r => r.pending && r.google ? (({pending, ...x}) => ({...x, show:true, fresh:true}))(r) : r);
  // contact details and YouTube films, as the admin saved them (Contact tab)
  const getProfile = async () => cleanProfile(await store.getMeta('profile'));
  // a film's title from YouTube itself, so pasting the link is enough
  async function youtubeTitle(id) {
    try {
      const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(youtubeWatch(id)), {signal:AbortSignal.timeout(4000)});
      return r.ok ? str((await r.json()).title, 100) : '';
    } catch { return ''; }
  }
  async function getFeatured(media) {
    const f = (await store.getMeta('featured')) || [];
    const ids = new Set((media || await store.listMedia()).map(m => m.id));
    return Array.from({length:SLOTS}, (_, i) => ids.has(f[i]) ? f[i] : null);
  }
  const adminView = m => ({id:m.id, title:m.title, category:m.category, type:m.type, src:srcOf(m), inGallery:!!m.inGallery,
    order:m.order, name:m.name, size:m.size, added:m.added,
    thumb:thumbOf(m) || null, lqip:m.lqip || null, w:m.w || 0, h:m.h || 0, frame:m.frame || null});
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
  // the password can be given as ADMIN_PASSWORD_HASH (a scrypt hash: `npm run hash-password -w server`)
  // so the plain password is stored nowhere, or as ADMIN_KEY (plain text in the host's encrypted settings)
  // forgive common paste mistakes in the host's settings: the whole printed line
  // ("ADMIN_PASSWORD_HASH=scrypt$…"), surrounding quotes or spaces
  const hashText = String(adminHash || '').trim().replace(/^ADMIN_PASSWORD_HASH\s*=\s*/i, '').replace(/^(['"])(.*)\1$/, '$2').trim();
  const hashed = parseHash(hashText);
  if (hashText && !hashed) console.error('ADMIN_PASSWORD_HASH is not a valid hash — run: npm run hash-password -w server' + (adminKey ? ' (ADMIN_KEY is used meanwhile)' : ''));
  // while switching over, the old ADMIN_KEY keeps working next to the hash; a broken hash with no
  // ADMIN_KEY keeps the admin locked rather than open
  const keyBuf = hashed ? Buffer.from(hashText) : adminKey ? Buffer.from(adminKey) : hashText ? Buffer.from(hashText) : null;
  if (!hashed && adminKey && adminKey.length < 12) console.warn('ADMIN_KEY is short — use 12+ characters (a long passphrase is best)');
  const secret = keyBuf ? crypto.createHash('sha256').update('vivah-admin-session:' + keyBuf.toString()).digest() : null;
  const sign = exp => crypto.createHmac('sha256', secret).update(String(exp)).digest('base64url');
  const makePass = hours => { const exp = Date.now() + hours * 3600e3; return {token:`${exp}.${sign(exp)}`, expires:exp}; };
  const passOk = t => {
    const [exp, sig] = String(t || '').split('.');
    if (!secret || !exp || !sig || !(+exp > Date.now())) return false;
    const a = Buffer.from(sig), b = Buffer.from(sign(exp));
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  };
  // compare hashes so the check takes the same time whatever the length of the guess
  const keyMatches = async k => {
    const typed = typeof k === 'string' ? k.slice(0, 256) : '';
    // a stray space from the keyboard or autofill shouldn't lock the studio out
    const guesses = typed.trim() && typed.trim() !== typed ? [typed, typed.trim()] : [typed];
    for (const guess of guesses) {
      if (hashed && await verifyHash(guess, hashed)) return true;
      if (adminKey) {
        const a = crypto.createHash('sha256').update(guess).digest(), b = crypto.createHash('sha256').update(adminKey).digest();
        if (crypto.timingSafeEqual(a, b)) return true;
      }
    }
    return false;
  };
  const fails = new Map(); // ip -> {n, until}
  const LOCK_MIN = 15, MAX_TRIES = 5;
  // wrong passwords from everywhere together: a guesser spread over many addresses is slowed down too
  let allFails = [];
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
    allFails = allFails.filter(t => now - t < LOCK_MIN * 60e3);
    if (allFails.length >= 100) return bad(res, `Too many wrong passwords. Try again in ${LOCK_MIN} minutes.`, 429);
    if (!(await keyMatches((req.body || {}).password))) {
      allFails.push(now);
      if (fails.size > 5000) fails.clear();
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
  api.get('/health', (req, res) => res.json({ok:true}));
  // live updates need a server that stays up; a serverless function doesn't, so on Vercel
  // the answer is "204 no content", which tells the browser not to keep reconnecting
  api.get('/events', live ? eventsHandler : (req, res) => res.status(204).end());

  // HERO → the featured cards; GALLERY → everything marked "show in gallery", in order
  api.get('/site', h(async (req, res) => {
    // the four reads go out together (one wait for the database instead of four in a row)
    const [media, featuredRaw, reviews, profile] = await Promise.all([store.listMedia(), store.getMeta('featured'), getReviews(), getProfile()]);
    const featured = featuredRaw || [], byId = new Map(media.map(m => [m.id, m]));
    res.set('Cache-Control', 'no-store');
    res.json({hero:fillShowcase(featured, media).map(s => byId.get(s.id)).filter(Boolean).map(view), gallery:media.filter(m => m.inGallery).sort(byNewest).map(view),
      reviews:reviews.filter(r => r.show).map(publicReview), googleClientId:googleClientId || null, profile});
  }));

  api.get('/profile', h(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({profile:await getProfile()}); }));

  // the website only needs to know which dates have a request waiting — never who asked
  api.get('/calendar', h(async (req, res) => {
    const [all, calendar] = await Promise.all([store.listRequests(), getCalendar()]);
    const requests = all.filter(r => r.status === 'pending' && r.kind !== 'message').map(r => ({id:r.id, date:r.date, status:r.status}));
    res.set('Cache-Control', 'no-store');
    res.json({calendar, requests});
  }));

  // a visitor asks for a date; the studio calls them and decides full or half day
  const recent = new Map(); // ip -> timestamps (simple flood guard)
  const flood = (req, kind, max) => {
    const now = Date.now(), key = kind + (req.ip || ''), hits = (recent.get(key) || []).filter(t => now - t < 10 * 60e3);
    if (hits.length >= max) return true;
    if (recent.size > 5000) recent.clear();
    hits.push(now); recent.set(key, hits); return false;
  };

  // a customer writes a review; signed in with Google, it shows on the website straight away
  api.post('/reviews', h(async (req, res) => {
    const b = req.body || {}, name = str(b.name, 80), event = str(b.event, 60), text = str(b.text, 600), rating = Math.round(+b.rating);
    if (str(b.website, 200)) return res.status(201).json({ok:true}); // honeypot field: bots fill it, people never see it
    if (!google) return bad(res, 'Reviews open soon — Google sign-in is not set up yet.', 503);
    if (flood(req, 'review-try:', 20)) return bad(res, 'Too many tries from here — please try again later.', 429);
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
    if (recent.size > 5000) recent.clear();
    const b = req.body || {}, date = str(b.date, 10), name = str(b.name, 80), phone = str(b.phone, 20), event = str(b.event, 40), note = str(b.note, 600);
    if (!ISO_RE.test(date) || isNaN(new Date(date + 'T00:00:00'))) return bad(res, 'Please pick a date.');
    if (!name) return bad(res, 'Please tell us your name.');
    if (phone.replace(/\D/g, '').length < 7) return bad(res, 'Please enter a phone number we can call.');
    if (!EVENTS.includes(event)) return bad(res, 'Please choose the celebration.');
    // past dates can't be booked (a day of slack for visitors in other time zones)
    const y = new Date(now - 864e5);
    if (date < iso(y)) return bad(res, 'Past dates can’t be booked.');
    if (date > iso(new Date(now + 3 * 366 * 864e5))) return bad(res, 'Please pick a date within the next three years.');
    const all = await store.listRequests();
    // a cap on waiting requests, so a flood can't fill the database
    if (all.filter(r => r.status === 'pending' && r.kind !== 'message').length >= 300) return bad(res, 'There are a lot of requests right now — please try again in a few minutes.', 503);
    const cal = await getCalendar();
    if (cal.leave[date] || slotsOf(cal.booked[date]).some(s => s.full)) return bad(res, 'This date is no longer available — please pick another.', 409);
    hits.push(now); recent.set(ip, hits);
    const r = {id:now.toString(36) + crypto.randomBytes(3).toString('hex'), date, status:'pending', created:now, name, phone, event, note};
    await store.insertRequest(r);
    changed(req, 'bookings');
    // his Telegram alert goes out before the reply (on Vercel nothing runs after the reply); at most a few seconds
    await Promise.race([bot.notifyRequest(r).catch(e => console.error('telegram alert', e.message)), new Promise(ok => setTimeout(ok, 6000))]);
    res.status(201).json({request:{id:r.id, date:r.date, status:r.status, name:r.name, event:r.event, phone:r.phone}});
  }));

  // the contact form: a question that isn't a booking yet. It lands in the admin's
  // Bookings → Requests list, marked as a message, so the studio can reply.
  api.post('/messages', h(async (req, res) => {
    const b = req.body || {}, name = str(b.name, 80), contact = str(b.contact, 120), event = str(b.event, 40), note = str(b.message, 1000);
    if (str(b.website, 200)) return res.status(201).json({ok:true}); // honeypot: bots fill it, people never see it
    if (!name) return bad(res, 'Please tell us your name.');
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact) ? contact : '';
    if (!email && contact.replace(/\D/g, '').length < 7) return bad(res, 'Please enter an email address or a phone number we can reach.');
    if (note.length < 10) return bad(res, 'Please write a little more so we can help.');
    if (flood(req, 'msg:', 5)) return bad(res, 'Too many messages from here — please try again later.', 429);
    const all = await store.listRequests();
    if (all.filter(r => r.kind === 'message' && r.status === 'pending').length >= 300) return bad(res, 'The inbox is full right now — please try again a little later.', 503);
    const now = Date.now();
    await store.insertRequest({id:now.toString(36) + crypto.randomBytes(3).toString('hex'), kind:'message', date:'', status:'pending', created:now,
      name, phone:email ? '' : contact, email, event:EVENTS.includes(event) ? event : '', note});
    changed(req, 'bookings');
    res.status(201).json({ok:true});
  }));

  // his Telegram assistant (questions answered from the live calendar) and evening-before reminders
  const bot = botRoutes(api, {store, getCalendar, onChange:() => broadcast('', 'bookings')});

  /* ---------- media manager (admin) ---------- */
  const admin = express.Router();
  admin.use(requireAdmin);

  admin.get('/state', h(async (req, res) => {
    await prepare();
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
      onBeforeGenerateToken:async pathname => {
        // only plain file names inside media/ (what the media manager sends)
        if (!/^media\/[A-Za-z0-9._-]{1,120}$/.test(pathname) || pathname.includes('..')) throw new Error('Bad upload name');
        return {
        allowedContentTypes:['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'],
        maximumSizeInBytes:maxUploadMb * 1048576, addRandomSuffix:true};
      }});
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
    if ('frame' in b) patch.frame = cleanFrame(b.frame);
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
    storage:blob ? multer.memoryStorage() : multer.diskStorage({destination:uploadsDir, filename:(req, f, cb) => cb(null, 'thumb-' + newId() + (f.mimetype === 'image/webp' ? '.webp' : f.mimetype === 'image/png' ? '.png' : '.jpg'))}),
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
    for (const [k, v] of Object.entries(c.leave || {})) if (ISO_RE.test(k)) leave[k] = str(v, 80) || 'Leave';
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

  admin.get('/profile', h(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({profile:await getProfile()}); }));
  admin.put('/profile', h(async (req, res) => {
    const b = req.body && typeof req.body === 'object' ? req.body : {};
    const p = cleanProfile(b);
    // something was typed but isn't usable: say which, instead of quietly dropping it
    const NAMES = {phone:'phone number', whatsapp:'WhatsApp number', email:'email address', instagram:'Instagram name', youtube:'YouTube channel link'};
    const wrong = Object.keys(NAMES).filter(k => String(b[k] ?? '').trim() && !p[k]);
    const links = (Array.isArray(b.videos) ? b.videos : []).filter(v => v && String(v.url || '').trim());
    const badLink = links.find(v => !youtubeId(v.url));
    if (wrong.length) return bad(res, `Please check the ${wrong.map(k => NAMES[k]).join(' and the ')}.`);
    if (badLink) return bad(res, `This isn’t a YouTube video link: ${str(badLink.url, 80)}`);
    for (const v of p.videos) if (!v.title) v.title = await youtubeTitle(v.id);
    await store.setMeta('profile', p);
    changed(req);
    res.json({profile:p});
  }));

  admin.get('/reviews', h(async (req, res) => { res.set('Cache-Control', 'no-store'); res.json({reviews:await getReviews()}); }));
  admin.put('/reviews', h(async (req, res) => {
    const list = req.body && req.body.reviews;
    if (!Array.isArray(list) || list.length > 200) return bad(res, 'reviews must be a list');
    const stored = new Map((await getReviews()).map(r => [r.id, r]));
    const reviews = list.filter(r => r && typeof r === 'object').map(r => ({id:str(r.id, 64) || newId(), name:str(r.name, 80), event:str(r.event, 60), rating:Math.min(5, Math.max(1, Math.round(+r.rating) || 5)),
      text:str(r.text, 600), show:r.show !== false, ...(r.pending && r.show === false ? {pending:true} : {}),
      ...(r.fresh ? {fresh:true} : {}), ...(r.created ? {created:+r.created || 0} : {}),
      ...(stored.get(r.id)?.google ? {google:stored.get(r.id).google} : {})})).filter(r => r.name && r.text);
    // keep reviews customers sent after the manager loaded its list (it didn't know them yet)
    const known = new Set(Array.isArray(req.body.known) ? req.body.known.filter(x => typeof x === 'string') : reviews.map(r => r.id));
    const arrived = (await getReviews()).filter(r => !known.has(r.id) && !reviews.some(x => x.id === r.id));
    reviews.unshift(...arrived);
    await store.setMeta('reviews', reviews);
    changed(req);
    res.json({reviews});
  }));


  api.use('/admin', admin);
  return {api, prepare, bot};
}
