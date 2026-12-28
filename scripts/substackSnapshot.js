import { parseSubstackFeed } from './feedXml.js';

export const DEFAULT_SUBSTACK_FEED_URL =
  'https://pratapaditya1997.substack.com/feed';
export const DEFAULT_FETCH_TIMEOUT_MS = 10_000;

export const fetchSubstackSnapshot = async ({
  feedUrl = process.env.SUBSTACK_FEED_URL || DEFAULT_SUBSTACK_FEED_URL,
  timeoutMs = Number(process.env.SUBSTACK_FETCH_TIMEOUT_MS) ||
    DEFAULT_FETCH_TIMEOUT_MS,
  fetchImpl = globalThis.fetch,
} = {}) => {
  if (typeof fetchImpl !== 'function') {
    throw new Error('fetch is not available in this Node.js runtime');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetchImpl(feedUrl, {
      signal: controller.signal,
      headers: {
        'user-agent': 'pratapaditya.com-build/1.0',
      },
    });

    if (!response.ok) {
      throw new Error(
        `HTTP ${response.status} ${response.statusText || ''}`.trim()
      );
    }

    const xml = await response.text();
    const posts = parseSubstackFeed(xml);
    if (posts.length === 0) {
      throw new Error('Substack feed contained no items');
    }

    return posts;
  } finally {
    clearTimeout(timeout);
  }
};
