/* =====================================================================
   VIVAH studio admin — the work inside the tabs: the library (uploads,
   gallery order), the homepage showcase, the booking calendar and requests,
   and reviews. Everything is saved through the Express API. The sign-in and
   the tabs themselves are lib/admin/shell.js.
   ===================================================================== */
import {SLOTS, GRID_SLOTS, CATEGORIES, fillShowcase, byNewest, typeOf, DAY, mins, t12, slotsOf, slotText, clashes} from '@vivah/shared';
import {api, upload, onChange, adminHeaders} from '../api';
import {makePreview, savePreview} from './preview';

export function startManager({setBadge = () => {}, goSub = () => {}} = {}) {
  const ac = new AbortController(), signal = ac.signal;
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  let media = [], featured = [];

  /* ---------- load / save ---------- */
  async function load() {
    let st;
    try { st = await api('/admin/state', {admin:true}); $('warn').hidden = true; }
    catch (e) { if (e.status !== 401) $('warn').hidden = false; return; }
    media = st.media;
    featured = Array.from({length:SLOTS}, (_, i) => media.some(m => m.id === st.featured[i]) ? st.featured[i] : null);
    usageBytes = st.usage; uploadsTo = st.uploads || 'disk';
    draw();
    backfill();
  }
  // items uploaded before quick previews existed get them now, one at a time, in the background
  let filling = false;
  const tried = new Set();
  async function backfill() {
    if (filling) return;
    filling = true;
    try {
      const todo = () => media.filter(m => !m.lqip && !tried.has(m.id));
      const total = todo().length;
      let n = 0;
      for (let it = todo()[0]; it && !signal.aborted; it = todo()[0]) {
        tried.add(it.id); n++;
        toast(`Making quick previews for the website · ${n}/${total}`, 60000);
        try {
          const done = await savePreview(it.id, await makePreview(it.src, it.type), uploadsTo);
          const k = media.findIndex(m => m.id === it.id); if (k >= 0 && done) media[k] = done;
        } catch (e) { console.warn('preview for', it.title, e); }
      }
      if (n && !signal.aborted) { draw(); toast('Quick previews ready — the website now loads faster', 2600); }
    } finally { filling = false; }
  }
  let toastT, usageBytes = 0, uploadsTo = 'disk';
  function toast(msg, ms = 1800) { $('toast').textContent = msg; $('toast').classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('show'), ms); }
  async function saveFeatured(msg = 'Featured updated') {
    const r = await api('/admin/featured', {method:'PUT', body:{featured}, admin:true});
    featured = r.featured; draw(); toast(msg);
  }
  async function saveItem(it, msg) {
    await api('/admin/media/' + encodeURIComponent(it.id), {method:'PATCH', body:{title:it.title, category:it.category, inGallery:!!it.inGallery}, admin:true});
    draw(); if (msg) toast(msg);
  }

  /* ---------- media element ---------- */
  function mediaEl(it, play) {
    let el;
    if (it.type === 'video') {
      el = document.createElement('video');
      Object.assign(el, {muted:true, loop:true, playsInline:true, preload:'metadata', src:it.src});
      if (it.thumb) el.poster = it.thumb; // the quick preview shows until the film loads
      el.setAttribute('playsinline', '');
      if (play) { el.autoplay = true; }
    } else {
      el = document.createElement('img'); el.src = it.src; el.alt = ''; el.decoding = 'async'; el.loading = 'lazy';
    }
    return el;
  }
  // each picture sits in its card the way he set it with "Fit to frame" (exactly as on the
  // homepage); not set yet: the website's automatic rule — portrait and square media are
  // shown whole with a blurred copy of themselves around them, wide ones fill the card
  const BLUR_BELOW = 1.05, CARD = 2.1 / 1.32;
  const placeIn = (el, f) => {
    const at = `${f.x * 100}% ${f.y * 100}%`;
    Object.assign(el.style, {objectPosition:at, transformOrigin:at, transform:f.z > 1 ? `scale(${f.z})` : ''});
  };
  function framed(it, play) {
    const box = document.createElement('div'), el = mediaEl(it, play), f = it.frame;
    box.className = 'mf'; box.append(el);
    const blur = () => {
      const bg = mediaEl(it, play); bg.className = 'mbg'; bg.removeAttribute('loading');
      box.classList.add('blurfit'); box.prepend(bg);
      if (bg.tagName === 'VIDEO') {
        el.addEventListener('play', () => { bg.currentTime = el.currentTime; bg.play().catch(() => {}); });
        el.addEventListener('pause', () => bg.pause());
      }
    };
    if (f && f.fit) blur();
    else if (f) placeIn(el, f);
    else {
      const check = (w, h) => { if (w && h && w / h < BLUR_BELOW) blur(); };
      if (el.tagName === 'VIDEO') el.addEventListener('loadedmetadata', () => check(el.videoWidth, el.videoHeight), {once:true});
      else if (el.complete && el.naturalWidth) queueMicrotask(() => check(el.naturalWidth, el.naturalHeight));
      else el.addEventListener('load', () => check(el.naturalWidth, el.naturalHeight), {once:true});
    }
    return box;
  }

  /* ---------- fit to frame ----------
     How a picture sits in its homepage card: fill the card (drag to move it, zoom in) or
     show the whole picture. Only the homepage uses it; the gallery shows the original. */
  let fe = null; // {it, f}
  const feSize = () => {
    const el = $('feFrame').querySelector('.mf > :not(.mbg)');
    const w = (el && (el.naturalWidth || el.videoWidth)) || fe.it.w, h = (el && (el.naturalHeight || el.videoHeight)) || fe.it.h;
    return w && h ? {w, h} : null;
  };
  function feDraw() {
    const {it, f} = fe;
    $('feFrame').replaceChildren(framed({...it, frame:f}, true));
    $('frameEd').querySelectorAll('[data-m]').forEach(b => b.classList.toggle('solid', (b.dataset.m === 'fit') === !!f.fit));
    $('feZoomRow').hidden = !!f.fit;
    $('feZoom').value = f.fit ? 1 : f.z;
    $('feHint').textContent = f.fit ? 'The whole photo is shown, with a soft blurred copy of it filling the rest of the frame.'
      : 'Drag the photo to move it, and zoom in if you like. The homepage shows it exactly like this.';
  }
  function openFrame(it) {
    const f = it.frame;
    fe = {it, f:f ? {...f} : null};
    if (!fe.f) { // start from what the website does now
      const sz = it.w && it.h ? it.w / it.h : 1.6;
      fe.f = sz < BLUR_BELOW ? {fit:true} : {fit:false, x:.5, y:.5, z:1};
    }
    $('feTitle').textContent = `Fit “${it.title}” to the frame`;
    feDraw();
    $('frameEd').classList.add('open');
  }
  const closeFrame = () => { $('frameEd').classList.remove('open'); $('feFrame').replaceChildren(); fe = null; };
  $('feClose').onclick = closeFrame;
  $('frameEd').onclick = e => { if (e.target === $('frameEd')) closeFrame(); };
  on(window, 'keydown', e => { if (e.key === 'Escape' && fe) closeFrame(); });
  $('frameEd').querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
    fe.f = b.dataset.m === 'fit' ? {fit:true} : {fit:false, x:.5, y:.5, z:1}; feDraw();
  });
  const feApply = () => { const el = $('feFrame').querySelector('.mf > :not(.mbg)'); if (el && !fe.f.fit) placeIn(el, fe.f); };
  $('feZoom').oninput = () => { if (fe.f.fit) return; fe.f.z = +$('feZoom').value; feApply(); };
  // dragging moves the picture under the frame; the point x,y is what stays in view
  let drag = null;
  on($('feFrame'), 'pointerdown', e => {
    if (!fe || fe.f.fit) return;
    const sz = feSize(); if (!sz) return;
    const va = sz.w / sz.h, sx = va > CARD ? CARD / va : 1, sy = va > CARD ? 1 : va / CARD;
    drag = {id:e.pointerId, x:e.clientX, y:e.clientY, fx:fe.f.x, fy:fe.f.y, sx, sy, r:$('feFrame').getBoundingClientRect()};
    $('feFrame').setPointerCapture(e.pointerId); e.preventDefault();
  });
  on($('feFrame'), 'pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const z = fe.f.z, wx = drag.sx / z, wy = drag.sy / z; // how much of the picture the frame shows
    const mv = (d, size, win) => win < 1 ? -d / size * win / (1 - win) : 0;
    fe.f.x = Math.min(1, Math.max(0, drag.fx + mv(e.clientX - drag.x, drag.r.width, wx)));
    fe.f.y = Math.min(1, Math.max(0, drag.fy + mv(e.clientY - drag.y, drag.r.height, wy)));
    feApply();
  });
  const endDrag = e => { if (drag && e.pointerId === drag.id) drag = null; };
  on($('feFrame'), 'pointerup', endDrag); on($('feFrame'), 'pointercancel', endDrag);
  on($('feFrame'), 'wheel', e => {
    if (!fe || fe.f.fit) return;
    e.preventDefault();
    fe.f.z = Math.min(4, Math.max(1, fe.f.z * Math.exp(-e.deltaY * .0015))); $('feZoom').value = fe.f.z; feApply();
  }, {passive:false});
  async function saveFrame(frame, msg) {
    const it = fe.it;
    const r = await api('/admin/media/' + encodeURIComponent(it.id), {method:'PATCH', body:{frame}, admin:true});
    it.frame = r.item.frame; closeFrame(); draw(); toast(msg);
  }
  $('feSave').onclick = () => saveFrame(fe.f, 'Frame saved — the homepage shows it like this');
  $('feReset').onclick = () => saveFrame(null, 'Back to the automatic fit');
  const byId = id => media.find(m => m.id === id);
  const TYPE = {image:'PHOTO', gif:'GIF', video:'VIDEO'};
  const CROP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2"/></svg>';

  /* ---------- featured slots ---------- */
  function slotEl(i) {
    const it = byId(featured[i]), d = document.createElement('div');
    d.className = 'slot' + (it ? '' : ' empty'); d.dataset.slot = i;
    if (it) {
      d.draggable = true;
      d.append(framed(it, true));
      d.insertAdjacentHTML('beforeend', `<span class="num">${pad(i + 1)}</span><span class="ttl"></span><button class="fr" title="Fit to frame" aria-label="Fit to frame">${CROP}</button><button class="sw" title="Change">⇄</button><button class="x" title="Remove from featured">✕</button>`);
      d.querySelector('.ttl').textContent = it.title;
      d.querySelector('.fr').onclick = e => { e.stopPropagation(); openFrame(it); };
      d.querySelector('.x').onclick = e => { e.stopPropagation(); featured[i] = null; saveFeatured('Removed from featured'); };
    } else {
      // an empty spot shows what the website fills it with automatically (newest from the gallery)
      const auto = byId(fillShowcase(featured, media)[i].id);
      if (auto) {
        d.classList.add('auto'); d.append(framed(auto, false));
        d.insertAdjacentHTML('beforeend', `<span class="num">${pad(i + 1)}</span><span class="autotag">AUTO · TAP TO CHOOSE</span>`);
      } else d.innerHTML = `<span class="num">${pad(i + 1)}</span><span class="plus">+ ADD</span>`;
    }
    d.onclick = () => pickForSlot(i);
    d.addEventListener('dragstart', e => { e.dataTransfer.setData('text/vivah-slot', i); e.dataTransfer.effectAllowed = 'move'; d.classList.add('dragging'); });
    d.addEventListener('dragend', () => d.classList.remove('dragging'));
    dropTarget(d, async e => {
      const dt = e.dataTransfer;
      if (dt.files.length) {
        const n = dt.files.length, [first, ...rest] = await addFiles(dt.files, false);
        if (!first) return;
        place(first.id, i);
        for (const r of rest) { const j = featured.indexOf(null); if (j >= 0) featured[j] = r.id; }
        saveFeatured(rest.length ? `Featured ${n} files` : 'Uploaded to slot ' + pad(i + 1));
      } else if (dt.types.includes('text/vivah-slot')) {
        const from = +dt.getData('text/vivah-slot'); if (from === i) return;
        [featured[from], featured[i]] = [featured[i], featured[from]]; saveFeatured('Swapped slots ' + pad(from + 1) + ' & ' + pad(i + 1));
      } else if (dt.types.includes('text/vivah-id')) {
        place(dt.getData('text/vivah-id'), i); saveFeatured('Featured in slot ' + pad(i + 1));
      }
    });
    return d;
  }
  // put an item in a slot; if it was already featured elsewhere, the two swap
  function place(id, i) {
    const was = featured.indexOf(id);
    if (was >= 0) featured[was] = featured[i];
    featured[i] = id;
  }

  /* ---------- library ----------
     Newest uploads first (the website's gallery uses the same order); a switch shows oldest first. */
  let libSort = 'new';
  const TRASH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
  const shortDate = t => t ? new Date(t).toLocaleDateString('en-IN', {day:'numeric', month:'short'}).toUpperCase() : '';
  function itemEl(it) {
    const a = document.createElement('article'), slot = featured.indexOf(it.id);
    const gal = media.filter(m => m.inGallery).sort(byNewest), gi = gal.indexOf(it);
    a.className = 'item'; a.draggable = true; a.dataset.id = it.id;
    const th = document.createElement('div'); th.className = 'thumb'; th.append(framed(it, false));
    th.insertAdjacentHTML('beforeend', `<span class="badge">${TYPE[it.type]}</span>` +
      (slot >= 0 ? `<span class="feat">★ HOMEPAGE ${pad(slot + 1)}</span>` : '') +
      `<span class="gno${gi >= 0 ? '' : ' off'}">${gi >= 0 ? `#${pad(gi + 1)} ON WEBSITE` : 'HIDDEN FROM WEBSITE'}</span>` +
      `<button class="frb" type="button" title="Choose how it sits in its homepage frame">${CROP}<span>FIT TO FRAME</span></button>`);
    th.querySelector('.frb').onclick = () => openFrame(it);
    const v = th.querySelector('video');
    if (v) { a.onmouseenter = () => v.play().catch(() => {}); a.onmouseleave = () => v.pause(); }
    const m = document.createElement('div'); m.className = 'meta';
    m.innerHTML = `<input type="text" aria-label="Title">
      <div class="meta-row"><select class="sel" aria-label="Category"></select><span class="when">${shortDate(it.added)}</span></div>
      <div class="acts">
        <label class="switch" title="Show this in the website’s gallery"><input type="checkbox"><i></i><span>On website</span></label>
        <button class="trash" type="button" title="Delete" aria-label="Delete">${TRASH}</button>
        <button class="hp" type="button"></button>
      </div>`;
    const t = m.querySelector('input[type=text]'), s = m.querySelector('select'), g = m.querySelector('input[type=checkbox]'), fb = m.querySelector('.hp');
    t.value = it.title; t.onchange = () => { it.title = t.value.trim() || 'Untitled'; saveItem(it, 'Title saved'); };
    t.onkeydown = e => { if (e.key === 'Enter') t.blur(); };
    for (const c of new Set([...CATEGORIES, it.category])) s.add(new Option(c, c, false, c === it.category));
    s.onchange = () => { it.category = s.value; saveItem(it, 'Category saved'); };
    g.checked = !!it.inGallery; g.onchange = () => { it.inGallery = g.checked; saveItem(it, g.checked ? 'Now showing on the website' : 'Hidden from the website'); };
    fb.textContent = slot >= 0 ? `★ Homepage ${pad(slot + 1)}` : '☆ Homepage'; fb.classList.toggle('on', slot >= 0);
    fb.title = slot >= 0 ? 'Change or remove its homepage spot' : 'Show it in the homepage showcase';
    fb.onclick = () => pickSlotFor(it);
    m.querySelector('.trash').onclick = async () => {
      if (!confirm(`Delete “${it.title}” for good?

It will be removed from the website and the homepage showcase, and can’t be brought back.`)) return;
      await api('/admin/media/' + encodeURIComponent(it.id), {method:'DELETE', admin:true});
      media = media.filter(x => x !== it); featured = featured.map(id => id === it.id ? null : id);
      await saveFeatured('Deleted');
    };
    a.append(th, m);
    // drag a card onto a homepage spot to put it there
    a.addEventListener('dragstart', e => {
      if (e.target.closest('input,select,button,label')) return;
      e.dataTransfer.setData('text/vivah-id', it.id); e.dataTransfer.effectAllowed = 'copy'; a.classList.add('dragging');
    });
    a.addEventListener('dragend', () => a.classList.remove('dragging'));
    return a;
  }
  const libOrder = () => { const l = [...media].sort(byNewest); return libSort === 'old' ? l.reverse() : l; };

  /* ---------- drag & drop helper ---------- */
  function dropTarget(el, fn) {
    el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('over'); });
    el.addEventListener('dragleave', e => { if (!el.contains(e.relatedTarget)) el.classList.remove('over'); });
    el.addEventListener('drop', e => { e.preventDefault(); e.stopPropagation(); el.classList.remove('over'); fn(e); });
  }
  on(window, 'dragover', e => e.preventDefault());
  on(window, 'drop', e => e.preventDefault());

  /* ---------- uploads (sent to the server one by one, with progress) ---------- */
  const nice = name => name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^./, c => c.toUpperCase()) || 'Untitled';
  async function addFiles(files, inGallery) {
    const list = [...files], ok = list.filter(f => typeOf(f));
    const heic = list.some(f => /\.hei[cf]$/i.test(f.name) || /hei[cf]/i.test(f.type));
    if (!ok.length) {
      toast(heic ? 'iPhone HEIC photos can’t be shown in browsers — export them as JPG first' : 'Only photos (JPG, PNG, WEBP), GIFs and videos (MP4, WEBM)', 4200);
      return [];
    }
    const added = [];
    try {
      for (const [n, f] of ok.entries()) {
        const progress = p => toast(`Uploading${ok.length > 1 ? ` ${n + 1}/${ok.length}` : ''} · ${Math.round(p * 100)}%`, 60000);
        let item;
        if (uploadsTo === 'blob') {
          // live site: the file goes straight to Vercel Blob storage, then the API records it
          const {upload:toBlob} = await import('@vercel/blob/client');
          const ext = (f.name.split('.').pop() || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'bin';
          const b = await toBlob(`media/${Date.now().toString(36)}.${ext}`, f, {access:'public', handleUploadUrl:'/api/admin/blob-upload',
            headers:adminHeaders(), contentType:f.type || undefined, multipart:f.size > 50 * 1048576,
            onUploadProgress:e => progress(e.percentage / 100)});
          ({item} = await api('/admin/media', {method:'POST', admin:true,
            body:{url:b.url, name:f.name, size:f.size, mime:f.type, title:nice(f.name), category:$('defcat').value, inGallery}}));
        } else {
          const form = new FormData();
          form.append('title', nice(f.name)); form.append('category', $('defcat').value); form.append('inGallery', inGallery ? '1' : '0');
          form.append('file', f);
          ({item} = await upload('/admin/media', form, progress));
        }
        // quick previews for the website (blur → small → full quality); a failure here never stops the upload
        try { item = await savePreview(item.id, await makePreview(f, item.type), uploadsTo) || item; }
        catch (e) { console.warn('preview', e); }
        media.unshift(item); added.push(item);
      }
    } catch (e) {
      console.error(e);
      toast('Could not save: ' + ((e && e.message) || 'unknown error'), 5000);
    }
    draw();
    if (added.length) {
      const skipped = list.length - added.length;
      toast(`Uploaded ${added.length} file${added.length > 1 ? 's' : ''}` + (skipped ? ` · skipped ${skipped} unsupported` : ''), skipped ? 3500 : 1800);
    }
    return added;
  }
  $('libSort').querySelectorAll('button').forEach(b => b.onclick = () => { libSort = b.dataset.s; draw(); });
  for (const input of [$('file'), $('drop').querySelector('input')]) input.onchange = async () => { await addFiles(input.files, true); input.value = ''; };
  dropTarget($('drop'), e => e.dataTransfer.files.length && addFiles(e.dataTransfer.files, true));
  $('defcat').replaceChildren(...CATEGORIES.map(c => new Option(c, c)));

  /* ---------- picker modal ---------- */
  let modalSlot = -1;
  function openModal(title, slotMode) {
    $('mtitle').textContent = title; $('pick').innerHTML = ''; $('pick').classList.toggle('slots', slotMode);
    $('mfoot').style.display = slotMode ? 'none' : '';
    $('modal').classList.add('open');
  }
  const closeModal = () => { $('modal').classList.remove('open'); $('pick').innerHTML = ''; };
  $('mclose').onclick = closeModal;
  $('modal').onclick = e => { if (e.target === $('modal')) closeModal(); };
  on(window, 'keydown', e => { if (e.key === 'Escape') closeModal(); });

  function pickForSlot(i) {
    modalSlot = i;
    openModal(`Choose what goes in spot ${pad(i + 1)}${i < GRID_SLOTS ? '' : ' (opening animation only)'}`, false);
    $('mclear').style.display = featured[i] ? '' : 'none';
    if (!media.length) $('pick').innerHTML = '<p class="empty-lib">Your library is empty — upload something.</p>';
    for (const it of media) {
      const b = document.createElement('button'), th = document.createElement('div');
      th.className = 'thumb'; th.append(framed(it, false));
      const s = featured.indexOf(it.id);
      if (s >= 0) th.insertAdjacentHTML('beforeend', `<span class="feat">★ ${pad(s + 1)}</span>`);
      b.append(th); b.insertAdjacentHTML('beforeend', '<span class="pt"></span>'); b.querySelector('.pt').textContent = it.title;
      b.onclick = () => { place(it.id, i); closeModal(); saveFeatured('Featured in slot ' + pad(i + 1)); };
      $('pick').append(b);
    }
  }
  $('mclear').onclick = () => { featured[modalSlot] = null; closeModal(); saveFeatured('Slot emptied'); };
  on(window, 'unhandledrejection', e => toast('Something went wrong: ' + ((e.reason && e.reason.message) || e.reason), 5000));
  $('mfile').onchange = async () => {
    const [it] = await addFiles($('mfile').files, false); $('mfile').value = '';
    if (it) { place(it.id, modalSlot); closeModal(); saveFeatured('Uploaded to slot ' + pad(modalSlot + 1)); }
  };

  function pickSlotFor(it) {
    openModal(`Show “${it.title}” in which homepage spot?`, true);
    featured.forEach((id, i) => {
      const b = document.createElement('button'), th = document.createElement('div'), cur = byId(id);
      th.className = 'thumb';
      if (cur) th.append(framed(cur, false));
      th.insertAdjacentHTML('beforeend', `<span class="badge">${pad(i + 1)}${i < GRID_SLOTS ? ' · GRID' : ' · RIBBON'}</span>`);
      b.append(th); b.insertAdjacentHTML('beforeend', '<span class="pt"></span>');
      b.querySelector('.pt').textContent = cur ? (cur.id === it.id ? 'Here now' : 'Replace ' + cur.title) : 'Empty';
      b.onclick = () => { place(it.id, i); closeModal(); saveFeatured('Featured in slot ' + pad(i + 1)); };
      $('pick').append(b);
    });
    if (featured.includes(it.id)) {
      $('mfoot').style.display = ''; $('mclear').style.display = ''; $('mfoot').querySelector('label').style.display = 'none';
      modalSlot = featured.indexOf(it.id);
    }
  }
  on($('modal'), 'transitionend', () => { if (!$('modal').classList.contains('open')) $('mfoot').querySelector('label').style.display = ''; });

  /* ---------- draw ---------- */
  function draw() {
    $('fgrid').replaceChildren(...Array.from({length:GRID_SLOTS}, (_, i) => slotEl(i)));
    $('rgrid').replaceChildren(...Array.from({length:SLOTS - GRID_SLOTS}, (_, i) => slotEl(GRID_SLOTS + i)));
    $('lib').replaceChildren(...(media.length ? libOrder().map(itemEl) : []));
    $('libSort').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.s === libSort));
    if (!media.length) $('lib').innerHTML = '<p class="empty-lib">Nothing here yet — add your first photos or films above.</p>';
    $('count').textContent = `· ${pad(media.length)} ITEMS · ${pad(media.filter(m => m.inGallery).length)} ON WEBSITE`;
    const up = media.reduce((n, m) => n + (m.size || 0), 0) || usageBytes;
    $('usage').textContent = `YOUR UPLOADS USE ${(up / 1048576).toFixed(1)} MB OF STORAGE`;
  }

  /* ---------- bookings: calendar + requests ---------- */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
  const parseISO = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const isoD = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const longDate = d => d.toLocaleDateString('en-IN', {weekday:'short', day:'numeric', month:'short', year:'numeric'});
  const tday = new Date(); tday.setHours(0, 0, 0, 0);
  let calData = {booked:{}, leave:{}}, reqs = [], bkView = new Date(tday.getFullYear(), tday.getMonth(), 1), bkSel = null, rqFilter = 'pending';
  const bkSlots = k => slotsOf(calData.booked[k]);
  const bkState = k => { const s = bkSlots(k); return s.some(x => x.full) ? 'booked' : s.length ? 'part' : calData.leave[k] ? 'leave' : 'free'; };
  const isPast = k => parseISO(k) < tday;
  const HOURS = []; for (let n = mins(DAY.from); n <= mins(DAY.to); n += 30) HOURS.push(`${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`);
  // what's already on a request's date (customers don't pick hours — the studio does when approving)
  const dayNote = k => calData.leave[k] ? 'ON LEAVE THIS DATE' : bkSlots(k).some(x => x.full) ? 'DATE ALREADY BOOKED (FULL DAY)'
    : bkSlots(k).length ? 'PART BOOKED: ' + bkSlots(k).map(slotText).join(', ').toUpperCase() : '';
  const reqWhen = r => r.status === 'approved' && r.cover ? (r.cover === 'half' ? `HALF DAY · ${t12(r.from)} – ${t12(r.to)}` : 'FULL DAY') : 'TIMING: CONFIRM ON CALL';

  async function loadBookings() {
    try { ({calendar:calData, requests:reqs} = await api('/admin/bookings', {admin:true})); } catch (e) { return; }
    // opened from the Telegram alert's "See on calendar" button: ?date=2026-12-06#bookings
    const want = new URLSearchParams(location.search).get('date');
    if (want && /^\d{4}-\d{2}-\d{2}$/.test(want)) {
      const d = parseISO(want); bkSel = want; bkView = new Date(d.getFullYear(), d.getMonth(), 1);
      history.replaceState(null, '', location.pathname + location.hash);
      drawBk(); goSub('bookings', 'calendar'); return;
    }
    drawBk();
  }
  async function saveCal(msg) {
    ({calendar:calData} = await api('/admin/calendar', {method:'PUT', body:calData, admin:true}));
    drawBk(); toast(msg);
  }
  async function saveReq(r, patch, msg) {
    const {request} = await api('/admin/requests/' + encodeURIComponent(r.id), {method:'PATCH', body:patch, admin:true});
    Object.assign(r, request); drawBk(); toast(msg);
  }

  function drawBk() {
    const y = bkView.getFullYear(), m = bkView.getMonth(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
    $('bkM').innerHTML = `${MONTHS[m]} <em>${y}</em>`;
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(y, m, 1 - lead + i), k = isoD(d), inM = d.getMonth() === m, b = document.createElement('button');
      const waiting = reqs.filter(r => r.date === k && r.status === 'pending').length;
      b.className = 'bd ' + (inM ? bkState(k) : 'out') + (d < tday ? ' past' : '') + (+d === +tday ? ' today' : '') + (bkSel === k ? ' picked' : '');
      b.innerHTML = d.getDate() + (inM && waiting ? `<span class="rq">${waiting}</span>` : '');
      b.title = bkSlots(k).map(x => `${x.label} · ${slotText(x)}`).join('\n') || calData.leave[k] || '';
      if (inM) b.onclick = () => { bkSel = k; drawBk(); }; else b.tabIndex = -1;
      cells.push(b);
    }
    $('bkGrid').replaceChildren(...cells);
    drawEditor(); drawReqs();
    const n = reqs.filter(r => r.status === 'pending').length;
    $('bkcount').textContent = n ? `· ${pad(n)} WAITING` : '';
    setBadge('bookings', n);
  }
  function drawEditor() {
    const ed = $('bkEd');
    if (!bkSel) { ed.innerHTML = '<p class="kick">TAP A DATE</p><h3>Choose a day on the calendar to book it, mark a leave day, or make it free again.</h3>'; return; }
    const k = bkSel, slots = bkSlots(k), st = bkState(k);
    const list = slots.length ? `<div class="bslots">${slots.map((x, i) => `<div class="bslot"><span><b>${escH(x.label)}</b>${slotText(x)}</span><button class="mini del" data-i="${i}" ${isPast(k) ? 'disabled' : ''}>REMOVE</button></div>`).join('')}</div>`
      : calData.leave[k] ? `<p class="note">Leave: ${escH(calData.leave[k])}</p>` : '';
    if (isPast(k)) {
      ed.innerHTML = `<p class="kick">PAST DATE</p><h3>${longDate(parseISO(k))}</h3>${list}<p class="note">This date has passed, so it can't be booked or changed.</p>`;
      return;
    }
    const waiting = reqs.filter(r => r.date === k && r.status === 'pending');
    const hourOpts = sel => HOURS.map(h => `<option value="${h}"${h === sel ? ' selected' : ''}>${t12(h)}</option>`).join('');
    ed.innerHTML = `<p class="kick">EDIT DATE</p><h3>${longDate(parseISO(k))}</h3>${list}
      <div class="seg"><button data-s="free">FREE</button><button data-s="booked">BOOK</button><button data-s="leave">LEAVE</button></div>
      <div class="seg two" id="bkCov"><button data-c="full">FULL DAY</button><button data-c="half">HALF DAY</button></div>
      <div class="f2" id="bkTimes"><label class="fld"><span>FROM</span><select id="bkFrom">${hourOpts('09:00')}</select></label><label class="fld"><span>TO</span><select id="bkTo">${hourOpts('13:00')}</select></label></div>
      <label class="fld"><span id="lblName">CLIENT / EVENT</span><input id="bkLabel" maxlength="80"></label>
      <button class="pill solid" id="bkSave">SAVE DATE</button>
      ${waiting.length ? `<p class="note" style="margin-top:14px">${waiting.length} request${waiting.length > 1 ? 's' : ''} waiting for this date. <button class="mini" id="bkToReq">SEE REQUESTS</button></p>` : ''}`;
    const toReq = ed.querySelector('#bkToReq'); if (toReq) toReq.onclick = () => goSub('bookings', 'requests');
    ed.querySelectorAll('.bslot .del').forEach(b => b.onclick = () => {
      const s = bkSlots(k).filter((_, i) => i !== +b.dataset.i);
      if (s.length) calData.booked[k] = s; else delete calData.booked[k];
      saveCal('Booking removed');
    });
    let pickSt = st === 'part' ? 'booked' : st, cov = st === 'part' ? 'half' : 'full';
    const segs = ed.querySelectorAll('.seg:not(.two) button'), covs = ed.querySelectorAll('#bkCov button');
    const mark = () => {
      segs.forEach(b => b.classList.toggle('on', b.dataset.s === pickSt));
      covs.forEach(b => b.classList.toggle('on', b.dataset.c === cov));
      $('bkCov').hidden = pickSt !== 'booked'; $('bkTimes').hidden = pickSt !== 'booked' || cov !== 'half';
      $('lblName').textContent = pickSt === 'leave' ? 'REASON' : 'CLIENT / EVENT';
      $('bkLabel').placeholder = pickSt === 'leave' ? 'e.g. Family function' : 'e.g. Sharma wedding';
      $('bkLabel').disabled = pickSt === 'free';
      $('bkSave').textContent = pickSt === 'booked' && cov === 'half' && slots.length && !slots.some(x => x.full) ? 'ADD THIS SLOT' : 'SAVE DATE';
    };
    segs.forEach(b => b.onclick = () => { pickSt = b.dataset.s; mark(); });
    covs.forEach(b => b.onclick = () => { cov = b.dataset.c; mark(); });
    $('bkLabel').value = st === 'leave' ? calData.leave[k] : slots.length === 1 ? slots[0].label : '';
    mark();
    $('bkSave').onclick = () => {
      const txt = $('bkLabel').value.trim();
      if (pickSt === 'free') { delete calData.booked[k]; delete calData.leave[k]; return saveCal('Date is free again'); }
      if (pickSt === 'leave') { delete calData.booked[k]; calData.leave[k] = txt || 'Leave'; return saveCal('Marked as leave'); }
      delete calData.leave[k];
      if (cov === 'full') { calData.booked[k] = [{label:txt || 'Booked', full:true}]; return saveCal('Full day booked — shows red on the website'); }
      const from = $('bkFrom').value, to = $('bkTo').value;
      if (mins(to) <= mins(from)) return toast('The end time must be after the start time');
      const keep = bkSlots(k).filter(x => !x.full); // a half day replaces a full-day booking
      if (clashes(keep, from, to)) return toast('Those hours overlap a booking already on this date');
      calData.booked[k] = [...keep, {label:txt || 'Booked', from, to}].sort((a, b) => mins(a.from) - mins(b.from));
      saveCal(`Booked ${t12(from)} – ${t12(to)} — rest of the day stays open`);
    };
  }
  let approving = null; // id of the request whose approve panel is open
  // a question from the website's contact form: who, how to reach them, what they asked
  function msgCard(r) {
    const c = document.createElement('article'), when = r.created ? new Date(r.created) : null;
    c.className = 'rq-card msg ' + r.status;
    const reach = r.email ? `<a href="mailto:${escH(r.email)}">${escH(r.email)}</a>` : `<a href="tel:${escH(r.phone.replace(/[^\d+]/g, ''))}">${escH(r.phone)}</a>`;
    c.innerHTML = `<span class="st">${r.status === 'pending' ? 'NEW MESSAGE' : 'MESSAGE · REPLIED'}</span>
      <span class="dt">${when ? escH(when.toLocaleDateString('en-IN', {day:'numeric', month:'long', year:'numeric'}).toUpperCase()) : ''}</span>
      <h4>${escH(r.name)}${r.event ? ' — ' + escH(r.event) : ''}</h4>
      <p><b>${reach}</b><br>“${escH(r.note)}”</p>
      <div class="row">${r.status === 'pending' ? '<button class="mini ok">MARK AS REPLIED</button>' : ''}<button class="mini del">DELETE</button></div>`;
    const ok = c.querySelector('.ok');
    if (ok) ok.onclick = () => saveReq(r, {status:'approved'}, 'Marked as replied');
    c.querySelector('.del').onclick = async () => {
      if (!confirm(`Delete the message from ${r.name}?`)) return;
      await api('/admin/requests/' + encodeURIComponent(r.id), {method:'DELETE', admin:true});
      reqs = reqs.filter(x => x !== r); drawBk(); toast('Message deleted');
    };
    return c;
  }
  function drawReqs() {
    // contact-form messages first (newest on top), then booking requests by date
    const isMsg = r => r.kind === 'message';
    const list = reqs.filter(r => rqFilter === 'all' || r.status === 'pending')
      .sort((a, b) => (isMsg(b) - isMsg(a)) || (isMsg(a) ? (b.created || 0) - (a.created || 0) : a.date.localeCompare(b.date)));
    $('rqTabs').querySelectorAll('button').forEach(b => b.className = 'pill ' + (b.dataset.f === rqFilter ? 'solid' : 'ghost'));
    if (!list.length) { $('reqs').innerHTML = `<p class="empty-lib">${rqFilter === 'pending' ? 'All caught up — no requests waiting. New ones from the website appear here.' : 'No requests yet.'}</p>`; return; }
    const hourOpts = sel => HOURS.map(h => `<option value="${h}"${h === sel ? ' selected' : ''}>${t12(h)}</option>`).join('');
    $('reqs').replaceChildren(...list.map(r => {
      if (isMsg(r)) return msgCard(r);
      const c = document.createElement('article'), past = isPast(r.date);
      // other families waiting for the same date
      const others = r.status === 'pending' ? reqs.filter(x => x !== r && x.kind !== 'message' && x.date === r.date && x.status === 'pending').length : 0;
      const note = r.status === 'pending' ? [dayNote(r.date), others ? `${others} MORE REQUEST${others > 1 ? 'S' : ''} WAITING FOR THIS DATE` : ''].filter(Boolean).join(' · ') : '';
      c.className = 'rq-card ' + r.status;
      c.innerHTML = `<span class="st">${r.status.toUpperCase()}${past && r.status === 'pending' ? ' · DATE HAS PASSED' : ''}</span>
        <span class="dt">${longDate(parseISO(r.date)).toUpperCase()}</span>
        <span class="cv">${reqWhen(r)}</span>
        ${note ? `<span class="dn">${escH(note)}</span>` : ''}
        <h4>${escH(r.name)} — ${escH(r.event)}</h4>
        <p><b><a href="tel:${escH(r.phone.replace(/[^\d+]/g, ''))}">${escH(r.phone)}</a></b>${r.note ? '<br>“' + escH(r.note) + '”' : ''}</p>
        <div class="row">${r.status === 'pending' && !past ? '<button class="mini ok">APPROVE…</button>' : ''}${r.status === 'pending' ? '<button class="mini no">DECLINE</button>' : ''}<button class="mini cal">SEE ON CALENDAR</button><button class="mini del">DELETE</button></div>`;
      const ok = c.querySelector('.ok'), no = c.querySelector('.no');
      if (ok && approving === r.id) {
        // after the phone call: the studio sets full day or half day + hours
        const slots = bkSlots(r.date), partly = slots.length && !slots.some(x => x.full);
        const box = document.createElement('div');
        box.className = 'apv';
        box.innerHTML = `<p class="kick">AFTER THE CALL — HOW LONG IS THE BOOKING?</p>
          <div class="seg two"><button data-c="full">FULL DAY</button><button data-c="half">HALF DAY</button></div>
          <div class="f2"><label class="fld"><span>FROM</span><select class="af">${hourOpts('09:00')}</select></label><label class="fld"><span>TO</span><select class="at">${hourOpts('13:00')}</select></label></div>
          <div class="row"><button class="mini ok go">CONFIRM BOOKING</button><button class="mini cancel">CANCEL</button></div>`;
        c.querySelector('.row').replaceWith(box);
        let cov = partly ? 'half' : 'full';
        const segs = box.querySelectorAll('.seg button'), times = box.querySelector('.f2');
        const mark = () => { segs.forEach(b => b.classList.toggle('on', b.dataset.c === cov)); times.hidden = cov !== 'half'; };
        segs.forEach(b => b.onclick = () => { cov = b.dataset.c; mark(); }); mark();
        box.querySelector('.cancel').onclick = () => { approving = null; drawReqs(); };
        box.querySelector('.go').onclick = async () => {
          const label = `${r.event} — ${r.name}`, from = box.querySelector('.af').value, to = box.querySelector('.at').value;
          if (cov === 'half' && mins(to) <= mins(from)) return toast('The end time must be after the start time');
          const keep = bkSlots(r.date).filter(x => !x.full);
          const clash = !!calData.leave[r.date] || (cov === 'half' ? clashes(calData.booked[r.date], from, to) : bkSlots(r.date).length > 0);
          if (clash && !confirm('These hours are already booked or marked as leave. Approve anyway and replace what is on the calendar for this date?')) return;
          delete calData.leave[r.date];
          if (cov === 'half') calData.booked[r.date] = [...(clash ? [] : keep), {label, from, to}].sort((a, b) => mins(a.from) - mins(b.from));
          else calData.booked[r.date] = [{label, full:true}];
          approving = null;
          ({calendar:calData} = await api('/admin/calendar', {method:'PUT', body:calData, admin:true}));
          await saveReq(r, {status:'approved', cover:cov, ...(cov === 'half' ? {from, to} : {})},
            cov === 'half' ? `Approved — ${t12(from)} – ${t12(to)} booked` : 'Approved — full day booked');
        };
      } else if (ok) ok.onclick = () => { approving = r.id; drawReqs(); };
      if (no) no.onclick = () => { if (confirm(`Decline the request from ${r.name}? The date stays free on the website.`)) saveReq(r, {status:'declined'}, 'Request declined'); };
      const del = c.querySelector('.del');
      if (del) del.onclick = async () => {
        if (!confirm(`Delete the request from ${r.name}?`)) return;
        await api('/admin/requests/' + encodeURIComponent(r.id), {method:'DELETE', admin:true});
        reqs = reqs.filter(x => x !== r); drawBk(); toast('Request deleted');
      };
      const cal = c.querySelector('.cal');
      if (cal) cal.onclick = () => { bkSel = r.date; const d = parseISO(r.date); bkView = new Date(d.getFullYear(), d.getMonth(), 1); drawBk(); goSub('bookings', 'calendar'); };
      return c;
    }));
  }
  $('bkPrev').onclick = () => { bkView = new Date(bkView.getFullYear(), bkView.getMonth() - 1, 1); drawBk(); };
  $('bkNext').onclick = () => { bkView = new Date(bkView.getFullYear(), bkView.getMonth() + 1, 1); drawBk(); };
  $('rqTabs').querySelectorAll('button').forEach(b => b.onclick = () => { rqFilter = b.dataset.f; drawReqs(); });

  /* ---------- reviews (shown under the website's gallery) ---------- */
  let reviews = [], knownIds = new Set(), rvFilter = 'all';
  async function loadReviews() {
    try { ({reviews} = await api('/admin/reviews', {admin:true})); } catch (e) { return; }
    knownIds = new Set(reviews.map(r => r.id));
    drawReviews();
  }
  async function saveReviews(msg) {
    ({reviews} = await api('/admin/reviews', {method:'PUT', body:{reviews, known:[...knownIds]}, admin:true}));
    knownIds = new Set(reviews.map(r => r.id));
    drawReviews(); if (msg) toast(msg);
  }
  function drawReviews() {
    const shown = reviews.filter(r => r.show).length;
    const waiting = reviews.filter(r => r.pending || r.fresh).length;
    $('rvcount').textContent = `· ${pad(reviews.length)} REVIEWS · ${pad(shown)} ON THE WEBSITE` + (waiting ? ` · ${pad(waiting)} NEW` : '');
    setBadge('reviews', waiting);
    $('rvTabs').querySelectorAll('button').forEach(b => b.className = 'pill ' + (b.dataset.f === rvFilter ? 'solid' : 'ghost'));
    const pickF = r => rvFilter === 'new' ? r.pending || r.fresh : rvFilter === 'hidden' ? !r.show : true;
    if (!reviews.some(pickF)) {
      $('rvList').innerHTML = `<p class="empty-lib">${!reviews.length ? 'No reviews yet. When families write one on the website, it appears here.' : rvFilter === 'new' ? 'All caught up — no new reviews.' : 'No hidden reviews.'}</p>`;
      return;
    }
    $('rvList').replaceChildren(...reviews.map((r, i) => [r, i]).filter(([r]) => pickF(r)).map(([r, i]) => {
      const c = document.createElement('article');
      const when = r.created ? ' · ' + new Date(r.created).toLocaleDateString('en-IN', {day:'numeric', month:'short'}).toUpperCase() : '';
      c.className = 'rv-ad' + (r.pending || r.fresh ? ' pending' : r.show ? '' : ' off');
      c.innerHTML = `${r.pending ? `<span class="smp new">NEW FROM THE WEBSITE${when} — WAITING FOR YOUR OK</span>` : ''}
        ${r.fresh ? `<span class="smp new">NEW ON THE WEBSITE${when} — ALREADY LIVE. NOT RIGHT? HIDE OR DELETE IT</span>` : ''}
        ${r.google ? `<span class="smp g" title="Only you see this email; the website just shows “verified”">✓ GOOGLE VERIFIED · ${escH(r.google.email)}</span>` : ''}
        <textarea maxlength="600" aria-label="Review text"></textarea>
        <div class="row"><input type="text" class="nm" maxlength="80" aria-label="Client name"><input type="text" class="ev" maxlength="60" aria-label="Celebration"></div>
        <div class="row"><select class="sel" aria-label="Stars">${[5, 4, 3, 2, 1].map(n => `<option value="${n}"${n === r.rating ? ' selected' : ''}>${'★'.repeat(n)}</option>`).join('')}</select>
          <label class="tog"><input type="checkbox"${r.show ? ' checked' : ''}> ON WEBSITE</label></div>
        ${r.pending ? '<div class="row"><button class="mini ok apr">APPROVE — SHOW ON WEBSITE</button></div>' : ''}
        ${r.fresh ? '<div class="row"><button class="mini ok seen">✓ LOOKS GOOD</button></div>' : ''}
        <div class="row"><button class="mini mv" data-d="-1">← MOVE UP</button><button class="mini mv" data-d="1">MOVE DOWN →</button><button class="mini del">DELETE REVIEW</button></div>`;
      const [ta, nm, ev] = [c.querySelector('textarea'), c.querySelector('.nm'), c.querySelector('.ev')];
      ta.value = r.text; nm.value = r.name; ev.value = r.event;
      const edit = (k, v, msg) => { if (!v) return drawReviews(); r[k] = v; saveReviews(msg); };
      ta.onchange = () => edit('text', ta.value.trim(), 'Review saved');
      nm.onchange = () => edit('name', nm.value.trim(), 'Name saved');
      ev.onchange = () => { r.event = ev.value.trim(); saveReviews('Saved'); };
      const seen = c.querySelector('.seen'); if (seen) seen.onclick = () => { delete r.fresh; saveReviews('Marked as seen'); };
      const apr = c.querySelector('.apr'); if (apr) apr.onclick = () => { r.show = true; delete r.pending; saveReviews('Approved — now on the website'); };
      c.querySelector('select').onchange = e => { r.rating = +e.target.value; saveReviews('Stars saved'); };
      c.querySelector('input[type=checkbox]').onchange = e => { r.show = e.target.checked; delete r.fresh; if (r.show) delete r.pending; saveReviews(r.show ? 'Shown on the website' : 'Hidden from the website'); };
      c.querySelectorAll('.mv').forEach(b => b.onclick = () => {
        const j = i + +b.dataset.d; if (j < 0 || j >= reviews.length) return;
        [reviews[i], reviews[j]] = [reviews[j], reviews[i]]; saveReviews('Order saved');
      });
      // deleting is for good; a Google-verified customer can then write a fresh review if they want to
      c.querySelector('.del').onclick = () => {
        if (!confirm(`Delete the review from ${r.name} for good?

It disappears from the website straight away and can't be brought back.${r.google ? ' They can write a new one with the same Google account.' : ''}`)) return;
        reviews.splice(i, 1); saveReviews('Review deleted — gone from the website');
      };
      return c;
    }));
  }
  $('rvNew').onsubmit = e => {
    e.preventDefault();
    const f = e.target, v = Object.fromEntries([...new FormData(f)].map(([k, x]) => [k, String(x).trim()]));
    if (!v.name || !v.text) return f.reportValidity();
    reviews.unshift({name:v.name, event:v.event, rating:+v.rating || 5, text:v.text, show:true});
    f.reset(); f.hidden = true; $('rvAddBtn').hidden = false; saveReviews('Review added — it shows first on the website');
  };
  $('rvAddBtn').onclick = () => { $('rvNew').hidden = false; $('rvAddBtn').hidden = true; $('rvNew').querySelector('input').focus(); };
  $('rvAddCancel').onclick = () => { $('rvNew').reset(); $('rvNew').hidden = true; $('rvAddBtn').hidden = false; };
  $('rvTabs').querySelectorAll('button').forEach(b => b.onclick = () => { rvFilter = b.dataset.f; drawReviews(); });

  // load the library first, then bookings and reviews
  load().then(loadBookings).then(loadReviews);

  // the live site can't push changes to this page, so it checks for new requests and reviews
  // every 45 seconds while you're looking at it (never while you're typing or approving)
  const busy = () => !!document.activeElement?.closest('input, textarea, select') || approving !== null || $('modal').classList.contains('open');
  async function refresh() {
    if (document.hidden || busy()) return;
    const hadReq = reqs.filter(r => r.status === 'pending').length, hadRv = reviews.filter(r => r.pending || r.fresh).length;
    await loadBookings(); await loadReviews();
    const nowReq = reqs.filter(r => r.status === 'pending').length, nowRv = reviews.filter(r => r.pending || r.fresh).length;
    if (nowReq > hadReq) toast(`New booking request${nowReq - hadReq > 1 ? 's' : ''} from the website`, 4000);
    else if (nowRv > hadRv) toast('A new review arrived from the website', 4000);
  }
  const poll = setInterval(refresh, 45e3);
  on(document, 'visibilitychange', () => { if (!document.hidden) refresh(); });
  // another tab, or a visitor sending a booking request, changed something
  const stop = onChange(m => { if (m.scope === 'reviews') { loadReviews(); toast('A new review arrived from the website', 3000); } else if (m.scope === 'bookings') loadBookings(); else { load(); loadBookings(); loadReviews(); } });

  return () => { ac.abort(); stop(); clearTimeout(toastT); clearInterval(poll); };
}
