'use client';
/* Starts the website's animations once the page is in the browser:
   three.js hero, gallery, lightbox and the GSAP booking calendar.
   Data comes from the server render (props) or, failing that, the API. */
import {useEffect} from 'react';
import {siteFallback} from '@vivah/shared';
import {api, onChange} from '@/lib/api';

// the intro's inline script normally runs before this; wait for it just in case
const introReady = () => new Promise(ok => {
  const t0 = performance.now();
  (function check() {
    if (window.VIVAH_INTRO || performance.now() - t0 > 3000) ok(window.VIVAH_INTRO);
    else setTimeout(check, 16);
  })();
});

export default function SiteRuntime({site, booking}) {
  useEffect(() => {
    const ac = new AbortController(), signal = ac.signal, parts = [];
    let alive = true;
    (async () => {
      const [{gsap}, {ScrollTrigger}, {startHero}, {startLightbox}, {startGallery}, {startBooking}, {startReviews}, {startArtist}] = await Promise.all([
        import('gsap'), import('gsap/ScrollTrigger'), import('@/lib/site/hero'), import('@/lib/site/lightbox'),
        import('@/lib/site/gallery'), import('@/lib/site/booking'), import('@/lib/site/reviews'), import('@/lib/site/artist')]);
      gsap.registerPlugin(ScrollTrigger);
      const data = site || await api('/site').catch(() => siteFallback());
      const cal = booking || await api('/calendar').catch(() => ({calendar:{booked:{}, leave:{}}, requests:[]}));
      const INTRO = (await introReady()) || {ok:false, q:1, vh:0, lite:false, first:true};
      if (!alive) return;

      let hero = null;
      const lb = startLightbox({signal, onToggle:v => hero && hero.setFrozen(v)});
      hero = startHero({hero:data.hero, intro:INTRO, openLB:lb.openLB, signal});
      parts.push(hero);
      parts.push(startGallery({items:data.gallery, openLB:lb.openLB, gsap, signal}));
      parts.push(startReviews({reviews:data.reviews || siteFallback().reviews, googleId:data.googleClientId, gsap, ScrollTrigger, signal}));
      parts.push(startArtist({gsap, signal}));
      parts.push(startBooking({calendar:cal.calendar, requests:cal.requests, gsap, ScrollTrigger, signal}));
    })();
    // the media manager (or another visitor) saved something: show it — but never
    // throw away a booking form someone is filling in, or their "request sent" note
    const busyBooking = () => {
      const p = document.getElementById('calPanel');
      return !!p && (p.contains(document.activeElement) || !!p.querySelector('.cp-ok') ||
        [...p.querySelectorAll('input, select, textarea')].some(x => x.value));
    };
    // a review that's still being written (or its thank-you note) is kept the same way
    const busyReview = () => {
      const p = document.getElementById('rvPanel');
      return !!p && (p.contains(document.activeElement) || !!p.querySelector('.cp-ok') ||
        [...p.querySelectorAll('input:not([name=website]), select, textarea')].some(x => x.value));
    };
    const stop = onChange(m => {
      if (m.scope === 'reviews') return;                       // a visitor's new review: don't reload the page under anyone reading
      if (m.scope === 'bookings' ? busyBooking() : busyReview()) return;
      location.reload();
    });
    return () => { alive = false; stop(); ac.abort(); parts.forEach(p => p.destroy()); };
  }, [site, booking]);
  return null;
}
