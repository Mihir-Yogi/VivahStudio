/* The admin as an app you can install on the phone or computer.
   - Links the install file (manifest) that sits next to the admin's private address.
   - On the live site, starts the helper (public/app-sw.js) that keeps the app's code on
     the device, so it opens fast.
   - Shows "INSTALL APP" only when the browser can install it and it isn't installed yet.
     iPhone/iPad Safari has no install button of its own, so there it explains the two taps. */
export function startInstall() {
  const ac = new AbortController(), on = (t, ev, fn) => t.addEventListener(ev, fn, {signal:ac.signal});
  const home = location.pathname.replace(/\/+$/, '') || '/admin';

  if (!document.querySelector('link[rel="manifest"]')) {
    const link = document.createElement('link');
    link.rel = 'manifest'; link.href = home + '/manifest';
    document.head.appendChild(link);
  }
  // the dev server's files change on every save, so the helper only runs on the built site
  if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
    navigator.serviceWorker.register('/app-sw.js', {scope:home}).catch(() => {});
  }

  const btn = document.getElementById('installApp');
  if (!btn) return () => ac.abort();
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let ask = null;

  btn.hidden = installed() || !ios;
  on(window, 'beforeinstallprompt', e => { e.preventDefault(); ask = e; btn.hidden = installed(); });
  on(window, 'appinstalled', () => { ask = null; btn.hidden = true; });
  on(btn, 'click', async () => {
    if (ask) {
      const e = ask; ask = null;
      await e.prompt();
      const {outcome} = await e.userChoice;
      if (outcome === 'accepted') btn.hidden = true;
    } else if (ios) {
      alert('To install the admin on this iPhone or iPad:\n\n1. Tap the Share button (the square with an arrow).\n2. Tap “Add to Home Screen”.');
    }
  });
  return () => ac.abort();
}
