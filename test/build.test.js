import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import { getSnapshot, parseSubstackXml } from '../build/substack.js';
import { buildRss, buildSitemap, escapeXml } from '../build/xml.js';

const nasty = `A & B <c> "d" 'e'`;
const parse = (xml) => {
  assert.equal(XMLValidator.validate(xml), true);
  return new XMLParser({ htmlEntities: true }).parse(xml);
};

test('escapeXml escapes markup and strips illegal characters', () => {
  assert.equal(
    escapeXml(`${nasty}\u0000\u000B`),
    'A &amp; B &lt;c&gt; &quot;d&quot; &apos;e&apos;'
  );
});

test('buildSitemap lists static routes and local posts', () => {
  const xml = buildSitemap([{ slug: 'hello', pubDate: '2024-01-15' }]);
  assert.deepEqual(
    parse(xml).urlset.url.map((u) => u.loc),
    ['/', '/about', '/favorites', '/now', '/blog/hello'].map(
      (path) => `https://pratapaditya.com${path}`
    )
  );
  assert.match(xml, /<lastmod>2024-01-15<\/lastmod>/);
});

test('buildRss combines sources with escaping and RFC-822 dates', () => {
  const xml = buildRss(
    [{ slug: 'local', title: nasty, pubDate: '2024-01-15' }],
    [
      {
        title: 'Remote',
        link: 'https://example.com/p/r?a=1&b=2',
        pubDate: '2026-01-02T16:21:08.000Z',
      },
    ]
  );
  const [remote, local] = parse(xml).rss.channel.item;
  assert.equal(remote.link, 'https://example.com/p/r?a=1&b=2');
  assert.equal(remote.pubDate, 'Fri, 02 Jan 2026 16:21:08 GMT');
  assert.equal(local.title, nasty);
  assert.equal(local.link, 'https://pratapaditya.com/blog/local');
  assert.equal(local.pubDate, 'Mon, 15 Jan 2024 00:00:00 GMT');
});

const feedXml = `<rss xmlns:content="x"><channel><item>
  <title><![CDATA[Tom & Jerry]]></title>
  <link>https://example.com/p/a</link>
  <guid>https://example.com/p/a</guid>
  <pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>
  <content:encoded><![CDATA[<p>${'word '.repeat(250)}</p>]]></content:encoded>
</item></channel></rss>`;

test('parseSubstackXml reads a single-item feed', () => {
  const [item] = parseSubstackXml(feedXml);
  assert.equal(item.title, 'Tom & Jerry');
  assert.equal(item.pubDate, '2026-01-02T16:21:08.000Z');
  assert.equal(item.readingMinutes, 2);
});

test('getSnapshot returns the fallback with a warning when offline', async () => {
  const fallback = { fetchedAt: 1, items: [] };
  const warnings = [];
  const result = await getSnapshot({
    fallback,
    warn: (message) => warnings.push(message),
    fetchImpl: async () => {
      throw new Error('ENOTFOUND');
    },
  });
  assert.equal(result, fallback);
  assert.match(warnings[0], /Could not fetch/);
});

test('getSnapshot tries rss2json when Substack rejects the request', async () => {
  const result = await getSnapshot({
    fallback: { fetchedAt: 0, items: [] },
    fetchImpl: async (url) =>
      url.includes('rss2json')
        ? {
            ok: true,
            json: async () => ({
              items: [
                {
                  title: 't',
                  link: 'https://example.com/p/t',
                  pubDate: '2026-01-01 00:00:00',
                },
              ],
            }),
          }
        : { ok: false, status: 403 },
  });
  assert.equal(result.items.length, 1);
});
