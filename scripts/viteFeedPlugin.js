import fs from 'node:fs';
import path from 'node:path';
import {
  SITE_ORIGIN,
  STATIC_ROUTES,
  generateRssXml,
  generateSitemapXml,
  loadLocalArticles,
  parseRssItems,
} from './xml.js';

const DEFAULT_FEED_URL = 'https://pratapaditya1997.substack.com/feed';
const VIRTUAL_MODULE_ID = 'virtual:substack-snapshot';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const FETCH_TIMEOUT_MS = 8000;

function readFallbackSnapshot(fallbackPath) {
  if (!fallbackPath || !fs.existsSync(fallbackPath)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(fallbackPath, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function fetchSubstackSnapshot({ feedUrl, timeoutMs, fallbackPath, warn }) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetch(feedUrl, {
        signal: controller.signal,
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml, */*',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} ${response.statusText}`.trim());
    }

    const xml = await response.text();
    const items = parseRssItems(xml);

    if (items.length === 0) {
      const fallback = readFallbackSnapshot(fallbackPath);
      if (fallback.length > 0) {
        warn(
          `[feed-plugin] Substack feed returned 0 items from ${feedUrl}; using fallback snapshot (${fallback.length} posts).`
        );
        return fallback;
      }
      warn(`[feed-plugin] Substack feed returned 0 items from ${feedUrl}.`);
    }

    return items;
  } catch (error) {
    const fallback = readFallbackSnapshot(fallbackPath);
    const reason = error?.message || String(error);
    warn(
      `[feed-plugin] Failed to fetch Substack feed (${feedUrl}): ${reason}. Falling back to ${
        fallback.length > 0
          ? `existing snapshot (${fallback.length} posts)`
          : 'empty list'
      }.`
    );
    return fallback;
  }
}

export function feedPlugin(options = {}) {
  const {
    origin = SITE_ORIGIN,
    staticRoutes = STATIC_ROUTES,
    feedUrl = process.env.SUBSTACK_FEED_URL || DEFAULT_FEED_URL,
    timeoutMs = FETCH_TIMEOUT_MS,
    articlesDir = path.resolve(process.cwd(), 'src/articles'),
    fallbackPath = path.resolve(process.cwd(), 'src/data/substackSnapshot.json'),
  } = options;

  let snapshotPromise = null;

  const ensureSnapshot = (warn) => {
    if (!snapshotPromise) {
      snapshotPromise = fetchSubstackSnapshot({
        feedUrl,
        timeoutMs,
        fallbackPath,
        warn,
      });
    }
    return snapshotPromise;
  };

  return {
    name: 'feed-snapshot-and-xml',

    buildStart() {
      snapshotPromise = null;
      return ensureSnapshot((message) => this.warn(message));
    },

    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
      return null;
    },

    async load(id) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) return null;
      const items = await ensureSnapshot((message) => this.warn(message));
      return `export default ${JSON.stringify(items)};\n`;
    },

    async generateBundle() {
      const substackItems = await ensureSnapshot((message) => this.warn(message));
      const localArticles = loadLocalArticles(articlesDir);

      const sitemapXml = generateSitemapXml({
        origin,
        staticRoutes,
        localArticles,
      });

      const rssXml = generateRssXml({
        origin,
        articles: [...localArticles, ...substackItems],
      });

      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: sitemapXml,
      });

      this.emitFile({
        type: 'asset',
        fileName: 'rss.xml',
        source: rssXml,
      });
    },
  };
}
