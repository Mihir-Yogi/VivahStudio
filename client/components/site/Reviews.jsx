import {EVENTS} from '@vivah/shared';

/* Happy-customer reviews, under the gallery. The two drifting rows of cards,
   arrows / drag / swipe, the rating count-up, the reveals and the review form
   are run by lib/site/reviews.js. */
const GOOGLE_G = (
  <svg viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
);

const LOCK = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>;
const EYE_OFF = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s4 7 10 7a9.700 9.700 0 0 0 5.400-1.600" /></svg>;
const BOLT = <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>;

// each card's accent; all but red follow the theme (see the colours at the top of site.css)
const HUES = [[200, 16, 46], ['var(--gold-rgb)'], ['var(--green-rgb)'], ['var(--ink-rgb)'], ['var(--pink-rgb)']];
const initials = n => n.split(/[\s&]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// the same cards the script draws, rendered on the server so the words are in the page itself
/* shown only when the server confirmed the reviewer's Google account (publicReview → verified) */
const GoogleVerified = () => (
  <span className="rv-vf" title="Written from a verified Google account" aria-label="Verified Google account">
    <svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.150-3.090-.380-4.550H24v9.020h12.940c-.580 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.480-1.450-.760-2.990-.760-4.590s.270-3.140.760-4.590l-7.980-6.190C.920 16.460 0 20.120 0 24c0 3.880.920 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>VERIFIED
  </span>
);

function ServerCard({r, i}) {
  const hue = HUES[i % HUES.length].join(',');
  return (
    <figure className="rv-card" style={{'--h': hue}}>
      <div className="rv-top"><span className="rv-q" aria-hidden="true">“</span>
        <span className="rv-st" aria-label={`${r.rating} out of 5`}>{'★'.repeat(r.rating)}<i>{'★'.repeat(5 - r.rating)}</i></span></div>
      <blockquote>{r.text}</blockquote>
      <figcaption><span className="rv-av">{initials(r.name)}</span><span className="rv-by"><b>{r.name}</b><em>{(r.event || '').toUpperCase()}</em></span>
        {r.verified ? <GoogleVerified /> : null}</figcaption>
    </figure>
  );
}

export default function Reviews({reviews = []}) {
  return (
    <section id="reviews" aria-labelledby="revTitle">
      <div className="rv-head">
        <div>
          <p className="g-kick">VIVAH — KIND WORDS</p>
          <h2 id="revTitle" className="rv-title">
            <span className="ln"><span>Happy families,</span></span>
            <span className="ln"><span>in their words.</span></span>
          </h2>
        </div>
        <div className="rv-score">
          <div className="rv-num" id="rvNum">0.0</div>
          <div className="rv-stars" aria-hidden="true"><span>★★★★★</span><span className="on" id="rvFill">★★★★★</span></div>
          <p className="rv-count" id="rvCount" />
        </div>
      </div>
      <div className="rv-rows" id="rvRows">
        {reviews.length ? <div className="rv-deck"><div className="rv-set">{reviews.slice(0, 12).map((r, i) => <ServerCard key={r.id} r={r} i={i} />)}</div></div> : null}
      </div>
      <div className="rv-ctrl">
        <button className="pill rv-arrow" id="rvPrev" type="button" aria-label="Previous reviews">←</button>
        <span className="rv-hint" id="rvHint">DRAG OR USE THE ARROWS TO EXPLORE</span>
        <button className="pill rv-arrow" id="rvNext" type="button" aria-label="Next reviews">→</button>
      </div>

      <div className="rv-write">
        <div className="rv-write-head">
          <p className="g-kick">SHARE YOUR STORY</p>
          <h3>Celebrated<br />with us?</h3>
          <p className="cp-txt">Tell other families how your day felt. You confirm it with your Google account, so every review here comes from a real client.</p>
        </div>
        <div className="rv-panel" id="rvPanel">
          {/* the three steps of writing a review; the bar slides along as you go */}
          <ol className="rv-steps" id="rvSteps" aria-label="Review steps">
            <li className="on">VERIFY</li><li>RATE &amp; WRITE</li><li>SHARED</li>
            <i className="rv-steps-bar" aria-hidden="true" />
          </ol>
          {/* reviews come only from signed-in Google accounts; the rest of the site needs no sign-in */}
          <div className="rv-gate" id="rvGate">
            <span className="rv-gate-ic" aria-hidden="true"><span className="rv-gate-g">{GOOGLE_G}</span></span>
            <p className="rv-gate-t">Every review here is real.</p>
            <p className="cp-txt">One tap with your Google account confirms it&apos;s you, then you&apos;re straight into your review. Your email is never shown.</p>
            {/* slide the G all the way right to open Google's secure sign-in */}
            <div className="rv-gwrap rv-slide idle" id="rvGWrap">
              <div className="rv-gglass">
                <span className="rv-slide-fill" aria-hidden="true" />
                <span className="rv-gglass-t" id="rvSlideT">Slide to continue with Google</span>
                <span className="rv-chev" aria-hidden="true"><i>›</i><i>›</i><i>›</i></span>
                <span className="rv-gglass-k" aria-hidden="true">{LOCK}</span>
                <button className="rv-knob" id="rvKnob" type="button" aria-label="Slide right, or press Enter, to continue with Google">
                  <span className="rv-knob-g">{GOOGLE_G}</span>
                  <svg className="rv-knob-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
                  <i className="rv-knob-spin" />
                </button>
              </div>
            </div>
            <ul className="rv-trust">
              <li>{LOCK}SECURED BY GOOGLE</li>
              <li>{EYE_OFF}EMAIL STAYS PRIVATE</li>
              <li>{BOLT}ONE TAP · NO PASSWORD</li>
            </ul>
            <p className="cp-err" id="rvGErr" role="alert" />
          </div>
          <form className="cp-form rv-form" id="rvForm" noValidate hidden>
            <div className="rv-who" id="rvWho">
              <span className="rv-who-av" id="rvWhoAv" />
              <span className="rv-who-t"><b id="rvWhoN" /><em><span className="rv-gmini" aria-hidden="true">{GOOGLE_G}</span>SIGNED IN WITH GOOGLE</em></span>
              <button type="button" className="rv-who-x" id="rvWhoX">NOT YOU?</button>
            </div>
            <div className="rv-rate" id="rvRate" role="radiogroup" aria-label="Your rating">
              <div className="rv-pick" id="rvPick">
                {[1, 2, 3, 4, 5].map(n => <button key={n} type="button" role="radio" aria-checked="false" aria-label={`${n} star${n > 1 ? 's' : ''}`} data-v={n}><span className="s">★</span></button>)}
              </div>
              <span className="rv-rate-t" id="rvRateT">TAP TO RATE</span>
            </div>
            <div className="f2">
              <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>
              <label>Celebration<select name="event" defaultValue=""><option value="">Choose…</option>{EVENTS.map(e => <option key={e}>{e}</option>)}</select></label>
            </div>
            <label>Your review<textarea name="text" rows={4} required minLength={10} maxLength={600} /><span className="rv-left" id="rvLeft">0 / 600</span></label>
            {/* left empty by people; bots fill it in */}
            <input className="rv-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <p className="cp-err" role="alert" />
            <button className="pill solid cp-send" type="submit">SEND YOUR REVIEW &nbsp;→</button>
          </form>
        </div>
      </div>
    </section>
  );
}
