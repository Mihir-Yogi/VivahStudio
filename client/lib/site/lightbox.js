/* ---------- lightbox ---------- */
import {$, mediaEl} from './util';

export function startLightbox({onToggle, signal}) {
  const on = (t, ev, fn, o = {}) => t.addEventListener(ev, fn, {...o, signal});
  const lb = $('lb'), lbm = $('lbm'), lbcap = $('lbcap');
  let lbList = [], lbI = 0;
  function showLB() {
    const item = lbList[lbI];
    lbm.innerHTML = ''; lbm.appendChild(mediaEl(item, true));
    lbcap.innerHTML = '<span></span><em></em>';
    lbcap.firstChild.textContent = item.title || ''; lbcap.lastChild.textContent = (item.category || '').toUpperCase();
    $('lbn').textContent = `${String(lbI + 1).padStart(2, '0')} / ${String(lbList.length).padStart(2, '0')}`;
  }
  function openLB(i, from) {
    if (i < 0) return;
    lbList = from; lbI = i; showLB(); lb.classList.add('open'); onToggle(true);
    document.documentElement.style.overflow = 'hidden'; // page behind stays put
  }
  function closeLB() { lb.classList.remove('open'); lbm.innerHTML = ''; onToggle(false); document.documentElement.style.overflow = ''; }
  // swipe left / right to move between photos on touch screens
  let sx = null, sy = 0;
  on(lb, 'touchstart', e => { const t = e.touches[0]; sx = t.clientX; sy = t.clientY; }, {passive:true});
  on(lb, 'touchend', e => {
    if (sx === null) return;
    const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) step(dx < 0 ? 1 : -1);
  }, {passive:true});
  const step = d => { lbI = (lbI + d + lbList.length) % lbList.length; showLB(); };
  on($('lbx'), 'click', closeLB); on($('lbp'), 'click', () => step(-1)); on($('lbnx'), 'click', () => step(1));
  on(lb, 'click', e => { if (e.target === lb || e.target === lbm) closeLB(); });
  on(window, 'keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
  });
  return {openLB, closeLB};
}
