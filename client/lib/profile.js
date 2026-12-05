/* Contact details and YouTube films, as saved in the admin (Contact tab).
   getProfile() reads them on the server for pages other than the homepage
   (the homepage gets them with the rest of its content from /api/site).
   contactWays() turns them into the links the footer, "Ask me anything" and
   the photographer's section show; anything left empty is left out. */
import {cleanProfile} from '@vivah/shared';

const API = process.env.API_URL || 'http://localhost:4000';

export async function getProfile() {
  try {
    const r = await fetch(API + '/api/profile', {cache: 'no-store', signal: AbortSignal.timeout(3000)});
    return cleanProfile(r.ok ? (await r.json()).profile : null);
  } catch { return cleanProfile(null); }
}

export const telHref = phone => `tel:${String(phone).replace(/[^\d+]/g, '')}`;

export function contactWays(p) {
  p = cleanProfile(p);
  return [
    p.whatsapp && {k: 'wa', label: 'WhatsApp', text: 'Message on WhatsApp', href: `https://wa.me/${p.whatsapp}`, ext: true},
    p.phone && {k: 'call', label: 'Call', text: p.phone, href: telHref(p.phone)},
    p.email && {k: 'mail', label: 'Email', text: p.email, href: `mailto:${p.email}`},
    p.instagram && {k: 'ig', label: 'Instagram', text: '@' + p.instagram, href: `https://instagram.com/${p.instagram}`, ext: true},
    p.youtube && {k: 'yt', label: 'YouTube', text: 'Watch the films', href: p.youtube, ext: true},
  ].filter(Boolean);
}
