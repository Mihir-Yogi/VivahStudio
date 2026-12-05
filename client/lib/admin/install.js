/* The admin as an app you can install on the phone or computer.
   - The install file (manifest), the helper that keeps the app's code on the device
     (public/app-sw.js) and the browser's install offer are set up by the admin layout's
     early script, before this runs, so Android Chrome never misses its moment.
   - Android Chrome / Edge / Samsung Internet and desktop Chrome / Edge: "INSTALL APP" opens
     the browser's own one-tap install.
   - iPhone/iPad (Apple allows no one-tap install for websites) and browsers without an
     install offer: "INSTALL APP" opens a short guide with the taps for that phone. */
const ICON = {
  share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5"/><path d="M7 11H5.5A1.5 1.5 0 0 0 4 12.5v7A1.5 1.5 0 0 0 5.5 21h13a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H17"/></svg>',
  add: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5.5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="18.5" r="1.8"/></svg>',
};
const ic = k => `<span class="ig-ic">${ICON[k]}</span>`;

// the taps for this phone/browser
function guideFor(ua) {
  const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|GSA\//i.test(ua);
  if (inApp) return {
    steps: [`Tap ${ic('menu')} or <b>•••</b> at the top of this screen.`,
      `Tap <b>Open in ${ios ? 'Safari' : 'Chrome'}</b> (or “Open in browser”).`,
      'Sign in there and tap <b>INSTALL APP</b> again.'],
    note: 'Apps like WhatsApp and Instagram open links in their own small browser, which can’t install apps.',
  };
  if (ios) {
    const otherBrowser = /CriOS|EdgiOS|FxiOS|OPiOS/i.test(ua);
    return {
      steps: [otherBrowser || /ipad/i.test(ua) || navigator.maxTouchPoints > 1 && !/iphone/i.test(ua)
          ? `Tap the Share button ${ic('share')} at the top right, next to the address.`
          : `Tap the Share button ${ic('share')} in the bar at the bottom of Safari.`,
        `Scroll down and tap <b>Add to Home Screen</b> ${ic('add')}`,
        'Tap <b>Add</b>. VIVAH Admin is now on your home screen.'],
      note: 'Apple doesn’t let websites install themselves with one tap, so on iPhone and iPad it takes these taps, just once.',
    };
  }
  return {
    steps: [`Tap the menu ${ic('menu')} at the top right of the browser.`,
      'Tap <b>Install app</b> or <b>Add to Home screen</b>.',
      'Tap <b>Install</b>. VIVAH Admin is now with your other apps.'],
    note: 'If you don’t see “Install app”, open this page in Google Chrome.',
  };
}

export function startInstall() {
  const ac = new AbortController(), on = (t, ev, fn) => t.addEventListener(ev, fn, {signal:ac.signal});
  const btn = document.getElementById('installApp'), box = document.getElementById('installGuide');
  if (!btn || !box) return () => ac.abort();

  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const phone = matchMedia('(pointer: coarse)').matches || /android|iphone|ipad|ipod/i.test(navigator.userAgent);
  const offer = () => window.__vivahInstall || null;
  // phones always get the button (one tap where the browser allows, the guide otherwise);
  // computers only when the browser can install it
  const update = () => { btn.hidden = installed() || !(offer() || phone); };
  update();
  on(window, 'vivah-installable', update);
  on(window, 'appinstalled', () => { window.__vivahInstall = null; btn.hidden = true; close(); });

  const close = () => box.classList.remove('open');
  function showGuide() {
    const g = guideFor(navigator.userAgent);
    document.getElementById('igSteps').innerHTML = g.steps.map(s => `<li><span>${s}</span></li>`).join('');
    document.getElementById('igNote').textContent = g.note;
    box.classList.add('open');
    document.getElementById('igClose').focus();
  }
  on(document.getElementById('igClose'), 'click', close);
  on(box, 'click', e => { if (e.target === box) close(); });
  on(document, 'keydown', e => { if (e.key === 'Escape') close(); });

  on(btn, 'click', async () => {
    const e = offer();
    if (!e) return showGuide();
    window.__vivahInstall = null; // the browser's offer can be used once
    await e.prompt();
    const {outcome} = await e.userChoice;
    if (outcome === 'accepted') btn.hidden = true;
    else update();
  });
  return () => { ac.abort(); close(); };
}
