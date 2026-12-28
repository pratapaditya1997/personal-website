import { describe, it, expect } from 'vitest';
import {
  parsePubDate,
  sortPostsByDate,
  getPostKey,
  mergePosts,
  normalizeSubstackItem,
  toSnapshotItem,
} from '../src/utils/feed.js';

describe('parsePubDate', () => {
  it('parses RFC-822 dates', () => {
    expect(parsePubDate('Fri, 02 Jan 2026 16:21:08 GMT')).toBe(
      Date.parse('2026-01-02T16:21:08.000Z')
    );
  });

  it('parses ISO dates', () => {
    expect(parsePubDate('2024-01-15')).toBe(
      Date.parse('2024-01-15T00:00:00.000Z')
    );
  });

  it('returns NaN for invalid/missing dates', () => {
    expect(Number.isNaN(parsePubDate('not-a-date'))).toBe(true);
    expect(Number.isNaN(parsePubDate(''))).toBe(true);
    expect(Number.isNaN(parsePubDate(undefined))).toBe(true);
  });
});

describe('sortPostsByDate', () => {
  it('sorts newest first', () => {
    const posts = [
      { title: 'old', pubDate: '2020-01-01' },
      { title: 'new', pubDate: '2024-01-01' },
      { title: 'mid', pubDate: '2022-01-01' },
    ];

    expect(sortPostsByDate(posts).map((p) => p.title)).toEqual([
      'new',
      'mid',
      'old',
    ]);
  });

  it('pushes posts without a valid date to the end', () => {
    const posts = [
      { title: 'unknown', pubDate: 'nope' },
      { title: 'known', pubDate: '2024-01-01' },
      { title: 'missing' },
    ];

    expect(sortPostsByDate(posts).map((p) => p.title)).toEqual([
      'known',
      'unknown',
      'missing',
    ]);
  });

  it('does not mutate the input array', () => {
    const posts = [
      { title: 'a', pubDate: '2024-01-01' },
      { title: 'b', pubDate: '2020-01-01' },
    ];
    sortPostsByDate(posts);
    expect(posts.map((p) => p.title)).toEqual(['a', 'b']);
  });
});

describe('getPostKey', () => {
  it('prefers guid', () => {
    expect(getPostKey({ guid: 'ABC', link: '/x', title: 'T' })).toBe(
      'guid:abc'
    );
  });

  it('falls back to normalized link', () => {
    expect(getPostKey({ link: '/Blog/Post/' })).toBe('link:/blog/post');
  });

  it('falls back to title', () => {
    expect(getPostKey({ title: '  Hello World ' })).toBe('title:hello world');
  });
});

describe('mergePosts', () => {
  it('merges local and remote posts', () => {
    const local = [{ title: 'local', guid: 'l1', pubDate: '2023-01-01' }];
    const remote = [{ title: 'remote', guid: 'r1', pubDate: '2024-01-01' }];

    expect(mergePosts({ local, remote })).toHaveLength(2);
  });

  it('deduplicates by guid and keeps the local copy first', () => {
    const local = [
      {
        title: 'Local win',
        guid: 'dup',
        pubDate: '2024-01-01',
        content: 'full',
      },
    ];
    const remote = [
      { title: 'Remote copy', guid: 'dup', pubDate: '2024-01-01' },
    ];

    const merged = mergePosts({ local, remote });
    expect(merged).toHaveLength(1);
    expect(merged[0].title).toBe('Local win');
    expect(merged[0].content).toBe('full');
  });

  it('deduplicates by link fallback', () => {
    const local = [{ title: 'A', link: '/blog/post', pubDate: '2024-01-01' }];
    const remote = [{ title: 'B', link: '/blog/post/', pubDate: '2024-01-01' }];

    expect(mergePosts({ local, remote })).toHaveLength(1);
  });

  it('sorts merged posts descending by pubDate', () => {
    const local = [{ title: 'old', guid: 'l1', pubDate: '2020-01-01' }];
    const remote = [
      { title: 'newest', guid: 'r1', pubDate: '2024-01-01' },
      { title: 'mid', guid: 'r2', pubDate: '2022-01-01' },
    ];

    expect(mergePosts({ local, remote }).map((p) => p.title)).toEqual([
      'newest',
      'mid',
      'old',
    ]);
  });
});

describe('normalizeSubstackItem', () => {
  it('normalizes and trims rss2json items', () => {
    const normalized = normalizeSubstackItem({
      title: '  Hello  ',
      link: 'https://example.com/p/hello',
      guid: 'g1',
      pubDate: '2024-01-01 10:00:00',
      description: '<p>hi</p>',
      content: '<p>full</p>',
    });

    expect(normalized).toEqual({
      title: 'Hello',
      link: 'https://example.com/p/hello',
      guid: 'g1',
      pubDate: '2024-01-01 10:00:00',
      description: '<p>hi</p>',
      content: '<p>full</p>',
      isLocal: false,
    });
  });

  it('falls back to link as guid when guid is missing', () => {
    const normalized = normalizeSubstackItem({
      title: 'Hello',
      link: 'https://example.com/p/hello',
    });

    expect(normalized.guid).toBe('https://example.com/p/hello');
  });
});

describe('toSnapshotItem', () => {
  it('drops the bulky content field', () => {
    const snapshot = toSnapshotItem({
      title: 'Hello',
      link: 'https://example.com/p/hello',
      guid: 'g1',
      pubDate: '2024-01-01',
      description: 'desc',
      content: '<p>big content</p>',
      isLocal: false,
    });

    expect(snapshot).not.toHaveProperty('content');
    expect(snapshot.title).toBe('Hello');
  });
});
