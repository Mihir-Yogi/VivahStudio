/* The admin app's helper (service worker). It makes the installed admin open fast:
   - the app's code and styles (/_next/static, which never change once built) are kept
     on the device and loaded from there;
   - the admin page itself always comes fresh from the internet, and the last copy is
     used only when the connection is very slow or missing.
   Gallery, bookings and reviews (/api) and uploads are never stored: they are always live. */
const STATIC = 'vivah-admin-static-v1', PAGE = 'vivah-admin-page-v1', KEEP = [STATIC, PAGE];
const MAX_FILES = 150;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (!KEEP.includes(k)) await caches.delete(k);
  await self.clients.claim();
})()));

async function trim() {
  const c = await caches.open(STATIC), keys = await c.keys();
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_FILES))) await c.delete(k);
}

async function fromDevice(req) {
  const c = await caches.open(STATIC), hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') { await c.put(req, res.clone()); trim(); }
  return res;
}

async function page(req) {
  const c = await caches.open(PAGE);
  const net = fetch(req).then(res => {
    if (res.ok && res.type === 'basic' && !res.redirected) c.put('page', res.clone());
    return res;
  });
  net.catch(() => {});
  // wait up to 4 seconds for the internet, then fall back to the last copy (if there is one)
  const slow = new Promise(ok => setTimeout(ok, 4000)).then(() => c.match('page'));
  try {
    const first = await Promise.race([net, slow]);
    return first || await net;
  } catch {
    return (await c.match('page')) || Response.error();
  }
}

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (req.mode === 'navigate') return e.respondWith(page(req));
  if (url.pathname.startsWith('/_next/static/')) return e.respondWith(fromDevice(req));
  // everything else (the API, uploads, photos) goes straight to the internet as usual
});
