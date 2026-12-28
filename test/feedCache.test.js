import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CACHE_KEY,
  CACHE_TTL_MS,
  isStale,
  loadInitialFeed,
  readCache,
  revalidateFeed,
  writeCache,
} from '../src/utils/feedCache.js';
import { normalizeItem } from '../src/utils/feed.js';

const post = (id, day) =>
  normalizeItem({
    title: id,
    link: `https://example.com/p/${id}`,
    pubDate: `2026-01-${day}T00:00:00Z`,
  });
const ids = (posts) => posts.map((p) => p.title);

const memoryStorage = (initial) => {
  const data = new Map(initial && [[CACHE_KEY, initial]]);
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  };
};

const fail = () => {
  throw new Error('SecurityError');
};
const brokenStorage = { getItem: fail, setItem: fail, removeItem: fail };

const respond =
  (body, ok = true) =>
  async () => ({
    ok,
    status: ok ? 200 : 429,
    json: async () => body,
  });

test('writeCache and readCache round-trip', () => {
  const storage = memoryStorage();
  const saved = { ...post('a', '01'), description: 'Use <dialog> &amp; more' };
  writeCache([saved], 1000, storage);
  assert.deepEqual(readCache(storage), { fetchedAt: 1000, items: [saved] });
});

test('cache expires after the TTL', () => {
  const cache = { fetchedAt: 1000 };
  assert.equal(isStale(cache, 1000 + CACHE_TTL_MS - 1), false);
  assert.equal(isStale(cache, 1000 + CACHE_TTL_MS), true);
  assert.equal(isStale(cache, 0), true, 'timestamp from the future');
  assert.equal(isStale(null), true);
});

test('corrupted cache is discarded', () => {
  for (const raw of ['{oops', 'null', '{"items":5}', '{"fetchedAt":1}']) {
    const storage = memoryStorage(raw);
    assert.equal(readCache(storage), null, raw);
    assert.equal(storage.data.size, 0, raw);
  }
});

test('storage errors are swallowed', () => {
  for (const storage of [brokenStorage, undefined]) {
    assert.equal(readCache(storage), null);
    assert.doesNotThrow(() => writeCache([post('a', '01')], 1, storage));
  }
});

test('loadInitialFeed falls back to the snapshot', () => {
  const snapshot = { fetchedAt: 1, items: [post('snap', '01')] };
  const result = loadInitialFeed(snapshot, { storage: brokenStorage });
  assert.deepEqual(ids(result.items), ['snap']);
  assert.equal(result.stale, true);
});

test('loadInitialFeed prefers whichever source is fresher', () => {
  const titled = (title) => ({ ...post('a', '01'), title });
  const storage = memoryStorage();
  writeCache([titled('cached')], 2000, storage);

  const older = { fetchedAt: 1000, items: [titled('snapshot')] };
  const fresh = loadInitialFeed(older, { storage, now: 2001 });
  assert.deepEqual(ids(fresh.items), ['cached']);
  assert.equal(fresh.stale, false);

  const newer = { fetchedAt: 3000, items: [titled('snapshot')] };
  const redeployed = loadInitialFeed(newer, { storage, now: 3001 });
  assert.deepEqual(ids(redeployed.items), ['snapshot']);
});

test('loadInitialFeed reconciles using the injected clock', () => {
  // Fixed dates: these pass only if `now` reaches reconcileFeed.
  const now = Date.parse('2026-01-05T12:00:00Z');
  const older = [post('a', '02'), post('b', '04')];
  const withRecent = [...older, post('recent', '05')];

  for (const [snapshotAt, cacheAt, snapshotItems, cacheItems] of [
    [1000, 2000, withRecent, older], // cache is fresher
    [2000, 1000, older, withRecent], // snapshot is fresher
  ]) {
    const storage = memoryStorage();
    writeCache(cacheItems, cacheAt, storage);
    const snapshot = { fetchedAt: snapshotAt, items: snapshotItems };
    const { items } = loadInitialFeed(snapshot, { storage, now });
    assert.deepEqual(ids(items), ['recent', 'b', 'a']);
  }
});

test('revalidateFeed merges new posts and persists them', async () => {
  const storage = memoryStorage();
  const items = await revalidateFeed([post('old', '01')], {
    storage,
    fetchImpl: respond({ status: 'ok', items: [post('new', '02')] }),
  });
  assert.deepEqual(ids(items), ['new', 'old']);
  assert.deepEqual(ids(readCache(storage).items), ['new', 'old']);
});

test('revalidateFeed still returns posts when storage is full', async () => {
  const items = await revalidateFeed([], {
    storage: brokenStorage,
    fetchImpl: respond({ status: 'ok', items: [post('new', '02')] }),
  });
  assert.deepEqual(ids(items), ['new']);
});

test('failed revalidation rejects and leaves the cache alone', async () => {
  const storage = memoryStorage();
  writeCache([post('a', '01')], 1000, storage);
  const before = storage.data.get(CACHE_KEY);
  const failures = [
    async () => fail(),
    respond({}, false),
    respond({ status: 'error' }),
    respond({ status: 'ok', items: [] }),
  ];
  for (const fetchImpl of failures) {
    await assert.rejects(revalidateFeed([], { storage, fetchImpl }));
  }
  assert.equal(storage.data.get(CACHE_KEY), before);
});
