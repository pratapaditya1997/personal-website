// Stale-while-revalidate localStorage cache for the Substack feed.
//
// All storage access is defensive: private browsing, quota errors, blocked
// storage and corrupted JSON must never crash the homepage.

export const SUBSTACK_CACHE_KEY = 'substack-posts-cache';
export const SUBSTACK_CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes

function getDefaultStorage() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access can throw in restricted/private browsing contexts.
  }
  return undefined;
}

// Returns { posts, timestamp, isStale } for a readable/valid cache entry, or
// null when there is no usable cache (missing, corrupt, or storage blocked).
export function readSubstackCache({
  storage = getDefaultStorage(),
  now = Date.now,
  ttlMs = SUBSTACK_CACHE_TTL_MS,
} = {}) {
  if (!storage) return null;

  try {
    const raw = storage.getItem(SUBSTACK_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      typeof parsed.timestamp !== 'number' ||
      !Array.isArray(parsed.posts)
    ) {
      return null;
    }

    return {
      posts: parsed.posts,
      timestamp: parsed.timestamp,
      isStale: now() - parsed.timestamp > ttlMs,
    };
  } catch {
    return null;
  }
}

// Write the cache entry. Returns true on success and false when storage is
// unavailable or full, so callers can silently skip persistence.
export function writeSubstackCache(
  posts,
  { storage = getDefaultStorage(), now = Date.now } = {}
) {
  if (!storage) return false;

  try {
    storage.setItem(
      SUBSTACK_CACHE_KEY,
      JSON.stringify({ timestamp: now(), posts })
    );
    return true;
  } catch {
    return false;
  }
}
