import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CACHE_KEY,
  CACHE_TTL_MS,
  combinePosts,
  createFeedCache,
  isStale,
  revalidateFeed,
} from '../src/utils/feed.js';

const NOW = 1_800_000_000_000;
const post = (id, title = id) => ({
  title,
  link: `https://a/${id}`,
  pubDate: '2026-01-01T00:00:00.000Z',
});

function fakeStorage(initial) {
  const data = new Map(initial ? [[CACHE_KEY, initial]] : []);
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
  };
}

const okFetch = (items) => async () => ({
  ok: true,
  json: async () => ({ status: 'ok', items }),
});
const item = { title: 'New', link: 'https://a/new', pubDate: '2026-02-01' };
const staleSnapshot = { fetchedAt: 0, posts: [post('snap')] };

test('cache round-trips through storage', () => {
  const storage = fakeStorage();
  const entry = { fetchedAt: NOW, posts: [post('1')] };
  createFeedCache(() => storage).write(entry);
  assert.deepEqual(createFeedCache(() => storage).read(), entry);
});

test('TTL expiry, including timestamps from the future', () => {
  assert.equal(isStale(NOW - CACHE_TTL_MS + 1, NOW), false);
  assert.equal(isStale(NOW - CACHE_TTL_MS, NOW), true);
  assert.equal(isStale(NOW + 1, NOW), true);
});

test('corrupted or wrong-shaped cache is a miss and gets replaced', async () => {
  for (const raw of ['{oops', 'null', '{"posts":5}', '{"fetchedAt":1}']) {
    const storage = fakeStorage(raw);
    const cache = createFeedCache(() => storage);
    assert.equal(cache.read(), null, raw);
    await revalidateFeed({
      cache,
      snapshot: staleSnapshot,
      fetchImpl: okFetch([item]),
    });
    assert.equal(cache.read().posts[0].title, 'New');
  }
});

test('invalid cached posts are filtered out', () => {
  const raw = JSON.stringify({
    fetchedAt: NOW,
    posts: [post('1'), null, { title: 'x', link: 'javascript:alert(1)' }],
  });
  const storage = fakeStorage(raw);
  assert.equal(createFeedCache(() => storage).read().posts.length, 1);
});

test('blocked storage and quota errors fall back to memory', () => {
  const entry = { fetchedAt: NOW, posts: [post('1')] };
  const blocked = createFeedCache(() => {
    throw new Error('SecurityError');
  });
  assert.equal(blocked.read(), null);
  blocked.write(entry);
  assert.deepEqual(blocked.read(), entry);

  const full = fakeStorage();
  full.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  const cache = createFeedCache(() => full);
  cache.write(entry);
  assert.deepEqual(cache.read(), entry);
});

test('fresh data is not revalidated', async () => {
  const result = await revalidateFeed({
    cache: createFeedCache(() => fakeStorage()),
    snapshot: { fetchedAt: NOW, posts: [] },
    fetchImpl: () => assert.fail('should not fetch'),
    now: () => NOW,
  });
  assert.equal(result, null);
});

test('a fresh cache counts even if the build time looks future', async () => {
  const entry = { fetchedAt: NOW, posts: [post('1')] };
  const result = await revalidateFeed({
    cache: createFeedCache(() => fakeStorage(JSON.stringify(entry))),
    snapshot: { fetchedAt: NOW + 60_000, posts: [] },
    fetchImpl: () => assert.fail('should not fetch'),
    now: () => NOW,
  });
  assert.equal(result, null);
});

test('failed refreshes leave existing posts untouched', async (t) => {
  t.mock.method(console, 'warn', () => {});
  const entry = { fetchedAt: 1, posts: [post('kept')] };
  const failures = [
    async () => {
      throw new TypeError('offline');
    },
    async () => ({ ok: false, status: 429 }),
    okFetch([]),
  ];
  for (const fetchImpl of failures) {
    const cache = createFeedCache(() => fakeStorage(JSON.stringify(entry)));
    const result = await revalidateFeed({
      cache,
      snapshot: staleSnapshot,
      fetchImpl,
      now: () => NOW,
    });
    assert.equal(result, null);
    assert.deepEqual(cache.read(), entry);
  }
});

test('combinePosts prefers the newer source and keeps older posts', () => {
  const titles = (cacheAt, snapshotAt) =>
    combinePosts({
      cache: { fetchedAt: cacheAt, posts: [post('1', 'cached')] },
      snapshot: {
        fetchedAt: snapshotAt,
        posts: [post('1', 'built'), post('2', 'older')],
      },
      localPosts: [],
    }).map((p) => p.title);

  assert.deepEqual(titles(2, 1), ['cached', 'older']);
  assert.deepEqual(titles(1, 2), ['built', 'older']);
});
