import { useId } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/useTheme';
import { THEME_OPTIONS } from '../theme/theme';

const THEME_ICONS = {
  system: Monitor,
  light: Sun,
  dark: Moon,
};

export default function ThemeSwitcher({ compact = false, className = '' }) {
  const { preference, setPreference } = useTheme();
  const groupName = useId();

  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      className={`border-border-strong bg-page flex items-center gap-1 rounded-lg border p-1 ${className}`}
    >
      {THEME_OPTIONS.map(({ value, label }) => {
        const Icon = THEME_ICONS[value];
        const isActive = preference === value;

        return (
          <label
            key={value}
            className="relative flex flex-1 cursor-pointer items-center justify-center"
            title={compact ? `${label} theme` : undefined}
          >
            <input
              type="radio"
              name={groupName}
              value={value}
              checked={isActive}
              onChange={() => setPreference(value)}
              aria-label={`${label} theme`}
              className="peer sr-only"
            />
            <span
              className={`peer-focus-visible:ring-accent peer-focus-visible:ring-offset-page flex w-full items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 peer-focus-visible:outline-none ${
                isActive
                  ? 'bg-accent-soft text-accent ring-accent/40 font-semibold ring-1'
                  : 'text-text-muted hover:text-accent font-medium'
              }`}
            >
              <Icon size={compact ? 16 : 14} aria-hidden="true" />
              {!compact && <span>{label}</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
