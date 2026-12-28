import React, { useEffect, useState } from 'react';
import substackSnapshot from 'virtual:substack-snapshot';
import PostCard from '../components/PostCard';
import SEO from '../components/SEO';
import { getLocalArticles } from '../utils/articleLoader';
import {
  areArticlesEqual,
  getInitialRemoteArticles,
  getSafeLocalStorage,
  mergeAndSortArticles,
  writeFeedCache,
} from '../utils/feedCache';
import { Loader2 } from 'lucide-react';

const RSS_URL = `https://api.rss2json.com/v1/api.json?rss_url=https://pratapaditya1997.substack.com/feed`;

export default function Home() {
  const [initialState] = useState(() => {
    const localArticles = getLocalArticles();
    const storage = getSafeLocalStorage();
    const initialRemote = getInitialRemoteArticles({
      storage,
      snapshot: substackSnapshot,
    });
    const mergedPosts = mergeAndSortArticles(
      initialRemote.items,
      localArticles,
    );
    return {
      mergedPosts,
      localArticles,
      shouldRevalidate: initialRemote.shouldRevalidate,
    };
  });

  const [posts, setPosts] = useState(initialState.mergedPosts);
  const [loading, setLoading] = useState(
    initialState.mergedPosts.length === 0 && initialState.shouldRevalidate,
  );

  useEffect(() => {
    if (!initialState.shouldRevalidate) {
      return undefined;
    }

    const controller = new AbortController();
    let cancelled = false;

    const revalidate = async () => {
      try {
        const response = await fetch(RSS_URL, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const data = await response.json();

        if (!cancelled && Array.isArray(data?.items) && data.items.length > 0) {
          const rssArticles = data.items.map((item) => ({
            ...item,
            isLocal: false,
          }));

          writeFeedCache(getSafeLocalStorage(), rssArticles);

          const nextPosts = mergeAndSortArticles(
            rssArticles,
            initialState.localArticles,
          );

          setPosts((prevPosts) =>
            areArticlesEqual(prevPosts, nextPosts) ? prevPosts : nextPosts,
          );
        }
      } catch (rssError) {
        if (rssError?.name !== 'AbortError') {
          console.warn('Background Substack revalidation failed:', rssError);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    revalidate();

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [initialState]);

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
          </h2>
          {!loading && (
            <span className="rounded border border-line-strong px-2 py-1 font-mono text-xs text-muted">
              {posts.length} posts
            </span>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center py-20 text-accent">
            <Loader2 className="animate-spin" size={32} />
          </div>
        )}

        {/* GRID LAYOUT */}
        <div className="grid gap-6 md:grid-cols-2">
          {posts.map((post, index) => (
            // We use 'index' as fallback key because RSS guids might collide with local slugs in rare edge cases
            <PostCard key={post.guid || index} article={post} />
          ))}
        </div>
      </section>
    </div>
  );
}
