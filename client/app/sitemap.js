import {SITE_URL} from '@/lib/seo';

// the public pages search engines should list (the studio admin is deliberately left out)
export default function sitemap() {
  const now = new Date();
  return [
    {url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1},
    {url: `${SITE_URL}/privacy`, lastModified: new Date('2026-12-05'), changeFrequency: 'yearly', priority: 0.3},
  ];
}
