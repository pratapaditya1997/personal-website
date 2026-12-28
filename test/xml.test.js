import { describe, it, expect } from 'vitest';
import {
  escapeXml,
  toRfc822Date,
  buildSitemapUrls,
  buildSitemapXml,
  buildRssXml,
} from '../src/utils/xml.js';

describe('escapeXml', () => {
  it('escapes all five XML special characters', () => {
    expect(escapeXml(`a&b<c>d"e'f`)).toBe('a&amp;b&lt;c&gt;d&quot;e&apos;f');
  });

  it('handles undefined/null/numbers', () => {
    expect(escapeXml(undefined)).toBe('');
    expect(escapeXml(null)).toBe('');
    expect(escapeXml(42)).toBe('42');
  });
});

describe('toRfc822Date', () => {
  it('formats valid dates as RFC-822', () => {
    expect(toRfc822Date('2024-01-02T00:00:00.000Z')).toBe(
      'Tue, 02 Jan 2024 00:00:00 GMT'
    );
  });

  it('returns null for invalid dates', () => {
    expect(toRfc822Date('nope')).toBeNull();
    expect(toRfc822Date(undefined)).toBeNull();
  });
});

describe('buildSitemapUrls', () => {
  it('covers static routes and local post links with the origin', () => {
    const urls = buildSitemapUrls({
      origin: 'https://pratapaditya.com',
      routes: ['/', '/about', '/favorites', '/now'],
      posts: [{ link: '/blog/legacy-post' }],
    });

    expect(urls).toEqual([
      'https://pratapaditya.com/',
      'https://pratapaditya.com/about',
      'https://pratapaditya.com/blog/legacy-post',
      'https://pratapaditya.com/favorites',
      'https://pratapaditya.com/now',
    ]);
  });

  it('deduplicates repeated urls', () => {
    const urls = buildSitemapUrls({
      origin: 'https://pratapaditya.com',
      routes: ['/', '/'],
      posts: [],
    });

    expect(urls).toEqual(['https://pratapaditya.com/']);
  });
});

describe('buildSitemapXml', () => {
  it('produces a valid, escaped urlset document', () => {
    const xml = buildSitemapXml(['https://pratapaditya.com/a&b']);
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'
    );
    expect(xml).toContain('<loc>https://pratapaditya.com/a&amp;b</loc>');
  });
});

describe('buildRssXml', () => {
  const posts = [
    {
      title: 'A & B',
      description: 'has <angle> & "quotes"',
      link: 'https://pratapaditya.com/blog/a-b',
      guid: 'a-b',
      pubDate: '2026-01-02T16:21:08.000Z',
    },
    {
      title: 'No Date',
      description: 'falls back to lastBuildDate',
      link: 'https://pratapaditya.com/blog/no-date',
      guid: 'no-date',
      pubDate: 'not-a-date',
    },
  ];

  const xml = buildRssXml({
    posts,
    title: 'Aditya Pratap Singh',
    link: 'https://pratapaditya.com',
    description: 'Essays',
  });

  it('emits the RSS document header and channel', () => {
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<rss version="2.0">');
    expect(xml).toContain('<title>Aditya Pratap Singh</title>');
    expect(xml).toContain('<link>https://pratapaditya.com</link>');
  });

  it('escapes XML special characters in item fields', () => {
    expect(xml).toContain('<title>A &amp; B</title>');
    expect(xml).toContain('has &lt;angle&gt; &amp; &quot;quotes&quot;');
  });

  it('emits RFC-822 pubDate values and falls back safely', () => {
    expect(xml).toContain('<pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>');
    // Invalid dates fall back to a valid RFC-822 date, never empty.
    expect(xml.match(/<pubDate>[^<]+<\/pubDate>/g)).toHaveLength(2);
  });

  it('resolves root-relative links to canonical absolute URLs', () => {
    const localFeed = buildRssXml({
      posts: [
        {
          title: 'Local',
          link: '/blog/legacy-post',
          guid: 'legacy-post',
          pubDate: '2024-01-15',
        },
      ],
      title: 'Feed',
      link: 'https://pratapaditya.com',
      description: 'Feed',
    });

    expect(localFeed).toContain(
      '<link>https://pratapaditya.com/blog/legacy-post</link>'
    );
    expect(localFeed).toContain(
      '<guid>https://pratapaditya.com/blog/legacy-post</guid>'
    );
  });
});
