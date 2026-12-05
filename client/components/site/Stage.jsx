import {HEADLINE_START} from '@/lib/site/heroStart';
import ThemeToggle from './ThemeToggle';

/* The sticky first screen: headline, 3D card canvas, header and footer bar. */
export default function Stage({hasGallery = true}) {
  return (
    <>
      <div id="track">
        <main className="stage" id="stage">
          {/* photo ribbon, far side: under the headline */}
          <canvas id="gl" />
          <h1 aria-label="The Art of Capturing Every Emotion">
            <div className="hl" id="l1" aria-hidden="true" suppressHydrationWarning><span>THE ART OF</span></div>
            <div className="hl" id="l2" aria-hidden="true" suppressHydrationWarning><span>CAPTURING EVERY EMOTION</span></div>
          </h1>
          <div id="cap" suppressHydrationWarning>Weddings, baby showers &amp; every celebration.</div>
          {/* puts the headline in its opening place straight away, before the rest of the page's scripts */}
          <script dangerouslySetInnerHTML={{__html: HEADLINE_START}} />
          <div id="rule" />
          {/* photo ribbon, near side and the landed grid: over the headline */}
          <canvas id="glf" aria-hidden="true" />
          <header className="top">
            <a className="logo" href="#"><svg viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>VIVAH</a>
            <nav className="acts"><a href="#booking"><i />LET&apos;S TALK</a>{hasGallery ? <a href="#gallery">GALLERY<b /></a> : null}<ThemeToggle /></nav>
          </header>
          <footer className="bot">
            <p>Timeless photography and cinematic films for weddings, baby showers and life&apos;s most precious celebrations.</p>
            <div className="mid">WEDDINGS<s>/</s>PRE-WEDDING<s>/</s>BABY SHOWER<s>/</s>FILMS</div>
            <div className="r">VIEW SHOWREEL</div>
          </footer>
          <button className="pill" id="explore">EXPLORE GALLERY <span>→</span></button>
          <div id="name" />
        </main>
      </div>
    </>
  );
}
