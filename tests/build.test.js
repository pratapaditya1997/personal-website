import { test } from 'node:test';
import assert from 'node:assert/strict';
import { XMLParser, XMLValidator } from 'fast-xml-parser';
import {
  buildRss,
  buildSitemap,
  escapeXml,
  readLocalArticles,
} from '../plugins/siteXml.js';
import { loadSnapshot, parseSubstackXml } from '../plugins/substackSnapshot.js';

const feedXml = `<?xml version="1.0"?><rss><channel><item>
  <title><![CDATA[Tom & "Jerry" <3]]></title>
  <link>https://a.example/p/one</link>
  <pubDate>Fri, 02 Jan 2026 16:21:08 GMT</pubDate>
  <description><![CDATA[Sub &amp; title]]></description>
</item></channel></rss>`;

test('escapeXml escapes all five characters and drops control characters', () => {
  assert.equal(escapeXml(`&<>"'\u0001`), '&amp;&lt;&gt;&quot;&apos;');
});

test('parseSubstackXml handles CDATA and single items', () => {
  const [post] = parseSubstackXml(feedXml);
  assert.equal(post.title, 'Tom & "Jerry" <3');
  assert.equal(post.description, 'Sub & title');
});

test('sitemap lists static routes and every local article', async () => {
  const xml = buildSitemap(await readLocalArticles());
  assert.equal(XMLValidator.validate(xml), true);
  for (const path of [
    '/',
    '/about',
    '/favorites',
    '/now',
    '/blog/legacy-post',
  ]) {
    assert.ok(xml.includes(`<loc>https://pratapaditya.com${path}</loc>`), path);
  }
});

test('rss is valid, escaped, sorted and uses RFC-822 dates', () => {
  const xml = buildRss([
    { title: 'Old', link: '/blog/old', pubDate: '2024-01-15' },
    ...parseSubstackXml(feedXml),
  ]);
  assert.equal(XMLValidator.validate(xml), true);
  assert.ok(xml.includes('Tom &amp; &quot;Jerry&quot; &lt;3'));
  const { item } = new XMLParser().parse(xml).rss.channel;
  assert.equal(item[0].pubDate, 'Fri, 02 Jan 2026 16:21:08 GMT');
  assert.equal(item[1].link, 'https://pratapaditya.com/blog/old');
  assert.equal(item[1].pubDate, 'Mon, 15 Jan 2024 00:00:00 GMT');
});

const offline = async () => {
  throw new TypeError('fetch failed');
};
const silent = () => {};

test('loadSnapshot uses the feed when reachable', async () => {
  const { posts, fetchedAt } = await loadSnapshot({
    fetchImpl: async () => ({ ok: true, text: async () => feedXml }),
  });
  assert.equal(posts.length, 1);
  assert.ok(fetchedAt > 0);
});

test('loadSnapshot falls back to the committed file, then to empty', async () => {
  const committed = await loadSnapshot({ fetchImpl: offline, warn: silent });
  assert.ok(committed.posts.length > 0);

  const challenge = await loadSnapshot({
    fetchImpl: async () => ({
      ok: true,
      text: async () => '<html>blocked</html>',
      json: async () => ({ status: 'error' }),
    }),
    fallbackFile: new URL('./missing.json', import.meta.url),
    warn: silent,
  });
  assert.deepEqual(challenge, { fetchedAt: 0, posts: [] });
});
