import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import {
  getSnapshot,
  parseSubstackXml,
  readFallback,
} from '../build/substack.js';
import { readLocalArticles } from '../build/articles.js';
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

test('titles containing markup-like text survive XML parsing intact', () => {
  const titleOf = (xmlTitle) =>
    parseSubstackXml(`<rss><channel><item>
      <title>${xmlTitle}</title>
      <link>https://example.com/p/a</link>
      <pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>
    </item></channel></rss>`)[0].title;

  const escaped = titleOf('Using &lt;dialog&gt; in React');
  assert.equal(escaped, 'Using <dialog> in React');
  assert.equal(
    titleOf('Why O(n) &lt; O(n log n) and x &gt; y'),
    'Why O(n) < O(n log n) and x > y'
  );
  assert.equal(titleOf('<![CDATA[Using <dialog>]]>'), 'Using <dialog>');
  // Entities are decoded once only; CDATA content is literal.
  assert.equal(titleOf('Writing &amp;lt; in HTML'), 'Writing &lt; in HTML');
  assert.equal(titleOf('<![CDATA[The &amp; entity]]>'), 'The &amp; entity');

  const rss = buildRss(
    [],
    [{ title: escaped, link: 'https://example.com', pubDate: '2026-01-02' }]
  );
  assert.equal(parse(rss).rss.channel.item.title, escaped);
});

test('readFallback replaces a non-numeric fetchedAt with 0', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'fallback-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const path = join(dir, 'snapshot.json');
  for (const fetchedAt of ['"123"', '"soon"', '1e999', 'null', '{}']) {
    writeFileSync(path, `{"fetchedAt":${fetchedAt},"items":[]}`);
    assert.equal(readFallback(path).fetchedAt, 0, fetchedAt);
  }
  writeFileSync(path, '{"fetchedAt":123,"items":[]}');
  assert.equal(readFallback(path).fetchedAt, 123);
});

test('readLocalArticles sorts whatever order the filesystem returns', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'articles-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const files = ['c.md', 'a.md', 'notes.txt', 'b.md'];
  for (const file of files) writeFileSync(join(dir, file), 'Body');

  const articles = readLocalArticles(dir, { readdir: () => [...files] });
  assert.deepEqual(
    articles.map((article) => article.slug),
    ['a', 'b', 'c']
  );
});
