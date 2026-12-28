import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEED_CACHE_KEY,
  FEED_CACHE_TTL_MS,
  areArticlesEqual,
  getInitialRemoteArticles,
  mergeAndSortArticles,
  readFeedCache,
  writeFeedCache,
} from '../src/utils/feedCache.js';

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
  };
}

describe('mergeAndSortArticles', () => {
  it('merges remote and local articles, deduplicates, and sorts descending by pubDate', () => {
    const remote = [
      {
        title: 'Remote Old',
        guid: 'r-1',
        link: 'https://example.com/r-1',
        pubDate: '2024-01-01T00:00:00Z',
      },
      {
        title: 'Remote New',
        guid: 'r-2',
        link: 'https://example.com/r-2',
        pubDate: '2025-05-01T00:00:00Z',
      },
      {
        title: 'Remote New Duplicate',
        guid: 'r-2',
        link: 'https://example.com/r-2',
        pubDate: '2025-05-01T00:00:00Z',
      },
    ];
    const local = [
      {
        title: 'Local Mid',
        guid: 'legacy-post',
        link: '/blog/legacy-post',
        pubDate: '2024-06-15',
      },
    ];

    const result = mergeAndSortArticles(remote, local);

    assert.equal(result.length, 3);
    assert.deepEqual(
      result.map((a) => a.title),
      ['Remote New', 'Local Mid', 'Remote Old'],
    );
    assert.equal(result[0].isLocal, false);
    assert.equal(result[1].isLocal, true);
  });

  it('keeps local and remote articles separate even if guid matches', () => {
    const remote = [
      {
        title: 'Remote Same Slug',
        guid: 'same-id',
        link: 'https://example.com/same-id',
        pubDate: '2025-01-01',
      },
    ];
    const local = [
      {
        title: 'Local Same Slug',
        guid: 'same-id',
        link: '/blog/same-id',
        pubDate: '2024-01-01',
      },
    ];

    const result = mergeAndSortArticles(remote, local);
    assert.equal(result.length, 2);
  });
});

describe('readFeedCache & writeFeedCache', () => {
  it('writes and reads fresh cache within TTL', () => {
    const storage = createMemoryStorage();
    const now = 1_000_000;
    const items = [{ title: 'Post 1', guid: 'p1', pubDate: '2025-01-01' }];

    const ok = writeFeedCache(storage, items, now);
    assert.equal(ok, true);

    const cached = readFeedCache(storage, now + FEED_CACHE_TTL_MS - 1000);
    assert.ok(cached);
    assert.equal(cached.isStale, false);
    assert.deepEqual(cached.items, items);
  });

  it('marks cache as stale after TTL expires', () => {
    const storage = createMemoryStorage();
    const now = 1_000_000;
    writeFeedCache(storage, [{ title: 'Post 1', guid: 'p1' }], now);

    const cached = readFeedCache(storage, now + FEED_CACHE_TTL_MS + 1);
    assert.ok(cached);
    assert.equal(cached.isStale, true);
  });

  it('recovers gracefully from corrupted JSON or invalid cache shape', () => {
    const corruptedStorage = createMemoryStorage({
      [FEED_CACHE_KEY]: '{not-valid-json',
    });
    assert.equal(readFeedCache(corruptedStorage), null);

    const invalidShapeStorage = createMemoryStorage({
      [FEED_CACHE_KEY]: JSON.stringify({ items: 'not-an-array', timestamp: 1 }),
    });
    assert.equal(readFeedCache(invalidShapeStorage), null);
  });

  it('handles storage access and quota errors gracefully', () => {
    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    assert.equal(readFeedCache(throwingStorage), null);
    assert.equal(writeFeedCache(throwingStorage, []), false);
  });
});

describe('getInitialRemoteArticles', () => {
  it('uses fresh cache without revalidation', () => {
    const now = 1_000_000;
    const storage = createMemoryStorage();
    const cachedItems = [{ title: 'Cached', guid: 'c1' }];
    writeFeedCache(storage, cachedItems, now);

    const res = getInitialRemoteArticles({
      storage,
      snapshot: [{ title: 'Snapshot', guid: 's1' }],
      now: now + 1000,
    });

    assert.equal(res.source, 'cache');
    assert.equal(res.shouldRevalidate, false);
    assert.deepEqual(res.items, cachedItems);
  });

  it('uses stale cache and triggers background revalidation', () => {
    const now = 1_000_000;
    const storage = createMemoryStorage();
    const cachedItems = [{ title: 'Stale Cached', guid: 'c1' }];
    writeFeedCache(storage, cachedItems, now);

    const res = getInitialRemoteArticles({
      storage,
      snapshot: [{ title: 'Snapshot', guid: 's1' }],
      now: now + FEED_CACHE_TTL_MS + 5000,
    });

    assert.equal(res.source, 'cache');
    assert.equal(res.shouldRevalidate, true);
    assert.deepEqual(res.items, cachedItems);
  });

  it('falls back to build-time snapshot when cache is missing or corrupted', () => {
    const storage = createMemoryStorage({
      [FEED_CACHE_KEY]: 'corrupted{{{',
    });
    const snapshot = [{ title: 'Snapshot', guid: 's1' }];

    const res = getInitialRemoteArticles({ storage, snapshot });

    assert.equal(res.source, 'snapshot');
    assert.equal(res.shouldRevalidate, true);
    assert.deepEqual(res.items, snapshot);
  });
});

describe('areArticlesEqual', () => {
  it('detects identical and changed article lists', () => {
    const a = [{ guid: '1', link: '/1', title: 'One', pubDate: '2025-01-01' }];
    const b = [{ guid: '1', link: '/1', title: 'One', pubDate: '2025-01-01' }];
    const c = [{ guid: '2', link: '/2', title: 'Two', pubDate: '2025-01-02' }];

    assert.equal(areArticlesEqual(a, b), true);
    assert.equal(areArticlesEqual(a, c), false);
  });
});
