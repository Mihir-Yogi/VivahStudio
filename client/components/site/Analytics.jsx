'use client';
/* Google Analytics (GA4), loaded only after the visitor agrees.
   Set NEXT_PUBLIC_GA_ID (e.g. G-XXXXXXXXXX) in Vercel to turn it on; without it nothing
   is loaded and no notice is shown. The choice is remembered on this device and can be
   changed with "Cookie settings" in the footer. */
import {useEffect, useState} from 'react';

const GA_ID = (process.env.NEXT_PUBLIC_GA_ID || '').trim();
const KEY = 'vivah-analytics';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = v => { try { localStorage.setItem(KEY, v); } catch {} };

function loadGA() {
  if (!/^G-[A-Z0-9]{4,20}$/.test(GA_ID) || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() { window.dataLayer.push(arguments); };
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, {anonymize_ip: true});
  const s = document.createElement('script');
  s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.appendChild(s);
}

export default function Analytics() {
  const [ask, setAsk] = useState(false);
  useEffect(() => {
    if (!GA_ID) return;
    const choice = read();
    let t;
    if (choice === 'yes') loadGA();
    else if (!choice) t = setTimeout(() => setAsk(true), 2500); // after the opening moment, not on top of it
    const reopen = () => setAsk(true);
    window.addEventListener('vivah-cookie-settings', reopen);
    return () => { clearTimeout(t); window.removeEventListener('vivah-cookie-settings', reopen); };
  }, []);
  if (!GA_ID || !ask) return null;
  const decide = v => {
    write(v); setAsk(false);
    if (v === 'yes') loadGA();
    else if (window.gtag) location.reload(); // stop analytics that already started
  };
  return (
    <div className="consent" role="dialog" aria-label="Cookie choice">
      <p>We use Google Analytics cookies to see which work visitors enjoy — only if you allow it. <a href="/privacy">Privacy policy</a></p>
      <div><button type="button" className="pill" onClick={() => decide('no')}>NO THANKS</button><button type="button" className="pill solid" onClick={() => decide('yes')}>ALLOW</button></div>
    </div>
  );
}
