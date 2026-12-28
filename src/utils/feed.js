// Pure helpers for merging, deduplicating and normalizing feed posts.
// Shared by the client (runtime) and the build plugin (Node), so this module
// must stay free of browser- and Node-specific APIs.

export function parsePubDate(value) {
  if (value == null || value === '') return NaN;
  if (value instanceof Date) return value.getTime();
  const time = Date.parse(String(value).trim());
  return Number.isNaN(time) ? NaN : time;
}

export function sortPostsByDate(posts = []) {
  return [...posts].sort((a, b) => {
    const aTime = parsePubDate(a && a.pubDate);
    const bTime = parsePubDate(b && b.pubDate);

    if (Number.isNaN(aTime) && Number.isNaN(bTime)) return 0;
    if (Number.isNaN(aTime)) return 1; // Posts without a parsable date go last.
    if (Number.isNaN(bTime)) return -1;
    return bTime - aTime;
  });
}

function normalizeKey(value) {
  return String(value == null ? '' : value)
    .trim()
    .toLowerCase();
}

// A stable identifier used to deduplicate posts. Prefer an explicit guid,
// fall back to the canonical link, and finally to the title. Trailing slashes
// and casing are normalized so the same essay is not shown twice.
export function getPostKey(post = {}) {
  const guid = normalizeKey(post.guid);
  if (guid) return `guid:${guid}`;

  const link = normalizeKey(post.link).replace(/\/+$/, '');
  if (link) return `link:${link}`;

  return `title:${normalizeKey(post.title)}`;
}

// Merge local markdown articles with remote (Substack) posts. Local articles
// win on collision so their full renderable content is preserved. The result
// is deduplicated and sorted newest-first by pubDate.
export function mergePosts({ local = [], remote = [] } = {}) {
  const seen = new Set();
  const merged = [];

  for (const post of [...local, ...remote]) {
    if (!post) continue;
    const key = getPostKey(post);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(post);
  }

  return sortPostsByDate(merged);
}

// Normalize an rss2json-style Substack item into the shape the UI renders.
export function normalizeSubstackItem(item = {}) {
  return {
    title: String(item.title == null ? '' : item.title).trim(),
    link: String(item.link == null ? '' : item.link).trim(),
    guid: String(item.guid == null ? (item.link ?? '') : item.guid).trim(),
    pubDate: item.pubDate == null ? '' : item.pubDate,
    description: String(
      item.description == null ? '' : item.description
    ).trim(),
    content: String(item.content == null ? '' : item.content).trim(),
    isLocal: false,
  };
}

// Build-time snapshot entries are intentionally lightweight: drop the bulky
// full-content field so the bundled fallback stays small.
export function toSnapshotItem(post = {}) {
  return {
    title: post.title == null ? '' : post.title,
    link: post.link == null ? '' : post.link,
    guid: post.guid == null ? (post.link ?? '') : post.guid,
    pubDate: post.pubDate == null ? '' : post.pubDate,
    description: post.description == null ? '' : post.description,
    isLocal: false,
  };
}
