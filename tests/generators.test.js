import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_ORIGIN,
  escapeXml,
  generateRssFeed,
  generateSitemap,
  parseSubstackFeed,
  toRfc822Date,
} from '../scripts/feedXml.js';

test('escapeXml escapes all XML-sensitive characters', () => {
  assert.equal(
    escapeXml(`Tom & Jerry <script> "quoted" 'single'`),
    'Tom &amp; Jerry &lt;script&gt; &quot;quoted&quot; &apos;single&apos;'
  );
});

test('toRfc822Date produces a valid RFC-822 date and falls back for invalid input', () => {
  const fallback = new Date('2024-06-01T00:00:00.000Z');
  assert.equal(
    toRfc822Date('2024-01-15T12:30:00.000Z', fallback),
    'Mon, 15 Jan 2024 12:30:00 GMT'
  );
  assert.equal(
    toRfc822Date('not-a-date', fallback),
    'Sat, 01 Jun 2024 00:00:00 GMT'
  );
});

test('parseSubstackFeed extracts RSS items including CDATA and entities', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
    <channel>
      <item>
        <title><![CDATA[Distributed &amp; Durable]]></title>
        <link>https://pratapaditya1997.substack.com/p/durable</link>
        <guid>https://pratapaditya1997.substack.com/p/durable</guid>
        <pubDate>Mon, 15 Jan 2024 12:30:00 GMT</pubDate>
        <description><![CDATA[<p>A &amp; B</p>]]></description>
        <content:encoded><![CDATA[<p>Full content</p>]]></content:encoded>
        <category>Systems</category>
        <category>Writing</category>
      </item>
    </channel>
  </rss>`;

  const posts = parseSubstackFeed(xml);

  assert.equal(posts.length, 1);
  assert.equal(posts[0].title, 'Distributed &amp; Durable');
  assert.equal(
    posts[0].link,
    'https://pratapaditya1997.substack.com/p/durable'
  );
  assert.equal(posts[0].pubDate, '2024-01-15T12:30:00.000Z');
  assert.equal(posts[0].description, '<p>A &amp; B</p>');
  assert.equal(posts[0].content, '<p>Full content</p>');
  assert.deepEqual(posts[0].categories, ['Systems', 'Writing']);
  assert.equal(posts[0].isLocal, false);
});

test('generateSitemap includes static routes and local markdown posts', () => {
  const sitemap = generateSitemap(
    [
      {
        title: 'A & B',
        pubDate: '2024-01-15',
        link: '/blog/a-and-b',
        guid: 'a-and-b',
        isLocal: true,
      },
      {
        title: 'Escaped link',
        pubDate: '2024-02-01',
        link: '/blog/a&b?x=1&y=2',
        guid: 'escaped-link',
        isLocal: true,
      },
    ],
    { origin: SITE_ORIGIN }
  );

  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  for (const route of ['/', '/about', '/favorites', '/now']) {
    assert.ok(
      sitemap.includes(`<loc>https://pratapaditya.com${route}</loc>`),
      `missing route ${route}`
    );
  }
  assert.ok(
    sitemap.includes('<loc>https://pratapaditya.com/blog/a-and-b</loc>')
  );
  assert.ok(sitemap.includes('<lastmod>2024-01-15</lastmod>'));
  assert.ok(
    sitemap.includes(
      '<loc>https://pratapaditya.com/blog/a&amp;b?x=1&amp;y=2</loc>'
    )
  );
});

test('generateRssFeed combines local and Substack posts with escaped XML and canonical links', () => {
  const now = new Date('2024-06-01T00:00:00.000Z');
  const rss = generateRssFeed({
    localArticles: [
      {
        title: 'Local <Post> & Notes',
        description: `It's "local"`,
        pubDate: '2024-01-15',
        link: '/blog/local-post',
        guid: 'local-post',
        isLocal: true,
      },
    ],
    substackArticles: [
      {
        title: 'Substack & Essay',
        description: '<p>Hello & welcome</p>',
        pubDate: '2024-02-20T08:00:00.000Z',
        link: 'https://pratapaditya1997.substack.com/p/essay',
        guid: 'https://pratapaditya1997.substack.com/p/essay',
        isLocal: false,
      },
    ],
    now,
  });

  assert.match(rss, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.ok(
    rss.includes(
      '<atom:link href="https://pratapaditya.com/rss.xml" rel="self" type="application/rss+xml" />'
    )
  );
  assert.ok(rss.includes('<title>Substack &amp; Essay</title>'));
  assert.ok(rss.includes('<title>Local &lt;Post&gt; &amp; Notes</title>'));
  assert.ok(
    rss.includes('<description>It&apos;s &quot;local&quot;</description>')
  );
  assert.ok(
    rss.includes(
      '<description>&lt;p&gt;Hello &amp; welcome&lt;/p&gt;</description>'
    )
  );
  assert.ok(
    rss.includes('<link>https://pratapaditya.com/blog/local-post</link>')
  );
  assert.ok(
    rss.includes('<link>https://pratapaditya1997.substack.com/p/essay</link>')
  );
  assert.ok(rss.includes('<pubDate>Tue, 20 Feb 2024 08:00:00 GMT</pubDate>'));
  assert.ok(rss.includes('<pubDate>Mon, 15 Jan 2024 00:00:00 GMT</pubDate>'));
  assert.ok(
    rss.indexOf('Substack &amp; Essay') <
      rss.indexOf('Local &lt;Post&gt; &amp; Notes')
  );
});
