import { describe, it, expect } from 'vitest';
import {
  SUBSTACK_CACHE_KEY,
  SUBSTACK_CACHE_TTL_MS,
  readSubstackCache,
  writeSubstackCache,
} from '../src/utils/substackCache.js';

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
    _store: store,
  };
}

const POSTS = [{ title: 'a', pubDate: '2024-01-01' }];

describe('writeSubstackCache', () => {
  it('writes timestamp + posts as JSON', () => {
    const storage = createMockStorage();
    const now = () => 1_000_000;

    expect(writeSubstackCache(POSTS, { storage, now })).toBe(true);
    expect(JSON.parse(storage.getItem(SUBSTACK_CACHE_KEY))).toEqual({
      timestamp: 1_000_000,
      posts: POSTS,
    });
  });

  it('returns false when storage throws (quota/security)', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };

    expect(writeSubstackCache(POSTS, { storage })).toBe(false);
  });
});

describe('readSubstackCache', () => {
  it('returns posts, timestamp and isStale=false for fresh cache', () => {
    const storage = createMockStorage({
      [SUBSTACK_CACHE_KEY]: JSON.stringify({
        timestamp: 1_000_000,
        posts: POSTS,
      }),
    });
    const now = () => 1_000_000 + SUBSTACK_CACHE_TTL_MS - 1;

    expect(readSubstackCache({ storage, now })).toEqual({
      posts: POSTS,
      timestamp: 1_000_000,
      isStale: false,
    });
  });

  it('marks the cache stale after the TTL', () => {
    const storage = createMockStorage({
      [SUBSTACK_CACHE_KEY]: JSON.stringify({
        timestamp: 1_000_000,
        posts: POSTS,
      }),
    });
    const now = () => 1_000_000 + SUBSTACK_CACHE_TTL_MS + 1;

    expect(readSubstackCache({ storage, now }).isStale).toBe(true);
  });

  it('returns null for missing cache', () => {
    expect(readSubstackCache({ storage: createMockStorage() })).toBeNull();
  });

  it('recovers from corrupted JSON', () => {
    const storage = createMockStorage({
      [SUBSTACK_CACHE_KEY]: '{not valid json',
    });

    expect(readSubstackCache({ storage })).toBeNull();
  });

  it('recovers from malformed shapes', () => {
    const storage = createMockStorage({
      [SUBSTACK_CACHE_KEY]: JSON.stringify({
        timestamp: 'nope',
        posts: 'nope',
      }),
    });

    expect(readSubstackCache({ storage })).toBeNull();
  });

  it('returns null when storage access throws', () => {
    const storage = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {},
    };

    expect(readSubstackCache({ storage })).toBeNull();
  });

  it('returns null when no storage is available (e.g. non-browser)', () => {
    expect(readSubstackCache({ storage: undefined })).toBeNull();
  });
});
