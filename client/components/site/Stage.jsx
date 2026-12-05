import {INTRO_SCRIPT} from '@/lib/intro';

/* The sticky first screen: DSLR intro, headline, 3D card canvas, header and footer bar.
   The intro's elements are changed by its own script before React hydrates,
   hence suppressHydrationWarning on them. */
export default function Stage({hasGallery = true}) {
  return (
    <>
      <div id="track">
        <main className="stage" id="stage">
          <div id="dslrGlow" suppressHydrationWarning />
          <canvas id="dslr" aria-hidden="true" suppressHydrationWarning />
          <div id="dslrLoad" suppressHydrationWarning>LOADING · 0%</div>
          <div id="dslrTxt" suppressHydrationWarning>
            <p className="k">VIVAH — BEHIND EVERY FRAME</p>
            <p className="t">Precision you never see. Emotion you always feel.</p>
          </div>
          <div id="dslrCue" suppressHydrationWarning><span>SCROLL</span><i /></div>
          <h1 aria-label="The Art of Capturing Every Emotion">
            <div className="hl" id="l1" aria-hidden="true"><span>THE ART OF</span></div>
            <div className="hl" id="l2" aria-hidden="true"><span>CAPTURING EVERY EMOTION</span></div>
          </h1>
          <div id="cap">Weddings, baby showers &amp; every celebration.</div>
          <div id="glow" />
          <div id="rule" />
          <canvas id="gl" />
          <header className="top">
            <a className="logo" href="#"><svg viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>VIVAH</a>
            <nav className="acts"><a href="#booking"><i />LET&apos;S TALK</a>{hasGallery ? <a href="#gallery">GALLERY<b /></a> : null}</nav>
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
      {/* starts the camera straight away, before the rest of the app has loaded */}
      <script dangerouslySetInnerHTML={{__html: INTRO_SCRIPT}} />
    </>
  );
}
