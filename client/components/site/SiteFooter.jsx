/* The website's footer: an invitation to book, the studio's work and contact details,
   and a large wordmark. Contact details come from lib/studio.js (empty ones are hidden).
   There is deliberately no link to the studio admin here. */
import {CATEGORIES} from '@vivah/shared';
import {STUDIO} from '@/lib/studio';
import CookieSettings from './CookieSettings';

const LOGO = <svg viewBox="0 0 22 18" aria-hidden="true"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>;
const ARROW = <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

export default function SiteFooter() {
  const now = new Date(), year = now.getFullYear();
  const season = now.getMonth() >= 9 ? year + 1 : year; // from October, talk about next year
  const contact = [
    STUDIO.email && {label: 'Email', text: STUDIO.email, href: `mailto:${STUDIO.email}`},
    STUDIO.phone && {label: 'Call', text: STUDIO.phone, href: `tel:${STUDIO.phone.replace(/[^\d+]/g, '')}`},
    STUDIO.whatsapp && {label: 'WhatsApp', text: 'Message us', href: `https://wa.me/${STUDIO.whatsapp.replace(/\D/g, '')}`, ext: true},
    STUDIO.instagram && {label: 'Instagram', text: '@' + STUDIO.instagram.replace(/^@/, ''), href: `https://instagram.com/${STUDIO.instagram.replace(/^@/, '')}`, ext: true},
    STUDIO.youtube && {label: 'YouTube', text: 'Watch our films', href: STUDIO.youtube, ext: true},
  ].filter(Boolean);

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
          {STUDIO.city && <p className="sf-city">{STUDIO.city}</p>}
        </div>
        <nav className="sf-col" aria-label="Explore">
          <h3>EXPLORE</h3>
          <a href="/#gallery">Portfolio</a>
          <a href="/#artist">The artist</a>
          <a href="/#reviews">Kind words</a>
          <a href="/#booking">Book a date</a>
          <a href="/#contact">Contact</a>
        </nav>
        <div className="sf-col">
          <h3>WHAT WE CAPTURE</h3>
          {CATEGORIES.map(c => <span key={c}>{c === 'Films' ? 'Cinematic films' : c}</span>)}
        </div>
        <div className="sf-col">
          <h3>SAY HELLO</h3>
          {contact.length ? contact.map(c => (
            <a key={c.label} href={c.href} {...(c.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>
              <i>{c.label}</i>{c.text}
            </a>
          )) : (
            <>
              <span>Questions about packages or your shoot? Send us a note — the studio will get back to you.</span>
              <a href="/#contact" className="sf-link">Send a message →</a>
            </>
          )}
        </div>
      </div>

      <div className="sf-mark" aria-hidden="true">VIVAH</div>

      <div className="sf-base">
        <span>© {year} {STUDIO.name.toUpperCase()} · ALL RIGHTS RESERVED</span>
        <span className="sf-own">ALL PHOTOGRAPHS &amp; FILMS ARE THE PROPERTY OF {STUDIO.name.toUpperCase()}</span>
        <span className="sf-legal"><a href="/privacy">PRIVACY POLICY</a><CookieSettings /><a href="#" className="sf-top">BACK TO TOP ↑</a></span>
      </div>
    </footer>
  );
}
