'use client';
// footer link that reopens the analytics choice (only shown when analytics is set up)
export default function CookieSettings() {
  if (!process.env.NEXT_PUBLIC_GA_ID) return null;
  return <button type="button" className="sf-cookie" onClick={() => window.dispatchEvent(new Event('vivah-cookie-settings'))}>COOKIE SETTINGS</button>;
}
