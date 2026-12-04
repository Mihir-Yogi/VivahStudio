import Stage from '@/components/site/Stage';
import Booking from '@/components/site/Booking';
import Gallery from '@/components/site/Gallery';
import Reviews from '@/components/site/Reviews';
import Lightbox from '@/components/site/Lightbox';
import SiteFooter from '@/components/site/SiteFooter';
import SiteRuntime from '@/components/site/SiteRuntime';

export const dynamic = 'force-dynamic'; // featured work and the calendar are always fresh

const API = process.env.API_URL || 'http://localhost:4000';
async function get(path) {
  try {
    const r = await fetch(API + '/api' + path, {cache: 'no-store', signal: AbortSignal.timeout(3000)});
    return r.ok ? await r.json() : null;
  } catch { return null; } // API down: the browser tries again, then falls back to the samples
}

export default async function Home() {
  const [site, booking] = await Promise.all([get('/site'), get('/calendar')]);
  return (
    <>
      <Stage />
      <Booking />
      <Gallery />
      <Reviews />
      <SiteFooter />
      <Lightbox />
      <SiteRuntime site={site} booking={booking} />
    </>
  );
}
