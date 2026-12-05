import './admin.css';
import {SITE_URL} from '@/lib/seo';

export const metadata = {metadataBase: new URL(SITE_URL), title: 'VIVAH Studio Admin', robots: {index: false, follow: false}};
export const viewport = {width: 'device-width', initialScale: 1, themeColor: '#0a0a0b'};

export default function AdminLayout({children}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
