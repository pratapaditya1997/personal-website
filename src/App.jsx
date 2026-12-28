import { lazy, Suspense, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import ThemeSwitcher from './components/ThemeSwitcher';
import Home from './pages/Home';
import AnalyticsTracker from './components/AnalyticsTracker';
import { ThemeProvider } from './context/ThemeProvider';
import { Loader2, Menu } from 'lucide-react';

const About = lazy(() => import('./pages/About'));
const Favorites = lazy(() => import('./pages/Favorites'));
const Now = lazy(() => import('./pages/Now'));
const BlogPost = lazy(() => import('./pages/BlogPost'));

function App() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <ThemeProvider>
      <BrowserRouter>
        <AnalyticsTracker />
        <div className="flex min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-900 dark:text-slate-200">
          {/* MOBILE HEADER (Visible only on small screens) */}
          <div className="fixed top-0 right-0 left-0 z-40 flex h-16 items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 md:hidden dark:border-slate-800 dark:bg-slate-900">
            <div className="flex min-w-0 items-center">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Open menu"
                className="p-2 text-slate-600 transition-colors hover:text-green-700 dark:text-slate-400 dark:hover:text-green-400"
              >
                <Menu size={24} />
              </button>
              <span className="ml-2 truncate font-bold text-slate-900 dark:text-slate-100">
                Aditya Pratap Singh
              </span>
            </div>
            <ThemeSwitcher compact />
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
                  className="flex justify-center py-20 text-green-700 dark:text-green-400"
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
              </Routes>
            </Suspense>
          </main>
        </div>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
