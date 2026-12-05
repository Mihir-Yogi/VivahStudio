import './site.css';
import {SITE_URL, SEO, og} from '@/lib/seo';
import Analytics from '@/components/site/Analytics';

const GSC = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '').trim();

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {default: SEO.title, template: '%s · VIVAH Studio'},
  description: SEO.description,
  applicationName: 'VIVAH Studio',
  keywords: SEO.keywords,
  openGraph: og('/', SEO.title, SEO.description),
  twitter: {card: 'summary_large_image', title: SEO.title, description: SEO.description},
  robots: {index: true, follow: true, googleBot: {index: true, follow: true, 'max-image-preview': 'large', 'max-video-preview': -1}},
  formatDetection: {telephone: false},
  // Google Search Console ownership check (NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION)
  ...(GSC ? {verification: {google: GSC}} : {}),
};
export const viewport = {width: 'device-width', initialScale: 1, themeColor: '#0a0a0b'};

export default function SiteLayout({children}) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500&family=Inter+Tight:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
