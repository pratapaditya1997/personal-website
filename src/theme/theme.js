export const THEME_STORAGE_KEY = 'theme';

export const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const VALID_PREFERENCES = new Set(THEME_OPTIONS.map(({ value }) => value));

export const isThemePreference = (value) => VALID_PREFERENCES.has(value);

export const getStoredPreference = () => {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemePreference(stored) ? stored : 'system';
  } catch {
    // localStorage can throw in restricted/private contexts.
    return 'system';
  }
};

export const getSystemTheme = () => {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return 'light';
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light';
};

export const resolveTheme = (preference, systemTheme) =>
  preference === 'system' ? systemTheme : preference;

export const applyTheme = (theme) => {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
};
