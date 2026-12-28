// Build-time only: fetches the Substack feed for the bundled snapshot.
import { readFileSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
import {
  RSS2JSON_URL,
  SUBSTACK_FEED_URL,
  normalizeItems,
  reconcileFeed,
  validPosts,
} from '../src/utils/feed.js';

export const FALLBACK_PATH = new URL(
  './substack-snapshot.json',
  import.meta.url
);
const TIMEOUT_MS = 8000;

export const parseSubstackXml = (xml) => {
  const parser = new XMLParser({
    parseTagValue: false,
    htmlEntities: true,
    isArray: (name) => name === 'item',
  });
  const items = parser.parse(xml, true)?.rss?.channel?.item ?? [];
  return normalizeItems(
    items.map((item) => ({ ...item, content: item['content:encoded'] })),
    { titleIsDecoded: true }
  );
};

// Substack can reject requests from CI hosts, so rss2json is the second source.
const SOURCES = [
  [SUBSTACK_FEED_URL, async (res) => parseSubstackXml(await res.text())],
  [RSS2JSON_URL, async (res) => normalizeItems((await res.json()).items)],
];

export const readFallback = (path = FALLBACK_PATH) => {
  try {
    const { fetchedAt, items } = JSON.parse(readFileSync(path, 'utf8'));
    return {
      fetchedAt: Number.isFinite(fetchedAt) ? fetchedAt : 0,
      items: validPosts(items),
    };
  } catch {
    return { fetchedAt: 0, items: [] };
  }
};

// Never throws: a failed fetch returns the committed fallback.
export const getSnapshot = async ({
  fetchImpl = fetch,
  fallback = readFallback(),
  warn = console.warn,
  timeoutMs = TIMEOUT_MS,
} = {}) => {
  const errors = [];
  for (const [url, parse] of SOURCES) {
    try {
      const response = await fetchImpl(url, {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const fresh = await parse(response);
      if (fresh.length === 0) throw new Error('no posts in response');
      return {
        fetchedAt: Date.now(),
        items: reconcileFeed(fallback.items, fresh),
      };
    } catch (error) {
      errors.push(`${new URL(url).host}: ${error.message}`);
    }
  }
  warn(
    `[substack] Could not fetch the feed (${errors.join('; ')}). ` +
      `Using the fallback snapshot (${fallback.items.length} posts).`
  );
  return fallback;
};
