import { useEffect, useState } from 'react';
import snapshot from 'virtual:substack-snapshot';
import { loadInitialFeed, revalidateFeed } from './feedCache.js';

export function useSubstackFeed() {
  const [initial] = useState(() => loadInitialFeed(snapshot));
  const [posts, setPosts] = useState(initial.items);
  const [isRefreshing, setIsRefreshing] = useState(initial.stale);

  useEffect(() => {
    if (!initial.stale) return;
    const controller = new AbortController();

    revalidateFeed(initial.items, { signal: controller.signal })
      .then((items) => {
        if (!controller.signal.aborted) setPosts(items);
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error('Error fetching Substack feed:', error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsRefreshing(false);
      });

    return () => controller.abort();
  }, [initial]);

  return { posts, isRefreshing };
}
