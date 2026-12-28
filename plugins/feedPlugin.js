import { loadSnapshot, readFallback } from './substackSnapshot.js';
import { buildRss, buildSitemap, readLocalArticles } from './siteXml.js';

const MODULE_ID = 'virtual:substack-snapshot';
const RESOLVED_ID = `\0${MODULE_ID}`;

/**
 * Serves the Substack snapshot as a virtual module and emits sitemap.xml and
 * rss.xml. Only production builds touch the network; the dev server uses the
 * committed snapshot.
 */
export default function feedPlugin() {
  let isBuild = false;
  let snapshot;
  const getSnapshot = (warn) =>
    (snapshot ??= isBuild
      ? loadSnapshot({ warn })
      : readFallback(undefined, () => {}));

  return {
    name: 'site-feeds',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    buildStart() {
      // Refetch on each build (e.g. `vite build --watch`).
      snapshot = undefined;
    },
    resolveId(id) {
      if (id === MODULE_ID) return RESOLVED_ID;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return;
      const data = await getSnapshot((message) => this.warn(message));
      return `export default ${JSON.stringify(data)};`;
    },
    async generateBundle() {
      const { posts } = await getSnapshot((message) => this.warn(message));
      const localPosts = await readLocalArticles();
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemap(localPosts),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'rss.xml',
        source: buildRss([...localPosts, ...posts]),
      });
    },
  };
}
