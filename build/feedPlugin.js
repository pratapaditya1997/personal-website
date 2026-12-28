import { fileURLToPath } from 'node:url';
import { readLocalArticles } from './articles.js';
import { getSnapshot, readFallback } from './substack.js';
import { buildRss, buildSitemap } from './xml.js';

const VIRTUAL_ID = 'virtual:substack-snapshot';
const RESOLVED_ID = `\0${VIRTUAL_ID}`;
const ARTICLES_DIR = fileURLToPath(new URL('../src/articles', import.meta.url));

// Provides the Substack snapshot to the app and emits sitemap.xml / rss.xml.
export default function feedPlugin() {
  let isBuild = false;
  let snapshot;

  // The dev server uses the committed fallback; the app revalidates at runtime.
  const loadSnapshot = (warn) =>
    (snapshot ??= isBuild
      ? getSnapshot({ warn })
      : Promise.resolve(readFallback()));

  return {
    name: 'site-feeds',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    buildStart() {
      snapshot = undefined;
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return;
      const data = await loadSnapshot((message) => this.warn(message));
      return `export default ${JSON.stringify(data)};`;
    },
    async generateBundle() {
      const { items } = await loadSnapshot((message) => this.warn(message));
      const articles = readLocalArticles(ARTICLES_DIR);
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemap(articles),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'rss.xml',
        source: buildRss(articles, items),
      });
    },
  };
}
