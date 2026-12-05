import './admin.css';
import {SITE_URL} from '@/lib/seo';
import {fontVars} from '@/lib/fonts';
import {ADMIN_HOME} from '@/lib/adminPath';

export const metadata = {metadataBase: new URL(SITE_URL), title: 'VIVAH Admin', robots: {index: false, follow: false},
  // installed on an iPhone/iPad it opens full screen, named "VIVAH Admin"
  appleWebApp: {capable: true, title: 'VIVAH Admin', statusBarStyle: 'black'}};
export const viewport = {width: 'device-width', initialScale: 1, themeColor: '#0a0a0b'};

const INSTALL_EARLY = `addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__vivahInstall=e;dispatchEvent(new Event('vivah-installable'))});`
  + (process.env.NODE_ENV === 'production'
    ? `if('serviceWorker' in navigator)navigator.serviceWorker.register('/app-sw.js',{scope:${JSON.stringify(ADMIN_HOME)}}).catch(function(){});`
    : '');

export default function AdminLayout({children}) {
  return (
    <html lang="en" className={fontVars}>
      <head>
        {/* The install file and the "can be installed" signal must be there the moment the page
            loads: Android Chrome offers its one-tap install only once, early, and only to pages
            that already say they are an app. lib/admin/install.js picks up the saved offer. */}
        <link rel="manifest" href={ADMIN_HOME + '/manifest'} />
        <script dangerouslySetInnerHTML={{__html: INSTALL_EARLY}} />
      </head>
      <body>{children}</body>
    </html>
  );
}
