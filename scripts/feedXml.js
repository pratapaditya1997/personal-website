import { mergeArticles } from '../src/utils/articles.js';

export const SITE_ORIGIN = 'https://pratapaditya.com';
export const SITE_TITLE = 'Aditya Pratap Singh';
export const SITE_DESCRIPTION =
  'Personal website of Aditya Pratap Singh, a Senior Software Engineer at Google. Writing about distributed systems, engineering leadership, and philosophy.';
export const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];

const XML_ENTITIES = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00a0',
};

const escapeRegExp = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const escapeXml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => XML_ENTITIES[char]);

const decodeXml = (value) =>
  String(value ?? '').replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, entity) => {
      if (entity[0] === '#') {
        const isHex = entity[1].toLowerCase() === 'x';
        const codePoint = isHex
          ? parseInt(entity.slice(2), 16)
          : parseInt(entity.slice(1), 10);
        return Number.isFinite(codePoint)
          ? String.fromCodePoint(codePoint)
          : match;
      }

      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    }
  );

const extractTagContent = (xml, tagName) => {
  const escapedTag = escapeRegExp(tagName);
  const match = xml.match(
    new RegExp(`<${escapedTag}\\b[^>]*>([\\s\\S]*?)<\\/${escapedTag}>`, 'i')
  );
  return match ? match[1] : '';
};

const decodeXmlContent = (raw) => {
  if (!raw) return '';

  let result = '';
  let lastIndex = 0;
  const cdataPattern = /<!\[CDATA\[([\s\S]*?)\]\]>/g;
  let match = cdataPattern.exec(raw);

  while (match) {
    result += decodeXml(raw.slice(lastIndex, match.index));
    result += match[1];
    lastIndex = cdataPattern.lastIndex;
    match = cdataPattern.exec(raw);
  }

  result += decodeXml(raw.slice(lastIndex));
  return result.trim();
};

export const parseSubstackFeed = (xml) => {
  if (typeof xml !== 'string') return [];

  const posts = [];
  const itemPattern = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let itemMatch = itemPattern.exec(xml);

  while (itemMatch) {
    const itemXml = itemMatch[1];
    const title = decodeXmlContent(extractTagContent(itemXml, 'title'));
    const link = decodeXmlContent(extractTagContent(itemXml, 'link'));
    const guid =
      decodeXmlContent(extractTagContent(itemXml, 'guid')) || link || title;
    const pubDateRaw = decodeXmlContent(extractTagContent(itemXml, 'pubDate'));
    const description = decodeXmlContent(
      extractTagContent(itemXml, 'description')
    );
    const contentEncoded = decodeXmlContent(
      extractTagContent(itemXml, 'content:encoded')
    );
    const categories = [];
    const categoryPattern = /<category\b[^>]*>([\s\S]*?)<\/category>/gi;
    let categoryMatch = categoryPattern.exec(itemXml);

    while (categoryMatch) {
      const category = decodeXmlContent(categoryMatch[1]);
      if (category) categories.push(category);
      categoryMatch = categoryPattern.exec(itemXml);
    }

    const parsedDate = pubDateRaw ? new Date(pubDateRaw) : null;
    const pubDate =
      parsedDate && !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString()
        : pubDateRaw;

    posts.push({
      title,
      description,
      pubDate,
      link,
      guid,
      content: contentEncoded || description,
      categories,
      isLocal: false,
    });

    itemMatch = itemPattern.exec(xml);
  }

  return posts;
};

export const toRfc822Date = (value, fallbackDate = new Date()) => {
  const date = value instanceof Date ? value : new Date(value);
  const validDate = Number.isNaN(date.getTime()) ? fallbackDate : date;
  return new Date(validDate).toUTCString();
};

const toIsoDate = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString().slice(0, 10);
};

const normalizeOrigin = (origin) => String(origin).replace(/\/+$/, '');

const canonicalizeLink = (link, origin) => {
  const base = normalizeOrigin(origin);
  if (!link) return `${base}/`;
  if (/^https?:\/\//i.test(link)) return link;
  return `${base}${link.startsWith('/') ? link : `/${link}`}`;
};

export const generateSitemap = (
  localArticles = [],
  { origin = SITE_ORIGIN, staticRoutes = STATIC_ROUTES } = {}
) => {
  const base = normalizeOrigin(origin);
  const urls = [];

  for (const route of staticRoutes) {
    const path = route.startsWith('/') ? route : `/${route}`;
    urls.push({ loc: `${base}${path}` });
  }

  for (const article of localArticles) {
    if (!article || typeof article !== 'object') continue;
    const link =
      article.link || (article.guid ? `/blog/${article.guid}` : null);
    if (!link) continue;

    const lastmod = toIsoDate(article.pubDate);
    urls.push({
      loc: canonicalizeLink(link, base),
      ...(lastmod ? { lastmod } : {}),
    });
  }

  const urlXml = urls
    .map(
      ({ loc, lastmod }) => `  <url>
    <loc>${escapeXml(loc)}</loc>${
      lastmod ? `\n    <lastmod>${escapeXml(lastmod)}</lastmod>` : ''
    }
  </url>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urlXml}${urlXml ? '\n' : ''}</urlset>
`;
};

export const generateRssFeed = ({
  localArticles = [],
  substackArticles = [],
  origin = SITE_ORIGIN,
  title = SITE_TITLE,
  description = SITE_DESCRIPTION,
  now = new Date(),
} = {}) => {
  const base = normalizeOrigin(origin);
  const posts = mergeArticles(substackArticles, localArticles);
  const itemXml = posts
    .map((post) => {
      const link = canonicalizeLink(post.link, base);
      const rawGuid = post.guid ? String(post.guid) : '';
      const guid = /^https?:\/\//i.test(rawGuid) ? rawGuid : link;
      const pubDate = toRfc822Date(post.pubDate, now);
      const postDescription = post.description || post.content || '';
      const categories = Array.isArray(post.categories)
        ? post.categories
            .filter(Boolean)
            .map(
              (category) => `      <category>${escapeXml(category)}</category>`
            )
            .join('\n')
        : '';

      return `    <item>
      <title>${escapeXml(post.title || 'Untitled')}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(guid)}</guid>
      <pubDate>${escapeXml(pubDate)}</pubDate>
      <description>${escapeXml(postDescription)}</description>${
        categories ? `\n${categories}` : ''
      }
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(`${base}/`)}</link>
    <description>${escapeXml(description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(`${base}/rss.xml`)}" rel="self" type="application/rss+xml" />
    <lastBuildDate>${escapeXml(toRfc822Date(now, now))}</lastBuildDate>${
      itemXml ? `\n${itemXml}` : ''
    }
  </channel>
</rss>
`;
};
