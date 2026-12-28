import { createContext, useContext } from 'react';

export const THEME_STORAGE_KEY = 'theme';
export const VALID_THEMES = ['system', 'light', 'dark'];

export const ThemeContext = createContext(null);

export const getStoredTheme = () => {
  if (typeof window === 'undefined') return 'system';
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored && VALID_THEMES.includes(stored)) {
      return stored;
    }
  } catch {
    // Ignore storage access errors (e.g., restricted/private browser contexts)
  }
  return 'system';
};

export const getSystemPrefersDark = () => {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

export const applyThemeToDocument = (resolvedTheme) => {
  if (typeof document === 'undefined') return;
  const isDark = resolvedTheme === 'dark';
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
