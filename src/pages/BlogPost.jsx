import React, { useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Markdown from 'react-markdown';
import { ArrowLeft, Calendar, Clock } from 'lucide-react';
import { getArticleBySlug } from '../utils/articleLoader';
import { calculateReadingTime } from '../utils/readingTime';
import SEO from '../components/SEO';

const BlogPost = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const article = getArticleBySlug(slug);

  // Redirect if not found
  useEffect(() => {
    if (!article) navigate('/');
  }, [article, navigate]);

  if (!article) return null;

  const readTime = calculateReadingTime(article.content);

  return (
    <div className="mx-auto max-w-3xl px-4 pt-4 pb-20">
      <SEO
        title={article.title}
        description={article.description}
        url={`https://pratapaditya.com/blog/${slug}`}
      />

      <button
        onClick={() =>
          window.history.length > 1 ? navigate(-1) : navigate('/')
        }
        className="group text-text-muted hover:text-accent-hover mb-8 flex items-center gap-2 transition-colors"
      >
        <ArrowLeft
          size={20}
          className="transition-transform group-hover:-translate-x-1"
        />
        <span>Back</span>
      </button>

      <article>
        {/* Header */}
        <header className="border-border mb-10 border-b pb-10">
          <div className="text-text-muted mb-6 flex items-center gap-6 font-mono text-sm">
            <span className="flex items-center gap-2">
              <Calendar size={14} />
              {new Date(article.pubDate).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
            </span>
            <span className="flex items-center gap-2">
              <Clock size={14} />
              {readTime} min read
            </span>
          </div>

          <h1 className="text-text-strong mb-6 text-3xl leading-tight font-bold md:text-5xl">
            {article.title}
          </h1>
        </header>

        {/* Markdown Content */}
        <div className="prose prose-lg prose-headings:font-bold prose-p:leading-relaxed prose-a:no-underline hover:prose-a:underline prose-code:rounded prose-code:bg-code-bg prose-code:px-1 prose-code:before:content-none prose-code:after:content-none prose-blockquote:italic prose-img:rounded-lg max-w-none">
          <Markdown>{article.content}</Markdown>
        </div>
      </article>
    </div>
  );
};

export default BlogPost;
