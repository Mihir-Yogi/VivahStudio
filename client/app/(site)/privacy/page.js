import PageHeader, {Breadcrumbs} from '@/components/site/PageHeader';
import SiteFooter from '@/components/site/SiteFooter';
import {og, jsonLd, breadcrumbLd, organizationLd} from '@/lib/seo';
import {STUDIO} from '@/lib/studio';
import {getProfile, telHref} from '@/lib/profile';

const TITLE = 'Privacy policy';
const DESC = 'How VIVAH collects, uses and protects the details you share when you book a date, send a message or write a review.';
const UPDATED = '5 December 2026';
const TRAIL = [{name: 'Home', path: '/'}, {name: TITLE, path: '/privacy'}];

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: {canonical: '/privacy'},
  openGraph: og('/privacy', `${TITLE} · ${STUDIO.name}`, DESC),
};

export const dynamic = 'force-dynamic'; // contact details are edited in the admin

export default async function Privacy() {
  const profile = await getProfile();
  const reach = [profile.email && <a key="e" href={`mailto:${profile.email}`}>{profile.email}</a>,
    profile.phone && <a key="p" href={telHref(profile.phone)}>{profile.phone}</a>].filter(Boolean);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd([breadcrumbLd(TRAIL), organizationLd(profile)])} />
      <PageHeader />
      <main className="legal">
        <Breadcrumbs trail={TRAIL} />
        <p className="g-kick">LAST UPDATED {UPDATED.toUpperCase()}</p>
        <h1>Privacy policy</h1>
        <p className="legal-lede">{STUDIO.name} is the photography brand of Mahendra Yogi (“we”, “us”), who photographs and films celebrations. This page explains, in plain words, what we learn about you through this website, why, and the choices you have.</p>

        <h2>What we collect</h2>
        <ul>
          <li><b>Booking requests.</b> When you ask for a date: your name, phone number, the date, the kind of celebration and any note you add.</li>
          <li><b>Contact messages.</b> When you use the contact form: your name, your email address or phone number, your message and, if you choose, the kind of celebration.</li>
          <li><b>Reviews.</b> To write a review you confirm who you are with Google. We receive your name, email address and Google account ID from Google. Your name, rating and words are shown on the website; <b>your email is never shown</b>. We keep the account ID only so each person can leave one review.</li>
          <li><b>Visit statistics (only if you allow it).</b> If you agree in the cookie notice, Google Analytics records how the site is used — pages viewed, rough location, device type — using cookies. If you decline, it is not loaded at all.</li>
        </ul>

        <h2>Why we use it</h2>
        <ul>
          <li>To reply to you, plan your booking and confirm the details by phone.</li>
          <li>To show genuine reviews from real families.</li>
          <li>To understand which work people enjoy and improve the website (only with your permission).</li>
        </ul>
        <p>We do not sell your details, use them for advertising, or share them with anyone except the services that run this website (below).</p>

        <h2>Services that help run the website</h2>
        <ul>
          <li><b>Vercel</b> hosts the website and stores the photos and films we upload.</li>
          <li><b>MongoDB Atlas</b> stores booking requests, messages and reviews.</li>
          <li><b>Google</b> provides review sign-in, the fonts used on the site and — only with your permission — Google Analytics.</li>
          <li><b>YouTube</b> plays the films shown on the website. Its player is loaded only when you tap a film, in YouTube’s privacy-enhanced mode.</li>
        </ul>
        <p>These companies process data on our behalf and may store it outside your country, under their own security and privacy commitments.</p>

        <h2>Cookies and storage</h2>
        <p>The website itself does not need cookies. Your browser briefly remembers your review sign-in while you write a review. Google Analytics cookies are set only if you click <b>Allow</b>; you can change your choice at any time with <b>Cookie settings</b> at the bottom of every page.</p>

        <h2>How long we keep it</h2>
        <p>Booking requests and messages are kept while we are in touch about your celebration and deleted when no longer needed. Reviews stay on the website until you ask us to remove them. Analytics data is kept by Google for the period set in our Google Analytics account (at most 14 months).</p>

        <h2>Your choices</h2>
        <p>You can ask us to show you, correct or delete the details we hold about you, or to remove your review, at any time. You can also withdraw permission for analytics through <b>Cookie settings</b>.</p>

        <h2>Keeping it safe</h2>
        <p>Your details travel over an encrypted connection (HTTPS). Only Mahendra can see booking requests and messages, behind a password-protected admin.</p>

        <h2>Children</h2>
        <p>This website is meant for adults planning a celebration. We do not knowingly collect details from children.</p>

        <h2>Changes to this policy</h2>
        <p>If we change how we handle your details, we will update this page and the date at the top.</p>

        <h2>Contact us</h2>
        <p>Questions or requests about your details: {reach.length ? <>{reach.reduce((a, x) => a.length ? [...a, ' or ', x] : [x], [])}, or </> : ''}send us a note through the <a href="/#contact">contact form</a>.</p>

        <p className="legal-back"><a href="/">← Back to the VIVAH home page</a></p>
      </main>
      <SiteFooter profile={profile} />
    </>
  );
}
