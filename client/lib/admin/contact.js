/* =====================================================================
   ADMIN · CONTACT — phone, WhatsApp, email, city, Instagram, YouTube channel,
   and the list of films posted on YouTube. The details save with the SAVE DETAILS
   button; the films save as soon as you add, move, rename or remove one.
   The website shows them in the footer, "Ask us anything" and the photographer's section.
   ===================================================================== */
import {api} from '../api';
import {youtubeId, youtubeThumb, youtubeWatch, MAX_VIDEOS} from '@vivah/shared';

const FIELDS = ['phone', 'whatsapp', 'email', 'city', 'instagram', 'youtube'];
const pad = n => String(n).padStart(2, '0');

export function startContact() {
  const ac = new AbortController(), signal = ac.signal;
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  const $ = id => document.getElementById(id);
  const form = $('ctForm'), add = $('ctAdd'), list = $('ctList'), state = $('ctState'), saveBtn = $('ctSave'), note = $('ctNote');
  let profile = null, saving = Promise.resolve(), stateT = 0, dirty = false;

  // typed but not saved yet: the button lights up and leaving the page asks first
  const setDirty = on => {
    dirty = on; saveBtn.disabled = !on || !profile;
    if (on) { note.className = 'ct-note'; note.textContent = 'You have changes that aren’t saved yet.'; }
  };

  const show = (msg, kind = '') => {
    state.textContent = msg; state.className = 'ct-saved ' + kind;
    clearTimeout(stateT); if (kind === 'ok') stateT = setTimeout(() => { state.textContent = ''; }, 2500);
  };

  function fill(fields = true) {
    if (fields) for (const k of FIELDS) { const el = form.elements[k]; el.value = profile[k] || ''; el.classList.remove('bad'); }
    drawFilms();
  }

  function drawFilms() {
    const vids = profile.videos;
    $('ctCount').textContent = vids.length ? `· ${pad(vids.length)}` : '';
    add.hidden = vids.length >= MAX_VIDEOS;
    if (!vids.length) { list.innerHTML = '<p class="empty-lib">No films yet — paste a YouTube link above.</p>'; return; }
    list.replaceChildren(...vids.map((v, i) => {
      const row = document.createElement('div');
      row.className = 'ct-film';
      row.innerHTML = `<a class="ct-thumb" target="_blank" rel="noopener noreferrer" title="Open on YouTube"><img alt="" loading="lazy"></a>
        <div class="ct-meta"><input class="ct-title" maxlength="100" aria-label="Film title"><span class="kick">FILM ${pad(i + 1)}</span></div>
        <div class="ct-acts"><button class="mini mv" type="button" data-d="-1" aria-label="Move up">↑</button><button class="mini mv" type="button" data-d="1" aria-label="Move down">↓</button><button class="mini del" type="button">REMOVE</button></div>`;
      row.querySelector('a').href = youtubeWatch(v.id);
      row.querySelector('img').src = youtubeThumb(v.id);
      const t = row.querySelector('.ct-title'); t.value = v.title; t.placeholder = 'Title of the film';
      t.onchange = () => { v.title = t.value.trim(); save('Title saved'); };
      row.querySelectorAll('.mv').forEach(b => {
        const j = i + Number(b.dataset.d); b.disabled = j < 0 || j >= vids.length;
        b.onclick = () => { [vids[i], vids[j]] = [vids[j], vids[i]]; drawFilms(); save('Order saved'); };
      });
      row.querySelector('.del').onclick = () => {
        if (!confirm(`Remove “${v.title || 'this film'}” from the website? (It stays on YouTube.)`)) return;
        vids.splice(i, 1); drawFilms(); save('Film removed');
      };
      return row;
    }));
  }

  // saves one at a time, in order; the server sends back the tidy version (and film titles).
  // Saving the films keeps the details as last saved, so half-typed details are never sent.
  function save(okMsg, {details = false} = {}) {
    const typed = Object.fromEntries(FIELDS.map(k => [k, form.elements[k].value]));
    const body = {...(details ? typed : Object.fromEntries(FIELDS.map(k => [k, profile[k]]))),
      videos:profile.videos.map(v => ({url:youtubeWatch(v.id), title:v.title}))};
    show('SAVING…');
    return (saving = saving.then(async () => {
      try {
        const r = await api('/admin/profile', {method:'PUT', admin:true, body});
        profile = r.profile;
        if (details) { fill(); setDirty(false); } else fill(false);
        show('✓ ' + okMsg.toUpperCase(), 'ok');
        return true;
      } catch (e) {
        show(e.status ? e.message : 'Couldn’t reach the server — check your internet connection and try again.', 'err');
        if (details) for (const k of FIELDS) form.elements[k].classList.toggle('bad', !!e.message && e.message.includes(LABEL[k]));
        return false;
      }
    }));
  }
  const LABEL = {phone:'phone number', whatsapp:'WhatsApp number', email:'email address', city:'city', instagram:'Instagram', youtube:'YouTube channel'};

  for (const k of FIELDS) on(form.elements[k], 'input', () => { form.elements[k].classList.remove('bad'); setDirty(true); });
  on(form, 'submit', async e => {
    e.preventDefault();
    if (!profile || !dirty) return;
    saveBtn.disabled = true; saveBtn.textContent = 'SAVING…';
    const ok = await save('Details saved', {details:true});
    saveBtn.textContent = 'SAVE DETAILS';
    if (!ok) { saveBtn.disabled = false; note.className = 'ct-note err'; note.textContent = state.textContent; return; }
    // said right next to the button too, where the eyes are (on a phone the top is out of view)
    note.className = 'ct-note ok'; note.textContent = '✓ Saved — it’s on the website now.';
    setTimeout(() => { if (!dirty) { note.textContent = ''; note.className = 'ct-note'; } }, 3500);
  });
  on(window, 'beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });

  on(add, 'submit', async e => {
    e.preventDefault();
    const inp = add.elements.url, url = inp.value.trim(), id = youtubeId(url);
    // the answer goes right under the box, where the eyes are
    const say = (msg, kind = 'err') => {
      const box = $('ctAddNote'); // looked up each time, so an older open page can't break adding
      if (box) { box.className = 'ct-note ct-add-note ' + kind; box.textContent = msg; } else if (msg) show(msg, kind);
    };
    say('', '');
    if (!url) { inp.focus(); return; }
    if (!profile) { say('Your details are still loading — try again in a moment.'); return; }
    if (!id) { say('That isn’t a YouTube video link. Open the film on YouTube, tap Share → Copy link, and paste it here.'); inp.select(); return; }
    if (profile.videos.some(v => v.id === id)) { say('This film is already in the list.'); inp.select(); return; }
    const btn = add.querySelector('button'); btn.disabled = true;
    const before = profile.videos;
    profile = {...profile, videos:[{id, title:''}, ...before]}; // newest first
    drawFilms();
    say('Adding…', '');
    if (await save('Film added')) { inp.value = ''; say('✓ Added — it’s on the website now.', 'ok'); }
    else { profile = {...profile, videos:before}; drawFilms(); say(state.textContent); }
    btn.disabled = false;
  });

  (async () => {
    try { profile = (await api('/admin/profile', {admin:true})).profile; fill(); setDirty(false); }
    catch { show('Couldn’t load your details — reload the page.', 'err'); }
  })();

  return () => { ac.abort(); clearTimeout(stateT); };
}
