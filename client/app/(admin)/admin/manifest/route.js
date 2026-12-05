/* The admin app's install file (web app manifest): its name, icon and which
   address it opens. Installed from the browser, the admin then opens in its own
   window from the home screen, Start menu or dock, like a normal app.
   Served only at <private address>/manifest (see proxy.js). */
import {ADMIN_HOME} from '@/lib/adminPath';

export function GET() {
  const at = hash => `${ADMIN_HOME}#${hash}`;
  const manifest = {
    id: ADMIN_HOME,
    name: 'VIVAH Admin',
    short_name: 'VIVAH Admin',
    description: 'Manage the gallery, bookings and reviews.',
    start_url: ADMIN_HOME,
    scope: ADMIN_HOME,
    display: 'standalone',
    background_color: '#0a0a0b',
    theme_color: '#0a0a0b',
    icons: [
      {src: '/app-192.png', sizes: '192x192', type: 'image/png', purpose: 'any'},
      {src: '/app-512.png', sizes: '512x512', type: 'image/png', purpose: 'any'},
      {src: '/app-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable'},
    ],
    // right-click / long-press the app icon to jump straight to a tab
    shortcuts: [
      {name: 'Bookings', url: at('bookings'), icons: [{src: '/app-192.png', sizes: '192x192'}]},
      {name: 'Reviews', url: at('reviews'), icons: [{src: '/app-192.png', sizes: '192x192'}]},
      {name: 'Gallery', url: at('gallery'), icons: [{src: '/app-192.png', sizes: '192x192'}]},
    ],
  };
  return new Response(JSON.stringify(manifest), {headers: {
    'Content-Type': 'application/manifest+json',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
  }});
}
