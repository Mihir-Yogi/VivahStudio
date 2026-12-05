/* The studio admin lives at a private address only the studio knows.
   Set ADMIN_PATH (e.g. "studio-k7q2m9x4") in Vercel → Settings → Environment Variables:
     yoursite.com/studio-k7q2m9x4  → the admin
     yoursite.com/admin            → "page not found", like any address that doesn't exist
   Without ADMIN_PATH (this computer's test copy) the admin stays at /admin.
   This only hides the door — the password still guards it. */
import {NextResponse} from 'next/server';
import {SECRET} from './lib/adminPath';

const hidden = res => {
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('X-Robots-Tag', 'noindex, nofollow');
  res.headers.set('Referrer-Policy', 'no-referrer'); // the private address is never passed on to other sites
  return res;
};

export function proxy(req) {
  if (!SECRET) return NextResponse.next();
  const p = req.nextUrl.pathname;
  if (p === SECRET) return hidden(NextResponse.rewrite(new URL('/admin', req.url)));
  // the admin app's install file, next to the private address so it never shows the address anywhere else
  if (p === SECRET + '/manifest') return hidden(NextResponse.rewrite(new URL('/admin/manifest', req.url)));
  if (p === '/admin' || p.startsWith('/admin/')) return NextResponse.rewrite(new URL('/_hidden-not-found', req.url), {status: 404});
  return NextResponse.next();
}

// pages only — not the API, Next's own files, uploads or images
export const config = {matcher: ['/((?!api/|_next/|uploads/|dslr/|.*\\..*).*)']};
