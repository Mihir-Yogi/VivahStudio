/* =====================================================================
   THE ADMIN — the frame around the work: signing in and out, and the
   four tabs (Gallery · Bookings · Reviews · Contact) with their sub-tabs. The work
   itself (uploads, calendar, requests, reviews) is lib/admin/manager.js.
   ===================================================================== */
import {api, setAdminPass, clearAdminPass} from '../api';
import {startManager} from './manager';
import {startContact} from './contact';

const TABS = ['gallery', 'bookings', 'reviews', 'contact'];

export function startAdmin() {
  const ac = new AbortController(), signal = ac.signal;
  const on = (t, ev, fn) => t.addEventListener(ev, fn, {signal});
  const $ = id => document.getElementById(id);
  const all = sel => [...document.querySelectorAll(sel)];
  let stopWork = null, stopContact = null, auth = {needsPassword:false};
  const counts = {};

  /* ---------- sign in / out ---------- */
  const loginMsg = (msg, good = false) => { $('loginErr').textContent = msg || ''; $('loginErr').classList.toggle('good', good); };
  function showLogin(msg, good) {
    if (stopWork) { stopWork(); stopWork = null; }
    if (stopContact) { stopContact(); stopContact = null; }
    $('app').hidden = true; $('login').hidden = false;
    $('loginPw').value = ''; loginMsg(msg, good);
    setTimeout(() => $('loginPw').focus(), 50);
  }
  function enter() {
    $('login').hidden = true; $('app').hidden = false;
    $('signout').hidden = !auth.needsPassword;
    route();
    if (!stopWork) stopWork = startManager({setBadge, goSub});
    if (!stopContact) stopContact = startContact();
  }
  async function check() {
    try { auth = await api('/auth', {admin:true}); }
    catch { showLogin('Can’t reach the server — check your internet connection and reload.'); return; }
    if (auth.missingPassword) {
      showLogin('The admin password isn’t set up yet. Add ADMIN_KEY in the Vercel project settings, then redeploy.');
      $('loginGo').disabled = true; return;
    }
    if (auth.signedIn) enter(); else showLogin();
  }
  on($('loginForm'), 'submit', async e => {
    e.preventDefault();
    const password = $('loginPw').value, remember = $('loginKeep').checked;
    if (!password) { loginMsg('Please type your password.'); $('loginPw').focus(); return; }
    const go = $('loginGo'); go.disabled = true; go.textContent = 'SIGNING IN…'; loginMsg('');
    try {
      const pass = await api('/auth/login', {method:'POST', body:{password, remember}});
      setAdminPass(pass, remember);
      auth.signedIn = true; enter();
    } catch (x) {
      loginMsg(x.status ? x.message : 'Can’t reach the server — please try again.');
      $('loginPw').select();
    } finally { go.disabled = false; go.textContent = 'SIGN IN'; }
  });
  on($('signout'), 'click', () => { clearAdminPass(); showLogin('You’re signed out.', true); });
  // the pass ran out (or the password was changed): back to the sign-in screen
  on(window, 'vivah-admin-signed-out', () => { if (!$('app').hidden) showLogin('Your sign-in ended — please sign in again.'); });

  /* ---------- tabs ---------- */
  function route() {
    const want = location.hash.slice(1), tab = TABS.includes(want) ? want : 'gallery';
    all('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== tab);
    all('[data-tab]').forEach(a => { const on = a.dataset.tab === tab; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
    current = tab; setTitle();
  }
  // the browser tab shows how many things are waiting, e.g. "(2) Bookings · VIVAH Admin"
  let current = 'gallery';
  function setTitle() {
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    document.title = `${total ? `(${total}) ` : ''}${current[0].toUpperCase() + current.slice(1)} · VIVAH Admin`;
  }
  on(window, 'hashchange', () => { route(); scrollTo({top:0}); });

  // sub-tabs remember where you were last time
  const subKey = g => 'vivah-admin-sub:' + g;
  function goSub(group, sub) {
    const box = document.querySelector(`[data-subtabs="${group}"]`); if (!box) return;
    const subs = [...box.querySelectorAll('[data-sub]')].map(b => b.dataset.sub);
    if (!subs.includes(sub)) sub = subs[0];
    box.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('on', b.dataset.sub === sub));
    all(`[data-subpanel^="${group}:"]`).forEach(p => p.hidden = p.dataset.subpanel !== `${group}:${sub}`);
    try { localStorage.setItem(subKey(group), sub); } catch {}
    if (location.hash.slice(1) !== group) location.hash = group;
  }
  all('[data-subtabs]').forEach(box => {
    const g = box.dataset.subtabs;
    box.querySelectorAll('[data-sub]').forEach(b => on(b, 'click', () => goSub(g, b.dataset.sub)));
    let last = null; try { last = localStorage.getItem(subKey(g)); } catch {}
    // set the sub-tab without jumping to this tab
    const subs = [...box.querySelectorAll('[data-sub]')].map(b => b.dataset.sub), sub = subs.includes(last) ? last : subs[0];
    box.querySelectorAll('[data-sub]').forEach(b => b.classList.toggle('on', b.dataset.sub === sub));
    all(`[data-subpanel^="${g}:"]`).forEach(p => p.hidden = p.dataset.subpanel !== `${g}:${sub}`);
  });

  /* ---------- badges: things waiting for you ---------- */
  function setBadge(name, n) {
    counts[name] = n;
    all(`[data-badge="${name}"]`).forEach(b => { b.textContent = n > 99 ? '99+' : String(n); b.hidden = !n; });
    setTitle();
  }

  check();
  return () => { ac.abort(); if (stopWork) stopWork(); if (stopContact) stopContact(); };
}
