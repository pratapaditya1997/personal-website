// localStorage-backed stale-while-revalidate cache for the Substack feed.
import {
  RSS2JSON_URL,
  normalizeItems,
  reconcileFeed,
  validPosts,
} from './feed.js';

export const CACHE_KEY = 'substack-feed-v1';
export const CACHE_TTL_MS = 30 * 60 * 1000;
const FETCH_TIMEOUT_MS = 10_000;

// Merely reading `window.localStorage` can throw in restricted contexts.
const getStorage = () => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export const readCache = (storage = getStorage()) => {
  try {
    const raw = storage.getItem(CACHE_KEY);
    if (raw === null) return null;
    const { fetchedAt, items } = JSON.parse(raw);
    const posts = validPosts(items);
    if (Number.isFinite(fetchedAt) && posts.length > 0) {
      return { fetchedAt, items: posts };
    }
  } catch {
    // Unavailable storage or corrupted JSON: fall through and discard.
  }
  try {
    storage.removeItem(CACHE_KEY);
  } catch {
    // Nothing to clean up if storage is unusable.
  }
  return null;
};

export const writeCache = (items, now = Date.now(), storage = getStorage()) => {
  try {
    storage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: now, items }));
  } catch {
    // Quota or private browsing: the page still works without persistence.
  }
};

export const isStale = (cache, now = Date.now()) =>
  !cache || cache.fetchedAt > now || now - cache.fetchedAt >= CACHE_TTL_MS;

// Picks what to render immediately. Whichever of the cache and the build
// snapshot was fetched more recently takes precedence.
export const loadInitialFeed = (
  snapshot,
  { storage = getStorage(), now = Date.now() } = {}
) => {
  const cache = readCache(storage);
  let items = snapshot.items;
  if (cache) {
    items =
      cache.fetchedAt >= snapshot.fetchedAt
        ? reconcileFeed(snapshot.items, cache.items, now)
        : reconcileFeed(cache.items, snapshot.items, now);
  }
  return { items, stale: isStale(cache, now) };
};

// Fetches the live feed, merges it into `current` and persists the result.
// Throws on any failure, leaving both the caller's posts and the cache alone.
export const revalidateFeed = async (
  current,
  { fetchImpl = fetch, storage = getStorage(), signal } = {}
) => {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const timeout = setTimeout(abort, FETCH_TIMEOUT_MS);
  signal?.addEventListener('abort', abort);
  if (signal?.aborted) abort();

  try {
    const response = await fetchImpl(RSS2JSON_URL, {
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`Feed request: ${response.status}`);
    const data = await response.json();
    const fresh = normalizeItems(data.items);
    if (data.status !== 'ok' || fresh.length === 0) {
      throw new Error('Feed response contained no posts');
    }
    const items = reconcileFeed(current, fresh);
    writeCache(items, Date.now(), storage);
    return items;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', abort);
  }
};
