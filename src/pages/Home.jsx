import React, { useEffect, useState } from 'react';
import PostCard from '../components/PostCard';
import SEO from '../components/SEO';
import { getLocalArticles } from '../utils/articleLoader';
import { Loader2 } from 'lucide-react';

const RSS_URL = `https://api.rss2json.com/v1/api.json?rss_url=https://pratapaditya1997.substack.com/feed`;

export default function Home() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        let rssArticles = [];
        try {
          const response = await fetch(RSS_URL);
          const data = await response.json();
          if (data.items) {
            rssArticles = data.items.map((item) => ({
              ...item,
              isLocal: false,
            }));
          }
        } catch (rssError) {
          console.error('Error fetching Substack feed:', rssError);
        }

        const localArticles = getLocalArticles();

        const allArticles = [...rssArticles, ...localArticles].sort((a, b) => {
          return new Date(b.pubDate) - new Date(a.pubDate);
        });

        setPosts(allArticles);
      } catch (error) {
        console.error('Critical error loading articles:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  return (
    <div className="mx-auto max-w-5xl pt-4 pb-20">
      <SEO
        title="Home"
        description="Personal website of Aditya Pratap Singh, a Senior Software Engineer at Google. Writing about distributed systems and philosophy."
      />
      {/* Header Section */}
      <header className="mb-12">
        <h1 className="text-text-strong mb-4 text-4xl font-bold tracking-tight">
          Aditya Pratap Singh
        </h1>
        <p className="text-text-muted max-w-3xl text-xl leading-relaxed">
          Senior Software Engineer. I write about distributed systems,
          engineering leadership, and philosophy. Welcome to my digital garden.
        </p>
      </header>

      {/* Posts Section */}
      <section>
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-accent flex items-center gap-2 text-xl font-semibold">
            Latest Essays
          </h2>
          {!loading && (
            <span className="border-border-strong text-text-muted rounded border px-2 py-1 font-mono text-xs">
              {posts.length} posts
            </span>
          )}
        </div>

        {/* Loading State */}
        {loading && (
          <div className="text-accent flex justify-center py-20">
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
