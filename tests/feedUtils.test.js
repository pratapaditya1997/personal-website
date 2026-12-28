import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  escapeXml,
  generateRssXml,
  generateSitemapXml,
  parseRssXml,
} from '../scripts/feedUtils.js';

describe('escapeXml', () => {
  it('escapes all five XML special characters', () => {
    assert.equal(
      escapeXml(`Tom & Jerry <"friends"> 'forever'`),
      'Tom &amp; Jerry &lt;&quot;friends&quot;&gt; &apos;forever&apos;',
    );
  });

  it('handles null and undefined safely', () => {
    assert.equal(escapeXml(null), '');
    assert.equal(escapeXml(undefined), '');
  });
});

describe('parseRssXml', () => {
  it('parses Substack-style RSS items with CDATA and strips HTML for lightweight content', () => {
    const sampleXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <item>
      <title><![CDATA[On Cultivating High Agency]]></title>
      <description><![CDATA[<p>From a Software Engineer&apos;s Lens</p>]]></description>
      <link>https://pratapaditya1997.substack.com/p/on-cultivating-high-agency</link>
      <guid isPermaLink="false">https://pratapaditya1997.substack.com/p/on-cultivating-high-agency</guid>
      <pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>
      <content:encoded><![CDATA[<p>Hello <strong>world</strong> &amp; friends.</p>]]></content:encoded>
    </item>
  </channel>
</rss>`;

    const items = parseRssXml(sampleXml);
    assert.equal(items.length, 1);
    assert.equal(items[0].title, 'On Cultivating High Agency');
    assert.equal(items[0].description, "From a Software Engineer's Lens");
    assert.equal(
      items[0].link,
      'https://pratapaditya1997.substack.com/p/on-cultivating-high-agency',
    );
    assert.equal(items[0].pubDate, 'Fri, 02 Jan 2026 16:21:08 GMT');
    assert.equal(items[0].content, 'Hello world & friends.');
    assert.equal(items[0].isLocal, false);
  });
});

describe('generateSitemapXml', () => {
  it('generates valid sitemap.xml with canonical origin, static routes, and local posts', () => {
    const xml = generateSitemapXml({
      localArticles: [
        {
          guid: 'legacy-post',
          link: '/blog/legacy-post',
          pubDate: '2024-01-15',
        },
      ],
    });

    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.ok(xml.includes('<loc>https://pratapaditya.com/</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/about</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/favorites</loc>'));
    assert.ok(xml.includes('<loc>https://pratapaditya.com/now</loc>'));
    assert.ok(
      xml.includes('<loc>https://pratapaditya.com/blog/legacy-post</loc>'),
    );
    assert.ok(xml.includes('<lastmod>2024-01-15</lastmod>'));
  });
});

describe('generateRssXml', () => {
  it('generates valid rss.xml with escaped XML, RFC-822 dates, and canonical links', () => {
    const xml = generateRssXml({
      articles: [
        {
          title: 'Systems & "Philosophy" <1>',
          description: "A post about 'tradeoffs' & scale",
          link: '/blog/systems-philosophy',
          guid: 'systems-philosophy',
          pubDate: '2024-01-15',
          isLocal: true,
        },
        {
          title: 'Substack Essay',
          description: 'External essay',
          link: 'https://pratapaditya1997.substack.com/p/substack-essay',
          guid: 'https://pratapaditya1997.substack.com/p/substack-essay',
          pubDate: 'Fri, 02 Jan 2026 16:21:08 GMT',
          isLocal: false,
        },
      ],
    });

    assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
    assert.ok(
      xml.includes(
        '<atom:link href="https://pratapaditya.com/rss.xml" rel="self" type="application/rss+xml" />',
      ),
    );
    assert.ok(
      xml.includes(
        '<title>Systems &amp; &quot;Philosophy&quot; &lt;1&gt;</title>',
      ),
    );
    assert.ok(
      xml.includes(
        '<description>A post about &apos;tradeoffs&apos; &amp; scale</description>',
      ),
    );
    assert.ok(
      xml.includes(
        '<link>https://pratapaditya.com/blog/systems-philosophy</link>',
      ),
    );
    assert.ok(
      xml.includes('<pubDate>Mon, 15 Jan 2024 00:00:00 GMT</pubDate>'),
    );
    assert.ok(
      xml.includes('<pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>'),
    );
    // Substack Essay (2026) should appear before local post (2024)
    assert.ok(
      xml.indexOf('Substack Essay') < xml.indexOf('Systems &amp;'),
    );
  });
});
