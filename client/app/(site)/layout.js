import './site.css';
import {SITE_URL, SEO, og} from '@/lib/seo';
import Analytics from '@/components/site/Analytics';
import {fontVars} from '@/lib/fonts';
import {THEME_BOOT} from '@/lib/site/theme';

const GSC = (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || '').trim();

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {default: SEO.title, template: '%s · VIVAH'},
  description: SEO.description,
  applicationName: 'VIVAH',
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
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head>
        {/* light or dark, as the visitor last chose: set before anything is drawn (see lib/site/theme.js) */}
        <script dangerouslySetInnerHTML={{__html: THEME_BOOT}} />
        {/* the hero's dot portrait is the first thing people see: fetch its light map with the page */}
        <link rel="preload" href="/hero-portrait.webp?v=4" as="image" type="image/webp" fetchPriority="high" />
      </head>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
