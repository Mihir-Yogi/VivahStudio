import Stage from '@/components/site/Stage';
import Booking from '@/components/site/Booking';
import Gallery from '@/components/site/Gallery';
import Reviews from '@/components/site/Reviews';
import Lightbox from '@/components/site/Lightbox';
import SiteFooter from '@/components/site/SiteFooter';
import Contact from '@/components/site/Contact';
import Artist from '@/components/site/Artist';
import SiteRuntime from '@/components/site/SiteRuntime';
import {siteFallback} from '@vivah/shared';
import {SEO, jsonLd, organizationLd, websiteLd, personLd} from '@/lib/seo';

export const dynamic = 'force-dynamic'; // featured work and the calendar are always fresh

export const metadata = {title: {absolute: SEO.title}, alternates: {canonical: '/'}};

const API = process.env.API_URL || 'http://localhost:4000';
async function get(path) {
  try {
    const r = await fetch(API + '/api' + path, {cache: 'no-store', signal: AbortSignal.timeout(3000)});
    return r.ok ? await r.json() : null;
  } catch { return null; } // API down: the browser tries again, then falls back to the samples
}

export default async function Home() {
  const [site, booking] = await Promise.all([get('/site'), get('/calendar')]);
  // rendered on the server, so search engines read the works and reviews without running any script
  const content = site || siteFallback();
  return (
    <>
      {/* the first camera frame starts downloading straight away */}
      <link rel="preload" as="image" href="/dslr/f001.webp?v=2" media="(min-width: 700px)" />
      <link rel="preload" as="image" href="/dslr/m/f001.webp?v=2" media="(max-width: 699px)" />
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([organizationLd(), websiteLd(), personLd()].filter(Boolean))} />
      <Stage />
      <Booking />
      <Gallery items={content.gallery} />
      <Artist />
      <Reviews reviews={content.reviews || []} />
      <Contact />
      <SiteFooter />
      <Lightbox />
      <SiteRuntime site={site} booking={booking} />
    </>
  );
}
