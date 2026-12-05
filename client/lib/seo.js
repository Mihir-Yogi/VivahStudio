/* Search-engine settings shared by every public page.
   SITE_URL: set NEXT_PUBLIC_SITE_URL (e.g. https://vivahstudio.in) once you have your own
   domain; until then Vercel's production address is used automatically. */
import {STUDIO, ARTIST} from './studio';

const raw = process.env.NEXT_PUBLIC_SITE_URL
  || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
  || 'http://localhost:3000';
export const SITE_URL = raw.replace(/\/+$/, '');

export const SEO = {
  title: 'VIVAH Studio — Wedding & Baby Shower Photography and Films',
  description: 'Timeless wedding, pre-wedding and baby shower photography and cinematic films by VIVAH Studio. Explore our portfolio and check your date online.',
  keywords: ['wedding photography', 'wedding photographer', 'pre-wedding shoot', 'baby shower photography', 'cinematic wedding films', 'portrait photography', 'event photography', 'VIVAH Studio'],
};

// Open Graph details for one page (the share picture itself comes from opengraph-image.js)
export const og = (path, title, description) => ({
  type: 'website', siteName: STUDIO.name, url: path, title, description,
});

// structured data for search engines, safe to put inside a <script> tag
export const jsonLd = data => ({__html: JSON.stringify(data).replace(/</g, '\\u003c')});

export function organizationLd() {
  const sameAs = [STUDIO.instagram && `https://instagram.com/${STUDIO.instagram.replace(/^@/, '')}`, STUDIO.youtube].filter(Boolean);
  const contact = STUDIO.phone || STUDIO.email;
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
    ...(STUDIO.city ? {address: {'@type': 'PostalAddress', addressLocality: STUDIO.city}, areaServed: STUDIO.city} : {}),
    ...(STUDIO.phone ? {telephone: STUDIO.phone} : {}),
    ...(STUDIO.email ? {email: STUDIO.email} : {}),
    ...(contact ? {contactPoint: {'@type': 'ContactPoint', contactType: 'customer service',
      ...(STUDIO.phone ? {telephone: STUDIO.phone} : {}), ...(STUDIO.email ? {email: STUDIO.email} : {})}} : {}),
  };
}

export const websiteLd = () => ({
  '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`,
  name: STUDIO.name, url: `${SITE_URL}/`, publisher: {'@id': `${SITE_URL}/#organization`},
});

// the photographer, once his name is filled in (lib/studio.js → ARTIST)
export function personLd() {
  if (!ARTIST.name.trim()) return null;
  return {
    '@context': 'https://schema.org', '@type': 'Person', '@id': `${SITE_URL}/#artist`,
    name: ARTIST.name.trim(), ...(ARTIST.fullName ? {alternateName: ARTIST.fullName} : {}), jobTitle: ARTIST.role || 'Photographer', url: `${SITE_URL}/#artist`,
    worksFor: {'@id': `${SITE_URL}/#organization`},
    ...(ARTIST.portrait ? {image: `${SITE_URL}${ARTIST.portrait}`} : {}),
    knowsAbout: ['Wedding photography', 'Cinematic wedding films', 'Baby shower photography'],
  };
}

export const breadcrumbLd = trail => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, i) => ({'@type': 'ListItem', position: i + 1, name: t.name, item: `${SITE_URL}${t.path}`})),
});
