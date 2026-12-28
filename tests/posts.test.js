import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  decodeEntities,
  fromRss2Json,
  mergePosts,
  parseDate,
  toSubstackPost,
} from '../src/utils/posts.js';

const post = (link, pubDate, title = link) => ({ title, link, pubDate });

test('mergePosts sorts newest first across sources', () => {
  const merged = mergePosts(
    [post('https://a/1', '2024-01-01T00:00:00Z')],
    [post('/blog/b', '2026-01-01'), post('/blog/c', '2025-01-01')]
  );
  assert.deepEqual(
    merged.map((p) => p.link),
    ['/blog/b', '/blog/c', 'https://a/1']
  );
});

test('mergePosts dedupes by link and keeps the earliest list', () => {
  const merged = mergePosts(
    [post('https://a/1', '2024-01-01', 'fresh')],
    [post('https://a/1/?utm_source=x', '2024-01-01', 'old')]
  );
  assert.deepEqual(
    merged.map((p) => p.title),
    ['fresh']
  );
});

test('mergePosts puts undated posts last', () => {
  const merged = mergePosts([post('/x', 'nope'), post('/y', '2020-01-01')]);
  assert.equal(merged[0].link, '/y');
});

test('zoneless rss2json dates are read as UTC', () => {
  assert.equal(
    parseDate('2026-01-02 16:21:08'),
    Date.UTC(2026, 0, 2, 16, 21, 8)
  );
});

test('toSubstackPost slims, decodes and validates items', () => {
  const result = toSubstackPost({
    title: 'T',
    link: 'https://a/1',
    pubDate: 'Fri, 02 Jan 2026 16:21:08 GMT',
    description: '<p>read &amp; learn &#8217;</p>',
    content: 'word '.repeat(401),
  });
  assert.equal(result.description, 'read & learn \u2019');
  assert.equal(result.pubDate, '2026-01-02T16:21:08.000Z');
  assert.equal(result.readingMinutes, 3);
  assert.equal(decodeEntities('&constructor; &#x26;'), '&constructor; &');
  assert.ok(!('content' in result));
  assert.equal(
    toSubstackPost({ title: 'T', link: 'javascript:1', pubDate: '2026' }),
    null
  );
});

test('fromRss2Json rejects error payloads and decodes titles', () => {
  assert.deepEqual(fromRss2Json({ status: 'error' }), []);
  const [result] = fromRss2Json({
    status: 'ok',
    items: [
      { title: 'A &amp; B', link: 'https://a/1', pubDate: '2026-01-02' },
      null,
    ],
  });
  assert.equal(result.title, 'A & B');
});
