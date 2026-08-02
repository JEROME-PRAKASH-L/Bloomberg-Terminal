import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

/**
 * The terminal itself is behind auth and holds no crawlable content, so only the
 * public marketing and legal surface is offered to indexers.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/api/', '/dashboard', '/portfolio', '/watchlists', '/trading', '/admin', '/profile', '/settings'],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
