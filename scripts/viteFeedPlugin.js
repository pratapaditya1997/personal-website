import fs from 'node:fs';
import path from 'node:path';
import {
  fetchSubstackSnapshot,
  generateRssXml,
  generateSitemapXml,
  loadLocalArticlesForBuild,
} from './feedUtils.js';

const VIRTUAL_MODULE_ID = 'virtual:substack-snapshot';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const FALLBACK_SNAPSHOT_PATH = path.resolve(
  process.cwd(),
  'src/data/substackSnapshot.json',
);

function readFallbackSnapshot(fallbackPath = FALLBACK_SNAPSHOT_PATH) {
  try {
    if (!fs.existsSync(fallbackPath)) return [];
    const raw = fs.readFileSync(fallbackPath, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.warn(
      `[feed-plugin] Failed to read fallback snapshot at ${fallbackPath}: ${error.message}`,
    );
    return [];
  }
}

export function viteFeedPlugin() {
  let isBuild = false;
  let snapshot = [];

  return {
    name: 'vite-feed-plugin',

    configResolved(config) {
      isBuild = config.command === 'build';
    },

    async buildStart() {
      if (!isBuild) {
        snapshot = readFallbackSnapshot();
        return;
      }

      try {
        const fetched = await fetchSubstackSnapshot();
        if (fetched.length > 0) {
          snapshot = fetched;
          return;
        }
        console.warn(
          '[feed-plugin] Substack feed returned 0 items. Falling back to existing snapshot.',
        );
        snapshot = readFallbackSnapshot();
      } catch (error) {
        console.warn(
          `[feed-plugin] Failed to fetch Substack feed (${error.message}). Falling back to existing snapshot.`,
        );
        snapshot = readFallbackSnapshot();
      }
    },

    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) {
        return RESOLVED_VIRTUAL_MODULE_ID;
      }
      return undefined;
    },

    load(id) {
      if (id === RESOLVED_VIRTUAL_MODULE_ID) {
        return `export default ${JSON.stringify(snapshot)};`;
      }
      return undefined;
    },

    generateBundle() {
      const localArticles = loadLocalArticlesForBuild();

      const sitemapXml = generateSitemapXml({
        localArticles,
      });

      const rssXml = generateRssXml({
        articles: [...localArticles, ...snapshot],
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
