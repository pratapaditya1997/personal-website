import { useId } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { setThemePreference, useThemePreference } from '../utils/theme';

const OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

const OPTION_BASE =
  'flex cursor-pointer items-center justify-center rounded-md text-muted transition-colors hover:text-accent has-checked:bg-surface has-checked:text-accent has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent';

// Native radio group: arrow-key navigation and checked state are announced
// by assistive tech without custom keyboard handling.
// `compact` renders icon-only 40px tap targets (labels stay available to
// screen readers) for tight spaces such as the mobile header.
const ThemeSwitcher = ({ compact = false, className = '' }) => {
  const preference = useThemePreference();
  const name = useId();

  return (
    <fieldset className={className}>
      <legend className="sr-only">Color theme</legend>
      <div
        className={`flex rounded-lg border border-line ${compact ? 'gap-0.5 p-0.5' : 'gap-1 p-1'}`}
      >
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className={`${OPTION_BASE} ${compact ? 'size-10' : 'flex-1 gap-1.5 px-2 py-1.5 text-xs font-medium'}`}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={preference === option.value}
              onChange={() => setThemePreference(option.value)}
              className="sr-only"
            />
            <option.icon size={compact ? 18 : 14} aria-hidden="true" />
            <span className={compact ? 'sr-only' : undefined}>
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default ThemeSwitcher;
