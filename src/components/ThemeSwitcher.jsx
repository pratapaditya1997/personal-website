import { useRef } from 'react';
import { Monitor, Sun, Moon } from 'lucide-react';
import { useTheme } from '../context/themeContext';

const THEME_OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

const ThemeSwitcher = ({ compact = false }) => {
  const { theme, setTheme } = useTheme();
  const buttonRefs = useRef([]);

  const handleKeyDown = (event, currentIndex) => {
    let nextIndex = null;

    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % THEME_OPTIONS.length;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex =
        (currentIndex - 1 + THEME_OPTIONS.length) % THEME_OPTIONS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = THEME_OPTIONS.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      setTheme(THEME_OPTIONS[nextIndex].value);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-slate-700/80 dark:bg-slate-800/80"
    >
      {THEME_OPTIONS.map((option, index) => {
        const Icon = option.icon;
        const isActive = theme === option.value;

        return (
          <button
            key={option.value}
            ref={(el) => {
              buttonRefs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={isActive}
            aria-label={compact ? `${option.label} theme` : undefined}
            title={`${option.label} theme`}
            tabIndex={isActive ? 0 : -1}
            onClick={() => setTheme(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={`flex cursor-pointer items-center justify-center rounded-md transition-all duration-200 focus-visible:ring-2 focus-visible:ring-green-700 focus-visible:ring-offset-1 focus-visible:ring-offset-slate-100 focus-visible:outline-none dark:focus-visible:ring-green-400 dark:focus-visible:ring-offset-slate-800 ${
              compact ? 'p-1.5' : 'gap-1.5 px-2.5 py-1.5 text-xs font-medium'
            } ${
              isActive
                ? 'bg-white text-green-700 shadow-xs ring-1 ring-slate-200/80 dark:bg-slate-900 dark:text-green-400 dark:ring-slate-700'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
            }`}
          >
            <Icon size={compact ? 16 : 14} aria-hidden="true" />
            {!compact && <span>{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default ThemeSwitcher;
