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

const {api, seed} = createApi({store, uploadsDir:UPLOADS, blob:BLOB, live:!ON_VERCEL, keyRequired:ON_VERCEL, adminKey:process.env.ADMIN_KEY || '', maxUploadMb:Number(process.env.MAX_UPLOAD_MB) || 500,
  googleClientId:(process.env.GOOGLE_CLIENT_ID || '').trim()});
await seed();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', ON_VERCEL ? true : 'loopback'); // on Vercel the visitor's address comes from Vercel's proxy
app.use(express.json({limit:'200kb'}));
// uploaded photos and films: file names are unique ids, so they can be cached for good
if (!BLOB) app.use('/uploads', express.static(UPLOADS, {immutable:true, maxAge:'365d', index:false, dotfiles:'deny'}));
app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({error:'Not found'}));
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({error:err.code === 'LIMIT_FILE_SIZE' ? 'That file is too big' : err.message});
  console.error(err);
  res.status(500).json({error:'Something went wrong on the server'});
});

// Vercel runs the exported app itself; on a computer it listens on PORT
if (!ON_VERCEL) app.listen(PORT, () => {
  console.log(`VIVAH API on http://localhost:${PORT} · storage: ${store.kind}${BLOB ? ' · uploads: Vercel Blob' : ''}${process.env.ADMIN_KEY ? ' · admin key on' : ''}${process.env.GOOGLE_CLIENT_ID ? ' · Google review sign-in on' : ' · reviews closed (no GOOGLE_CLIENT_ID)'}`);
});

export default app;
