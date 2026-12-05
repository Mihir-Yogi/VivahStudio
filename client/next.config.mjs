// The Express API runs separately (server/, port 4000). The website calls /api and
// /uploads on its own origin and Next passes them through, so there's no CORS and
// WebGL can use uploaded photos/films as textures.
import os from 'node:os';

const API = process.env.API_URL || 'http://localhost:4000';
const PROD = process.env.NODE_ENV === 'production';

// what the pages may load: only this site, Google fonts, Vercel Blob uploads,
// Google's sign-in (for reviews) and Google Analytics (only after the visitor allows it). Anything else — an injected script, a stray iframe — is blocked.
const CSP = [
  "default-src 'self'",
  // Next.js and the intro animation use small inline scripts
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob: https://i.ytimg.com https://*.public.blob.vercel-storage.com https://*.googleusercontent.com https://*.google-analytics.com https://www.googletagmanager.com",
  "media-src 'self' blob: https://*.public.blob.vercel-storage.com",
  "connect-src 'self' https://*.public.blob.vercel-storage.com https://vercel.com https://www.googleapis.com https://oauth2.googleapis.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com",
  "frame-src https://www.youtube-nocookie.com", // only the films he posted on YouTube
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(PROD ? ['upgrade-insecure-requests'] : []),
].join('; ');
const SECURITY = [
  {key: 'X-Content-Type-Options', value: 'nosniff'},
  {key: 'X-Frame-Options', value: 'DENY'},
  {key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin'},
  {key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'},
  {key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups'},
  // the dev server needs eval for hot reload, so the full policy applies to the built site
  ...(PROD ? [
    {key: 'Content-Security-Policy', value: CSP},
    {key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains'},
  ] : []),
];

// this computer's addresses on the local network, so a phone on the same Wi-Fi
// can open the dev site at http://<address>:3000 (Next blocks unknown origins in dev)
const LAN = Object.values(os.networkInterfaces()).flat()
  .filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);

/** @type {import('next').NextConfig} */
export default {
  // the scroll animations start their own loops once; strict mode's double start isn't wanted
  reactStrictMode: false,
  poweredByHeader: false,
  productionBrowserSourceMaps: false,
  transpilePackages: ['@vivah/shared'],
  allowedDevOrigins: LAN,
  // old or guessed addresses → the right place, permanently (301), so links and rankings carry over
  async redirects() {
    const to = (sources, destination) => sources.map(source => ({source, destination, statusCode: 301}));
    return [
      ...to(['/index.html', '/index.php', '/home', '/index'], '/'),
      ...to(['/gallery', '/portfolio', '/work', '/works', '/photos', '/films'], '/#gallery'),
      ...to(['/booking', '/book', '/book-now', '/availability', '/calendar'], '/#booking'),
      ...to(['/about', '/about-us', '/photographer', '/artist', '/team'], '/#artist'),
      ...to(['/reviews', '/testimonials'], '/#reviews'),
      ...to(['/contact', '/contact-us', '/enquiry', '/inquiry'], '/#contact'),
      ...to(['/privacy-policy', '/privacy.html'], '/privacy'),
    ];
  },
  async rewrites() {
    return [
      {source: '/api/:path*', destination: `${API}/api/:path*`},
      {source: '/uploads/:path*', destination: `${API}/uploads/:path*`},
    ];
  },
  async headers() {
    // camera frames never change for a given ?v=, so browsers may keep them
    return [
      {source: '/:path*', headers: SECURITY},
      {source: '/dslr/:path*', headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]},
      // the studio admin: never inside another site's frame (click-jacking), never cached or indexed
      {source: '/admin', headers: [
        {key: 'Cache-Control', value: 'no-store'},
        {key: 'X-Robots-Tag', value: 'noindex, nofollow'},
        {key: 'Referrer-Policy', value: 'same-origin'},
      ]},
    ];
  },
  experimental: {
    globalNotFound: true, // one 404 page for the whole site (it has two separate layouts)
    proxyTimeout: 10 * 60 * 1000, // big film uploads through the /api proxy
  },
};
