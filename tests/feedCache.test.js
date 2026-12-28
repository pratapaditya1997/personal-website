import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SUBSTACK_CACHE_KEY,
  SUBSTACK_CACHE_TTL_MS,
  isCacheStale,
  mergeAndSortArticles,
  normalizeRssItem,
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
  it('merges RSS and local articles sorted descending by pubDate', () => {
    const rss = [
      { guid: 'sub-1', title: 'Older Substack', pubDate: '2024-01-01' },
      { guid: 'sub-2', title: 'Newest Substack', pubDate: '2025-03-10' },
    ];
    const local = [
      { guid: 'local-1', title: 'Middle Local', pubDate: '2024-06-15', isLocal: true },
    ];

    const result = mergeAndSortArticles(rss, local);
    assert.deepEqual(
      result.map((item) => item.guid),
      ['sub-2', 'local-1', 'sub-1']
    );
  });

  it('deduplicates by guid and lets local articles take precedence', () => {
    const rss = [
      { guid: 'shared', title: 'RSS version', pubDate: '2024-01-01', isLocal: false },
    ];
    const local = [
      { guid: 'shared', title: 'Local version', pubDate: '2024-01-02', isLocal: true },
    ];

    const result = mergeAndSortArticles(rss, local);
    assert.equal(result.length, 1);
    assert.equal(result[0].title, 'Local version');
    assert.equal(result[0].isLocal, true);
  });

  it('falls back to link and title+pubDate keys when guid is missing', () => {
    const rss = [
      { link: 'https://example.com/a', title: 'A', pubDate: '2024-02-01' },
      { link: 'https://example.com/a', title: 'A duplicate', pubDate: '2024-02-01' },
      { title: 'No Link', pubDate: '2024-03-01' },
      { title: 'No Link', pubDate: '2024-03-01' },
    ];

    const result = mergeAndSortArticles(rss, []);
    assert.equal(result.length, 2);
    assert.equal(result[0].title, 'No Link');
  });

  it('handles invalid or missing pubDate without breaking sort order', () => {
    const rss = [
      { guid: 'invalid', title: 'Invalid Date', pubDate: 'not-a-date' },
      { guid: 'valid', title: 'Valid Date', pubDate: '2024-05-01' },
      { guid: 'missing', title: 'Missing Date' },
    ];

    const result = mergeAndSortArticles(rss, []);
    assert.equal(result[0].guid, 'valid');
    assert.equal(result.length, 3);
  });
});

describe('normalizeRssItem', () => {
  it('normalizes an RSS item and forces isLocal to false', () => {
    const normalized = normalizeRssItem({
      title: 'Hello',
      link: 'https://example.com/hello',
      pubDate: '2025-01-01',
      isLocal: true,
    });

    assert.equal(normalized.isLocal, false);
    assert.equal(normalized.guid, 'https://example.com/hello');
    assert.deepEqual(normalized.categories, []);
  });

  it('returns null for invalid or empty items', () => {
    assert.equal(normalizeRssItem(null), null);
    assert.equal(normalizeRssItem({}), null);
  });
});

describe('feedCache storage helpers', () => {
  it('writes and reads a valid cache entry', () => {
    const storage = createMemoryStorage();
    const items = [{ guid: 'p1', title: 'Post 1', pubDate: '2025-01-01' }];
    const now = 1_700_000_000_000;

    assert.equal(writeFeedCache(items, now, storage), true);
    assert.deepEqual(readFeedCache(storage), { items, fetchedAt: now });
  });

  it('recovers gracefully from corrupted JSON or invalid schema', () => {
    const corrupt = createMemoryStorage({ [SUBSTACK_CACHE_KEY]: '{not json' });
    assert.equal(readFeedCache(corrupt), null);

    const wrongShape = createMemoryStorage({
      [SUBSTACK_CACHE_KEY]: JSON.stringify({ items: 'nope', fetchedAt: 123 }),
    });
    assert.equal(readFeedCache(wrongShape), null);

    const badTimestamp = createMemoryStorage({
      [SUBSTACK_CACHE_KEY]: JSON.stringify({ items: [], fetchedAt: 'yesterday' }),
    });
    assert.equal(readFeedCache(badTimestamp), null);
  });

  it('handles throwing or unavailable storage gracefully', () => {
    const throwingStorage = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };

    assert.equal(readFeedCache(throwingStorage), null);
    assert.equal(writeFeedCache([], Date.now(), throwingStorage), false);
    assert.equal(readFeedCache(null), null);
    assert.equal(writeFeedCache([], Date.now(), null), false);
  });

  it('evaluates cache staleness against TTL boundary', () => {
    const now = 1_700_000_000_000;
    assert.equal(isCacheStale(null, now), true);
    assert.equal(
      isCacheStale({ items: [], fetchedAt: now - SUBSTACK_CACHE_TTL_MS + 1 }, now),
      false
    );
    assert.equal(
      isCacheStale({ items: [], fetchedAt: now - SUBSTACK_CACHE_TTL_MS }, now),
      true
    );
    assert.equal(
      isCacheStale({ items: [], fetchedAt: now - SUBSTACK_CACHE_TTL_MS - 1 }, now),
      true
    );
  });
});
