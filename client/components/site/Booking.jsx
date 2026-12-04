/* Booking calendar section. The month grid and side panel are filled and
   animated by lib/site/booking.js (GSAP). */
export default function Booking() {
  return (
    <section id="booking" aria-labelledby="bookTitle">
      <div className="cal-head">
        <div>
          <p className="g-kick">VIVAH STUDIO — AVAILABILITY</p>
          <h2 id="bookTitle">Book your<br />date.</h2>
        </div>
        <p className="cal-intro">Pick a free date to send a booking request. <b>Red dates are booked</b>, striped dates the studio is away, and gold dates already have a request waiting.</p>
      </div>
      <div className="cal-wrap">
        <div className="cal">
          <div className="cal-top">
            <div>
              <div className="cal-month" aria-live="polite"><span className="mt"><span id="calM" /> <em id="calY" /></span></div>
              <span id="calStat" />
              <span id="calNow" />
            </div>
            <div className="cal-nav">
              <button className="pill cal-arrow" id="calPrev" type="button" aria-label="Previous month">←</button>
              <button className="pill" id="calToday" type="button">TODAY</button>
              <button className="pill cal-arrow" id="calNext" type="button" aria-label="Next month">→</button>
            </div>
          </div>
          <div className="cal-dow" aria-hidden="true">
            {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map(d => <span key={d}>{d}</span>)}
          </div>
          <div className="cal-grid" id="calGrid" />
          <div className="cal-legend">
            <span><i className="lg" />FREE</span><span><i className="lg part" />HALF DAY BOOKED</span><span><i className="lg booked" />FULL DAY BOOKED</span>
            <span><i className="lg leave" />STUDIO LEAVE</span><span><i className="lg req" />REQUESTED</span>
          </div>
        </div>
        <aside className="cal-panel" id="calPanel" aria-live="polite" />
      </div>
    </section>
  );
}
