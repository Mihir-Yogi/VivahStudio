/* Where the admin lives. With ADMIN_PATH set (Vercel) it is the private address,
   e.g. /studio-k7q2m9x4; without it (this computer's test copy) it is /admin.
   Used by proxy.js and by the admin app's install file (manifest). */
const raw = (process.env.ADMIN_PATH || '').trim().replace(/^\/+|\/+$/g, '');
export const SECRET = /^[A-Za-z0-9_-]{6,80}$/.test(raw) && raw.toLowerCase() !== 'admin' ? '/' + raw : '';
export const ADMIN_HOME = SECRET || '/admin';
