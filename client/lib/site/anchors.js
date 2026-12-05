/* =====================================================================
   IN-PAGE LINKS — "Check your date", "Gallery", "Back to top"…
   They glide to their section without leaving "#booking" in the address,
   so a later reload (by the visitor, or the live update when a booking
   changes) stays where the visitor is instead of jumping back to the
   calendar. Arriving from another page with /#booking still lands on the
   calendar once; the address is then cleaned.
   Only plain section names are touched — never the Google sign-in return
   (#access_token=…), which reviews.js reads.
   ===================================================================== */
const SECTION = /^#([a-z][\w-]*)?$/i;
const smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
const clean = () => history.replaceState(history.state, '', location.pathname + location.search);

function go(hash, behavior) {
  if (hash === '#' || hash === '') { scrollTo({top:0, behavior}); return true; }
  const el = document.getElementById(hash.slice(1));
  if (!el || el.offsetParent === null && getComputedStyle(el).display === 'none') return false;
  el.scrollIntoView({behavior, block:'start'});
  return true;
}

export function startAnchors({signal}) {
  // links on this page: #booking, /#booking (when already on the home page), # (top)
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.getAttribute('href'), location.href);
    if (url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search || !SECTION.test(url.hash || '#')) return;
    if (!go(url.hash, smooth())) return; // unknown section: let the browser handle it
    e.preventDefault();
    if (location.hash) clean();
  }, {signal});

  // arrived with a section in the address (e.g. from the 404 page or the Google sign-in return):
  // land there now that the page has its full height, then clean the address
  if (location.hash && SECTION.test(location.hash)) {
    const hash = location.hash;
    setTimeout(() => { go(hash, 'auto'); clean(); }, 0);
  }
  // the back-to-top button shows once the visitor is past the first screen (the hero's scroll track)
  const top = document.getElementById('toTop'), track = document.getElementById('track');
  if (top) {
    let queued = false;
    const check = () => {
      queued = false;
      const show = scrollY > Math.max(innerHeight, (track ? track.offsetHeight : 0) - innerHeight * .5);
      top.classList.toggle('show', show); top.tabIndex = show ? 0 : -1;
    };
    window.addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(check); } }, {passive:true, signal});
    window.addEventListener('resize', check, {signal});
    check();
  }

  // a section typed or pasted into the address on this page: the browser has already scrolled there
  window.addEventListener('hashchange', () => { if (location.hash && SECTION.test(location.hash) && document.getElementById(location.hash.slice(1))) clean(); }, {signal});
}
