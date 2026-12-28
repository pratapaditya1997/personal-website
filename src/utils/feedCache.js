export const FEED_CACHE_KEY = 'pratapaditya.substack-feed-cache.v1';
export const FEED_CACHE_TTL_MS = 30 * 60 * 1000;

const getDefaultStorage = () => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Accessing localStorage can throw in private browsing or sandboxed frames.
  }
  return null;
};

const safeRemove = (storage) => {
  try {
    storage.removeItem(FEED_CACHE_KEY);
  } catch {
    // Ignore cleanup failures; callers treat the cache as unavailable.
  }
};

export const isCacheStale = (
  entry,
  now = Date.now(),
  ttlMs = FEED_CACHE_TTL_MS
) => {
  if (
    !entry ||
    typeof entry !== 'object' ||
    typeof entry.savedAt !== 'number' ||
    !Number.isFinite(entry.savedAt) ||
    !Array.isArray(entry.items)
  ) {
    return true;
  }

  return now - entry.savedAt > ttlMs;
};

export const readFeedCache = (storage = getDefaultStorage()) => {
  if (!storage) return null;

  try {
    const raw = storage.getItem(FEED_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.savedAt !== 'number' ||
      !Number.isFinite(parsed.savedAt) ||
      !Array.isArray(parsed.items)
    ) {
      safeRemove(storage);
      return null;
    }

    return { savedAt: parsed.savedAt, items: parsed.items };
  } catch {
    safeRemove(storage);
    return null;
  }
};

export const writeFeedCache = (
  items,
  storage = getDefaultStorage(),
  now = Date.now()
) => {
  if (!storage || !Array.isArray(items)) return false;

  try {
    storage.setItem(FEED_CACHE_KEY, JSON.stringify({ savedAt: now, items }));
    return true;
  } catch {
    return false;
  }
};
