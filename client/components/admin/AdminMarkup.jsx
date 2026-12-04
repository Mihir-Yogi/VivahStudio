/* Media manager page markup. Behaviour lives in lib/admin/manager.js. */
const DOW = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

export default function AdminMarkup() {
  return (
    <>
      <header className="bar">
        <a className="logo" href="/"><svg viewBox="0 0 22 18"><path d="M11 0l11 18h-6.200L11 9.600 6.200 18H0z" /></svg>VIVAH</a>
        <span className="crumb sep">/</span><span className="crumb">MEDIA MANAGER</span>
        <span className="demo" id="storageTag" title="Uploads, featured work, the calendar and booking requests are saved by the VIVAH API.">SAVED ON THE SERVER</span>
        <div className="bar-acts">
          <button className="pill ghost" id="reset">RESET DEMO</button>
          <a className="pill solid" href="/" target="vivah-site">OPEN WEBSITE ↗</a>
        </div>
      </header>

      <main>
        <p className="warn" id="warn" hidden><b>Can’t reach the VIVAH API.</b> Start it with <code>npm run dev</code> in the project folder (it runs on port 4000), then reload this page.</p>
        <section className="sec">
          <div className="sec-head">
            <div><p className="kick">01 — FEATURED</p><h2>Featured work</h2></div>
            <p className="note">This mirrors the website&apos;s featured grid: <b>slots 1–6 land in the grid exactly as placed here.</b> Drag cards to swap them, drop files from your computer straight onto a slot, or click a slot to pick from the library.</p>
          </div>
          <div className="stage"><div className="fgrid" id="fgrid" /></div>
          <div className="ribbon">
            <p className="kick">SLOTS 7–8 · RIBBON ONLY — THEY SWEEP PAST IN THE 3D RIBBON BUT DON&apos;T LAND IN THE GRID</p>
            <div className="rgrid" id="rgrid" />
          </div>
        </section>

        <section className="sec">
          <div className="sec-head">
            <div><p className="kick">02 — LIBRARY <span id="count" /></p><h2>Gallery &amp; uploads</h2></div>
            <div className="toolbar">
              <span className="kick">NEW UPLOADS GO TO</span>
              <select className="sel" id="defcat" />
              <label className="pill solid">UPLOAD<input type="file" id="file" accept="image/*,video/*" multiple hidden /></label>
            </div>
          </div>
          <label className="drop" id="drop">
            <strong>Drop photos, GIFs or videos here</strong>
            <span>OR CLICK TO CHOOSE · JPG PNG WEBP GIF MP4 WEBM</span>
            <input type="file" accept="image/*,video/*" multiple hidden />
          </label>
          <p className="note" style={{marginBottom: 16}}>Ticked <b>Gallery</b> items appear in the website&apos;s Explore gallery in this order — <b>drag cards to reorder</b>. Drag any card onto a featured slot to feature it.</p>
          <div className="lib" id="lib" />
          <p className="foot-note" id="usage" />
        </section>

        <section className="sec" id="bookings">
          <div className="sec-head">
            <div><p className="kick">03 — BOOKINGS <span id="bkcount" /></p><h2>Calendar &amp; requests</h2></div>
            <p className="note">Click an upcoming date to book it for the <b>full day</b> or a <b>half day</b> with start and end times (red on the website), or mark <b>studio leave</b>. Past dates are locked. Customers only send a date and phone number — call them, then <b>Approve</b> and choose full day or half day with the hours. Gold numbers show waiting requests.</p>
          </div>
          <div className="bk">
            <div className="bk-cal">
              <div className="bk-top"><h3 id="bkM" /><div className="bk-nav"><button className="pill ghost" id="bkPrev" aria-label="Previous month">←</button><button className="pill ghost" id="bkNext" aria-label="Next month">→</button></div></div>
              <div className="bk-dow">{DOW.map(d => <span key={d}>{d}</span>)}</div>
              <div className="bk-grid" id="bkGrid" />
            </div>
            <div className="bk-ed" id="bkEd" />
          </div>
          <div className="sec-head" style={{margin: '36px 0 0'}}>
            <p className="kick">BOOKING REQUESTS FROM THE WEBSITE</p>
            <div className="rq-tabs" id="rqTabs"><button className="pill solid" data-f="pending">PENDING</button><button className="pill ghost" data-f="all">ALL</button></div>
          </div>
          <div className="reqs" id="reqs" />
        </section>

        <section className="sec" id="reviewsAdmin">
          <div className="sec-head">
            <div><p className="kick">04 — REVIEWS <span id="rvcount" /></p><h2>Happy customers</h2></div>
            <p className="note">Shown under the website&apos;s gallery, in this order. The layout adapts: one review gets a large spotlight card, a few sit side by side, and many drift past in rows. With none, only the review form shows. Customers must <b>sign in with Google</b> to write a review (one per account), and it shows on the website <b>straight away</b>. New ones are marked here in green with the verified email only you can see — untick <b>On website</b> to hide one, or <b>Delete review</b> to remove it for good. You can also add reviews your clients sent you another way (ask their permission first).</p>
          </div>
          <form className="rv-new" id="rvNew">
            <label className="fld"><span>CLIENT NAME</span><input name="name" maxLength={80} required placeholder="e.g. Ananya & Rohan" /></label>
            <label className="fld"><span>CELEBRATION</span><input name="event" maxLength={60} placeholder="e.g. Wedding" /></label>
            <label className="fld"><span>STARS</span><select name="rating" defaultValue="5">{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{'★'.repeat(n)}</option>)}</select></label>
            <label className="fld wide"><span>WHAT THEY SAID</span><textarea name="text" maxLength={600} rows={2} required /></label>
            <button className="pill solid" type="submit">ADD REVIEW</button>
          </form>
          <div className="rv-list" id="rvList" />
        </section>
      </main>

      <div className="modal" id="modal">
        <div className="sheet">
          <header><h3 id="mtitle" /><button className="pill ghost" id="mclose">CLOSE ✕</button></header>
          <div className="pick" id="pick" />
          <footer id="mfoot">
            <button className="pill ghost" id="mclear">EMPTY THIS SLOT</button>
            <label className="pill solid">UPLOAD NEW<input type="file" id="mfile" accept="image/*,video/*" hidden /></label>
          </footer>
        </div>
      </div>
      <div id="toast" />
    </>
  );
}
