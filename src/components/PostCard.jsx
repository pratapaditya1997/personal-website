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

  // Substack posts carry a precomputed value instead of their full content.
  const minutes = article.readingMinutes ?? calculateReadingTime(content || '');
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
    'group flex flex-col h-full rounded-xl border border-transparent bg-surface p-6 transition-all duration-300 hover:bg-surface/80 hover:shadow-lg hover:ring-1 hover:shadow-green-900/20 hover:ring-accent cursor-pointer';

  // The Inner Content
  const cardContent = (
    <>
      <div className="flex-1">
        <h3 className="mb-3 text-xl leading-tight font-bold text-heading transition-colors group-hover:text-accent">
          {title}
        </h3>

        <p className="mb-6 text-sm leading-relaxed text-muted">
          {cleanDescription}
        </p>
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-line-strong pt-4 font-mono text-xs text-muted">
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
