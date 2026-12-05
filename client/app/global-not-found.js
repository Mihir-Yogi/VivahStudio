/* The website's 404 page: shown for any address that doesn't exist (and for /admin on the
   live site). It keeps the studio's look and points visitors back to the work. */
import './not-found.css';
import {fontVars} from '@/lib/fonts';
import {THEME_BOOT} from '@/lib/site/theme';

export const metadata = {
  title: 'Page not found · VIVAH',
  description: 'This page doesn’t exist. Explore VIVAH’s wedding and baby shower photography and films, or check your date.',
  robots: {index: false, follow: true},
};

const LOGO = <svg viewBox="0 0 22 18" aria-hidden="true"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>;

export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVars} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{__html: THEME_BOOT}} /></head>
      <body>
        <header className="nf-top"><a className="nf-logo" href="/">{LOGO}VIVAH</a></header>
        <main className="nf">
          <span className="nf-code" aria-hidden="true">404</span>
          <p className="nf-kick">ERROR 404 — PAGE NOT FOUND</p>
          <h1>This frame <em>didn’t make the album.</em></h1>
          <p>The page you’re looking for has moved or never existed. The good stuff is just a click away.</p>
          <nav className="nf-links" aria-label="Helpful links">
            <a href="/">BACK TO HOME</a>
            <a href="/#gallery">SEE THE PORTFOLIO</a>
            <a href="/#booking">CHECK YOUR DATE</a>
            <a href="/#artist">CONTACT</a>
          </nav>
        </main>
      </body>
    </html>
  );
}
