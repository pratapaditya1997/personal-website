// Runtime Substack feed: fetching, localStorage caching and source merging.
import { fromRss2Json, isValidPost, mergePosts } from './posts.js';

export const FEED_URL = 'https://pratapaditya1997.substack.com/feed';
export const RSS2JSON_URL = `https://api.rss2json.com/v1/api.json?rss_url=${FEED_URL}`;
export const CACHE_KEY = 'substack-feed-v1';
export const CACHE_TTL_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

/**
 * Cache of the last successful runtime fetch. `getStorage` may throw (blocked
 * storage); an in-memory copy then still covers the current page session.
 */
export function createFeedCache(getStorage) {
  let memory = null;

  return {
    read() {
      try {
        const data = JSON.parse(getStorage().getItem(CACHE_KEY));
        if (Number.isFinite(data?.fetchedAt) && Array.isArray(data.posts)) {
          const posts = data.posts.filter(isValidPost);
          if (
            posts.length > 0 &&
            (!memory || data.fetchedAt >= memory.fetchedAt)
          ) {
            return { fetchedAt: data.fetchedAt, posts };
          }
        }
      } catch {
        // Unavailable storage or corrupted JSON: treat as a cache miss.
      }
      return memory;
    },
    write(entry) {
      memory = entry;
      try {
        getStorage().setItem(CACHE_KEY, JSON.stringify(entry));
      } catch {
        // Quota or privacy errors: the in-memory copy is still used.
      }
    },
  };
}

export const feedCache = createFeedCache(() => window.localStorage);

export function isStale(fetchedAt, now = Date.now()) {
  // A timestamp in the future (clock change) also counts as stale.
  return !(fetchedAt <= now && now - fetchedAt < CACHE_TTL_MS);
}

// Combines every source, preferring whichever Substack data is newest.
export function combinePosts({ cache, snapshot, localPosts }) {
  const sources = [cache, snapshot]
    .filter(Boolean)
    .sort((a, b) => (b.fetchedAt || 0) - (a.fetchedAt || 0));
  return mergePosts(...sources.map((source) => source.posts), localPosts);
}

// Rejects on any failure, including an empty feed, so good data is never lost.
export async function fetchSubstackPosts(fetchImpl = fetch) {
  const response = await fetchImpl(RSS2JSON_URL, {
    signal: AbortSignal.timeout?.(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`rss2json HTTP ${response.status}`);
  const posts = fromRss2Json(await response.json());
  if (posts.length === 0) throw new Error('rss2json returned no posts');
  return posts;
}

/**
 * Stale-while-revalidate step: resolves to a new cache entry, or null when the
 * current data is still fresh or the refresh failed.
 */
export async function revalidateFeed({
  cache,
  snapshot,
  fetchImpl,
  now = Date.now,
}) {
  // Check each source separately: a visitor's clock running behind the build
  // machine must not make a just-fetched cache look stale.
  const fetchTimes = [cache.read()?.fetchedAt, snapshot.fetchedAt];
  if (fetchTimes.some((time) => !isStale(time, now()))) return null;

  try {
    const posts = await fetchSubstackPosts(fetchImpl);
    const entry = { fetchedAt: now(), posts };
    cache.write(entry);
    return entry;
  } catch (error) {
    console.warn('Could not refresh the Substack feed:', error);
    return null;
  }
}
