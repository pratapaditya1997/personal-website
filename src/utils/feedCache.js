export const SUBSTACK_CACHE_KEY = 'substack_feed_cache_v1';
export const SUBSTACK_CACHE_TTL_MS = 30 * 60 * 1000;

function getDefaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function normalizeRssItem(item) {
  if (!item || typeof item !== 'object') return null;
  const title = item.title || '';
  const link = item.link || '';
  if (!title && !link) return null;

  return {
    title,
    description: item.description || '',
    pubDate: item.pubDate || '',
    link,
    content: item.content || '',
    categories: Array.isArray(item.categories) ? item.categories : [],
    guid: item.guid || link || title,
    isLocal: false,
  };
}

export function getPostKey(post) {
  if (!post || typeof post !== 'object') return '';
  if (post.guid && String(post.guid).trim()) {
    return String(post.guid).trim();
  }
  if (post.link && String(post.link).trim()) {
    return String(post.link).trim();
  }
  return `${post.title || ''}|${post.pubDate || ''}`;
}

function toTimestamp(value) {
  const time = new Date(value).getTime();
  return Number.isFinite(time) ? time : 0;
}

export function mergeAndSortArticles(rssArticles = [], localArticles = []) {
  const byKey = new Map();

  for (const post of rssArticles) {
    if (!post || typeof post !== 'object') continue;
    const key = getPostKey(post);
    if (!key) continue;
    byKey.set(key, post);
  }

  for (const post of localArticles) {
    if (!post || typeof post !== 'object') continue;
    const key = getPostKey(post);
    if (!key) continue;
    // Local markdown posts take precedence if a guid/link collides.
    byKey.set(key, post);
  }

  return Array.from(byKey.values()).sort(
    (a, b) => toTimestamp(b.pubDate) - toTimestamp(a.pubDate)
  );
}

export function readFeedCache(storage = getDefaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const raw = storage.getItem(SUBSTACK_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray(parsed.items) ||
      typeof parsed.fetchedAt !== 'number' ||
      !Number.isFinite(parsed.fetchedAt)
    ) {
      return null;
    }
    return {
      items: parsed.items,
      fetchedAt: parsed.fetchedAt,
    };
  } catch {
    return null;
  }
}

export function writeFeedCache(
  items,
  now = Date.now(),
  storage = getDefaultStorage()
) {
  if (
    !Array.isArray(items) ||
    !storage ||
    typeof storage.setItem !== 'function'
  ) {
    return false;
  }
  try {
    storage.setItem(
      SUBSTACK_CACHE_KEY,
      JSON.stringify({
        items,
        fetchedAt: now,
      })
    );
    return true;
  } catch {
    return false;
  }
}

export function isCacheStale(
  cache,
  now = Date.now(),
  ttlMs = SUBSTACK_CACHE_TTL_MS
) {
  if (
    !cache ||
    typeof cache.fetchedAt !== 'number' ||
    !Number.isFinite(cache.fetchedAt)
  ) {
    return true;
  }
  return now - cache.fetchedAt >= ttlMs;
}
