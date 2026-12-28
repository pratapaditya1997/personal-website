import { useSyncExternalStore } from 'react';

// Keep STORAGE_KEY and the resolution logic below in sync with the inline
// script in index.html, which applies the theme before first paint.
const STORAGE_KEY = 'theme';
export const THEME_PREFERENCES = ['system', 'light', 'dark'];

const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const listeners = new Set();

const isThemePreference = (value) => THEME_PREFERENCES.includes(value);

function readStoredPreference() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    // Storage can throw in restricted/private browsing contexts.
    return 'system';
  }
}

let preference = readStoredPreference();

function applyTheme() {
  const isDark =
    preference === 'dark' || (preference === 'system' && darkQuery.matches);
  const root = document.documentElement;
  root.classList.toggle('dark', isDark);
  root.style.colorScheme = isDark ? 'dark' : 'light';
}

function updatePreference(next) {
  preference = next;
  applyTheme();
  listeners.forEach((listener) => listener());
}

export function setThemePreference(next) {
  if (!isThemePreference(next) || next === preference) return;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Not persisted, but still applied for this page view.
  }
  updatePreference(next);
}

// Follow live OS changes while in "system" mode.
darkQuery.addEventListener('change', () => {
  if (preference === 'system') applyTheme();
});

// Keep other open tabs in sync.
window.addEventListener('storage', (event) => {
  if (event.key !== null && event.key !== STORAGE_KEY) return;
  const next = readStoredPreference();
  if (next !== preference) updatePreference(next);
});

applyTheme();

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getSnapshot = () => preference;

export function useThemePreference() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
