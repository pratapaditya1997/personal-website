// Vite build plugin for the Substack snapshot + sitemap/rss generation.
//
// This file runs in Node during `vite build` only and is never shipped to the
// browser, keeping XML/feed-parsing dependencies out of the client bundle.

import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import frontMatter from 'front-matter';

import {
  mergePosts,
  normalizeSubstackItem,
  toSnapshotItem,
} from '../src/utils/feed.js';
import {
  buildSitemapUrls,
  buildSitemapXml,
  buildRssXml,
} from '../src/utils/xml.js';

const VIRTUAL_MODULE_ID = 'virtual:substack-snapshot';
const RESOLVED_VIRTUAL_MODULE_ID = `\0${VIRTUAL_MODULE_ID}`;

const ORIGIN = 'https://pratapaditya.com';
// Overridable so CI/devs can exercise the offline fallback path.
const SUBSTACK_FEED_URL =
  process.env.SUBSTACK_FEED_URL || 'https://pratapaditya1997.substack.com/feed';
const STATIC_ROUTES = ['/', '/about', '/favorites', '/now'];
const REQUEST_TIMEOUT_MS = 15_000;
const FALLBACK_FILE = path.join('scripts', 'substack-fallback.json');
const ARTICLES_DIR = path.join('src', 'articles');

let resolvedConfig;
let snapshot = [];

function parseSubstackFeedXml(xml) {
  const parser = new XMLParser({ ignoreAttributes: true });
  const doc = parser.parse(xml);
  const rawItems =
    (doc && doc.rss && doc.rss.channel && doc.rss.channel.item) || [];
  const items = Array.isArray(rawItems) ? rawItems : [rawItems];

  return items
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      return normalizeSubstackItem({
        title: item.title,
        link: item.link,
        guid: item.guid || item.link,
        pubDate: item.pubDate,
        description: item.description,
        content: item['content:encoded'] || '',
      });
    })
    .filter(Boolean)
    .map(toSnapshotItem);
}

async function fetchSubstackFeed() {
  const response = await fetch(SUBSTACK_FEED_URL, {
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.text();
}

async function readFallbackSnapshot(root) {
  const filePath = path.join(root, FALLBACK_FILE);
  try {
    const raw = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    const posts = Array.isArray(parsed && parsed.posts) ? parsed.posts : parsed;
    if (!Array.isArray(posts)) return [];
    return posts
      .map((post) =>
        post && typeof post === 'object' ? toSnapshotItem(post) : null
      )
      .filter((post) => post && (post.link || post.title));
  } catch (error) {
    console.warn(
      `[substack-snapshot] Unable to read fallback snapshot (${error.message || error}).`
    );
    return [];
  }
}

async function loadSubstackSnapshot(root) {
  try {
    const xml = await fetchSubstackFeed();
    const fetched = parseSubstackFeedXml(xml);
    if (fetched.length > 0) {
      console.log(
        `[substack-snapshot] Fetched ${fetched.length} posts from the Substack feed.`
      );
      return fetched;
    }
    console.warn('[substack-snapshot] Substack feed returned no posts.');
  } catch (error) {
    console.warn(
      `[substack-snapshot] Failed to fetch Substack feed (${error.message || error}). Falling back.`
    );
  }

  const fallback = await readFallbackSnapshot(root);
  if (fallback.length > 0) {
    console.warn(
      `[substack-snapshot] Using committed fallback snapshot (${fallback.length} posts).`
    );
    return fallback;
  }

  console.warn(
    '[substack-snapshot] No fallback snapshot available; building with an empty Substack snapshot.'
  );
  return [];
}

async function loadLocalArticles(root) {
  const articlesDir = path.join(root, ARTICLES_DIR);
  let files;
  try {
    files = await readdir(articlesDir);
  } catch {
    console.warn('[substack-snapshot] Local articles directory is missing.');
    return [];
  }

  const posts = [];
  for (const file of files.filter((name) => name.endsWith('.md'))) {
    try {
      const raw = await readFile(path.join(articlesDir, file), 'utf8');
      const parsed = frontMatter(raw);
      const slug = file.replace(/\.md$/, '');
      posts.push({
        title: (parsed.attributes && parsed.attributes.title) || '',
        description: (parsed.attributes && parsed.attributes.description) || '',
        pubDate: (parsed.attributes && parsed.attributes.pubDate) || '',
        link: `/blog/${slug}`,
        guid: slug,
        content: parsed.body || '',
        isLocal: true,
      });
    } catch (error) {
      console.warn(
        `[substack-snapshot] Skipping unreadable article "${file}" (${error.message || error}).`
      );
    }
  }

  return posts;
}

async function writeGeneratedFiles(outDir, localPosts) {
  await mkdir(outDir, { recursive: true });

  const sitemap = buildSitemapXml(
    buildSitemapUrls({
      origin: ORIGIN,
      routes: STATIC_ROUTES,
      posts: localPosts,
    })
  );
  await writeFile(path.join(outDir, 'sitemap.xml'), sitemap, 'utf8');

  const feedPosts = mergePosts({ local: localPosts, remote: snapshot });
  const rss = buildRssXml({
    posts: feedPosts,
    title: 'Aditya Pratap Singh',
    link: ORIGIN,
    description:
      'Essays by Aditya Pratap Singh on distributed systems, engineering leadership, and philosophy.',
    language: 'en',
  });
  await writeFile(path.join(outDir, 'rss.xml'), rss, 'utf8');

  console.log(
    '[substack-snapshot] Generated dist/sitemap.xml and dist/rss.xml.'
  );
}

export function substackBuildPlugin() {
  return {
    name: 'substack-build-plugin',

    configResolved(config) {
      resolvedConfig = config;
    },

    resolveId(id) {
      if (id === VIRTUAL_MODULE_ID) return RESOLVED_VIRTUAL_MODULE_ID;
      return null;
    },

    load(id) {
      if (id === RESOLVED_VIRTUAL_MODULE_ID) {
        return `export default ${JSON.stringify(snapshot)};`;
      }
      return null;
    },

    async buildStart() {
      // Only snapshot during production builds. The dev server revalidates
      // via the runtime stale-while-revalidate fetch, and must not block on
      // the network while starting up.
      if (!resolvedConfig || resolvedConfig.command !== 'build') return;

      const root = resolvedConfig.root;
      snapshot = await loadSubstackSnapshot(root);
    },

    async closeBundle() {
      if (!resolvedConfig) return;
      const root = resolvedConfig.root;
      const outDir = path.resolve(
        root,
        (resolvedConfig.build && resolvedConfig.build.outDir) || 'dist'
      );
      const localPosts = await loadLocalArticles(root);
      await writeGeneratedFiles(outDir, localPosts);
    },
  };
}
