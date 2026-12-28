import fs from 'node:fs/promises';
import path from 'node:path';
import frontMatter from 'front-matter';
import {
  DEFAULT_FETCH_TIMEOUT_MS,
  DEFAULT_SUBSTACK_FEED_URL,
  fetchSubstackSnapshot,
} from './substackSnapshot.js';
import { SITE_ORIGIN, generateRssFeed, generateSitemap } from './feedXml.js';

const VIRTUAL_MODULE_ID = 'virtual:substack-snapshot';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;
const FALLBACK_SNAPSHOT_PATH = 'src/data/substackSnapshot.json';

const loadLocalArticlesFromDisk = async (articlesDir) => {
  let entries;
  try {
    entries = await fs.readdir(articlesDir);
  } catch {
    return [];
  }

  const markdownFiles = entries
    .filter((filename) => filename.endsWith('.md'))
    .sort();
  const articles = [];

  for (const filename of markdownFiles) {
    const raw = await fs.readFile(path.join(articlesDir, filename), 'utf8');
    const { attributes, body } = frontMatter(raw);
    const slug = filename.replace(/\.md$/, '');

    articles.push({
      title: attributes.title || slug,
      description: attributes.description || '',
      pubDate: attributes.pubDate || '',
      link: `/blog/${slug}`,
      isLocal: true,
      content: body,
      categories: attributes.categories || [],
      guid: slug,
    });
  }

  return articles;
};

const loadFallbackSnapshot = async (fallbackPath) => {
  try {
    const raw = await fs.readFile(fallbackPath, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === 'object');
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn(
        `[substack-snapshot] Could not read fallback snapshot at ${fallbackPath}: ${
          error?.message || error
        }`
      );
    }
    return [];
  }
};

const toSnapshotPost = (post) => ({
  title: post.title || '',
  description: post.description || '',
  pubDate: post.pubDate || '',
  link: post.link || '',
  guid: post.guid || post.link || post.title || '',
  categories: Array.isArray(post.categories) ? post.categories : [],
  isLocal: false,
});

export function contentPlugin(options = {}) {
  let root = process.cwd();
  let outDir = path.resolve(root, 'dist');
  let command = 'build';
  let snapshotPromise = null;

  const getSnapshot = (warn) => {
    if (!snapshotPromise) {
      snapshotPromise = (async () => {
        const feedUrl =
          options.feedUrl ||
          process.env.SUBSTACK_FEED_URL ||
          DEFAULT_SUBSTACK_FEED_URL;
        const timeoutMs =
          options.timeoutMs ||
          Number(process.env.SUBSTACK_FETCH_TIMEOUT_MS) ||
          DEFAULT_FETCH_TIMEOUT_MS;

        try {
          const posts = await fetchSubstackSnapshot({
            feedUrl,
            timeoutMs,
          });
          return posts;
        } catch (error) {
          const fallbackPath = path.resolve(
            root,
            options.fallbackFile || FALLBACK_SNAPSHOT_PATH
          );
          const fallbackPosts = await loadFallbackSnapshot(fallbackPath);
          const message = `[substack-snapshot] Could not fetch Substack feed (${
            error?.message || error
          }); using ${fallbackPosts.length} fallback post(s).`;

          if (typeof warn === 'function') warn(message);
          else console.warn(message);
          return fallbackPosts;
        }
      })();
    }

    return snapshotPromise;
  };

  return {
    name: 'substack-content',

    configResolved(config) {
      root = config.root;
      outDir = path.resolve(config.root, config.build.outDir);
      command = config.command;
    },

    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) return RESOLVED_VIRTUAL_MODULE_ID;
      return null;
    },

    async load(id) {
      if (id !== RESOLVED_VIRTUAL_MODULE_ID) return null;
      const posts = await getSnapshot((warning) => this.warn(warning));
      return `export default ${JSON.stringify(posts.map(toSnapshotPost))};`;
    },

    async buildStart() {
      await getSnapshot((warning) => this.warn(warning));
    },

    async closeBundle() {
      if (command !== 'build') return;

      const posts = await getSnapshot((warning) => this.warn(warning));
      const localArticles = await loadLocalArticlesFromDisk(
        path.resolve(root, 'src/articles')
      );

      const sitemap = generateSitemap(localArticles, {
        origin: SITE_ORIGIN,
      });
      const rss = generateRssFeed({
        localArticles,
        substackArticles: posts,
        origin: SITE_ORIGIN,
      });

      await fs.mkdir(outDir, { recursive: true });
      await Promise.all([
        fs.writeFile(path.join(outDir, 'sitemap.xml'), sitemap, 'utf8'),
        fs.writeFile(path.join(outDir, 'rss.xml'), rss, 'utf8'),
      ]);
    },
  };
}
