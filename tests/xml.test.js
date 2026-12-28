import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  escapeXml,
  decodeXmlEntities,
  parseRssItems,
  generateSitemapXml,
  generateRssXml,
} from '../scripts/xml.js';

describe('escapeXml & decodeXmlEntities', () => {
  it('escapes all five XML special characters', () => {
    assert.equal(
      escapeXml(`AT&T <"quoted"> 'single'`),
      'AT&amp;T &lt;&quot;quoted&quot;&gt; &apos;single&apos;'
    );
  });

  it('handles null and undefined values safely', () => {
    assert.equal(escapeXml(null), '');
    assert.equal(escapeXml(undefined), '');
  });

  it('decodes named, decimal, and hex entities', () => {
    assert.equal(
      decodeXmlEntities('A &amp; B &#39;C&#39; &#x2014; &quot;D&quot;'),
      `A & B 'C' — "D"`
    );
  });
});

describe('parseRssItems', () => {
  it('parses Substack-style RSS 2.0 items with CDATA and categories', () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>Test Feed</title>
    <item>
      <title><![CDATA[Systems & Philosophy]]></title>
      <link>https://pratapaditya1997.substack.com/p/systems</link>
      <guid isPermaLink="false">sub-post-1</guid>
      <pubDate>Mon, 10 Mar 2025 12:00:00 GMT</pubDate>
      <description><![CDATA[<p>Short <b>summary</b> here.</p>]]></description>
      <content:encoded><![CDATA[<p>Full body text for reading time.</p>]]></content:encoded>
      <category>Engineering</category>
      <category>Philosophy</category>
    </item>
    <item>
      <title>Entity &amp; Fallback GUID</title>
      <link>https://pratapaditya1997.substack.com/p/fallback</link>
      <pubDate>Tue, 11 Mar 2025 12:00:00 GMT</pubDate>
      <description>Plain description.</description>
    </item>
  </channel>
</rss>`;

    const items = parseRssItems(sampleXml);
    assert.equal(items.length, 2);

    assert.equal(items[0].title, 'Systems & Philosophy');
    assert.equal(items[0].guid, 'sub-post-1');
    assert.equal(items[0].description, 'Short summary here.');
    assert.equal(items[0].readingTimeMinutes, 1);
    assert.equal('content' in items[0], false);
    assert.deepEqual(items[0].categories, ['Engineering', 'Philosophy']);
    assert.equal(items[0].isLocal, false);

    assert.equal(items[1].title, 'Entity & Fallback GUID');
    assert.equal(
      items[1].guid,
      'https://pratapaditya1997.substack.com/p/fallback'
    );
    assert.equal(items[1].readingTimeMinutes, 1);
  });

  it('returns an empty array for empty or non-RSS input', () => {
    assert.deepEqual(parseRssItems(''), []);
    assert.deepEqual(parseRssItems(null), []);
    assert.deepEqual(parseRssItems('<html>Not RSS</html>'), []);
  });
});

describe('generateSitemapXml', () => {
  it('generates valid sitemap XML with canonical origin, static routes, and local posts', () => {
    const xml = generateSitemapXml({
      origin: 'https://pratapaditya.com',
      staticRoutes: ['/', '/about', '/favorites', '/now'],
      localArticles: [
        {
          guid: 'legacy-post',
          link: '/blog/legacy-post',
          pubDate: '2024-01-15',
        },
        {
          guid: 'special&slug',
          link: '/blog/special&slug',
          pubDate: '2025-02-01',
        },
      ],
    });

    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/about</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/favorites</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/now</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/blog/legacy-post</loc>'));
    assert.ok(xml.includes('<lastmod>2024-01-15</lastmod>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/blog/special&amp;slug</loc>'));
  });
});

describe('generateRssXml', () => {
  it('combines local and Substack articles with escaped XML, canonical links, and RFC-822 dates', () => {
    const xml = generateRssXml({
      origin: 'https://pratapaditya.com',
      articles: [
        {
          guid: 'legacy-post',
          title: `Local <"Post"> & 'Notes'`,
          description: '<p>A & B</p>',
          link: '/blog/legacy-post',
          pubDate: '2024-01-15',
          isLocal: true,
        },
        {
          guid: 'sub-1',
          title: 'Substack Essay',
          description: 'Essay summary & details',
          link: 'https://pratapaditya1997.substack.com/p/essay?a=1&b=2',
          pubDate: '2025-03-10T12:00:00Z',
          categories: ['Systems'],
          isLocal: false,
        },
      ],
    });

    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'));
    assert.ok(xml.includes('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">'));
    assert.ok(
      xml.includes(
        '<atom:link href="https://pratapaditya.com/rss.xml" rel="self" type="application/rss+xml" />'
      )
    );
    assert.ok(
      xml.includes('<title>Local &lt;&quot;Post&quot;&gt; &amp; &apos;Notes&apos;</title>')
    );
    assert.ok(xml.includes('<link>https://pratapaditya.com/blog/legacy-post</link>'));
    assert.ok(
      xml.includes(
        '<link>https://pratapaditya1997.substack.com/p/essay?a=1&amp;b=2</link>'
      )
    );
    assert.ok(xml.includes('<pubDate>Mon, 15 Jan 2024 00:00:00 GMT</pubDate>'));
    assert.ok(xml.includes('<pubDate>Mon, 10 Mar 2025 12:00:00 GMT</pubDate>'));
    assert.ok(xml.includes('<category>Systems</category>'));
    assert.ok(xml.indexOf('Substack Essay') < xml.indexOf('Local &lt;'));
  });
});
