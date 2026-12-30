import type { ThemeId } from '../themes';
import { getThemeById, THEMES } from '../themes';

interface ThemePickerProps {
  themeId: ThemeId;
  onChange: (nextThemeId: ThemeId) => void;
}

export default function ThemePicker({ themeId, onChange }: ThemePickerProps) {
  const activeTheme = getThemeById(themeId);

  return (
    <fieldset
      className="flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3 py-1.5"
      aria-label="Theme picker"
    >
      <span className="hidden text-xs font-medium text-slate-400 sm:inline">
        {activeTheme.label}
      </span>

      <div className="flex items-center gap-1.5">
        {THEMES.map((theme) => {
          const isActive = theme.id === themeId;
          return (
            <button
              key={theme.id}
              type="button"
              title={`${theme.label} theme`}
              aria-label={`Switch to ${theme.label} theme`}
              aria-pressed={isActive}
              onClick={() => onChange(theme.id)}
              className={`h-4 w-4 rounded-full transition cursor-pointer ${
                isActive
                  ? 'scale-110 ring-2 ring-indigo-400 ring-offset-2 ring-offset-slate-900'
                  : 'opacity-75 hover:opacity-100 hover:scale-105'
              }`}
              style={{
                backgroundColor: theme.swatch,
                border: theme.swatchBorder ? `1px solid ${theme.swatchBorder}` : undefined,
              }}
            />
          );
        })}
      </div>
    </fieldset>
  );
}
