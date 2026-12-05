/* VIVAH Studio API — Express + MongoDB (Mongoose).
   No MONGODB_URI? Data is kept in server/data/db.json so it runs with zero setup.
   On Vercel the same app runs as a serverless function: data must be in MongoDB
   (MONGODB_URI) and uploads go straight from the media manager to Vercel Blob
   (BLOB_READ_WRITE_TOKEN), because a function has no lasting disk. */
import express from 'express';
import multer from 'multer';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {jsonStore} from './store/json.js';
import {createApi} from './routes.js';
import {startReminderClock} from './whatsapp.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try { process.loadEnvFile(path.join(ROOT, '.env')); } catch {}

const PORT = Number(process.env.PORT) || 4000;
const ON_VERCEL = !!process.env.VERCEL;
const BLOB = !!process.env.BLOB_READ_WRITE_TOKEN;
const UPLOADS = path.join(ROOT, 'uploads');
if (!BLOB) fs.mkdirSync(UPLOADS, {recursive:true});
if (ON_VERCEL && !process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set — connect MongoDB Atlas to this Vercel project');

const store = process.env.MONGODB_URI
  ? (await import('./store/mongo.js')).mongoStore(process.env.MONGODB_URI)
  : jsonStore(path.join(ROOT, 'data', 'db.json'));
await store.init();

const {api, prepare, whatsapp} = createApi({store, uploadsDir:UPLOADS, blob:BLOB, live:!ON_VERCEL, keyRequired:ON_VERCEL, adminKey:process.env.ADMIN_KEY || '', adminHash:(process.env.ADMIN_PASSWORD_HASH || '').trim(), maxUploadMb:Number(process.env.MAX_UPLOAD_MB) || 500,
  googleClientId:(process.env.GOOGLE_CLIENT_ID || '').trim()});
await prepare();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', ON_VERCEL ? true : 'loopback'); // on Vercel the visitor's address comes from Vercel's proxy
// safe defaults on every answer: no guessing file types, never shown inside another site's frame
app.use((req, res, next) => {
  res.set({'X-Content-Type-Options':'nosniff', 'X-Frame-Options':'DENY', 'Referrer-Policy':'strict-origin-when-cross-origin'});
  next();
});
// a general speed limit per visitor (on top of the stricter ones on sign-in, reviews and requests)
const hits = new Map(), WINDOW = 60e3, MAX_PER_WINDOW = 300;
app.use('/api', (req, res, next) => {
  const now = Date.now(), ip = req.ip || '';
  let h = hits.get(ip);
  if (!h || h.reset <= now) {
    if (hits.size > 10000) for (const [k, v] of hits) if (v.reset <= now) hits.delete(k);
    h = {n:0, reset:now + WINDOW}; hits.set(ip, h);
  }
  if (++h.n > MAX_PER_WINDOW) {
    res.set('Retry-After', String(Math.ceil((h.reset - now) / 1000)));
    return res.status(429).json({error:'Too many requests — please wait a minute.'});
  }
  next();
});
// (WhatsApp's messages keep their exact bytes too, so their signature can be checked)
app.use(express.json({limit:'200kb', verify:(req, res, buf) => { if (req.originalUrl.startsWith('/api/whatsapp/')) req.rawBody = buf; }}));
// uploaded photos and films: file names are unique ids, so they can be cached for good
// (files are only ever shown as pictures or films — never run as a page)
if (!BLOB) app.use('/uploads', (req, res, next) => { res.set('Content-Security-Policy', "default-src 'none'; sandbox"); next(); },
  express.static(UPLOADS, {immutable:true, maxAge:'365d', index:false, dotfiles:'deny', redirect:false}));
app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({error:'Not found'}));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({error:err.code === 'LIMIT_FILE_SIZE' ? 'That file is too big' : 'That upload could not be read'});
  // a broken or too-big request from the browser: say so, without any inner details
  const code = err.status || err.statusCode;
  if (code >= 400 && code < 500) return res.status(code).json({error:code === 413 ? 'That is too big to send' : 'That request could not be read'});
  console.error(err);
  res.status(500).json({error:'Something went wrong on the server'});
});

// reminders: Vercel Cron calls /api/cron/reminders; a computer that stays on checks the clock itself
if (!ON_VERCEL) startReminderClock(whatsapp.sendReminders, whatsapp.cfg);

// Vercel runs the exported app itself; on a computer it listens on PORT
if (!ON_VERCEL) app.listen(PORT, () => {
  console.log(`VIVAH API on http://localhost:${PORT} · storage: ${store.kind}${BLOB ? ' · uploads: Vercel Blob' : ''}${process.env.ADMIN_KEY ? ' · admin key on' : ''}${process.env.GOOGLE_CLIENT_ID ? ' · Google review sign-in on' : ' · reviews closed (no GOOGLE_CLIENT_ID)'}`);
});

export default app;
