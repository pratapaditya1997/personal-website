import fs from 'node:fs';
import path from 'node:path';
import frontMatter from 'front-matter';

export const SITE_ORIGIN = 'https://pratapaditya.com';
export const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];

const XML_ESCAPES = {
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
  nbsp: ' ',
};

export function escapeXml(value) {
  if (value === null || value === undefined) return '';
  return String(value).replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);
}

function unwrapCdata(value) {
  const trimmed = value.trim();
  const cdataMatch = trimmed.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return cdataMatch ? cdataMatch[1] : trimmed;
}

export function decodeXmlEntities(value) {
  if (!value) return '';
  return value.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, entity) => {
    if (entity.startsWith('#x')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return Object.prototype.hasOwnProperty.call(NAMED_ENTITIES, entity)
      ? NAMED_ENTITIES[entity]
      : match;
  });
}

function extractTag(block, tagName) {
  const pattern = new RegExp(
    `<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`,
    'i'
  );
  const match = block.match(pattern);
  if (!match) return '';
  return decodeXmlEntities(unwrapCdata(match[1])).trim();
}

function extractAllTags(block, tagName) {
  const pattern = new RegExp(
    `<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</${tagName}>`,
    'gi'
  );
  const values = [];
  let match;
  while ((match = pattern.exec(block)) !== null) {
    const value = decodeXmlEntities(unwrapCdata(match[1])).trim();
    if (value) values.push(value);
  }
  return values;
}

export function stripHtml(html) {
  if (!html) return '';
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseRssItems(xml) {
  if (typeof xml !== 'string' || !xml.trim()) return [];
  const items = [];
  const itemPattern = /<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi;
  let match;

  while ((match = itemPattern.exec(xml)) !== null) {
    const block = match[1];
    const title = extractTag(block, 'title');
    const link = extractTag(block, 'link');
    const rawGuid = extractTag(block, 'guid');
    const pubDate = extractTag(block, 'pubDate');
    const rawDescription = extractTag(block, 'description');
    const contentEncoded = extractTag(block, 'content:encoded');
    const categories = extractAllTags(block, 'category');

    const description = stripHtml(rawDescription);
    const fullText = contentEncoded ? stripHtml(contentEncoded) : description;
    const wordCount = fullText ? fullText.split(/\s+/).length : 0;
    const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 200));
    const guid = rawGuid || link || title;

    if (!title && !link) continue;

    items.push({
      title,
      description,
      pubDate,
      link,
      readingTimeMinutes,
      categories,
      guid,
      isLocal: false,
    });
  }

  return items;
}

export function loadLocalArticles(articlesDir) {
  if (!fs.existsSync(articlesDir)) return [];
  const files = fs
    .readdirSync(articlesDir)
    .filter((file) => file.endsWith('.md'))
    .sort();

  return files.map((file) => {
    const filePath = path.join(articlesDir, file);
    const raw = fs.readFileSync(filePath, 'utf8');
    const { attributes, body } = frontMatter(raw);
    const slug = path.basename(file, '.md');

    return {
      title: attributes.title || slug,
      description: attributes.description || '',
      pubDate: attributes.pubDate || '',
      link: `/blog/${slug}`,
      isLocal: true,
      content: body || '',
      categories: Array.isArray(attributes.categories)
        ? attributes.categories
        : [],
      guid: slug,
    };
  });
}

function toTimestamp(value) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

function toRfc822(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toUTCString() : null;
}

function toIsoDate(value) {
  const date = new Date(value);
  return Number.isFinite(date.getTime())
    ? date.toISOString().slice(0, 10)
    : null;
}

function resolveCanonicalLink(link, origin) {
  if (!link) return origin;
  if (/^https?:\/\//i.test(link)) return link;
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const normalizedPath = link.startsWith('/') ? link : `/${link}`;
  return `${normalizedOrigin}${normalizedPath}`;
}

export function generateSitemapXml({
  origin = SITE_ORIGIN,
  staticRoutes = STATIC_ROUTES,
  localArticles = [],
} = {}) {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const seen = new Set();
  const entries = [];

  for (const route of staticRoutes) {
    const normalizedPath = route.startsWith('/') ? route : `/${route}`;
    const loc =
      normalizedPath === '/'
        ? `${normalizedOrigin}/`
        : `${normalizedOrigin}${normalizedPath}`;
    if (seen.has(loc)) continue;
    seen.add(loc);
    entries.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`);
  }

  const sortedLocal = [...localArticles].sort(
    (a, b) => toTimestamp(b.pubDate) - toTimestamp(a.pubDate)
  );

  for (const article of sortedLocal) {
    const loc = resolveCanonicalLink(
      article.link || `/blog/${article.guid}`,
      normalizedOrigin
    );
    if (seen.has(loc)) continue;
    seen.add(loc);
    const lastmod = toIsoDate(article.pubDate);
    const lastmodLine = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : '';
    entries.push(
      `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodLine}\n  </url>`
    );
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

function getArticleKey(article) {
  if (article?.guid) return String(article.guid).trim();
  if (article?.link) return String(article.link).trim();
  return `${article?.title || ''}|${article?.pubDate || ''}`;
}

export function generateRssXml({
  origin = SITE_ORIGIN,
  title = 'Aditya Pratap Singh',
  description = 'Essays on distributed systems, engineering leadership, and philosophy by Aditya Pratap Singh.',
  articles = [],
} = {}) {
  const normalizedOrigin = origin.replace(/\/+$/, '');
  const byKey = new Map();

  for (const article of articles) {
    if (!article) continue;
    const key = getArticleKey(article);
    if (!byKey.has(key) || article.isLocal) {
      byKey.set(key, article);
    }
  }

  const sorted = Array.from(byKey.values()).sort(
    (a, b) => toTimestamp(b.pubDate) - toTimestamp(a.pubDate)
  );

  const itemsXml = sorted.map((article) => {
    const canonicalLink = resolveCanonicalLink(article.link, normalizedOrigin);
    const guidValue = article.isLocal
      ? canonicalLink
      : article.guid || canonicalLink;
    const isPermaLink = /^https?:\/\//i.test(guidValue);
    const pubDate = toRfc822(article.pubDate);
    const cleanDescription = stripHtml(article.description || '');

    const lines = [
      '    <item>',
      `      <title>${escapeXml(article.title || '')}</title>`,
      `      <link>${escapeXml(canonicalLink)}</link>`,
      `      <guid isPermaLink="${isPermaLink ? 'true' : 'false'}">${escapeXml(guidValue)}</guid>`,
    ];

    if (pubDate) {
      lines.push(`      <pubDate>${escapeXml(pubDate)}</pubDate>`);
    }

    if (cleanDescription) {
      lines.push(
        `      <description>${escapeXml(cleanDescription)}</description>`
      );
    }

    if (Array.isArray(article.categories)) {
      for (const category of article.categories) {
        if (category) {
          lines.push(`      <category>${escapeXml(category)}</category>`);
        }
      }
    }

    lines.push('    </item>');
    return lines.join('\n');
  });

  const feedUrl = `${normalizedOrigin}/rss.xml`;
  const lastBuildDate =
    sorted.length > 0 ? toRfc822(sorted[0].pubDate) : toRfc822(Date.now());

  const channelLines = [
    `    <title>${escapeXml(title)}</title>`,
    `    <link>${escapeXml(normalizedOrigin)}/</link>`,
    `    <description>${escapeXml(description)}</description>`,
    `    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />`,
  ];

  if (lastBuildDate) {
    channelLines.push(`    <lastBuildDate>${escapeXml(lastBuildDate)}</lastBuildDate>`);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    '  <channel>',
    ...channelLines,
    ...itemsXml,
    '  </channel>',
    '</rss>',
    '',
  ].join('\n');
}
