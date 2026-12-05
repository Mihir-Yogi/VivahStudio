'use client';
/* The light/dark switch. Both icons (or both words) are always in the page and CSS shows the
   right one from html[data-theme], so the server and the browser agree on what is drawn.
   round: a small round button (headers); text: a quiet word (footer). */
import {useEffect} from 'react';
import {toggleTheme, syncThemeMeta} from '@/lib/site/theme';

export default function ThemeToggle({variant = 'round'}) {
  useEffect(syncThemeMeta, []);
  if (variant === 'text') {
    return (
      <button type="button" className="theme-txt" onClick={toggleTheme}>
        <span className="t-light">LIGHT THEME</span><span className="t-dark">DARK THEME</span>
      </button>
    );
  }
  return (
    <button type="button" className="theme-btn" onClick={toggleTheme} aria-label="Switch between light and dark theme" title="Light / dark theme">
      <svg className="t-sun" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="3" /><path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1" /></svg>
      <svg className="t-moon" viewBox="0 0 16 16" aria-hidden="true"><path d="M13.4 10.2A5.8 5.8 0 0 1 5.8 2.6a5.8 5.8 0 1 0 7.6 7.6z" /></svg>
    </button>
  );
}
