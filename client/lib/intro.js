/* =====================================================================
   DSLR INTRO — the camera comes apart while you scroll, before the headline.
   Runs on its own, straight away (no three.js, no React, no API): the page
   inlines this function right after the intro's markup, so the camera shows
   as soon as its first frame arrives — before the rest of the app loads.
   Frames have the background already removed: /dslr/f001–f184.webp (1280px, desktop),
   /dslr/m/f001–f092.webp (960px, every other frame: phones, slow or data-saver connections).
   The site runtime reads VIVAH_INTRO.q (0…1) to bring the headline in after.
   Keep this function self-contained: it is sent to the browser as source text.
   ===================================================================== */
export function vivahIntro() {
  window.VIVAH_INTRO = (() => {
    const $ = id => document.getElementById(id);
    const cv = $('dslr'), ctx = cv.getContext('2d'), load = $('dslrLoad'), glow = $('dslrGlow'), txt = $('dslrTxt'), cue = $('dslrCue');
    const conn = navigator.connection || {};
    const lite = Math.min(screen.width, screen.height) < 700 || !!conn.saveData || /2g|3g/.test(conn.effectiveType || '');
    const N = lite ? 92 : 184, DIR = lite ? '/dslr/m/' : '/dslr/';
    // touch screens: a swipe travels far less than a mouse wheel spins, so the intro is shorter there
    const touch = matchMedia('(pointer: coarse)').matches;
    const api = {ok:true, q:0, vh:touch ? 150 : 260, touch, lite, onFail:null, onFirst:null, first:false};
    const sp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)));

    // can't reach the frames (e.g. the page was opened as a saved/offline copy): skip the intro
    function fail() {
      if (!api.ok) return;
      api.ok = false; api.vh = 0; api.q = 1;
      for (const el of [cv, load, glow, txt, cue]) el.style.display = 'none';
      api.onFail && api.onFail();
    }
    if (!/^https?:$|^file:$/.test(location.protocol)) { fail(); return api; }

    // load order: frame 1 first, then a coarse spread of frames across the whole
    // animation, then fill in the gaps — so scrubbing works long before all are in
    const imgs = new Array(N), order = [], seen = new Set();
    for (const s of [N, 24, 12, 6, 3, 1]) for (let i = 0; i < N; i += s) if (!seen.has(i)) { seen.add(i); order.push(i); }
    let next = 0, done = 0;
    const pump = () => {
      if (next >= N || !api.ok) return;
      const i = order[next++], im = new Image();
      im.decoding = 'async';
      im.src = `${DIR}f${String(i + 1).padStart(3, '0')}.webp?v=3`; // v=3: re-cut from the 1280px originals (highlights kept, no grey floor band)
      // decode() finishes the WebP decoding off the main thread before the frame is ever drawn
      (im.decode ? im.decode() : new Promise((ok, no) => { im.onload = ok; im.onerror = no; })).then(() => {
        imgs[i] = im;
        if (i === 0) { api.first = true; load.style.opacity = 0; api.onFirst && api.onFirst(); }
        kick();
      }, () => { if (i === 0) fail(); }).finally(() => {
        done++;
        if (!api.first) load.textContent = `LOADING · ${Math.round(done / N * 100)}%`;
        pump();
      });
    };
    for (let k = 0; k < (lite ? 3 : 5); k++) pump();
    setTimeout(() => { if (!api.first) fail(); }, 15000); // never leave a stuck loader on screen

    const nearest = i => { for (let d = 0; d < N; d++) { if (imgs[i - d]) return i - d; if (imgs[i + d]) return i + d; } return -1; };
    let sizeKey = '', shown = -1, shownZ = 0, target = 0, running = false, W = 0, H = 0;
    function draw() {
      const q = api.q, alpha = 1 - sp(q, .8, .95);
      glow.style.opacity = 1 - sp(q, .7, 1);
      txt.style.opacity = 1 - sp(q, .04, .16);
      txt.style.transform = `translateY(${-sp(q, 0, .16) * 30}px)`;
      cue.style.opacity = 1 - sp(q, 0, .05);
      cv.style.opacity = alpha;
      cv.style.visibility = alpha > 0 ? '' : 'hidden';
      if (alpha <= 0) return;
      const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(W * dpr), h = Math.round(H * dpr), key = w + 'x' + h;
      if (key !== sizeKey) { cv.width = w; cv.height = h; sizeKey = key; shown = -1; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; }
      const i = nearest(Math.round(Math.min(1, q / .86) * (N - 1))), zoom = 1 + q * .12;
      if (i < 0 || (i === shown && Math.abs(zoom - shownZ) < .0005)) return; // nothing new to paint
      shown = i; shownZ = zoom;
      // landscape: fit the frame; tall phones: crop the sides and centre the camera body
      const tall = W / H < 1;
      const fw = (tall ? Math.min(W * 1.38, H * .62 * 16 / 9) : Math.min(W * .96, H * 1.02 * 16 / 9)) * zoom * dpr, fh = fw * 9 / 16;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(imgs[i], tall ? w / 2 - fw * .46 : (w - fw) / 2, h * .48 - fh / 2, fw, fh);
    }
    // the loop only runs while the camera is catching up with the scroll, then sleeps
    // eases by time, not by frame, so a phone drawing fewer frames keeps up with the finger
    let last = 0;
    function tick(now) {
      const dt = Math.min(.1, last ? (now - last) / 1000 : 1 / 60); last = now;
      api.q += (target - api.q) * (1 - Math.pow(1 - (touch ? .3 : .14), dt * 60));
      if (Math.abs(target - api.q) < .0004) api.q = target;
      draw();
      if (api.q !== target) requestAnimationFrame(tick); else { running = false; last = 0; draw(); }
    }
    function kick() { if (!api.ok) return; shown = -1; if (!running) { running = true; requestAnimationFrame(tick); } }
    const read = () => { W = innerWidth; H = innerHeight; target = sp(scrollY, 0, api.vh * H / 100); };
    addEventListener('scroll', () => { read(); if (!running && api.ok) { running = true; requestAnimationFrame(tick); } }, {passive:true});
    addEventListener('resize', () => { read(); sizeKey = ''; kick(); });
    read(); api.q = target;
    return api;
  })();
}

// the inline <script> body
export const INTRO_SCRIPT = `(${vivahIntro.toString()})();`;
