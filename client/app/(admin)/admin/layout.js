import './admin.css';
import {SITE_URL} from '@/lib/seo';
import {fontVars} from '@/lib/fonts';

export const metadata = {metadataBase: new URL(SITE_URL), title: 'VIVAH Admin', robots: {index: false, follow: false},
  // installed on an iPhone/iPad it opens full screen, named "VIVAH Admin" (the install file for other devices is added by lib/admin/install.js)
  appleWebApp: {capable: true, title: 'VIVAH Admin', statusBarStyle: 'black'}};
export const viewport = {width: 'device-width', initialScale: 1, themeColor: '#0a0a0b'};

export default function AdminLayout({children}) {
  return (
    <html lang="en" className={fontVars}>
      <head />
      <body>{children}</body>
    </html>
  );
}
