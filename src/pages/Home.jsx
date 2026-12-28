import React, { useEffect, useMemo, useState } from 'react';
import snapshot from 'virtual:substack-snapshot';
import PostCard from '../components/PostCard';
import SEO from '../components/SEO';
import { getLocalArticles } from '../utils/articleLoader';
import { combinePosts, feedCache, revalidateFeed } from '../utils/feed';
import { postKey } from '../utils/posts';
import { Loader2 } from 'lucide-react';

export default function Home() {
  const [cache, setCache] = useState(() => feedCache.read());
  const [refreshing, setRefreshing] = useState(true);
  const posts = useMemo(
    () => combinePosts({ cache, snapshot, localPosts: getLocalArticles() }),
    [cache]
  );
  // Only block on the network when there is nothing at all to show.
  const loading = refreshing && posts.length === 0;

  useEffect(() => {
    let active = true;
    revalidateFeed({ cache: feedCache, snapshot }).then((entry) => {
      if (!active) return;
      if (entry) setCache(entry);
      setRefreshing(false);
    });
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
          {posts.map((post) => (
            <PostCard key={postKey(post)} article={post} />
          ))}
        </div>
      </section>
    </div>
  );
}
