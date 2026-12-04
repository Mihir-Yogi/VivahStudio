// The Express API runs separately (server/, port 4000). The website calls /api and
// /uploads on its own origin and Next passes them through, so there's no CORS and
// WebGL can use uploaded photos/films as textures.
import os from 'node:os';

const API = process.env.API_URL || 'http://localhost:4000';

// this computer's addresses on the local network, so a phone on the same Wi-Fi
// can open the dev site at http://<address>:3000 (Next blocks unknown origins in dev)
const LAN = Object.values(os.networkInterfaces()).flat()
  .filter(a => a && a.family === 'IPv4' && !a.internal).map(a => a.address);

/** @type {import('next').NextConfig} */
export default {
  // the scroll animations start their own loops once; strict mode's double start isn't wanted
  reactStrictMode: false,
  transpilePackages: ['@vivah/shared'],
  allowedDevOrigins: LAN,
  async rewrites() {
    return [
      {source: '/api/:path*', destination: `${API}/api/:path*`},
      {source: '/uploads/:path*', destination: `${API}/uploads/:path*`},
    ];
  },
  async headers() {
    // camera frames never change for a given ?v=, so browsers may keep them
    return [
      {source: '/dslr/:path*', headers: [{key: 'Cache-Control', value: 'public, max-age=31536000, immutable'}]},
      // the studio admin: never inside another site's frame (click-jacking), never cached or indexed
      {source: '/admin', headers: [
        {key: 'X-Frame-Options', value: 'DENY'},
        {key: 'Content-Security-Policy', value: "frame-ancestors 'none'"},
        {key: 'Cache-Control', value: 'no-store'},
        {key: 'X-Robots-Tag', value: 'noindex, nofollow'},
        {key: 'Referrer-Policy', value: 'same-origin'},
      ]},
    ];
  },
  experimental: {
    proxyTimeout: 10 * 60 * 1000, // big film uploads through the /api proxy
  },
};
