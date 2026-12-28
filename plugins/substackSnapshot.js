// Build-time only: fetches the Substack feed in Node. Never import from src/.
import { readFile } from 'node:fs/promises';
import { XMLParser } from 'fast-xml-parser';
import { FEED_URL, RSS2JSON_URL } from '../src/utils/feed.js';
import {
  fromRss2Json,
  isValidPost,
  toSubstackPost,
} from '../src/utils/posts.js';

export const SNAPSHOT_FILE = new URL(
  '../src/data/substack-snapshot.json',
  import.meta.url
);

const parser = new XMLParser({
  parseTagValue: false,
  isArray: (name) => name === 'item',
});

export function parseSubstackXml(xml) {
  const items = parser.parse(xml)?.rss?.channel?.item ?? [];
  return items
    .map((item) =>
      toSubstackPost({ ...item, content: item['content:encoded'] })
    )
    .filter(Boolean);
}

async function fetchPosts(url, parse, { fetchImpl, timeoutMs }) {
  const response = await fetchImpl(url, {
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const posts = await parse(response);
  // A bot-challenge page parses to nothing; do not treat that as an empty blog.
  if (posts.length === 0) throw new Error('no posts in response');
  return posts;
}

/**
 * Resolves to `{ fetchedAt, posts }`. Never rejects: tries the feed, then
 * rss2json, then the committed snapshot, then an empty list.
 */
export async function loadSnapshot({
  fetchImpl = fetch,
  timeoutMs = 10_000,
  fallbackFile = SNAPSHOT_FILE,
  warn = console.warn,
} = {}) {
  const sources = [
    [FEED_URL, async (res) => parseSubstackXml(await res.text())],
    [RSS2JSON_URL, async (res) => fromRss2Json(await res.json())],
  ];
  for (const [url, parse] of sources) {
    try {
      const posts = await fetchPosts(url, parse, { fetchImpl, timeoutMs });
      return { fetchedAt: Date.now(), posts };
    } catch (error) {
      warn(`[substack] could not fetch ${url}: ${error.message}`);
    }
  }
  return readFallback(fallbackFile, warn);
}

export async function readFallback(file = SNAPSHOT_FILE, warn = console.warn) {
  try {
    const { fetchedAt, posts } = JSON.parse(await readFile(file, 'utf8'));
    const valid = posts.filter(isValidPost);
    warn(`[substack] using the committed snapshot (${valid.length} posts)`);
    return { fetchedAt, posts: valid };
  } catch (error) {
    warn(
      `[substack] no usable snapshot, using an empty list: ${error.message}`
    );
    return { fetchedAt: 0, posts: [] };
  }
}
