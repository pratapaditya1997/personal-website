// Pure feed helpers shared by the browser and the build scripts. Keep this free
// of DOM, Node and Vite-specific APIs; relative imports need the `.js` suffix.
import { calculateReadingTime } from './readingTime.js';

export const SUBSTACK_FEED_URL = 'https://pratapaditya1997.substack.com/feed';
export const RSS2JSON_URL = `https://api.rss2json.com/v1/api.json?rss_url=${SUBSTACK_FEED_URL}`;

const MAX_DESCRIPTION_LENGTH = 300;
const PROXY_LAG_MS = 24 * 60 * 60 * 1000;

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export const decodeEntities = (text) =>
  text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    if (entity[0] !== '#') {
      return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
    }
    const isHex = entity[1].toLowerCase() === 'x';
    const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
    return code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });

const toPlainText = (html) =>
  typeof html === 'string'
    ? decodeEntities(html.replace(/<[^>]+>/g, '')).trim()
    : '';

// Titles are plain text, so "<dialog>" or "x < y > z" is content, not markup:
// never strip tags. `decoded` means a parser has already resolved entities.
const toTitle = (value, decoded) => {
  if (typeof value !== 'string') return '';
  const text = decoded ? value : decodeEntities(value);
  return text.replace(/\s+/g, ' ').trim();
};

// Returns an ISO string, or null when the value is not a usable date.
export const toIsoDate = (value) => {
  let input = value;
  // rss2json emits UTC timestamps without a zone ("2026-01-02 16:21:08").
  if (
    typeof input === 'string' &&
    /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(input)
  ) {
    input = `${input.replace(' ', 'T')}Z`;
  }
  const date = new Date(input ?? NaN);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
};

const isWebUrl = (value) =>
  typeof value === 'string' && /^https?:\/\//i.test(value);

// Reduces a raw Substack item (from XML or rss2json) to the fields the site
// renders. The full post body is dropped to keep the bundle and cache small.
export const normalizeItem = (item, { titleIsDecoded = false } = {}) => {
  const title = toTitle(item?.title, titleIsDecoded);
  const pubDate = toIsoDate(item?.pubDate);
  if (!title || !pubDate || !isWebUrl(item.link)) return null;

  return {
    title,
    link: item.link,
    guid: typeof item.guid === 'string' && item.guid ? item.guid : item.link,
    pubDate,
    description: toPlainText(item.description).slice(0, MAX_DESCRIPTION_LENGTH),
    readingMinutes:
      item.readingMinutes ?? calculateReadingTime(item.content || ''),
    isLocal: false,
  };
};

// Validates posts that were already normalized (cache, committed snapshot)
// without transforming their text a second time.
export const validPosts = (posts) =>
  Array.isArray(posts)
    ? posts.filter(
        (post) =>
          typeof post?.title === 'string' &&
          post.title.trim().length > 0 &&
          typeof post.guid === 'string' &&
          post.guid.length > 0 &&
          (post.readingMinutes === undefined ||
            (Number.isFinite(post.readingMinutes) &&
              post.readingMinutes > 0)) &&
          isWebUrl(post.link) &&
          toIsoDate(post.pubDate)
      )
    : [];

export const normalizeItems = (items, options) =>
  Array.isArray(items)
    ? items.map((item) => normalizeItem(item, options)).filter(Boolean)
    : [];

const linkKey = (link) => link?.split(/[?#]/)[0].replace(/\/+$/, '');

const timeOf = (post) => new Date(post.pubDate).getTime() || 0;

export const sortByDate = (posts) =>
  [...posts].sort((a, b) => timeOf(b) - timeOf(a));

// Merges post lists, newest first. Posts sharing a guid or link are the same
// post; the copy from the earliest list wins.
export const mergePosts = (...lists) => {
  const seen = new Set();
  const merged = [];
  for (const post of lists.flat()) {
    const keys = [
      post.guid && `guid:${post.guid}`,
      post.link && `link:${linkKey(post.link)}`,
    ].filter(Boolean);
    if (!keys.some((key) => seen.has(key))) merged.push(post);
    keys.forEach((key) => seen.add(key));
  }
  return sortByDate(merged);
};

// Applies a newer feed fetch on top of older posts. A feed only lists the
// latest N posts, so older ones are kept. A post missing from *inside* the
// fetched date range was unpublished and is dropped. Recent posts newer than
// anything fetched are kept, since feed proxies can lag behind; the time limit
// stops a deleted latest post from surviving forever.
export const reconcileFeed = (previous, fresh, now = Date.now()) => {
  if (fresh.length === 0) return sortByDate(previous);
  const times = fresh.map(timeOf);
  const oldest = Math.min(...times);
  const newest = Math.max(...times);
  const retained = previous.filter((post) => {
    const time = timeOf(post);
    return time <= oldest || (time >= newest && now - time < PROXY_LAG_MS);
  });
  return mergePosts(fresh, retained);
};
