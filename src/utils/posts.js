// Pure post helpers shared by the browser bundle, the Vite plugin and tests.
import { calculateReadingTime } from './readingTime.js';

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') {
      return Object.hasOwn(NAMED_ENTITIES, entity)
        ? NAMED_ENTITIES[entity]
        : match;
    }
    const hex = entity[1].toLowerCase() === 'x';
    const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

// Returns epoch milliseconds, or NaN if unparseable.
export function parseDate(value) {
  if (value instanceof Date) return value.getTime();
  if (typeof value !== 'string') return NaN;
  // rss2json sends UTC times as "YYYY-MM-DD HH:mm:ss" without a zone.
  const zoneless = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(value);
  return Date.parse(zoneless ? `${zoneless[1]}T${zoneless[2]}Z` : value);
}

const isHttpUrl = (value) =>
  typeof value === 'string' && /^https?:\/\//i.test(value);

// A cached or snapshot post that is safe to render and link to.
export const isValidPost = (post) =>
  typeof post?.title === 'string' &&
  post.title !== '' &&
  isHttpUrl(post.link) &&
  typeof post.pubDate === 'string';

/**
 * Turns a raw Substack item (parsed XML or rss2json) into the lightweight shape
 * that is bundled and cached. Full HTML content is dropped after measuring the
 * reading time. Returns null for unusable items.
 */
export function toSubstackPost({ title, link, pubDate, description, content }) {
  const time = parseDate(pubDate);
  const excerpt = decodeEntities(
    String(description ?? '').replace(/<[^>]+>/g, '')
  ).trim();
  const post = {
    title: String(title ?? '').trim(),
    link: String(link ?? '').trim(),
    pubDate: Number.isNaN(time) ? null : new Date(time).toISOString(),
    description: excerpt.slice(0, 300),
    readingMinutes: calculateReadingTime(String(content ?? '')),
    isLocal: false,
  };
  return isValidPost(post) ? post : null;
}

export function fromRss2Json(data) {
  if (data?.status !== 'ok' || !Array.isArray(data.items)) return [];
  return data.items
    .map((item) =>
      toSubstackPost({
        ...item,
        // rss2json leaves titles entity-encoded.
        title: decodeEntities(String(item?.title ?? '')),
      })
    )
    .filter(Boolean);
}

// Identity of a post, ignoring tracking parameters and trailing slashes.
export const postKey = (post) =>
  String(post.link || post.guid)
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');

/**
 * Merges post lists, newest first. When the same post appears more than once,
 * the copy from the earliest list wins, so pass the freshest source first.
 */
export function mergePosts(...lists) {
  const byKey = new Map();
  for (const post of lists.flat()) {
    const key = postKey(post);
    if (!byKey.has(key)) byKey.set(key, post);
  }
  const time = (post) => parseDate(post.pubDate) || 0;
  return [...byKey.values()].sort((a, b) => time(b) - time(a));
}
