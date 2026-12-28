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
      className="text-slate-600 transition-colors duration-200 hover:text-green-700 dark:text-slate-400 dark:hover:text-green-400"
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
        ? 'bg-green-50 text-green-800 dark:bg-slate-800 dark:text-green-400'
        : 'text-slate-600 hover:bg-slate-100 hover:text-green-700 dark:text-slate-400 dark:hover:bg-slate-800/50 dark:hover:text-green-400'
    }
  `;

  return (
    <>
      <aside
        className={`fixed top-0 left-0 z-50 flex h-screen w-80 flex-col overflow-y-auto border-r border-slate-200 bg-white p-8 pt-16 transition-transform duration-300 dark:border-slate-800 dark:bg-slate-900 ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0`}
      >
        {/* CLOSE BUTTON (Mobile Only) */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close menu"
          className="absolute top-4 right-4 text-slate-600 transition-colors hover:text-slate-900 md:hidden dark:text-slate-400 dark:hover:text-white"
        >
          <X size={24} />
        </button>

        {/* 1. Profile Section (Larger & Pushed Down) */}
        <div className="mb-10 flex flex-col items-center text-center">
          <div className="group relative mb-6">
            <div className="absolute -inset-1 rounded-full bg-green-500/40 opacity-75 blur transition duration-200 group-hover:opacity-100 dark:bg-green-400"></div>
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
                className="relative h-40 w-40 rounded-full border-4 border-white bg-slate-100 object-cover dark:border-slate-900 dark:bg-slate-800"
              />
            </picture>
          </div>

          {/* Increased Text Size */}
          <h1 className="text-2xl leading-tight font-bold tracking-wide text-slate-900 dark:text-white">
            Aditya Pratap <br /> Singh
          </h1>
          <p className="mt-2 font-mono text-base text-green-700 dark:text-green-400">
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

        {/* 3. Theme Switcher & Footer */}
        <div className="mt-auto border-t border-slate-200 pt-5 text-center dark:border-slate-800">
          <div className="mb-4 flex justify-center">
            <ThemeSwitcher />
          </div>
          <p className="font-mono text-xs text-slate-600 dark:text-slate-400">
            © 2026 Aditya P.S.
          </p>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
