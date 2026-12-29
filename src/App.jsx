import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import ThemeSwitcher from './components/ThemeSwitcher';
import Home from './pages/Home';
import AnalyticsTracker from './components/AnalyticsTracker';
import { Loader2, Menu } from 'lucide-react';

const About = lazy(() => import('./pages/About'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Now = lazy(() => import('./pages/Now'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const NotFound = lazy(() => import('./pages/NotFound'));

function App() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <BrowserRouter>
      <AnalyticsTracker />
      <div className="flex min-h-screen bg-canvas text-content">
        {/* MOBILE HEADER (Visible only on small screens) */}
        <div className="fixed top-0 right-0 left-0 z-40 flex h-16 items-center border-b border-line bg-canvas px-4 md:hidden">
          <button
            type="button"
            onClick={() => setIsMobileMenuOpen(true)}
            aria-label="Open menu"
            className="p-2 text-muted hover:text-accent"
          >
            <Menu size={24} />
          </button>
          <span className="ml-4 min-w-0 flex-1 truncate font-bold text-heading">
            Aditya Pratap Singh
          </span>
          <ThemeSwitcher compact className="ml-2 shrink-0" />
        </div>

        {/* OVERLAY (Darkens background when menu is open on mobile) */}
        {isMobileMenuOpen && (
          <div
            className="fixed inset-0 z-40 bg-black/50 md:hidden"
            onClick={() => setIsMobileMenuOpen(false)}
          />
        )}

        {/* SIDEBAR (We pass the state and closer function to it) */}
        <Sidebar
          isOpen={isMobileMenuOpen}
          onClose={() => setIsMobileMenuOpen(false)}
        />

        {/* MAIN CONTENT AREA */}
        {/* ml-0 on mobile (no margin), ml-80 on desktop (sidebar width) */}
        {/* pt-20 on mobile (to clear header), pt-12 on desktop */}
        <main className="ml-0 w-full flex-1 overflow-y-auto p-6 pt-20 md:ml-80 md:p-12">
          <Suspense
            fallback={
              <div
                role="status"
                aria-label="Loading page"
                className="flex justify-center py-20 text-accent"
              >
                <Loader2
                  className="animate-spin"
                  size={32}
                  aria-hidden="true"
                />
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/favorites" element={<Favorites />} />
              <Route path="/now" element={<Now />} />
              <Route path="/blog/:slug" element={<BlogPost />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
