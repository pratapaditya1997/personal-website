import { useEffect, useMemo, useState } from 'react';
import PostCard from '../components/PostCard';
import SEO from '../components/SEO';
import { getLocalArticles } from '../utils/articleLoader';
import { mergePosts, normalizeSubstackItem } from '../utils/feed';
import { readSubstackCache, writeSubstackCache } from '../utils/substackCache';
import substackSnapshot from 'virtual:substack-snapshot';
import { Loader2 } from 'lucide-react';

const RSS_URL = `https://api.rss2json.com/v1/api.json?rss_url=https://pratapaditya1997.substack.com/feed`;

// Local markdown articles never change at runtime, so load them once.
const localArticles = getLocalArticles();

export default function Home() {
  // Initial render uses the freshest available source: a present localStorage
  // cache, otherwise the bundled build-time snapshot. No blocking spinner.
  const [substackPosts, setSubstackPosts] = useState(() => {
    const cache = readSubstackCache();
    return cache && cache.posts.length > 0 ? cache.posts : substackSnapshot;
  });
  const [refreshing, setRefreshing] = useState(false);

  const posts = useMemo(
    () => mergePosts({ local: localArticles, remote: substackPosts }),
    [substackPosts]
  );

  useEffect(() => {
    let active = true;
    const cache = readSubstackCache();

    // Only revalidate when the cache is missing, empty, or past its TTL.
    if (cache && !cache.isStale && cache.posts.length > 0) return;

    setRefreshing(true);

    (async () => {
      try {
        const response = await fetch(RSS_URL);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        if (!data || !Array.isArray(data.items)) {
          throw new Error('Unexpected feed payload');
        }

        const freshPosts = data.items.map(normalizeSubstackItem);
        if (!active) return;

        setSubstackPosts(freshPosts);
        writeSubstackCache(freshPosts);
      } catch (error) {
        // Never wipe already-rendered snapshot/cached posts on failure.
        console.error('Error refreshing Substack feed:', error);
      } finally {
        if (active) setRefreshing(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="mx-auto max-w-5xl pt-4 pb-20">
      <SEO
        title="Home"
        description="Personal website of Aditya Pratap Singh, a Senior Software Engineer at Google. Writing about distributed systems and philosophy."
      />
      {/* Header Section */}
      <header className="mb-12">
        <h1 className="mb-4 text-4xl font-bold tracking-tight text-heading">
          Aditya Pratap Singh
        </h1>
        <p className="max-w-3xl text-xl leading-relaxed text-muted">
          Senior Software Engineer. I write about distributed systems,
          engineering leadership, and philosophy. Welcome to my digital garden.
        </p>
      </header>

      {/* Posts Section */}
      <section>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-semibold text-accent">
            Latest Essays
            {refreshing && (
              <Loader2
                className="animate-spin"
                size={16}
                aria-label="Refreshing essays"
              />
            )}
          </h2>
          <span className="rounded border border-line-strong px-2 py-1 font-mono text-xs text-muted">
            {posts.length} posts
          </span>
        </div>

        {/* GRID LAYOUT */}
        <div className="grid gap-6 md:grid-cols-2">
          {posts.map((post, index) => (
            // We use 'index' as fallback key because RSS guids might collide
            // with local slugs in rare edge cases.
            <PostCard key={post.guid || index} article={post} />
          ))}
        </div>
      </section>
    </div>
  );
}
