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
        type="button"
        onClick={() =>
          window.history.length > 1 ? navigate(-1) : navigate('/')
        }
        className="group mb-8 flex cursor-pointer items-center gap-2 text-slate-600 transition-colors hover:text-green-700 dark:text-slate-400 dark:hover:text-green-400"
      >
        <ArrowLeft
          size={20}
          className="transition-transform group-hover:-translate-x-1"
        />
        <span>Back</span>
      </button>

      <article>
        {/* Header */}
        <header className="mb-10 border-b border-slate-200 pb-10 dark:border-slate-800">
          <div className="mb-6 flex items-center gap-6 font-mono text-sm text-slate-600 dark:text-slate-400">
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

          <h1 className="mb-6 text-3xl leading-tight font-bold text-slate-900 md:text-5xl dark:text-slate-100">
            {article.title}
          </h1>
        </header>

        {/* Markdown Content */}
        <div className="prose prose-lg dark:prose-invert prose-headings:font-bold prose-headings:text-slate-900 dark:prose-headings:text-slate-100 prose-p:leading-relaxed prose-p:text-slate-700 dark:prose-p:text-slate-400 prose-a:text-green-700 prose-a:no-underline hover:prose-a:underline dark:prose-a:text-green-400 prose-strong:text-slate-900 dark:prose-strong:text-slate-200 prose-code:rounded prose-code:bg-slate-200/70 prose-code:px-1 prose-code:text-green-800 prose-code:before:content-none prose-code:after:content-none dark:prose-code:bg-slate-800/50 dark:prose-code:text-green-300 prose-pre:border prose-pre:border-slate-200 prose-pre:bg-slate-100 prose-pre:text-slate-900 dark:prose-pre:border-slate-700 dark:prose-pre:bg-slate-800 dark:prose-pre:text-slate-100 prose-blockquote:border-l-green-700 prose-blockquote:text-slate-600 prose-blockquote:italic dark:prose-blockquote:border-l-green-400 dark:prose-blockquote:text-slate-400 prose-li:text-slate-700 dark:prose-li:text-slate-400 prose-img:rounded-lg max-w-none">
          <Markdown>{article.content}</Markdown>
        </div>
      </article>
    </div>
  );
};

export default BlogPost;
