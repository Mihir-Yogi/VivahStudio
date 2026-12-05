/* Admin markup: a sign-in screen, then four tabs — Gallery, Bookings, Reviews, Contact.
   Behaviour lives in lib/admin/shell.js (sign-in, tabs) and lib/admin/manager.js (the work). */
const DOW = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

const LOGO = <svg viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>;
const I = {
  gallery: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10" r="1.8" /><path d="M21 16l-5-5-8 9" /></svg>,
  bookings: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M3 10h18M8 3v4M16 3v4" /><path d="M8.5 15l2 2 4-4" /></svg>,
  reviews: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3.5l2.6 5.300 5.900.900-4.250 4.100 1 5.800L12 16.900 6.750 19.600l1-5.800L3.500 9.700l5.900-.900z" /></svg>,
  lock: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>,
  contact: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="16" rx="2.5" /><circle cx="9" cy="10.5" r="2.3" /><path d="M5.5 17c.6-2 2-3 3.500-3s2.900 1 3.500 3M14.5 9.500h4M14.5 13h3" /></svg>,
  play: <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.500z" /></svg>,
  upload: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>,
};

function Tabs({className}) {
  return (
    <nav className={className} aria-label="Admin sections">
      <a href="#gallery" data-tab="gallery">{I.gallery}<span>Gallery</span></a>
      <a href="#bookings" data-tab="bookings">{I.bookings}<span>Bookings</span><b className="tbadge" data-badge="bookings" hidden /></a>
      <a href="#reviews" data-tab="reviews">{I.reviews}<span>Reviews</span><b className="tbadge" data-badge="reviews" hidden /></a>
      <a href="#contact" data-tab="contact">{I.contact}<span>Contact</span></a>
    </nav>
  );
}

export default function AdminMarkup() {
  return (
    <>
      {/* ---------- sign in ---------- */}
      <div className="login" id="login" hidden>
        <form className="login-card" id="loginForm" noValidate>
          <a className="logo" href="/">{LOGO}VIVAH</a>
          <span className="login-ic">{I.lock}</span>
          <h1>VIVAH admin</h1>
          <p className="note">Sign in to manage your gallery, bookings, reviews and contact details.</p>
          <label className="fld"><span>PASSWORD</span><input type="password" id="loginPw" autoComplete="current-password" required /></label>
          <label className="keep"><input type="checkbox" id="loginKeep" /> Keep me signed in on this device for 30 days</label>
          <button className="pill solid big" type="submit" id="loginGo">SIGN IN</button>
          <p className="login-err" id="loginErr" role="alert" />
          <p className="login-foot">Only use “keep me signed in” on your own phone or computer.</p>
        </form>
      </div>

      {/* ---------- the admin ---------- */}
      <div className="app" id="app" hidden>
        <header className="bar">
          <a className="logo" href="/" target="vivah-site">{LOGO}VIVAH</a>
          <span className="crumb">ADMIN</span>
          <Tabs className="tabs" />
          <div className="bar-acts">
            <button className="pill solid" id="installApp" type="button" hidden>INSTALL<span className="lg"> APP</span></button>
            <a className="pill ghost" href="/" target="vivah-site"><span className="lg">VIEW </span>WEBSITE ↗</a>
            <button className="pill ghost" id="signout" type="button" hidden>SIGN OUT</button>
          </div>
        </header>

        <main>
          <p className="warn" id="warn" hidden><b>Can’t reach the VIVAH server.</b> Check your internet connection and reload this page.</p>

          {/* ===== 1 · GALLERY ===== */}
          <section className="panel" id="tab-gallery" data-panel="gallery">
            <div className="p-head">
              <div><p className="kick">01 — GALLERY <span id="count" /></p><h1>Photos &amp; films</h1></div>
              <div className="subtabs" data-subtabs="gallery">
                <button type="button" data-sub="library">All photos &amp; videos</button>
                <button type="button" data-sub="featured">Homepage showcase</button>
              </div>
            </div>

            <div className="sub" data-subpanel="gallery:library">
              <label className="drop" id="drop">
                <span className="drop-ic">{I.upload}</span>
                <strong>Add photos or videos</strong>
                <span>Tap to choose, or drag files here · JPG PNG WEBP GIF MP4 WEBM</span>
                <input type="file" accept="image/*,video/*" multiple hidden />
              </label>
              <div className="toolbar">
                <span className="kick">NEW UPLOADS GO IN</span>
                <select className="sel" id="defcat" aria-label="Category for new uploads" />
                <label className="pill solid">{I.upload} UPLOAD<input type="file" id="file" accept="image/*,video/*" multiple hidden /></label>
              </div>
              <div className="lib-head">
                <ul className="howto">
                  <li><b>On website</b> — switch on to show it in the website’s gallery.</li>
                  <li><b>☆ Homepage</b> — put it in the big showcase at the top of the website.</li>
                  <li>New uploads always appear <b>first</b>.</li>
                </ul>
                <div className="sortsw" id="libSort" role="group" aria-label="Order"><button type="button" data-s="new">Newest first</button><button type="button" data-s="old">Oldest first</button></div>
              </div>
              <div className="lib" id="lib" />
              <p className="foot-note" id="usage" />
            </div>

            <div className="sub" data-subpanel="gallery:featured" hidden>
              <p className="note lead">This is the showcase visitors see first on the homepage. <b>Spots 1–6 form the grid</b>; tap a spot to choose what goes there, or drag spots to swap them. Spots marked <b>AUTO</b> show your newest photos until you choose.</p>
              <div className="stage"><div className="fgrid" id="fgrid" /></div>
              <div className="ribbon">
                <p className="kick">SPOTS 7–8 · THEY SWEEP PAST IN THE OPENING ANIMATION BUT DON’T STAY IN THE GRID</p>
                <div className="rgrid" id="rgrid" />
              </div>
            </div>
          </section>

          {/* ===== 2 · BOOKINGS ===== */}
          <section className="panel" id="tab-bookings" data-panel="bookings" hidden>
            <div className="p-head">
              <div><p className="kick">02 — BOOKINGS <span id="bkcount" /></p><h1>Bookings</h1></div>
              <div className="subtabs" data-subtabs="bookings">
                <button type="button" data-sub="requests">Requests<b className="tbadge" data-badge="bookings" hidden /></button>
                <button type="button" data-sub="calendar">Calendar</button>
              </div>
            </div>

            <div className="sub" data-subpanel="bookings:requests">
              <p className="note lead">Families ask for a date on the website. <b>Call them</b>, then tap <b>Approve</b> and choose full day or half day — the date turns red on the website. Questions from the contact form show here too, marked <b>NEW MESSAGE</b>.</p>
              <div className="rq-tabs" id="rqTabs"><button className="pill solid" data-f="pending">WAITING</button><button className="pill ghost" data-f="all">ALL</button></div>
              <div className="reqs" id="reqs" />
            </div>

            <div className="sub" data-subpanel="bookings:calendar" hidden>
              <p className="note lead">Tap a date to <b>book</b> it (full or half day), mark a <b>leave</b> day, or make it <b>free</b> again. Gold numbers show requests waiting for that date.</p>
              <div className="bk">
                <div className="bk-cal">
                  <div className="bk-top"><h3 id="bkM" /><div className="bk-nav"><button className="pill ghost" id="bkPrev" aria-label="Previous month">←</button><button className="pill ghost" id="bkNext" aria-label="Next month">→</button></div></div>
                  <div className="bk-dow">{DOW.map(d => <span key={d}>{d}</span>)}</div>
                  <div className="bk-grid" id="bkGrid" />
                  <div className="bk-key"><span className="k free">Free</span><span className="k part">Part booked</span><span className="k booked">Booked</span><span className="k leave">Leave</span></div>
                </div>
                <div className="bk-ed" id="bkEd" />
              </div>
            </div>
          </section>

          {/* ===== 3 · REVIEWS ===== */}
          <section className="panel" id="tab-reviews" data-panel="reviews" hidden>
            <div className="p-head">
              <div><p className="kick">03 — REVIEWS <span id="rvcount" /></p><h1>Reviews</h1></div>
              <button className="pill solid" type="button" id="rvAddBtn">+ ADD A REVIEW</button>
            </div>
            <p className="note lead">Families sign in with Google to write a review, and it shows on the website <b>straight away</b>. New ones are marked <b className="g">green</b>. Untick <b>On website</b> to hide one, or <b>Delete</b> to remove it for good.</p>
            <form className="rv-new" id="rvNew" hidden>
              <label className="fld"><span>CLIENT NAME</span><input name="name" maxLength={80} required placeholder="e.g. Ananya & Rohan" /></label>
              <label className="fld"><span>CELEBRATION</span><input name="event" maxLength={60} placeholder="e.g. Wedding" /></label>
              <label className="fld"><span>STARS</span><select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select></label>
              <label className="fld wide"><span>WHAT THEY SAID</span><textarea name="text" maxLength={600} rows={3} required /></label>
              <p className="note wide">Only add words a client sent you another way (WhatsApp, email…) — and ask them first.</p>
              <div className="row wide"><button className="pill solid" type="submit">SAVE REVIEW</button><button className="pill ghost" type="button" id="rvAddCancel">CANCEL</button></div>
            </form>
            <div className="rq-tabs" id="rvTabs"><button className="pill solid" data-f="all">ALL</button><button className="pill ghost" data-f="new">NEW</button><button className="pill ghost" data-f="hidden">HIDDEN</button></div>
            <div className="rv-list" id="rvList" />
          </section>

          {/* ===== 4 · CONTACT ===== */}
          <section className="panel" id="tab-contact" data-panel="contact" hidden>
            <div className="p-head">
              <div><p className="kick">04 — CONTACT</p><h1>Contact &amp; films</h1></div>
              <span className="ct-saved" id="ctState" aria-live="polite" />
            </div>
            <p className="note lead">These show on the website: at the bottom of every page and next to your photo. Anything left empty is simply not shown. Press <b>Save details</b> after making changes.</p>

            <form className="ct-form" id="ctForm" noValidate>
              <label className="fld"><span>PHONE NUMBER</span><input name="phone" type="tel" inputMode="tel" maxLength={30} autoComplete="off" placeholder="+91 98765 43210" /></label>
              <label className="fld"><span>WHATSAPP NUMBER</span><input name="whatsapp" type="tel" inputMode="tel" maxLength={30} autoComplete="off" placeholder="98765 43210" /></label>
              <label className="fld"><span>EMAIL</span><input name="email" type="email" inputMode="email" maxLength={120} autoComplete="off" placeholder="name@gmail.com" /></label>
              <label className="fld"><span>CITY</span><input name="city" maxLength={60} autoComplete="off" placeholder="Ahmedabad, Gujarat" /></label>
              <label className="fld"><span>INSTAGRAM NAME OR LINK</span><input name="instagram" maxLength={120} autoComplete="off" placeholder="@yourname" /></label>
              <label className="fld"><span>YOUTUBE CHANNEL LINK</span><input name="youtube" type="url" inputMode="url" maxLength={200} autoComplete="off" placeholder="https://youtube.com/@yourchannel" /></label>
              <div className="ct-save">
                <button className="pill solid big" type="submit" id="ctSave" disabled>SAVE DETAILS</button>
                <span className="ct-note" id="ctNote" aria-live="polite" />
              </div>
            </form>

            <div className="ct-films">
              <div className="ct-films-head">
                <div><p className="kick">FILMS ON YOUTUBE <span id="ctCount" /></p><h2>Your edited films</h2></div>
                <p className="note">Paste the link of a film you posted on YouTube. It shows on the website next to your photo and plays right there. The title comes from YouTube; you can change it. Films save as soon as you add, move or remove them.</p>
              </div>
              <form className="ct-add" id="ctAdd" noValidate>
                <input name="url" type="url" inputMode="url" maxLength={200} autoComplete="off" placeholder="https://youtu.be/…" aria-label="YouTube video link" />
                <button className="pill solid" type="submit">+ ADD FILM</button>
              </form>
              <p className="ct-note ct-add-note" id="ctAddNote" aria-live="polite" />
              <div className="ct-list" id="ctList" />
            </div>
          </section>

        </main>

        <Tabs className="bnav" />
      </div>

      {/* how to install the admin when the browser can't do it in one tap (iPhone, some Android browsers) */}
      <div className="modal" id="installGuide" role="dialog" aria-modal="true" aria-labelledby="igTitle">
        <div className="sheet ig-sheet">
          <header><h3 id="igTitle">Install VIVAH Admin</h3><button className="pill ghost" id="igClose" type="button">CLOSE ✕</button></header>
          <div className="ig-body">
            <ol className="ig-steps" id="igSteps" />
            <p className="ig-note" id="igNote" />
          </div>
        </div>
      </div>

      <div className="modal" id="modal">
        <div className="sheet">
          <header><h3 id="mtitle" /><button className="pill ghost" id="mclose">CLOSE ✕</button></header>
          <div className="pick" id="pick" />
          <footer id="mfoot">
            <button className="pill ghost" id="mclear">EMPTY THIS SPOT</button>
            <label className="pill solid">UPLOAD NEW<input type="file" id="mfile" accept="image/*,video/*" hidden /></label>
          </footer>
        </div>
      </div>
      {/* fit to frame: how a picture sits in its homepage card (the gallery always shows the original) */}
      <div className="modal" id="frameEd" role="dialog" aria-modal="true" aria-labelledby="feTitle">
        <div className="sheet fe-sheet">
          <header><h3 id="feTitle">Fit to frame</h3><button className="pill ghost" id="feClose" type="button">CLOSE ✕</button></header>
          <div className="fe-body">
            <div className="fe-modes">
              <button className="pill" type="button" data-m="fill">FILL THE FRAME</button>
              <button className="pill" type="button" data-m="fit">SHOW WHOLE PHOTO</button>
            </div>
            <div className="fe-frame" id="feFrame" />
            <label className="fe-zoom" id="feZoomRow"><span>ZOOM</span><input type="range" id="feZoom" min="1" max="4" step="0.01" /></label>
            <p className="note" id="feHint" />
          </div>
          <footer>
            <button className="pill ghost" id="feReset" type="button">AUTOMATIC</button>
            <button className="pill solid" id="feSave" type="button">SAVE</button>
          </footer>
        </div>
      </div>
      <div id="toast" role="status" />
    </>
  );
}
