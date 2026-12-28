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
        className="group mb-8 flex items-center gap-2 text-muted transition-colors hover:text-accent"
      >
        <ArrowLeft
          size={20}
          className="transition-transform group-hover:-translate-x-1"
        />
        <span>Back</span>
      </button>

      <article>
        {/* Header */}
        <header className="mb-10 border-b border-line pb-10">
          <div className="mb-6 flex items-center gap-6 font-mono text-sm text-muted">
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

          <h1 className="mb-6 text-3xl leading-tight font-bold text-heading md:text-5xl">
            {article.title}
          </h1>
        </header>

        {/* Markdown Content */}
        <div className="prose prose-lg max-w-none dark:prose-invert prose-headings:font-bold prose-headings:text-heading prose-p:leading-relaxed prose-p:text-muted prose-a:text-accent prose-a:no-underline hover:prose-a:underline prose-blockquote:border-l-accent prose-blockquote:text-muted prose-blockquote:italic prose-strong:text-content prose-code:rounded prose-code:bg-surface/50 prose-code:px-1 prose-code:text-accent-strong prose-code:before:content-none prose-code:after:content-none prose-pre:border prose-pre:border-line prose-pre:bg-surface prose-pre:text-content prose-li:text-muted prose-img:rounded-lg [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:text-inherit">
          <Markdown>{article.content}</Markdown>
        </div>
      </article>
    </div>
  );
};

export default BlogPost;
