// Build-time only: generates sitemap.xml and rss.xml.
import { readFile, readdir } from 'node:fs/promises';
import frontMatter from 'front-matter';
import { mergePosts, parseDate } from '../src/utils/posts.js';

export const SITE_ORIGIN = 'https://pratapaditya.com';
// Keep in sync with the routes in src/App.jsx.
export const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];
const ARTICLES_DIR = new URL('../src/articles/', import.meta.url);

const XML_ESCAPES = {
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
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
    .replace(/[&<>"']/g, (char) => XML_ESCAPES[char]);

const absoluteUrl = (link) => new URL(link, SITE_ORIGIN).href;

// Node counterpart of getLocalArticles(), which relies on Vite's glob import.
export async function readLocalArticles(dir = ARTICLES_DIR) {
  const files = (await readdir(dir)).filter((file) => file.endsWith('.md'));
  return Promise.all(
    files.map(async (file) => {
      const { attributes } = frontMatter(
        await readFile(new URL(file, dir), 'utf8')
      );
      const slug = file.replace('.md', '');
      return {
        title: attributes.title ?? slug,
        description: attributes.description,
        pubDate: attributes.pubDate,
        link: `/blog/${slug}`,
      };
    })
  );
}

export function buildSitemap(localPosts) {
  const paths = [...STATIC_ROUTES, ...localPosts.map((post) => post.link)];
  const urls = paths.map(
    (path) => `  <url><loc>${escapeXml(absoluteUrl(path))}</loc></url>`
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>
`;
}

function rssItem(post) {
  const link = escapeXml(absoluteUrl(post.link));
  const time = parseDate(post.pubDate);
  return [
    '    <item>',
    `      <title>${escapeXml(post.title)}</title>`,
    `      <link>${link}</link>`,
    `      <guid isPermaLink="true">${link}</guid>`,
    // toUTCString() is the RFC-822 format with a four-digit year.
    !Number.isNaN(time) &&
      `      <pubDate>${new Date(time).toUTCString()}</pubDate>`,
    `      <description>${escapeXml(post.description)}</description>`,
    '    </item>',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildRss(posts) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Aditya Pratap Singh</title>
    <link>${SITE_ORIGIN}/</link>
    <description>Writing about distributed systems, engineering leadership, and philosophy.</description>
    <language>en</language>
    <atom:link href="${SITE_ORIGIN}/rss.xml" rel="self" type="application/rss+xml" />
${mergePosts(posts).map(rssItem).join('\n')}
  </channel>
</rss>
`;
}
