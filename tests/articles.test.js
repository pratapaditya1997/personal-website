import test from 'node:test';
import assert from 'node:assert/strict';
import { dedupeArticles, mergeArticles } from '../src/utils/articles.js';

test('mergeArticles merges local and Substack posts and sorts newest first', () => {
  const local = [
    {
      title: 'Local older',
      pubDate: '2024-01-15',
      link: '/blog/local-older',
      guid: 'local-older',
      isLocal: true,
    },
    {
      title: 'Local newer',
      pubDate: '2024-03-01T10:00:00.000Z',
      link: '/blog/local-newer',
      guid: 'local-newer',
      isLocal: true,
    },
  ];
  const substack = [
    {
      title: 'Substack middle',
      pubDate: '2024-02-10T12:00:00.000Z',
      link: 'https://pratapaditya1997.substack.com/p/middle',
      guid: 'substack-middle',
      isLocal: false,
    },
  ];

  const merged = mergeArticles(substack, local);

  assert.deepEqual(
    merged.map((post) => post.title),
    ['Local newer', 'Substack middle', 'Local older']
  );
});

test('mergeArticles deduplicates by guid and normalized link', () => {
  const local = [
    {
      title: 'Original local',
      pubDate: '2024-01-15',
      link: '/blog/shared/',
      guid: 'shared',
      isLocal: true,
    },
  ];
  const substack = [
    {
      title: 'Duplicate guid',
      pubDate: '2024-02-01',
      link: 'https://example.com/other',
      guid: 'shared',
      isLocal: false,
    },
    {
      title: 'Duplicate link with query and trailing slash',
      pubDate: '2024-03-01',
      link: 'https://example.com/blog/shared/?utm_source=test#top',
      guid: 'different-guid',
      isLocal: false,
    },
    {
      title: 'Duplicate link with query',
      pubDate: '2024-03-02',
      link: 'https://example.com/blog/shared?ref=newsletter',
      guid: 'another-guid',
      isLocal: false,
    },
    {
      title: 'Unique post',
      pubDate: '2024-04-01',
      link: 'https://example.com/blog/unique',
      guid: 'unique-guid',
      isLocal: false,
    },
  ];

  const merged = mergeArticles(substack, local);

  assert.equal(merged.length, 3);
  assert.deepEqual(
    merged.map((post) => post.title),
    [
      'Unique post',
      'Duplicate link with query and trailing slash',
      'Original local',
    ]
  );
});

test('dedupeArticles ignores invalid entries and treats invalid dates safely', () => {
  const articles = [
    null,
    { title: 'No date', pubDate: 'not-a-date', guid: 'a' },
    { title: 'Duplicate', pubDate: '2024-01-01', guid: 'a' },
  ];

  const result = dedupeArticles(articles);
  assert.equal(result.length, 1);
  assert.equal(result[0].title, 'No date');
});
