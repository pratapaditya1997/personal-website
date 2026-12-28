import fs from 'node:fs';
import path from 'node:path';
import frontMatter from 'front-matter';

export const CANONICAL_ORIGIN = 'https://pratapaditya.com';
export const DEFAULT_SUBSTACK_FEED_URL =
  'https://pratapaditya1997.substack.com/feed';
export const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];

/**
 * Escape special XML characters.
 */
export function escapeXml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Decode common XML/HTML entities.
 */
function decodeEntities(text) {
  if (!text) return '';
  return text
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'");
}

/**
 * Strip HTML tags and collapse whitespace to keep snapshot lightweight
 * while preserving word count for reading time estimation.
 */
export function stripHtml(html) {
  if (!html) return '';
  return decodeEntities(String(html).replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extract the inner value of an XML tag, unwrapping CDATA if present.
 */
function extractTagValue(xmlBlock, tagName) {
  const escapedTag = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(
    `<${escapedTag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${escapedTag}>`,
    'i',
  );
  const match = xmlBlock.match(regex);
  if (!match) return '';

  const raw = match[1].trim();
  const cdataMatch = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdataMatch) {
    return cdataMatch[1].trim();
  }
  return decodeEntities(raw);
}

/**
 * Parse RSS 2.0 XML into normalized article objects.
 */
export function parseRssXml(xml) {
  if (!xml || typeof xml !== 'string') return [];

  const items = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const title = extractTagValue(block, 'title');
    const link = extractTagValue(block, 'link');
    const guid = extractTagValue(block, 'guid') || link;
    const pubDate = extractTagValue(block, 'pubDate');
    const rawDescription = extractTagValue(block, 'description');
    const rawContent = extractTagValue(block, 'content:encoded');

    if (!title && !link) continue;

    const description = stripHtml(rawDescription);
    const content = stripHtml(rawContent || rawDescription);

    items.push({
      title,
      description,
      pubDate,
      link,
      guid,
      content,
      isLocal: false,
      categories: [],
    });
  }

  return items;
}

/**
 * Fetch and parse the Substack RSS feed with a timeout.
 */
export async function fetchSubstackSnapshot({
  feedUrl = process.env.SUBSTACK_FEED_URL || DEFAULT_SUBSTACK_FEED_URL,
  timeoutMs = 8000,
  fetchImpl = globalThis.fetch,
} = {}) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('Fetch implementation is not available');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(feedUrl, {
      signal: controller.signal,
      headers: {
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }

    const xml = await response.text();
    return parseRssXml(xml);
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Load local markdown articles from src/articles/*.md for build-time feeds.
 */
export function loadLocalArticlesForBuild(
  articlesDir = path.resolve(process.cwd(), 'src/articles'),
) {
  if (!fs.existsSync(articlesDir)) return [];

  const files = fs
    .readdirSync(articlesDir)
    .filter((file) => file.endsWith('.md'))
    .sort();

  return files.map((file) => {
    const fullPath = path.join(articlesDir, file);
    const raw = fs.readFileSync(fullPath, 'utf8');
    const { attributes, body } = frontMatter(raw);
    const slug = file.replace(/\.md$/, '');

    return {
      title: attributes.title || slug,
      description: attributes.description || '',
      pubDate: attributes.pubDate || '',
      link: `/blog/${slug}`,
      isLocal: true,
      content: body,
      categories: attributes.categories || [],
      guid: slug,
    };
  });
}

/**
 * Format a date string as YYYY-MM-DD for sitemap <lastmod>.
 */
function formatIsoDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * Format a date string as RFC-822 for RSS <pubDate>.
 */
function formatRfc822Date(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toUTCString();
}

/**
 * Generate valid sitemap.xml covering static routes and local blog posts.
 */
export function generateSitemapXml({
  origin = CANONICAL_ORIGIN,
  staticRoutes = STATIC_ROUTES,
  localArticles = [],
} = {}) {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const urls = [];

  for (const route of staticRoutes) {
    const loc = `${normalizedOrigin}${route === '/' ? '/' : route}`;
    urls.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`);
  }

  for (const article of localArticles) {
    const slug = article.guid || '';
    const route = article.link || `/blog/${slug}`;
    const loc = `${normalizedOrigin}${route.startsWith('/') ? route : `/${route}`}`;
    const lastmod = formatIsoDate(article.pubDate);

    const lines = [`  <url>`, `    <loc>${escapeXml(loc)}</loc>`];
    if (lastmod) {
      lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    }
    lines.push(`  </url>`);
    urls.push(lines.join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/**
 * Generate valid RSS 2.0 XML combining local markdown posts and Substack items.
 */
export function generateRssXml({
  origin = CANONICAL_ORIGIN,
  title = 'Aditya Pratap Singh',
  description = 'Senior Software Engineer. Writing about distributed systems, engineering leadership, and philosophy.',
  articles = [],
} = {}) {
  const normalizedOrigin = origin.replace(/\/+$/, '');

  const sorted = [...articles].sort((a, b) => {
    const timeA = new Date(a.pubDate).getTime();
    const timeB = new Date(b.pubDate).getTime();
    return (
      (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA)
    );
  });

  const itemsXml = sorted.map((article) => {
    const rawLink = article.link || '';
    const canonicalLink = rawLink.startsWith('/')
      ? `${normalizedOrigin}${rawLink}`
      : rawLink || normalizedOrigin;
    const guid = article.isLocal ? canonicalLink : article.guid || canonicalLink;
    const rfcDate = formatRfc822Date(article.pubDate);

    const lines = [
      '    <item>',
      `      <title>${escapeXml(article.title || '')}</title>`,
      `      <link>${escapeXml(canonicalLink)}</link>`,
      `      <guid isPermaLink="true">${escapeXml(guid)}</guid>`,
    ];

    if (rfcDate) {
      lines.push(`      <pubDate>${escapeXml(rfcDate)}</pubDate>`);
    }

    if (article.description) {
      lines.push(
        `      <description>${escapeXml(article.description)}</description>`,
      );
    }

    lines.push('    </item>');
    return lines.join('\n');
  });

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(`${normalizedOrigin}/`)}</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <atom:link href="${escapeXml(`${normalizedOrigin}/rss.xml`)}" rel="self" type="application/rss+xml" />`,
    ...itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
