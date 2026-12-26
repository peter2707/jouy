import type { MetadataRoute } from 'next';

export const dynamic = 'force-dynamic';

/** While we test with made-up data, only the services that draw link previews may look. */
export default function robots(): MetadataRoute.Robots {
  const site = process.env.SITE_URL ?? 'http://localhost:3000';
  if (process.env.TEST_NOTICE === 'on') {
    return {
      rules: [
        { userAgent: ['facebookexternalhit', 'TelegramBot', 'Twitterbot'], allow: '/' },
        { userAgent: '*', disallow: '/' },
      ],
    };
  }
  return { rules: { userAgent: '*', allow: '/' }, sitemap: `${site}/sitemap.xml` };
}
