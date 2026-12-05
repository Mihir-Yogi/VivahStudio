/* THE ARTIST — the photographer behind VIVAH: his portrait (cut out, on a transparent
   background), a camera focus box that locks onto his signature bald head, and a light
   glint that sweeps across it; the name, story and ways to get in touch appear beside.
   The motion is lib/site/artist.js (GSAP); this is the content. */
import {ARTIST} from '@/lib/studio';
import {contactWays} from '@/lib/profile';
import Films from './Films';

const I = {
  wa: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5A11 11 0 0 0 3.300 17.400L2 22l4.700-1.200A11 11 0 0 0 20.500 3.500zM12 20.100a9 9 0 0 1-4.600-1.300l-.3-.2-2.800.7.7-2.700-.2-.3A9 9 0 1 1 12 20.100zm5-6.700c-.3-.1-1.600-.8-1.900-.9s-.4-.1-.6.100-.7.900-.9 1.100-.3.200-.6.100a7.400 7.400 0 0 1-3.700-3.200c-.3-.5.300-.5.800-1.600.1-.2 0-.3 0-.5l-.9-2.100c-.2-.5-.5-.5-.6-.5h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200 5.200 5.200 0 0 0 1.100 2.700 11.900 11.900 0 0 0 4.500 4c1.700.7 2.300.8 3.200.6a2.700 2.700 0 0 0 1.800-1.300 2.200 2.200 0 0 0 .2-1.300c-.1-.1-.3-.2-.6-.3z" fill="currentColor" /></svg>,
  call: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
  mail: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>,
  ig: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="17.500" cy="6.500" r="1.100" fill="currentColor" /></svg>,
  cal: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>,
  yt: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.500" y="5.500" width="19" height="13" rx="3.500" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M10 9.300v5.400l4.600-2.700z" fill="currentColor" /></svg>,
  msg: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
};

export default function Artist({profile}) {
  // his own ways to be reached (filled in from the admin), then booking and the contact form
  const ways = [
    ...contactWays(profile).map(w => ({...w, label: w.k === 'ig' ? w.text : w.k === 'call' ? w.text : w.label})),
    {k: 'cal', label: 'Book a date', href: '#booking'},
    {k: 'msg', label: 'Send a message', href: '#contact'},
  ].filter(Boolean);
  const name = ARTIST.name.trim();
  const words = name ? name.split(/\s+/) : ['The eye', 'behind VIVAH'];

  return (
    <section id="artist" aria-labelledby="artistTitle">
      <div className="ar-wrap">
        <div className="ar-stage">
          <div className="ar-frame">
            <div className="ar-glow" aria-hidden="true" />
            <div className="ar-ring" aria-hidden="true" />
            <div className="ar-photo">
              {/* plain static files (no image resizer): small WebP for phones, larger WebP, PNG as a last resort */}
              <picture>
                <source type="image/webp" srcSet="/artist-560.webp 560w, /artist.webp 900w" sizes="(max-width: 900px) 92vw, 46vw" />
                <img src={ARTIST.portrait || '/artist.png'} alt={`${name || 'The photographer'}, wedding and event photographer`}
                  width={900} height={1280} loading="lazy" decoding="async" />
              </picture>
              <span className="ar-shine" aria-hidden="true" style={{'--cut': 'url(/artist-560.webp)'}} />
            </div>
            {/* a camera's autofocus box — it hunts, then locks onto the head */}
            <div className="ar-focus" id="arFocus" aria-hidden="true">
              <i /><i /><i /><i />
              <span className="ar-af" id="arAf">● FOCUS LOCKED</span>
            </div>
          </div>
          <div className="ar-hud" aria-hidden="true"><span>ISO 400</span><span>1/250</span><span>f/1.8</span><span id="arState">LOCKED</span></div>
        </div>

        <div className="ar-copy">
          <p className="g-kick ar-in">THE PHOTOGRAPHER</p>
          <h2 id="artistTitle" className="ar-name">
            {words.map((w, i) => <span className="ar-line" key={i}><span className="ar-word">{w}</span></span>)}
          </h2>
          {ARTIST.role && <p className="ar-role ar-in">{ARTIST.role}</p>}
          {ARTIST.signature && <p className="ar-sig ar-in"><span className="ar-dot" />{ARTIST.signature}</p>}
          <div className="ar-bio">
            {ARTIST.bio.filter(Boolean).map((p, i) => <p className="ar-in" key={i}>{p}</p>)}
          </div>
          {ARTIST.facts.length > 0 && (
            <dl className="ar-facts ar-in">
              {ARTIST.facts.slice(0, 3).map(f => <div key={f.label}><dt>{f.value}</dt><dd>{f.label}</dd></div>)}
            </dl>
          )}
          <nav className="ar-ways ar-in" aria-label={`Contact ${name || 'the photographer'}`}>
            {ways.map(w => (
              <a key={w.k} href={w.href} className={w.k === 'cal' ? 'pri' : ''} {...(w.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>
                {I[w.k]}<span>{w.label}</span>
              </a>
            ))}
          </nav>
        </div>
      </div>
      <Films videos={(profile && profile.videos) || []} channel={(profile && profile.youtube) || ''} />
    </section>
  );
}
