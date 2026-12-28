import { useId } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { setThemePreference, useThemePreference } from '../utils/theme';

const OPTIONS = [
  { value: 'system', label: 'System', icon: Monitor },
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
];

// Native radio group: arrow-key navigation and checked state are announced
// by assistive tech without custom keyboard handling.
const ThemeSwitcher = ({ className = '' }) => {
  const preference = useThemePreference();
  const name = useId();

  return (
    <fieldset className={className}>
      <legend className="sr-only">Color theme</legend>
      <div className="flex gap-1 rounded-lg border border-line p-1">
        {OPTIONS.map((option) => (
          <label
            key={option.value}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium text-muted transition-colors hover:text-accent has-checked:bg-surface has-checked:text-accent has-checked:ring-1 has-checked:ring-line-strong has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={preference === option.value}
              onChange={() => setThemePreference(option.value)}
              className="sr-only"
            />
            <option.icon size={14} aria-hidden="true" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
};

export default ThemeSwitcher;
