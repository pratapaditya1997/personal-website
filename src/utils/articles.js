const toTimestamp = (value) => {
  const timestamp = new Date(value).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
};

const normalizeLinkForDedupe = (link) => {
  if (!link) return '';
  return String(link)
    .trim()
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '')
    .toLowerCase();
};

const normalizeValueForDedupe = (value) => {
  if (value === null || value === undefined) return '';
  return String(value).trim();
};

/**
 * Remove duplicate posts using both guid and normalized link. If the same
 * article appears more than once, the first occurrence wins.
 */
export const dedupeArticles = (articles = []) => {
  const seenGuids = new Set();
  const seenLinks = new Set();
  const result = [];

  for (const article of articles) {
    if (!article || typeof article !== 'object') continue;

    const guid = normalizeValueForDedupe(article.guid);
    const link = normalizeLinkForDedupe(article.link);

    if ((guid && seenGuids.has(guid)) || (link && seenLinks.has(link))) {
      continue;
    }

    if (guid) seenGuids.add(guid);
    if (link) seenLinks.add(link);
    result.push(article);
  }

  return result;
};

/**
 * Merge Substack and local posts, deduplicate them, and sort newest first.
 * Local posts are placed first so local metadata wins if a guid/link collides.
 */
export const mergeArticles = (substackArticles = [], localArticles = []) => {
  const combined = [
    ...(Array.isArray(localArticles) ? localArticles : []),
    ...(Array.isArray(substackArticles) ? substackArticles : []),
  ];

  return dedupeArticles(combined).sort((a, b) => {
    const dateDiff = toTimestamp(b.pubDate) - toTimestamp(a.pubDate);
    if (dateDiff !== 0) return dateDiff;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });
};
