/* THE ARTIST — the photographer behind VIVAH: his portrait (cut out, on a transparent
   background), a camera focus box that locks onto his signature bald head, and a light
   glint that sweeps across it; the name, story and ways to get in touch appear beside.
   The motion is lib/site/artist.js (GSAP); this is the content. */
import {ARTIST} from '@/lib/studio';
import {contactWays} from '@/lib/profile';
import Films from './Films';
import {BrandIcon} from './BrandIcons';

const I = {
  cal: <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3 10h18M8 3v4M16 3v4" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>,
  msg: <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H8l-4 4z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>,
};

export default function Artist({profile}) {
  // his own ways to be reached, filled in from the admin (Contact tab)
  const reach = contactWays(profile);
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
              {/* plain static files (no image resizer): WebP from phone size up to sharp high-density screens, PNG as a last resort */}
              <picture>
                <source type="image/webp" srcSet="/artist-560.webp?v=2 560w, /artist.webp?v=2 900w, /artist-1350.webp?v=2 1350w, /artist-1800.webp?v=2 1800w"
                  sizes="(max-width: 900px) 92vw, 46vw" />
                <img src={`${ARTIST.portrait || '/artist.png'}?v=2`} alt={`${name || 'The photographer'}, wedding and event photographer`}
                  width={900} height={1280} loading="lazy" decoding="async" />
              </picture>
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
          {/* planned in two parts: the two main actions, then an even list of ways to reach him */}
          <div className="ar-cta ar-in">
            <a className="ar-btn pri" href="#booking">{I.cal}<span>Book a date</span></a>
            <a className="ar-btn" href="#contact">{I.msg}<span>Send a message</span></a>
          </div>
          {reach.length > 0 && (
            <ul className="ar-reach ar-in" aria-label={`Contact ${name || 'the photographer'}`}>
              {reach.map(w => (
                <li key={w.k}>
                  <a href={w.href} {...(w.ext ? {target: '_blank', rel: 'noopener noreferrer'} : {})}>
                    <span className="ar-ic"><BrandIcon k={w.k} uid="artist" /></span>
                    <span className="ar-rt"><small>{w.label}</small><b>{w.text}</b></span>
                    <span className="ar-go" aria-hidden="true">{w.ext ? '↗' : '→'}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <Films videos={(profile && profile.videos) || []} channel={(profile && profile.youtube) || ''} />
    </section>
  );
}
