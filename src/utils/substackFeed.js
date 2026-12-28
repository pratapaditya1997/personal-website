export const SUBSTACK_FEED_URL = 'https://pratapaditya1997.substack.com/feed';

export const RUNTIME_FEED_URL = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(
  SUBSTACK_FEED_URL
)}`;

export const normalizeSubstackItem = (item) => ({
  ...item,
  title: item?.title || '',
  description: item?.description || '',
  pubDate: item?.pubDate || '',
  link: item?.link || '',
  guid: item?.guid || item?.link || item?.title || '',
  content: item?.content || item?.description || '',
  categories: Array.isArray(item?.categories) ? item.categories : [],
  isLocal: false,
});

export const fetchSubstackPosts = async (fetchImpl = fetch) => {
  const response = await fetchImpl(RUNTIME_FEED_URL);
  if (!response.ok) {
    throw new Error(
      `Substack feed request failed with status ${response.status}`
    );
  }

  const data = await response.json();
  if (data?.status && data.status !== 'ok') {
    throw new Error(data.message || 'Substack feed request was not successful');
  }

  if (!Array.isArray(data?.items)) return [];
  return data.items.map(normalizeSubstackItem);
};
