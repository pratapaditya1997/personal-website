import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FEED_CACHE_KEY,
  FEED_CACHE_TTL_MS,
  isCacheStale,
  readFeedCache,
  writeFeedCache,
} from '../src/utils/feedCache.js';

const createStorage = () => {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key),
  };
};

test('writeFeedCache and readFeedCache round-trip posts', () => {
  const storage = createStorage();
  const now = 1_700_000_000_000;
  const posts = [{ title: 'Post', guid: 'post', pubDate: '2024-01-01' }];

  assert.equal(writeFeedCache(posts, storage, now), true);
  assert.deepEqual(readFeedCache(storage), { savedAt: now, items: posts });
});

test('isCacheStale respects TTL expiration', () => {
  const savedAt = 1_700_000_000_000;
  const entry = { savedAt, items: [] };

  assert.equal(
    isCacheStale(entry, savedAt + FEED_CACHE_TTL_MS, FEED_CACHE_TTL_MS),
    false
  );
  assert.equal(
    isCacheStale(entry, savedAt + FEED_CACHE_TTL_MS + 1, FEED_CACHE_TTL_MS),
    true
  );
  assert.equal(isCacheStale(null), true);
  assert.equal(isCacheStale({ savedAt, items: 'bad' }), true);
});

test('readFeedCache recovers from corrupted JSON and invalid shapes', () => {
  const storage = createStorage();
  storage.setItem(FEED_CACHE_KEY, '{not json');
  assert.equal(readFeedCache(storage), null);
  assert.equal(storage.getItem(FEED_CACHE_KEY), null);

  storage.setItem(
    FEED_CACHE_KEY,
    JSON.stringify({ savedAt: 'yesterday', items: [] })
  );
  assert.equal(readFeedCache(storage), null);
  assert.equal(storage.getItem(FEED_CACHE_KEY), null);
});

test('cache helpers fail gracefully when storage throws', () => {
  const throwingStorage = {
    getItem: () => {
      throw new Error('SecurityError');
    },
    setItem: () => {
      throw new Error('QuotaExceededError');
    },
    removeItem: () => {
      throw new Error('SecurityError');
    },
  };

  assert.equal(readFeedCache(throwingStorage), null);
  assert.equal(writeFeedCache([{ title: 'Post' }], throwingStorage), false);
  assert.equal(readFeedCache(null), null);
  assert.equal(writeFeedCache([], null), false);
});
