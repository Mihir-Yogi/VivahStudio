/* =====================================================================
   HERO — three.js cards ride a 3D ribbon, then the first six land in the
   featured grid while the headline slides across. Driven by scroll.
   Ported 1:1 from the original page; runs inside the Hero component's effect.
   ===================================================================== */
import * as THREE from 'three';
import {$, clamp, mix, ease, out, span, kindOf, loadHi} from './util';
import {P0} from './heroStart';
import {makePortrait, PORTRAIT_ASPECT} from './portrait';

export function startHero({hero:HERO, openLB, signal}) {
  // phones, slow or data-saver connections: lighter rendering
  const conn = navigator.connection || {};
  const LITE = Math.min(screen.width, screen.height) < 700 || !!conn.saveData || /2g|3g/.test(conn.effectiveType || '');
  const on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, {...o, signal});
  let dead = false;

  /* ---------- renderer ---------- */
  const canvas = $('gl'), front = $('glf'), fctx = front.getContext('2d');
  let frontUsed = false;
  // high-density screens are sharp enough without antialiasing, which is costly on phones
  const renderer = new THREE.WebGLRenderer({canvas, antialias:devicePixelRatio < 2, alpha:true, powerPreference:'high-performance'});
  renderer.setClearColor(0, 0);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene();
  const FOV = 35, camera = new THREE.PerspectiveCamera(FOV, 1, .1, 100);
  // the photographer as a cloud of dots, on the bottom layer behind the headline (see portrait.js)
  const bgScene = new THREE.Scene();
  const portrait = makePortrait({onReady:() => { needRender = true; }});
  bgScene.add(portrait.points);
  const PZ = 12; // its depth: behind the headline (8.5) and the landed grid (8)
  const pl = {h:1, x:0, y:0, vw:1, vh:1}; // its size and place, set on resize

  /* ---------- ribbon path ---------- */
  let path, PATH_L = 1;
  const SAMPLES = 1200, pathP = [], pathT = [];
  const PH0 = -1.5, PH1 = Math.PI * 2 + 1.35;
  function buildPath() {
    const pts = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160, ph = mix(PH0, PH1, t), cs = Math.cos(ph), u = 2 * t - 1;
      const depth = cs > 0 ? 7.6 + 16.4 * cs ** .9 : 7.6 + 2.2 * cs;
      const edge = .84 + .5 * span(.14 - t, 0, .14) + .8 * span(t, .84, 1);
      pts.push(new THREE.Vector3(edge * Math.sin(ph) * depth * .561, .5 * Math.sign(u) * Math.abs(u) ** 1.4 * depth * .63, -depth));
    }
    path = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    path.arcLengthDivisions = 1500;
    PATH_L = path.getLength(); pathP.length = pathT.length = 0;
    for (let i = 0; i <= SAMPLES; i++) { const u = i / SAMPLES; pathP.push(path.getPointAt(u)); pathT.push(path.getTangentAt(u)); }
  }
  const at = (s, op, ot) => {
    const f = clamp(s / PATH_L) * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(f)), k = f - i;
    op.lerpVectors(pathP[i], pathP[i + 1], k); ot.lerpVectors(pathT[i], pathT[i + 1], k).normalize();
  };

  /* ---------- media textures (photo, gif, video) ---------- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  function makeMedia(item, onSize) {
    const kind = kindOf(item), src = item.src;
    if (kind === 'video') {
      const v = document.createElement('video');
      // phones fetch a clip only once it is about to be shown (it plays when its card is on screen)
      Object.assign(v, {crossOrigin:'anonymous', muted:true, loop:true, playsInline:true, preload:LITE ? 'metadata' : 'auto', src});
      v.setAttribute('playsinline', '');
      const tex = new THREE.VideoTexture(v);
      tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
      // the film's poster frame shows at once; the moving picture takes over once it has loaded
      let poster = null;
      if (item.thumb) {
        const pi = new Image(); pi.crossOrigin = 'anonymous'; pi.decoding = 'async';
        poster = new THREE.Texture(pi); poster.colorSpace = THREE.NoColorSpace; poster.minFilter = THREE.LinearFilter; poster.generateMipmaps = false;
        pi.onload = () => { if (!m.live) { poster.needsUpdate = true; onSize(pi.naturalWidth, pi.naturalHeight, pi); } };
        pi.src = item.thumb;
      }
      const m = {kind, tex:poster || tex, v, el:v, live:false};
      v.addEventListener('loadeddata', () => { m.live = true; m.tex = tex; onSize(v.videoWidth, v.videoHeight, v, tex); if (poster) poster.dispose(); });
      return m;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous'; img.decoding = 'async';
    if (kind === 'gif') {
      // animated gif: decode frame by frame into a canvas texture (ImageDecoder),
      // falling back to copying an <img> where ImageDecoder is missing
      const cv = document.createElement('canvas'); cv.width = cv.height = 2;
      const ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
      let ok = false, dec = null, n = 1, idx = 0, nextAt = 0, busy = false;
      const sized = (w, h) => {
        const s = Math.min(1, 1280 / Math.max(w, h));
        cv.width = Math.round(w * s); cv.height = Math.round(h * s);
        tex.dispose(); // reallocate the GPU texture at the new size
        ok = true; onSize(w, h);
      };
      const fallback = () => { img.onload = () => sized(img.naturalWidth, img.naturalHeight); img.src = src; $('gifs').appendChild(img); };
      if ('ImageDecoder' in window) {
        (async () => {
          try {
            dec = new ImageDecoder({data:await (await fetch(src)).arrayBuffer(), type:'image/gif'});
            await dec.tracks.ready; n = dec.tracks.selectedTrack.frameCount || 1;
            const {image} = await dec.decode({frameIndex:0});
            sized(image.displayWidth, image.displayHeight); image.close();
          } catch (e) { dec = null; fallback(); }
        })();
      } else fallback();
      return {kind, tex, el:cv, tick() {
        if (!ok) return;
        if (!dec) { ctx.drawImage(img, 0, 0, cv.width, cv.height); tex.needsUpdate = true; return; }
        const now = performance.now();
        if (busy || now < nextAt) return;
        busy = true;
        dec.decode({frameIndex:idx}).then(({image}) => {
          ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(image, 0, 0, cv.width, cv.height); tex.needsUpdate = true;
          nextAt = now + Math.max(20, (image.duration || 1e5) / 1000); image.close();
          idx = (idx + 1) % n; busy = false;
        }, () => { busy = false; });
      }};
    }
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.NoColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = maxAniso;
    img.onload = () => { tex.needsUpdate = true; onSize(img.naturalWidth, img.naturalHeight); };
    // the moving strip uses the lighter preview; sharpen() swaps in full quality once the grid has landed
    const lite = item.thumb && item.thumb !== src;
    img.src = lite ? item.thumb : src;
    return {kind, tex, el:img, sharpen:lite ? () => new Promise(ok => {
      const hi = new Image(); hi.crossOrigin = 'anonymous'; hi.decoding = 'async';
      hi.onload = () => { tex.image = hi; tex.needsUpdate = true; needRender = true; ok(); };
      hi.onerror = () => ok(); hi.src = src;
    }) : null};
  }

  /* ---------- blurred fill for pictures shown whole ----------
     A picture shown whole (his "Show whole photo" choice, or by default anything narrower
     than BLUR_BELOW: portrait and square) sits in the middle of the card, with a soft
     blurred copy of itself filling the rest. */
  const BLUR_BELOW = 1.05, BGW = 48, BGH = 30;
  const BLANK = new THREE.DataTexture(new Uint8Array([19, 19, 19, 255]), 1, 1); BLANK.needsUpdate = true;
  function makeBg() {
    const cv = document.createElement('canvas'); cv.width = BGW; cv.height = BGH;
    const ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.NoColorSpace; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
    return {tex, draw(src, w, h) {
      // cover-crop the media into a tiny canvas; upscaling it on the GPU blurs it further
      const ca = BGW / BGH, va = w / h, sw = va > ca ? h * ca : w, sh = va > ca ? h : w / ca;
      if (!sw || !sh) return;
      ctx.filter = 'blur(2px)';
      ctx.drawImage(src, (w - sw) / 2, (h - sh) / 2, sw, sh, -4, -4, BGW + 8, BGH + 8);
      tex.needsUpdate = true;
    }};
  }

  /* ---------- cards ---------- */
  // The headline sits between two layers: the ribbon's far side is drawn on #gl, under the text,
  // and the part that swings towards the viewer on #glf, over it. Z_TEXT is the depth of that split.
  const Z_TEXT = 8.5;
  const CARD_W = 2.1, CARD_H = 1.32, GAP = .03, STEP = CARD_W + GAP, NX = 28, NY = 3;
  const vs = `varying vec2 vUv;varying float vZ;void main(){vUv=uv;vZ=position.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
  // clipSide: -1 keeps only what is behind the headline's depth, 1 only what is in front, 0 everything
  const fs = `uniform sampler2D map,bg;uniform vec2 cover,contain,ofs;uniform float aspect,ready,radius,fit,clipSide;varying vec2 vUv;varying float vZ;
void main(){
  if(clipSide*(vZ+${Z_TEXT.toFixed(2)})<0.)discard;
  vec2 q=(abs(vUv-.5)-.5)*vec2(aspect,1.)+radius;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-radius;
  float px=fwidth(d),a=1.-smoothstep(-px,px,d);
  if(a<.01)discard;
  vec2 uv=vUv;if(!gl_FrontFacing)uv.x=1.-uv.x;
  vec3 m;
  if(fit>.5){
    // whole picture in the middle, blurred copy on both sides
    vec2 s=(uv-.5)*contain+.5;
    vec2 fx=fwidth(s)*1.5;
    float inside=smoothstep(-fx.x,fx.x,s.x)*smoothstep(-fx.x,fx.x,1.-s.x)*smoothstep(-fx.y,fx.y,s.y)*smoothstep(-fx.y,fx.y,1.-s.y);
    float shade=.5+.08*smoothstep(.0,.25,min(min(abs(s.x),abs(1.-s.x)),min(abs(s.y),abs(1.-s.y))));
    m=mix(texture2D(bg,uv).rgb*shade,texture2D(map,clamp(s,0.,1.)).rgb,inside);
  } else m=texture2D(map,(uv-.5)*cover+ofs).rgb;
  vec3 c=mix(vec3(.075),m,ready);
  float edge=smoothstep(-.012-px,-.012,d);
  gl_FragColor=vec4(mix(c,vec3(1.),edge*.1),a);
}`;
  let needRender = true;
  const cards = HERO.map((item, i) => {
    const geo = new THREE.PlaneGeometry(1, 1, NX, NY);
    const mat = new THREE.ShaderMaterial({vertexShader:vs, fragmentShader:fs, transparent:true, side:THREE.DoubleSide,
      uniforms:{map:{value:null}, bg:{value:BLANK}, cover:{value:new THREE.Vector2(1, 1)}, ofs:{value:new THREE.Vector2(.5, .5)}, contain:{value:new THREE.Vector2(1, 1)},
        aspect:{value:CARD_W / CARD_H}, ready:{value:0}, radius:{value:.018}, fit:{value:0}, clipSide:{value:0}}});
    const c = {i, title:item.title, item, geo, mat, rect:null, bg:null, w:0, h:0, media:null};
    c.load = () => { c.media = makeMedia(item, (w, h, from, swapTo) => {
      if (swapTo) mat.uniforms.map.value = swapTo; // the film replaced its poster
      const va = w / h, ca = CARD_W / CARD_H, u = mat.uniforms, f = item.frame;
      // his "Fit to frame" choice from the media manager; not set: the automatic rule
      const fit = f ? !!f.fit : va < BLUR_BELOW, z = f && !f.fit ? f.z || 1 : 1;
      const sx = (va > ca ? ca / va : 1) / z, sy = (va > ca ? 1 : va / ca) / z;
      u.cover.value.set(sx, sy);
      // the point he chose stays in view (texture rows run bottom-up, hence the flip)
      u.ofs.value.set(f && !f.fit ? .5 + (f.x - .5) * (1 - sx) : .5, f && !f.fit ? .5 - (f.y - .5) * (1 - sy) : .5);
      u.contain.value.set(va < ca ? ca / va : 1, va < ca ? 1 : va / ca);
      c.w = w; c.h = h;
      if (fit) {
        c.bg = c.bg || makeBg(); u.bg.value = c.bg.tex; u.fit.value = 1;
        c.bg.draw(from || c.media.el, w, h);
      }
      u.ready.value = 1; needRender = true;
    });
    c.v = c.media.v;
    mat.uniforms.map.value = c.media.tex; };
    c.mesh = new THREE.Mesh(geo, mat); c.mesh.frustumCulled = false; scene.add(c.mesh);
    return c;
  });
  let tickN = 0;
  const timers = [];
  cards.forEach(c => c.load());

  /* ---------- layout ---------- */
  const GZ = 8;
  let W = 1, H = 1, asp = 1, cols = 3, rows = 2, tanH = .3153;
  const run1 = [0, 0], run2 = [0, 0];
  function measureHeadline() {
    // each line enters as a sliver at one edge and leaves fully past the other
    const a = $('l1'), b = $('l2');
    a.style.transform = b.style.transform = 'none';
    const r1 = a.firstElementChild.getBoundingClientRect(), r2 = b.firstElementChild.getBoundingClientRect();
    run1[0] = .1 * W - r1.right; run1[1] = 1.02 * W - r1.left;
    run2[0] = .9 * W - r2.left;  run2[1] = -.02 * W - r2.right;
    needRender = true;
  }
  function resize() {
    // measured from the canvas itself (the first screen is a fixed 100svh), not the window:
    // on phones the window's height changes while the address bar slides or the page is
    // pulled down to refresh, and drawing at that height squashed the picture
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w; H = h; asp = W / H;
    renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.5 : 2)); renderer.setSize(W, H, false);
    front.width = canvas.width; front.height = canvas.height; frontUsed = true;
    // keep the horizontal view fixed below 16:9; on tall phone screens zoom in a
    // little so the ribbon isn't a thin strip across the middle
    const hx = .561 * (asp < .9 ? .8 : 1);
    camera.aspect = asp; camera.fov = asp < 16 / 9 ? Math.atan(hx / asp) * 360 / Math.PI : FOV; camera.updateProjectionMatrix();
    tanH = Math.tan(camera.fov * Math.PI / 360);
    cols = asp < .9 ? 2 : 3; rows = asp < .9 ? 3 : 2;
    // he stands near the bottom edge, lifted a little so the camera clears the bottom bar,
    // and no taller than leaves his head clear of the top bar
    pl.vh = 2 * PZ * tanH; pl.vw = pl.vh * asp;
    // on phones he is a little shorter so his head sits well below the top bar, and moved
    // a touch left: his head is right of the photo's middle (the lens sticks out to the left)
    pl.h = Math.min(pl.vh * (asp < .9 ? .74 : .8), pl.vw * .96 / PORTRAIT_ASPECT); pl.y = -pl.vh / 2 + pl.vh * .06;
    pl.x = asp < .9 ? -.08 * pl.h * PORTRAIT_ASPECT : 0;
    portrait.layout(pl.h, pl.x, pl.y, -PZ, pl.h / pl.vh * H * renderer.getPixelRatio());
    measureHeadline();
  }
  on(window, 'resize', resize); resize(); buildPath();
  document.fonts.ready.then(() => { if (!dead) measureHeadline(); });
  function grid(i) {
    const vh = 2 * GZ * tanH, vw = vh * asp, gw = vw * (cols === 3 ? .74 : .88), gap = gw * .017;
    const cw = (gw - gap * (cols - 1)) / cols, ch = cw / (CARD_W / CARD_H), gh = ch * rows + gap * 1.6 * (rows - 1);
    const c = i % cols, r = Math.floor(i / cols);
    return {x:-gw / 2 + cw / 2 + c * (cw + gap), y:gh / 2 - ch / 2 - r * (ch + gap * 1.6), w:cw, h:ch, gh, vw, vh, c, r};
  }

  /* ---------- scroll ---------- */
  // the grid is settled once its last card lands; the scroll ends just after
  // that, so the Explore button appears without extra empty scrolling
  const RIB_A = .14, RIB_B = .63, FLY = .13;
  const landAt = i => mix(RIB_A, RIB_B, (PATH_L - CARD_W + i * STEP) / (PATH_L + cards.length * STEP));
  const SETTLE = cards.length ? Math.max(...cards.slice(0, 6).map(c => landAt(c.i) + FLY)) : .6;
  const P_END = Math.min(1, SETTLE + .03);
  let trackH = 0;
  const TOUCH = matchMedia('(pointer: coarse)').matches;
  // no photos or films chosen yet: only the headline plays, so the scroll is much shorter (no empty stretch)
  const SPAN = cards.length ? (TOUCH ? 520 : 900) : (TOUCH ? 230 : 380);
  // the page opens at P0 (see heroStart.js): the headline is already on its way in
  const setTrack = () => { $('track').style.height = `${Math.round(SPAN * (P_END - P0))}vh`; trackH = $('track').offsetHeight; };
  let target = P0, p = P0, frozen = false;
  const readScroll = () => {
    target = mix(P0, P_END, clamp(scrollY / (trackH - innerHeight)));
  };
  setTrack();
  on(window, 'scroll', readScroll, {passive:true}); readScroll();
  on(window, 'resize', () => { trackH = $('track').offsetHeight; readScroll(); needRender = true; });

  /* ---------- pose ---------- */
  const op = new THREE.Vector3(), ot = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), vp = new THREE.Vector3();
  function poseRibbon(c, head) {
    const pos = c.geo.attributes.position, centre = head - c.i * STEP;
    let zMax = -Infinity;
    for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) {
      const k = iy * (NX + 1) + ix, lu = ix / NX - .5, lv = .5 - iy / NY;
      at(centre + lu * CARD_W, op, ot);
      up.copy(Y).addScaledVector(ot, -Y.dot(ot)).normalize();
      vp.copy(op).addScaledVector(up, lv * CARD_H);
      pos.setXYZ(k, vp.x, vp.y, vp.z);
      if (vp.z > zMax) zMax = vp.z;
    }
    pos.needsUpdate = true;
    c.near = zMax > -Z_TEXT;
  }
  function poseGrid(c, q) {
    const g = grid(c.i), pos = c.geo.attributes.position;
    let ox, oy, tilt;
    if (cols === 2) {
      // phones: each card slides in along its own row from its own side,
      // so it never crosses a card that has already landed
      const side = g.c ? 1 : -1;
      ox = side * g.vw * .85 * (1 - q); oy = 0; tilt = -side * .1 * (1 - q);
    } else {
      const dx = (g.c - (cols - 1) / 2) * 1.2, dy = g.r < rows / 2 ? 1 : -1;
      ox = dx * g.vw * .62 * (1 - q); oy = dy * g.vh * (g.c === 1 ? .95 : .34) * (1 - q); tilt = (1 - q) * .22 * (g.c - 1 || .5) * dy;
    }
    const cs = Math.cos(tilt), sn = Math.sin(tilt);
    for (let iy = 0; iy <= NY; iy++) for (let ix = 0; ix <= NX; ix++) {
      const k = iy * (NX + 1) + ix, x = (ix / NX - .5) * g.w, y = (.5 - iy / NY) * g.h;
      pos.setXYZ(k, g.x + ox + x * cs - y * sn, g.y + oy + x * sn + y * cs, -GZ - (1 - q) * .6 * Math.sin(ix / NX * Math.PI));
    }
    pos.needsUpdate = true;
    c.rect = g;
  }

  const el = {l1:$('l1'), l2:$('l2'), cap:$('cap'), rule:$('rule'), explore:$('explore')};
  let hadCard = true, hadDots = false;

  /* light theme: the first screen opens dark (his glowing portrait needs it) and, as the portrait
     fades away on scroll, blends into the light page's colours. The text flips from light to dark
     in the middle of the blend, so it stays readable. Dark theme: nothing changes. */
  const stageEl = $('stage'), VARS = ['--bg', '--bg-rgb', '--ink', '--ink-rgb', '--mid', '--line', '--line2'];
  const DK = {bg:[10, 10, 11], ink:[244, 241, 234], mid:[141, 139, 134]}, LT = {bg:[243, 239, 231], ink:[22, 20, 15], mid:[98, 93, 85]};
  const lerp3 = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  let isLight = document.documentElement.dataset.theme === 'light', lastK = -1;
  on(window, 'vivah:theme', e => { isLight = e.detail === 'light'; lastK = -1; needRender = true; });
  function blendStage(pp) {
    const k = isLight ? ease(span(pp, P0 + .04, .24)) : 0;
    if (Math.abs(k - lastK) < .002) return;
    lastK = k;
    const st = stageEl.style;
    if (!isLight) { for (const v of VARS) st.removeProperty(v); return; }
    const t = clamp((k - .4) / .2), bg = lerp3(DK.bg, LT.bg, k), ink = lerp3(DK.ink, LT.ink, t), mid = lerp3(DK.mid, LT.mid, t);
    st.setProperty('--bg', `rgb(${bg})`); st.setProperty('--bg-rgb', `${bg}`);
    st.setProperty('--ink', `rgb(${ink})`); st.setProperty('--ink-rgb', `${ink}`); st.setProperty('--mid', `rgb(${mid})`);
    st.setProperty('--line', `rgba(${ink},.14)`); st.setProperty('--line2', `rgba(${ink},.28)`);
  }

  function render() {
    // the headline rises in from below while its two lines cross the screen in opposite directions
    const pp = p;
    blendStage(pp);
    const rise = 1 - out(span(pp, 0, .12)), r = span(pp, 0, .58);
    el.l1.style.transform = `translate3d(${mix(run1[0], run1[1], r)}px,${rise * 34}vh,0)`;
    el.l2.style.transform = `translate3d(${mix(run2[0], run2[1], r)}px,${rise * 34}vh,0)`;
    el.l1.style.opacity = el.l2.style.opacity = 1;
    el.cap.style.opacity = 1 - span(pp, .52, .57);
    el.cap.style.transform = `translate(-50%,calc(-50% + ${rise * 34}vh))`;
    el.rule.style.transform = `scaleX(${cols === 2 || !cards.length ? 0 : ease(span(pp, SETTLE - .14, SETTLE))})`; // 3-row phone grid has no middle gap
    // explore button sits just under the grid once it has settled
    const g = grid(0);
    el.explore.style.top = `${H / 2 + g.gh / g.vh * H / 2 + Math.max(22, H * .04)}px`;
    el.explore.classList.toggle('show', cards.length > 0 && pp > SETTLE - .004);
    const pr = span(pp, RIB_A, RIB_B), head = mix(0, PATH_L + cards.length * STEP, pr);
    for (const c of cards) {
      const s = head - c.i * STEP, end = PATH_L - CARD_W;
      if (s < end) {
        c.mesh.visible = s > CARD_W; c.rect = null;
        if (c.mesh.visible) poseRibbon(c, head);
      } else if (c.i < cols * rows) {
        const st = landAt(c.i), q = out(span(pp, st, st + FLY));
        c.mesh.visible = q > .001;
        if (c.mesh.visible) poseGrid(c, q);
      } else { c.mesh.visible = false; c.rect = null; }
    }
    const anyCard = cards.some(c => c.mesh.visible), anyDots = portrait.points.visible;
    if (anyCard || hadCard || anyDots || hadDots) { // one last render clears the canvases
      // 1) what is in front of the headline: the near part of the ribbon and the landed grid,
      //    copied onto #glf (above the text) straight after drawing
      const near = cards.some(c => c.mesh.visible && (c.rect || c.near));
      if (near) {
        for (const c of cards) c.mat.uniforms.clipSide.value = c.rect ? 0 : 1;
        renderer.render(scene, camera);
        fctx.clearRect(0, 0, front.width, front.height); fctx.drawImage(canvas, 0, 0); frontUsed = true;
      } else if (frontUsed) { fctx.clearRect(0, 0, front.width, front.height); frontUsed = false; }
      // 2) what is behind it stays on #gl (under the text); the landed grid isn't drawn twice
      const shown = cards.map(c => c.mesh.visible);
      for (const c of cards) { c.mat.uniforms.clipSide.value = -1; if (c.rect) c.mesh.visible = false; }
      renderer.render(bgScene, camera);                  // the dotted portrait at the very back
      renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true;
      cards.forEach((c, i) => { c.mesh.visible = shown[i]; });
    }
    hadCard = anyCard; hadDots = anyDots;
  }

  /* ---------- hover + click on grid cards ---------- */
  const nameEl = $('name'), stage = $('stage');
  function cardAt(e) {
    if (p < SETTLE - .02) return null;
    const nx = (e.clientX / W - .5), ny = (.5 - e.clientY / H);
    for (const c of cards) { const g = c.rect; if (!g) continue; const x = nx * g.vw, y = ny * g.vh; if (Math.abs(x - g.x) < g.w / 2 && Math.abs(y - g.y) < g.h / 2) return c; }
    return null;
  }
  on(stage, 'pointermove', e => {
    if (e.pointerType !== 'mouse') return; // no hover label on touch screens
    const hit = cardAt(e);
    stage.style.cursor = hit ? 'zoom-in' : '';
    nameEl.style.opacity = hit ? 1 : 0;
    if (hit) { nameEl.textContent = hit.title; nameEl.style.transform = `translate(${e.clientX + 14}px,${e.clientY + 16}px)`; }
  });
  // works for a mouse click and a finger tap alike
  on(stage, 'click', e => {
    if (e.target.closest('button, a')) return; // Explore, header links: never open a card
    const c = cardAt(e); if (c) { nameEl.style.opacity = 0; openLB(c.i, HERO); }
  });
  on(el.explore, 'click', e => { e.stopPropagation(); $('gallery').scrollIntoView({behavior:'smooth'}); });

  /* ---------- the pointer, for the portrait ---------- */
  const ptr = {on:false, x:.5, local:new THREE.Vector2(99, 99)};
  on(stage, 'pointermove', e => {
    ptr.on = true; ptr.x = e.clientX / W;
    const wx = (ptr.x - .5) * pl.vw, wy = (.5 - e.clientY / H) * pl.vh;
    ptr.local.set((wx - pl.x) / pl.h, (wy - pl.y) / pl.h);
  });
  on(stage, 'pointerleave', () => { ptr.local.set(99, 99); ptr.x = .5; });

  /* ---------- loop ---------- */
  let lastP = -1, lastQ = -1, raf = 0, lastT = 0, sharp = false;
  function loop(now = performance.now()) {
    if (dead) return;
    // eases by time, not by frame: the same feel at 60, 120 or a struggling 30 frames a second
    const dt = Math.min(.1, lastT ? (now - lastT) / 1000 : 1 / 60); lastT = now;
    if (!frozen) {
      p += (target - p) * (1 - Math.pow(1 - (TOUCH ? .2 : .09), dt * 60));
      if (Math.abs(target - p) < .00005) p = target;
      // the grid has landed: its photos are seen up close now, so they get full quality, one by one
      if (!sharp && p > SETTLE - .02) { sharp = true; cards.slice(0, 6).forEach(c => c.media && c.media.sharpen && loadHi(c.media.sharpen)); }
      const onStage = scrollY < trackH;
      let moving = false;
      for (const c of cards) {
        if (!c.media) continue;
        const show = c.mesh.visible && onStage;
        if (c.v) { if (show && c.v.paused) c.v.play().catch(() => {}); else if (!show && !c.v.paused) c.v.pause(); }
        else if (show && c.media.tick) c.media.tick();
        if (show && c.media.kind !== 'image') moving = true;
        // moving media (video, gif): refresh the blurred sides every other frame
        if (show && c.bg && c.media.kind !== 'image' && (tickN & 1) && (!c.v || c.v.readyState >= 2)) c.bg.draw(c.media.el, c.w, c.h);
      }
      tickN++;
      // the portrait is on screen until the photo ribbon arrives, then fades away
      // (its dots drift gently all the time, drawn at 30 frames a second)
      const dotsFade = onStage ? 1 - span(p, P0 + .02, .24) : 0;
      const dots = portrait.update(dt, dotsFade, ptr.on ? ptr.local : null, ptr.on ? ptr.x - .5 : 0, true);
      if (dots === 2 || (dots === 1 && (tickN & 1))) moving = true;
      // skip the frame entirely when nothing has changed (saves battery on phones)
      if (onStage && (moving || needRender || p !== lastP)) { render(); lastP = p; needRender = false; }
    }
    raf = requestAnimationFrame(loop);
  }
  loop();

  // the dotted portrait is the first thing people see, so it is built straight away
  // (its light map is preloaded with the page and takes only a few milliseconds to read)
  portrait.start(() => renderer.compileAsync(bgScene, camera));

  return {
    // the lightbox pauses the scroll scene while it is open
    setFrozen(v) { frozen = v; },
    destroy() {
      dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout);
      for (const c of cards) {
        if (c.v) { c.v.pause(); c.v.removeAttribute('src'); c.v.load(); }
        c.geo.dispose(); c.mat.dispose(); c.media && c.media.tex.dispose(); c.bg && c.bg.tex.dispose();
      }
      portrait.dispose(); renderer.dispose();
    },
  };
}
