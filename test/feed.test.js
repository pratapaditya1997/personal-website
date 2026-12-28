import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mergePosts,
  normalizeItem,
  reconcileFeed,
  toIsoDate,
  validPosts,
} from '../src/utils/feed.js';

const post = (id, day, extra) => ({
  guid: id,
  link: `https://example.com/p/${id}`,
  pubDate: `2026-01-${day}T00:00:00.000Z`,
  title: id,
  ...extra,
});
const ids = (posts) => posts.map((p) => p.guid);

test('mergePosts sorts newest first across sources', () => {
  const local = { guid: 'local', link: '/blog/local', pubDate: '2026-01-02' };
  const merged = mergePosts([post('a', '01'), post('c', '03')], [local]);
  assert.deepEqual(ids(merged), ['c', 'local', 'a']);
});

test('mergePosts dedupes by guid or link, first copy winning', () => {
  const merged = mergePosts(
    [post('a', '01', { title: 'new' })],
    [
      post('a', '01', { title: 'old' }),
      post('other-guid', '01', { link: 'https://example.com/p/a/?utm=x' }),
    ]
  );
  assert.equal(merged.length, 1);
  assert.equal(merged[0].title, 'new');
});

test('reconcileFeed keeps older and newer posts, drops unpublished ones', () => {
  const previous = [
    post('older', '01'),
    post('first', '02'),
    post('removed', '03'),
    post('last', '04'),
    post('unseen-by-proxy', '05'),
  ];
  const fresh = [post('first', '02'), post('last', '04')];
  const result = reconcileFeed(
    previous,
    fresh,
    Date.parse('2026-01-05T12:00Z')
  );
  assert.deepEqual(ids(result), ['unseen-by-proxy', 'last', 'first', 'older']);

  // Once proxy lag can no longer explain it, the newer post was deleted.
  const later = reconcileFeed(previous, fresh, Date.parse('2026-01-07'));
  assert.deepEqual(ids(later), ['last', 'first', 'older']);
});

test('toIsoDate treats zone-less rss2json timestamps as UTC', () => {
  assert.equal(toIsoDate('2026-01-02 16:21:08'), '2026-01-02T16:21:08.000Z');
  assert.equal(toIsoDate('not a date'), null);
  assert.equal(toIsoDate(undefined), null);
});

test('normalizeItem decodes text and drops the post body', () => {
  const item = normalizeItem({
    title: 'Tom &amp; Jerry&#8217;s',
    link: 'https://example.com/p/x',
    pubDate: '2026-01-02 00:00:00',
    description: '<p>Hi &lt;there&gt;</p>',
    content: `<p>${'word '.repeat(450)}</p>`,
  });
  assert.equal(item.title, 'Tom & Jerry’s');
  assert.equal(item.description, 'Hi <there>');
  assert.equal(item.readingMinutes, 3);
  assert.equal(item.guid, item.link);
  assert.equal('content' in item, false);
});

test('normalizeItem rejects unusable items and unsafe links', () => {
  const base = { title: 't', pubDate: '2026-01-01' };
  assert.equal(normalizeItem({ ...base, link: 'javascript:alert(1)' }), null);
  assert.equal(normalizeItem({ ...base }), null);
  assert.equal(normalizeItem(null), null);
});

test('normalizeItem keeps <...> in rss2json titles, decoding once', () => {
  const titleOf = (title) =>
    normalizeItem({
      title,
      link: 'https://example.com/p/x',
      pubDate: '2026-01-02 00:00:00',
    }).title;
  assert.equal(titleOf('Using <dialog> in React'), 'Using <dialog> in React');
  assert.equal(titleOf('Using &lt;dialog&gt;'), 'Using <dialog>');
  assert.equal(titleOf('&amp;lt;'), '&lt;');
  assert.equal(titleOf('  Two\n   words '), 'Two words');
});

test('validPosts rejects empty titles, guids and bad reading times', () => {
  const good = post('a', '01', { readingMinutes: 3 });
  assert.deepEqual(validPosts([good, post('b', '02')]).length, 2);
  const bad = [
    { title: '' },
    { title: '   ' },
    { guid: '' },
    ...[0, -1, NaN, Infinity, '3', null, {}].map((readingMinutes) => ({
      readingMinutes,
    })),
  ];
  for (const override of bad) {
    assert.deepEqual(validPosts([{ ...good, ...override }]), []);
  }
});
