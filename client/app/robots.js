import {SITE_URL} from '@/lib/seo';

// what search engines may visit; the API is data, not pages
export default function robots() {
  return {
    rules: [{userAgent: '*', allow: '/', disallow: ['/api/']}],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
