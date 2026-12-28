export const FEED_CACHE_KEY = 'substack_feed_cache_v1';
export const FEED_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

/**
 * Safely access window.localStorage in environments where it may be
 * unavailable or throw (e.g. private browsing, SSR, restricted contexts).
 */
export function getSafeLocalStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

/**
 * Compute a stable deduplication key for an article.
 */
function getArticleDedupKey(article) {
  const scope = article.isLocal ? 'local' : 'remote';
  const id =
    article.guid ||
    article.link ||
    `${article.title || ''}::${article.pubDate || ''}`;
  return `${scope}:${id}`;
}

/**
 * Merge remote and local articles, deduplicate reliably,
 * and sort descending by pubDate.
 */
export function mergeAndSortArticles(remoteArticles = [], localArticles = []) {
  const seen = new Set();
  const merged = [];

  const candidates = [
    ...(Array.isArray(remoteArticles) ? remoteArticles : []).map((item) => ({
      ...item,
      isLocal: false,
    })),
    ...(Array.isArray(localArticles) ? localArticles : []).map((item) => ({
      ...item,
      isLocal: true,
    })),
  ];

  for (const article of candidates) {
    if (!article || (!article.title && !article.link && !article.guid)) {
      continue;
    }
    const key = getArticleDedupKey(article);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(article);
  }

  return merged.sort((a, b) => {
    const timeA = new Date(a.pubDate).getTime();
    const timeB = new Date(b.pubDate).getTime();
    return (
      (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA)
    );
  });
}

/**
 * Read cached feed items from storage, handling corrupted JSON or storage errors.
 */
export function readFeedCache(
  storage,
  now = Date.now(),
  ttlMs = FEED_CACHE_TTL_MS,
) {
  if (!storage || typeof storage.getItem !== 'function') {
    return null;
  }

  let raw;
  try {
    raw = storage.getItem(FEED_CACHE_KEY);
  } catch {
    return null;
  }

  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.items) ||
      typeof parsed.timestamp !== 'number' ||
      !Number.isFinite(parsed.timestamp)
    ) {
      return null;
    }

    return {
      items: parsed.items,
      timestamp: parsed.timestamp,
      isStale: now - parsed.timestamp > ttlMs,
    };
  } catch {
    return null;
  }
}

/**
 * Write feed items to storage with current timestamp, handling quota/access errors.
 */
export function writeFeedCache(storage, items, now = Date.now()) {
  if (
    !storage ||
    typeof storage.setItem !== 'function' ||
    !Array.isArray(items)
  ) {
    return false;
  }

  try {
    storage.setItem(FEED_CACHE_KEY, JSON.stringify({ items, timestamp: now }));
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolve initial remote articles from cache (if valid) or build-time snapshot,
 * and determine whether background revalidation should run.
 */
export function getInitialRemoteArticles({
  storage,
  snapshot = [],
  now = Date.now(),
  ttlMs = FEED_CACHE_TTL_MS,
} = {}) {
  const cached = readFeedCache(storage, now, ttlMs);
  if (cached) {
    return {
      items: cached.items,
      shouldRevalidate: cached.isStale,
      source: 'cache',
    };
  }

  return {
    items: Array.isArray(snapshot) ? snapshot : [],
    shouldRevalidate: true,
    source: 'snapshot',
  };
}

/**
 * Lightweight equality check to avoid unnecessary re-renders when
 * background revalidation returns identical articles.
 */
export function areArticlesEqual(prev = [], next = []) {
  if (prev.length !== next.length) return false;
  for (let i = 0; i < prev.length; i++) {
    if (
      prev[i].guid !== next[i].guid ||
      prev[i].link !== next[i].link ||
      prev[i].title !== next[i].title ||
      prev[i].pubDate !== next[i].pubDate
    ) {
      return false;
    }
  }
  return true;
}
