// Pure XML generation helpers. These are only used by the Node build plugin,
// so they stay out of the client browser bundle.

const XML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

export function escapeXml(value) {
  return String(value == null ? '' : value).replace(
    /[&<>"']/g,
    (char) => XML_ESCAPE_MAP[char]
  );
}

// Produce a valid RFC-822 date (e.g. "Thu, 02 Jan 2026 16:21:08 GMT"), or
// null when the input cannot be parsed. Date#toUTCString emits RFC-822/1123.
export function toRfc822Date(value) {
  if (value == null) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toUTCString();
}

export function buildSitemapXml(urls = []) {
  const entries = urls
    .map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`)
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n');
}

// Build the canonical URL set. Routes are joined onto the origin verbatim;
// local posts are expected to expose a root-relative `link` (e.g. /blog/x).
export function buildSitemapUrls({ origin, routes = [], posts = [] }) {
  const base = String(origin || '').replace(/\/+$/, '');
  const urls = new Set();

  for (const route of routes) {
    urls.add(route === '/' ? `${base}/` : `${base}${route}`);
  }

  for (const post of posts) {
    const link = String((post && post.link) || '');
    if (link) urls.add(`${base}${link}`);
  }

  return [...urls].sort();
}

export function buildRssXml({
  posts = [],
  title = '',
  link = '',
  description = '',
  language = 'en',
} = {}) {
  const now = toRfc822Date(new Date());
  const fallbackDate = now;
  const base = String(link || '').replace(/\/+$/, '');

  // Resolve root-relative links (local `/blog/x` posts) to canonical absolute
  // URLs using the channel's origin.
  const resolveLink = (value) => {
    const href = String(value || '');
    if (href.startsWith('/')) return `${base}${href}`;
    return href;
  };

  const items = posts
    .map((post) => {
      const pubDate = toRfc822Date(post && post.pubDate) || fallbackDate;
      const itemLink = resolveLink(post && post.link);
      const guid = itemLink || (post && post.guid) || '';
      const itemDescription =
        (post && (post.description || post.content)) || '';

      return [
        '    <item>',
        `      <title>${escapeXml((post && post.title) || '')}</title>`,
        `      <link>${escapeXml(itemLink)}</link>`,
        `      <guid>${escapeXml(guid)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(itemDescription)}</description>`,
        '    </item>',
      ].join('\n');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(link)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <language>${escapeXml(language)}</language>`,
    `    <lastBuildDate>${now}</lastBuildDate>`,
    items,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
