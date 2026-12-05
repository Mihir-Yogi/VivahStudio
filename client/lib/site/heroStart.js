/* Where the homepage opens: a little way into the headline's scroll animation, with
   "THE ART OF" already coming in from the left and "CAPTURING EVERY EMOTION" from the
   right, so the first screen is never empty. P0 is that point (0…1 of the hero scroll).
   HEADLINE_START is inlined right after the headline's markup and puts the two lines in
   that exact place before any other script has loaded; lib/site/hero.js then carries on
   from P0. Keep the maths in step with render() in lib/site/hero.js. */
export const P0 = .07;

function placeHeadline(P) {
  const $ = id => document.getElementById(id), W = innerWidth;
  const a = $('l1'), b = $('l2'), cap = $('cap');
  if (!a || !b || !cap) return;
  const r = Math.min(1, P / .58), rise = Math.pow(1 - Math.min(1, P / .12), 3);
  a.style.transform = b.style.transform = 'none';
  const r1 = a.firstElementChild.getBoundingClientRect(), r2 = b.firstElementChild.getBoundingClientRect();
  const x1 = (.1 * W - r1.right) + ((1.02 * W - r1.left) - (.1 * W - r1.right)) * r;
  const x2 = (.9 * W - r2.left) + ((-.02 * W - r2.right) - (.9 * W - r2.left)) * r;
  a.style.transform = `translate3d(${x1}px,${rise * 34}vh,0)`;
  b.style.transform = `translate3d(${x2}px,${rise * 34}vh,0)`;
  cap.style.transform = `translate(-50%,calc(-50% + ${rise * 34}vh))`;
  a.style.opacity = b.style.opacity = cap.style.opacity = 1;
}

export const HEADLINE_START = `(${placeHeadline.toString()})(${P0});`;
