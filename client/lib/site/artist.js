/* =====================================================================
   THE ARTIST — the photographer's portrait comes into focus.
   As the section scrolls in, the photo pulls from soft to sharp like a
   lens focusing, while a camera autofocus box hunts and then locks onto
   his bald head (gold, "FOCUS LOCKED"); a glint of light then sweeps
   across it. On a computer the portrait leans gently toward the mouse.
   Without this script (or with reduced motion) everything simply shows.
   ===================================================================== */
import {$} from './util';

export function startArtist({gsap:G, signal}) {
  const sec = $('artist');
  if (!sec) return {destroy() {}};
  const frame = sec.querySelector('.ar-frame'), photo = sec.querySelector('.ar-photo'), glow = sec.querySelector('.ar-glow'),
    ring = sec.querySelector('.ar-ring'), shine = sec.querySelector('.ar-shine'), focus = $('arFocus'), af = $('arAf'), state = $('arState');
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  sec.classList.add('js');

  // the words rise in as they come into view
  const steps = [...sec.querySelectorAll('.ar-in, .ar-word')];
  steps.forEach((el, i) => { el.style.transitionDelay = `${Math.min(i, 8) * 60}ms`; });
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('on'); io.unobserve(e.target); }
  }), {rootMargin:'0px 0px -8% 0px'});
  steps.forEach(el => io.observe(el));

  let locked = null, sweep = null;
  const lock = on => {
    if (on === locked) return;
    locked = on;
    sweep?.kill(); sweep = null;
    // the moment focus locks, light sweeps across the bald head — then again every couple of seconds
    shine.style.opacity = on && !REDUCE ? 1 : 0;
    if (on && !REDUCE) sweep = G.fromTo(shine, {backgroundPosition:'120% 0'}, {backgroundPosition:'-20% 0', duration:.9, ease:'power2.inOut', repeat:-1, repeatDelay:1.6});
    focus.classList.toggle('locked', on); sec.classList.toggle('locked', on);
    af.textContent = on ? '● FOCUS LOCKED' : 'AF · SEARCHING';
    state.textContent = on ? 'LOCKED' : 'AF-C';
  };

  if (REDUCE) {
    lock(true);
    steps.forEach(el => el.classList.add('on'));
    return {destroy() { io.disconnect(); sec.classList.remove('js', 'locked'); }};
  }
  lock(false);

  // the focus pull, scrubbed by scroll
  const tl = G.timeline({
    scrollTrigger:{trigger:frame, start:'top 88%', end:'center 52%', scrub:.7, onUpdate:s => lock(s.progress > .93)},
  });
  tl.fromTo(photo, {filter:'blur(18px) brightness(.4) saturate(.5)', scale:1.07}, {filter:'blur(0px) brightness(1) saturate(1)', scale:1, ease:'none', duration:1}, 0)
    .fromTo(glow, {opacity:0, scale:.6}, {opacity:1, scale:1, ease:'none', duration:1}, 0)
    .fromTo(ring, {opacity:0, rotate:-40, scale:.85}, {opacity:1, rotate:0, scale:1, ease:'none', duration:1}, 0)
    // hunting: a loose box that wanders, then snaps tight onto the head
    .fromTo(focus, {opacity:0, scale:1.65, xPercent:-10, yPercent:12}, {opacity:1, scale:1.22, xPercent:7, yPercent:-5, ease:'none', duration:.5}, 0)
    .to(focus, {scale:1.1, xPercent:-4, yPercent:3, ease:'none', duration:.22}, .5)
    .to(focus, {scale:1, xPercent:0, yPercent:0, ease:'power3.out', duration:.28}, .72);

  // on a computer, the portrait leans gently toward the mouse
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const rx = G.quickTo(photo, 'rotationX', {duration:.8, ease:'power3.out'});
    const ry = G.quickTo(photo, 'rotationY', {duration:.8, ease:'power3.out'});
    frame.addEventListener('pointermove', e => {
      const r = frame.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - .5) * 8);
      rx(-((e.clientY - r.top) / r.height - .5) * 6);
    }, {signal});
    frame.addEventListener('pointerleave', () => { rx(0); ry(0); }, {signal});
  }

  return {
    destroy() {
      tl.scrollTrigger?.kill(); tl.kill(); sweep?.kill(); io.disconnect();
      G.set([photo, glow, ring, focus, shine], {clearProps:'all'});
      sec.classList.remove('js', 'locked');
    },
  };
}
