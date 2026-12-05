/* =====================================================================
   PORTRAIT — Mahendra, standing with his camera, as a glowing cloud of dots,
   behind the headline on the first screen. Built from /hero-portrait.webp: a small
   light map of the photo (brightness in the colour, the cut-out in the
   alpha). Every pixel inside the cut-out becomes one dot: brighter parts
   of the photo give bigger, brighter dots. The dots gather into the face
   when the page opens, breathe gently, lean towards the pointer and part
   around it. On the light theme the same photo is drawn the other way
   round, like an engraving on paper: dark dots where the photo is dark,
   so he still reads as a normal photo (not a negative).
   lib/site/hero.js places it, fades it out on scroll and draws
   it on the bottom layer, under the headline and the photo ribbon.
   ===================================================================== */
import * as THREE from 'three';

const SRC = '/hero-portrait.webp?v=4';
export const PORTRAIT_ASPECT = 216 / 543; // width / height of the light map (standing, camera in hand)
const FAR = new THREE.Vector2(99, 99);   // the pointer when it is away

const vs = `
attribute float lum, seed, pick;
uniform float time, build, px, lean, light;
uniform vec2 mouse;
varying float vLum, vY, vA;
void main(){
  // pick: 1 = a dot of the dark theme, 2 = of the light theme, 3 = of both
  float on = light > .5 ? step(1.5, pick) : mod(pick, 2.);
  if (on < .5) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; vLum = 0.; vY = 0.; vA = 0.; return; }
  // on light paper the dark parts of the photo carry the dots
  float tone = light > .5 ? 1. - lum : lum;
  vec3 p = position;
  // gather: every dot starts scattered and settles into place as the page opens (quickly, so
  // people see him at once and don't scroll past an empty screen)
  float b = smoothstep(seed * .25, seed * .25 + .6, build);
  vec3 from = vec3(sin(seed * 91.7) * .8, cos(seed * 47.3) * .7, sin(seed * 13.1) * 1.2);
  p += from * (1. - b);
  // alive: every dot drifts on its own small loop, at its own pace, and a slow breath
  // rolls up through the body, so he reads as a living cloud of dots, not a still picture
  float sp = .6 + seed * .8;
  // (kept small: the face must stay recognisable)
  p.xy += vec2(sin(time * .7 * sp + seed * 40.), cos(time * .6 * sp + seed * 31.)) * .0012;
  p.z += sin(time * .6 * sp + seed * 6.283) * .006;
  p.z += sin(time * .9 - p.y * 6.) * .004;
  // the pointer parts the dots around it
  vec2 d = p.xy - mouse; float r = length(d);
  float push = smoothstep(.16, 0., r) * .05;
  p.xy += (r > 1e-4 ? d / r : vec2(0.)) * push; p.z += push * 2.;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = px * (.5 + .75 * tone) * (.6 + .4 * b);
  // a faint cloud shows from the very first frame, then brightens as it gathers
  // each dot also glimmers softly
  vLum = tone; vY = uv.y; vA = (.3 + .7 * b) * (.88 + .12 * sin(time * 1.5 * sp + seed * 90.));
}`;
const fs = `
uniform float fade, light;
varying float vLum, vY, vA;
void main(){
  vec2 c = gl_PointCoord - .5; float d = length(c);
  if (d > .5) discard;
  float soft = smoothstep(.5, .1, d);
  if (light > .5) {
    // ink on paper: deep violet at the head, warm bronze at the shoulders (the same two colours, darkened)
    vec3 col = mix(vec3(.34, .25, .09), vec3(.22, .16, .4), smoothstep(.1, .85, vY));
    col *= 1.1 - .5 * vLum;
    gl_FragColor = vec4(col, soft * fade * vA * (.5 + .5 * vLum));
    return;
  }
  // lavender at the top of the head, pale yellow at the shoulders
  vec3 col = mix(vec3(.93, .9, .58), vec3(.78, .7, 1.), smoothstep(.1, .85, vY));
  col *= .3 + .95 * vLum;
  gl_FragColor = vec4(col, soft * fade * vA * (.35 + .65 * vLum));
}`;

export function makePortrait({onReady}) {
  const geo = new THREE.BufferGeometry();
  const mat = new THREE.ShaderMaterial({
    vertexShader: vs, fragmentShader: fs, transparent: true, depthTest: false, depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {time: {value: 0}, build: {value: 0}, px: {value: 2}, lean: {value: 0}, fade: {value: 1}, light: {value: 0}, mouse: {value: new THREE.Vector2(99, 99)}},
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false; points.visible = false;
  let ready = false, rows = 1, buildT = 0;

  let img = null, dead = false;
  // builds the dots from the light map. Called by the hero as soon as it starts; the light map
  // is preloaded with the page (see app/(site)/layout.js), so this is quick.
  // compile: warms the dots' shader up in the background before they are first drawn.
  async function start(compile) {
    if (img || dead) return;
    img = new Image(); img.decoding = 'async'; img.src = SRC;
    try { await img.decode(); } catch { return; }
    if (dead) return;
    // the stipple below keeps ~23k dots per theme (~35k in all, as many are shared), so phones get the full set too
    const step = 1, w = img.naturalWidth, h = img.naturalHeight;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d', {willReadFrequently: true}); ctx.drawImage(img, 0, 0);
    const px = ctx.getImageData(0, 0, w, h).data;
    const max = Math.ceil(w / step) * Math.ceil(h / step);
    const pos = new Float32Array(max * 3), lum = new Float32Array(max), seed = new Float32Array(max), uv = new Float32Array(max * 2), pick = new Float32Array(max);
    let n = 0;
    // one dot per pixel inside the cut-out; a unit-high bust, centred at x = 0, feet at y = 0
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) {
      const k = (y * w + x) * 4, a = px[k + 3] / 255;
      if (a < .35 || Math.random() > a) continue;
      const l = px[k] / 255, xn = x / w - .5, yn = 1 - y / h;
      // stipple. Dark theme: bright parts (face, the white lens) get many dots, dark clothes few, so he
      // reads clearly as light. Light theme: the other way round, like an engraving on paper. One draw
      // decides both, so the two sets share as many dots as they can.
      const r = Math.random();
      const forDark = r <= .16 + .84 * Math.pow(l, 1.4), forLight = r <= .14 + .86 * Math.pow(1 - l, .8);
      if (!forDark && !forLight) continue;
      pick[n] = (forDark ? 1 : 0) + (forLight ? 2 : 0);
      // rounded like a bust: the middle comes forward, the edges fall back
      pos[n * 3] = xn * PORTRAIT_ASPECT + (Math.random() - .5) * .002; pos[n * 3 + 1] = yn;
      pos[n * 3 + 2] = Math.cos(xn * 2.4) * .14 + (l - .5) * .05;
      lum[n] = l; seed[n] = Math.random(); uv[n * 2] = xn + .5; uv[n * 2 + 1] = yn;
      n++;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, n * 3), 3));
    geo.setAttribute('lum', new THREE.BufferAttribute(lum.subarray(0, n), 1));
    geo.setAttribute('seed', new THREE.BufferAttribute(seed.subarray(0, n), 1));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv.subarray(0, n * 2), 2));
    geo.setAttribute('pick', new THREE.BufferAttribute(pick.subarray(0, n), 1));
    rows = h / step;
    if (lastLayout) api.layout(...lastLayout);
    // (the renderer only prepares visible things, so the dots are shown just for that call)
    if (compile) {
      points.visible = true; let job = null;
      try { job = compile(); } catch { /* compiles on first draw instead */ }
      points.visible = false;
      try { await job; } catch { /* same */ }
    }
    if (dead) return;
    ready = true; points.visible = true;
    onReady && onReady();
  }

  let lastLayout = null;
  const api = {
    points,
    start,
    get ready() { return ready; },
    // light paper: ink-dark dots drawn over the page; dark: glowing dots that add light
    setLight(on) {
      mat.uniforms.light.value = on ? 1 : 0;
      mat.blending = on ? THREE.NormalBlending : THREE.AdditiveBlending;
    },
    // height: the bust's height in world units; screenPx: that height on screen, in device pixels
    layout(height, x, y, z, screenPx) {
      lastLayout = [height, x, y, z, screenPx];
      points.scale.setScalar(height); points.position.set(x, y, z);
      mat.uniforms.px.value = Math.max(1.5, screenPx / rows * 1.1);
    },
    // mouseLocal: the pointer in the bust's own units (x across, 0 at the feet, 1 at the top).
    // breathe: let the dots drift gently (on computers and phones alike).
    // Returns 0: nothing to draw; 1: only the slow drift (can be drawn at a lower frame rate);
    // 2: must be drawn this frame (gathering, following the pointer).
    update(dt, fade, mouseLocal, leanX, breathe) {
      if (!ready) return 0;
      const u = mat.uniforms;
      points.visible = fade > .002;
      u.fade.value = fade;
      if (!points.visible) return 0;
      const GATHER = .9; // seconds
      const gathering = buildT < GATHER;
      buildT = Math.min(GATHER, buildT + dt); u.build.value = buildT / GATHER;
      if (breathe || gathering) u.time.value += dt;
      let follow = false;
      const m = mouseLocal || FAR;
      if (u.mouse.value.distanceToSquared(m) > 1e-6) { u.mouse.value.lerp(m, Math.min(1, dt * 8)); follow = true; }
      const lean = (leanX || 0) * .22 - points.rotation.y;
      if (Math.abs(lean) > 1e-4) { points.rotation.y += lean * Math.min(1, dt * 4); follow = true; }
      return gathering || follow ? 2 : breathe ? 1 : 0;
    },
    dispose() { dead = true; geo.dispose(); mat.dispose(); },
  };
  return api;
}
