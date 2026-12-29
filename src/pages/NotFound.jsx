import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

const NotFound = () => {
  return (
    <div className="mx-auto max-w-3xl pt-4 pb-12">
      {/* The SPA fallback serves unknown URLs with a 200, so opt out of indexing. */}
      <title>Page Not Found | Aditya Pratap Singh</title>
      <meta name="robots" content="noindex" />

      <header className="mb-8 border-b border-line pb-8">
        <p className="mb-2 font-mono text-sm text-muted">404</p>
        <h1 className="text-4xl font-bold tracking-tight text-heading">
          Page not found.
        </h1>
      </header>

      <p className="mb-8 leading-relaxed text-muted">
        This page doesn't exist or may have moved.
      </p>

      <Link
        to="/"
        className="group inline-flex items-center gap-2 text-accent hover:underline"
      >
        <ArrowLeft
          size={20}
          aria-hidden="true"
          className="transition-transform group-hover:-translate-x-1"
        />
        <span>Back to home</span>
      </Link>
    </div>
  );
};

export default NotFound;
