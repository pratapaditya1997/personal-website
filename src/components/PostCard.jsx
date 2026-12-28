import React from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Clock } from 'lucide-react';
import { calculateReadingTime } from '../utils/readingTime';

const PostCard = ({ article }) => {
  const { title, pubDate, link, description, content, isLocal } = article;

  const formattedDate = new Date(pubDate).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const minutes = calculateReadingTime(content || '');
  const readingTime = `${minutes} min read`;

  const cleanDescription = (() => {
    if (!description) return '';
    const stripped = description.replace(/<[^>]+>/g, '');
    return stripped.length > 160
      ? stripped.substring(0, 160) + '...'
      : stripped;
  })();

  // Shared CSS Classes
  const cardClasses =
    'group flex h-full cursor-pointer flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-xs transition-all duration-300 hover:border-green-600/40 hover:shadow-lg hover:shadow-green-900/5 hover:ring-1 hover:ring-green-600 dark:border-transparent dark:bg-slate-800 dark:shadow-none dark:hover:border-transparent dark:hover:bg-slate-800/80 dark:hover:shadow-green-900/20 dark:hover:ring-green-400';

  // The Inner Content
  const cardContent = (
    <>
      <div className="flex-1">
        <h3 className="mb-3 text-xl leading-tight font-bold text-slate-900 transition-colors group-hover:text-green-700 dark:text-slate-100 dark:group-hover:text-green-400">
          {title}
        </h3>

        <p className="mb-6 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
          {cleanDescription}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-slate-200 pt-4 font-mono text-xs text-slate-600 dark:border-slate-700 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <Calendar size={12} />
          <span>{formattedDate}</span>
        </div>

        <div className="flex items-center gap-2">
          <Clock size={12} />
          <span>{readingTime}</span>
        </div>
      </div>
    </>
  );

  // 6. Return correct Link type
  if (isLocal) {
    return (
      <Link to={link} className={cardClasses}>
        {cardContent}
      </Link>
    );
  }

  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className={cardClasses}
    >
      {cardContent}
    </a>
  );
};

export default PostCard;
