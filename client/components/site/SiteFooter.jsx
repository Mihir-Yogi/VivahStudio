/* The website's footer: an invitation to book, the work and contact details, and a
   large wordmark. Contact details come from the admin (Contact tab); empty ones are hidden.
   There is deliberately no link to the admin here. */
import {CATEGORIES} from '@vivah/shared';
import {STUDIO} from '@/lib/studio';
import {contactWays} from '@/lib/profile';
import CookieSettings from './CookieSettings';
import ThemeToggle from './ThemeToggle';

const LOGO = <svg viewBox="0 0 22 18" aria-hidden="true"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>;
const ARROW = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

export default function SiteFooter({profile}) {
  const now = new Date(), year = now.getFullYear();
  const season = now.getMonth() >= 9 ? year + 1 : year; // from October, talk about next year
  // short and text-only: the full contact cards with icons are in the photographer's section
  const contact = contactWays(profile).map(c => ({...c, text: c.k === 'wa' ? 'WhatsApp' : c.k === 'yt' ? 'YouTube' : c.k === 'ig' ? 'Instagram' : c.text}));

  return (
    <footer className="site-foot">
      <div className="sf-cta">
        <p className="sf-kick">NOW BOOKING {season} &amp; {season + 1} CELEBRATIONS</p>
        <h2 className="sf-title">Let’s tell your story,<br /><em>beautifully.</em></h2>
        <div className="sf-cta-row">
          <p className="sf-lede">Every family, every ritual, every quiet glance — captured with care and delivered as photographs and films you’ll treasure for generations.</p>
          <a className="sf-btn" href="/#booking">CHECK YOUR DATE {ARROW}</a>
        </div>
      </div>

      <div className="sf-grid">
        <div className="sf-brand">
          <a className="sf-logo" href="/">{LOGO}VIVAH</a>
          <p>{STUDIO.tagline}</p>
          {profile && profile.city && <p className="sf-city">{profile.city}</p>}
        </div>
        <nav className="sf-col" aria-label="Explore">
          <h3>EXPLORE</h3>
          <a href="/#gallery">Portfolio</a>
          <a href="/#artist">The artist</a>
          <a href="/#reviews">Kind words</a>
          <a href="/#booking">Book a date</a>
        </nav>
        <div className="sf-col">
          <h3>WHAT I SHOOT</h3>
          {CATEGORIES.map(c => <span key={c}>{c === 'Films' ? 'Cinematic films' : c}</span>)}
        </div>
        <div className="sf-col">
          <h3>SAY HELLO</h3>
          {contact.length ? contact.map(c => (
            <a key={c.label} href={c.href} {...(c.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>{c.text}</a>
          )) : (
            <>
              <span>Already know your date? Check it on the calendar.</span>
              <a href="/#booking" className="sf-link">Check your date →</a>
            </>
          )}
        </div>
      </div>

      <div className="sf-mark" aria-hidden="true">VIVAH</div>

      <div className="sf-base">
        <span>© {year} {STUDIO.name.toUpperCase()} · ALL RIGHTS RESERVED</span>
        <span className="sf-own">ALL PHOTOGRAPHS &amp; FILMS ARE THE PROPERTY OF {STUDIO.name.toUpperCase()}</span>
        <span className="sf-legal"><a href="/privacy">PRIVACY POLICY</a><CookieSettings /><ThemeToggle variant="text" /><a href="#" className="sf-top">BACK TO TOP ↑</a></span>
      </div>
    </footer>
  );
}
