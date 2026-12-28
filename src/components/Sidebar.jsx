import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Github,
  Twitter,
  Linkedin,
  Home,
  User,
  Star,
  X,
  Clock,
} from 'lucide-react';
import ThemeSwitcher from './ThemeSwitcher';

const SocialLink = ({ href, icon, label }) => {
  const Icon = icon;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
      className="text-muted transition-colors duration-200 hover:text-accent"
    >
      <Icon size={24} />
    </a>
  );
};

const Sidebar = ({ isOpen, onClose }) => {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  const linkClass = (path) => `
    flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 font-medium
    ${
      isActive(path)
        ? 'text-accent bg-surface'
        : 'text-muted hover:text-accent hover:bg-surface/50'
    }
  `;

  return (
    <>
      <aside
        className={`fixed top-0 left-0 z-50 flex h-screen w-80 flex-col overflow-y-auto border-r border-line bg-canvas p-8 pt-16 transition-transform duration-300 ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}
      >
        {/* CLOSE BUTTON (Mobile Only) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-4 right-4 text-muted hover:text-heading md:hidden"
        >
          <X size={24} />
        </button>

        {/* 1. Profile Section (Larger & Pushed Down) */}
        <div className="mb-10 flex flex-col items-center text-center">
          <div className="group relative mb-6">
            <div className="absolute -inset-1 rounded-full bg-green-400 opacity-75 blur transition duration-200 group-hover:opacity-100"></div>
            {/* Increased Size: w-28 -> w-40 */}
            <picture className="block">
              <source srcSet="/avatar.avif" type="image/avif" />
              <img
                src="/avatar.jpg"
                alt="Aditya Pratap Singh"
                width={160}
                height={160}
                loading="eager"
                fetchPriority="high"
                className="relative h-40 w-40 rounded-full border-4 border-canvas bg-surface object-cover"
              />
            </picture>
          </div>

          {/* Increased Text Size */}
          <h1 className="text-2xl leading-tight font-bold tracking-wide text-heading">
            Aditya Pratap <br /> Singh
          </h1>
          <p className="mt-2 font-mono text-base text-accent">
            Software Engineer
          </p>

          <div className="mt-6 flex gap-6">
            <SocialLink
              href="https://github.com/pratapaditya1997"
              icon={Github}
              label="GitHub"
            />
            <SocialLink
              href="https://twitter.com/pratapaditya97_"
              icon={Twitter}
              label="Twitter"
            />
            <SocialLink
              href="https://linkedin.com/in/pratapaditya1997/"
              icon={Linkedin}
              label="LinkedIn"
            />
          </div>
        </div>

        {/* 2. Navigation */}
        <nav className="flex w-full flex-1 flex-col gap-2">
          <Link to="/" className={linkClass('/')} onClick={onClose}>
            <Home size={20} />
            <span>Home</span>
          </Link>
          <Link to="/about" className={linkClass('/about')} onClick={onClose}>
            <User size={20} />
            <span>About</span>
          </Link>
          <Link
            to="/favorites"
            className={linkClass('/favorites')}
            onClick={onClose}
          >
            <Star size={20} />
            <span>Favorites</span>
          </Link>
          <Link to="/now" className={linkClass('/now')} onClick={onClose}>
            <Clock size={20} />
            <span>Now</span>
          </Link>
        </nav>

        {/* 3. Footer */}
        <div className="mt-auto border-t border-line pt-6 text-center">
          <ThemeSwitcher className="mb-4" />
          <p className="font-mono text-xs text-muted">© 2026 Aditya P.S.</p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
