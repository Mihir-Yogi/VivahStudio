/* Search-engine settings shared by every public page.
   SITE_URL: set NEXT_PUBLIC_SITE_URL (e.g. https://vivahstudio.in) once you have your own
   domain; until then Vercel's production address is used automatically. */
import {STUDIO, ARTIST} from './studio';
import {cleanProfile, youtubeWatch, youtubeThumb} from '@vivah/shared';

const raw = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
  || 'http://localhost:3000';
export const SITE_URL = raw.replace(/\/+$/, '');

export const SEO = {
  title: 'VIVAH by Mahendra Yogi — Wedding & Baby Shower Photography and Films',
  description: 'Wedding, pre-wedding, baby shower and family function photography and films by Mahendra Yogi (VIVAH). See the work, watch the films and check your date online.',
  keywords: ['wedding photography', 'wedding photographer', 'pre-wedding shoot', 'baby shower photography', 'wedding films', 'event photography', 'Mahendra Yogi', 'Mahendrabhai Yogi', 'VIVAH photography'],
};

// Open Graph details for one page (the share picture itself comes from opengraph-image.js)
export const og = (path, title, description) => ({
  type: 'website', siteName: STUDIO.name, url: path, title, description,
});

// structured data for search engines, safe to put inside a <script> tag
export const jsonLd = data => ({__html: JSON.stringify(data).replace(/</g, '\\u003c')});

// contact details come from the admin (Contact tab)
const sameAsOf = p => [p.instagram && `https://instagram.com/${p.instagram}`, p.youtube].filter(Boolean);
export function organizationLd(profile) {
  const P = cleanProfile(profile), sameAs = sameAsOf(P);
  const contact = P.phone || P.email;
  return {
    '@context': 'https://schema.org',
    '@type': ['Organization', 'ProfessionalService'],
    '@id': `${SITE_URL}/#organization`,
    name: STUDIO.name,
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/apple-icon`,
    image: `${SITE_URL}/opengraph-image`,
    description: SEO.description,
    slogan: 'The art of capturing every emotion',
    knowsAbout: ['Wedding photography', 'Pre-wedding photography', 'Baby shower photography', 'Cinematic wedding films', 'Portrait photography', 'Event photography'],
    ...(sameAs.length ? {sameAs} : {}),
    ...(P.city ? {address: {'@type': 'PostalAddress', addressLocality: P.city}, areaServed: P.city} : {}),
    ...(P.phone ? {telephone: P.phone} : {}),
    ...(P.email ? {email: P.email} : {}),
    ...(contact ? {contactPoint: {'@type': 'ContactPoint', contactType: 'customer service',
      ...(P.phone ? {telephone: P.phone} : {}), ...(P.email ? {email: P.email} : {})}} : {}),
  };
}

export const websiteLd = () => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`,
  name: STUDIO.name, url: `${SITE_URL}/`, publisher: {'@id': `${SITE_URL}/#organization`},
});

// the photographer, once his name is filled in (lib/studio.js → ARTIST)
export function personLd(profile) {
  if (!ARTIST.name.trim()) return null;
  const P = cleanProfile(profile), sameAs = sameAsOf(P);
  return {
    '@context': 'https://schema.org', '@type': 'Person', '@id': `${SITE_URL}/#artist`,
    name: ARTIST.name.trim(), ...(ARTIST.fullName ? {alternateName: ARTIST.fullName} : {}), jobTitle: ARTIST.role || 'Photographer', url: `${SITE_URL}/#artist`,
    worksFor: {'@id': `${SITE_URL}/#organization`},
    ...(ARTIST.portrait ? {image: `${SITE_URL}${ARTIST.portrait}`} : {}),
    knowsAbout: ['Wedding photography', 'Cinematic wedding films', 'Baby shower photography'],
    ...(sameAs.length ? {sameAs} : {}),
    // his films on YouTube, so search engines can list them with his name
    ...(P.videos.length ? {subjectOf: P.videos.map(v => ({'@type': 'VideoObject', name: v.title || `Film by ${ARTIST.name.trim()}`,
      description: v.title || `A film by ${ARTIST.name.trim()}`, thumbnailUrl: youtubeThumb(v.id), url: youtubeWatch(v.id), embedUrl: `https://www.youtube-nocookie.com/embed/${v.id}`}))} : {}),
  };
}

export const breadcrumbLd = trail => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, i) => ({'@type': 'ListItem', position: i + 1, name: t.name, item: `${SITE_URL}${t.path}`})),
});
