import React, { useEffect, useState } from 'react';
import PostCard from '../components/PostCard';
import SEO from '../components/SEO';
import { getLocalArticles } from '../utils/articleLoader';
import { mergeArticles } from '../utils/articles';
import {
  isCacheStale,
  readFeedCache,
  writeFeedCache,
} from '../utils/feedCache';
import {
  fetchSubstackPosts,
  normalizeSubstackItem,
} from '../utils/substackFeed';
import snapshotPosts from 'virtual:substack-snapshot';
import { Loader2 } from 'lucide-react';

const normalizeSubstackPosts = (posts) =>
  (Array.isArray(posts) ? posts : [])
    .filter((post) => post && typeof post === 'object')
    .map(normalizeSubstackItem);

const getInitialPosts = () => {
  const localArticles = getLocalArticles();
  const cached = readFeedCache();
  const cachedItems =
    cached && cached.items.length > 0 ? cached.items : snapshotPosts;
  return mergeArticles(normalizeSubstackPosts(cachedItems), localArticles);
};

export default function Home() {
  const [posts, setPosts] = useState(getInitialPosts);
  const [loading, setLoading] = useState(() => posts.length === 0);

  useEffect(() => {
    const localArticles = getLocalArticles();
    const cached = readFeedCache();
    const hasCachedItems =
      cached && Array.isArray(cached.items) && cached.items.length > 0;

    // Fresh cache: render immediately and skip the background request.
    if (hasCachedItems && !isCacheStale(cached)) {
      return undefined;
    }

    let cancelled = false;

    const refreshFeed = async () => {
      try {
        const fetchedPosts = normalizeSubstackPosts(await fetchSubstackPosts());
        if (cancelled) return;

        if (fetchedPosts.length > 0) {
          writeFeedCache(fetchedPosts);
          const nextPosts = mergeArticles(fetchedPosts, localArticles);
          setPosts((previousPosts) =>
            JSON.stringify(previousPosts) === JSON.stringify(nextPosts)
              ? previousPosts
              : nextPosts
          );
        }
      } catch (error) {
        // Keep whatever snapshot/cached posts are already rendered.
        if (!cancelled) {
          console.error('Error refreshing Substack feed:', error);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    refreshFeed();

    return () => {
      cancelled = true;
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
