// Build-time sitemap.xml and rss.xml generation.
import { sortByDate, toIsoDate } from '../src/utils/feed.js';

export const SITE_URL = 'https://pratapaditya.com';
export const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];

const ESCAPES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export const escapeXml = (value) =>
  String(value ?? '')
    // Control characters are illegal in XML 1.0, even when escaped.
    // eslint-disable-next-line no-control-regex
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '')
    .replace(/[&<>"']/g, (char) => ESCAPES[char]);

const articleUrl = (slug) => `${SITE_URL}/blog/${encodeURIComponent(slug)}`;

export const buildSitemap = (articles) => {
  const entries = [
    ...STATIC_ROUTES.map((route) => ({ loc: `${SITE_URL}${route}` })),
    ...articles.map((article) => ({
      loc: articleUrl(article.slug),
      lastmod: toIsoDate(article.pubDate)?.slice(0, 10),
    })),
  ];
  const urls = entries.map(
    ({ loc, lastmod }) =>
      `  <url>\n    <loc>${escapeXml(loc)}</loc>\n` +
      (lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : '') +
      '  </url>\n'
  );
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    `${urls.join('')}</urlset>\n`
  );
};

const rssItem = ({ title, link, description, pubDate }) => {
  const iso = toIsoDate(pubDate);
  return (
    '    <item>\n' +
    `      <title>${escapeXml(title)}</title>\n` +
    `      <link>${escapeXml(link)}</link>\n` +
    `      <guid isPermaLink="true">${escapeXml(link)}</guid>\n` +
    (iso ? `      <pubDate>${new Date(iso).toUTCString()}</pubDate>\n` : '') +
    `      <description>${escapeXml(description)}</description>\n` +
    '    </item>\n'
  );
};

export const buildRss = (articles, substackPosts) => {
  const local = articles.map((article) => ({
    ...article,
    link: articleUrl(article.slug),
  }));
  const items = sortByDate([...local, ...substackPosts]).map(rssItem);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n' +
    '  <channel>\n' +
    '    <title>Aditya Pratap Singh</title>\n' +
    `    <link>${SITE_URL}/</link>\n` +
    '    <description>Essays on distributed systems, engineering leadership, and philosophy.</description>\n' +
    '    <language>en</language>\n' +
    `    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />\n` +
    `${items.join('')}  </channel>\n</rss>\n`
  );
};
