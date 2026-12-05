/* =====================================================================
   THEME — dark (the house style) or light, chosen with the sun/moon
   button and remembered on this device. The colours themselves live in
   app/(site)/site.css (html[data-theme="light"]). THEME_BOOT runs in the
   page head before anything is drawn, so a light-theme visitor never sees
   a dark flash. The first screen (the hero) stays dark in both themes.
   A change is announced as a "vivah:theme" event, for any part that needs it.
   ===================================================================== */
const KEY = 'vivah-theme';
const META = {dark: '#0a0a0b', light: '#f3efe7'};

export const THEME_BOOT = `try{if(localStorage.getItem('${KEY}')==='light')document.documentElement.dataset.theme='light'}catch(e){}`;

export const currentTheme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

// the phone's browser bar takes the page's colour
export function syncThemeMeta() {
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.content = META[currentTheme()];
}

let animT = 0;
export function setTheme(t) {
  const h = document.documentElement;
  h.classList.add('theme-anim');
  if (t === 'light') h.dataset.theme = 'light'; else delete h.dataset.theme;
  try { localStorage.setItem(KEY, t); } catch { /* private window: just for this visit */ }
  syncThemeMeta();
  clearTimeout(animT); animT = setTimeout(() => h.classList.remove('theme-anim'), 600);
  window.dispatchEvent(new CustomEvent('vivah:theme', {detail: t}));
}

export const toggleTheme = () => setTheme(currentTheme() === 'light' ? 'dark' : 'light');
