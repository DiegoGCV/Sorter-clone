export type ThemeId = 'purple' | 'clear' | 'night' | 'black' | 'red' | 'yellow';

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  swatch: string;
  swatchBorder?: string;
  exportBg: string;
}

export const DEFAULT_THEME_ID: ThemeId = 'purple';
export const THEME_STORAGE_KEY = 'sorter-clone-theme';

export const THEMES: ThemeDefinition[] = [
  { id: 'purple', label: 'Purple', swatch: '#6366f1', exportBg: '#050514' },
  {
    id: 'clear',
    label: 'Clear',
    swatch: '#f8fafc',
    swatchBorder: '#94a3b8',
    exportBg: '#f1f5f9',
  },
  { id: 'night', label: 'Night', swatch: '#0ea5e9', exportBg: '#020617' },
  {
    id: 'black',
    label: 'Black',
    swatch: '#000000',
    swatchBorder: '#52525b',
    exportBg: '#000000',
  },
  { id: 'red', label: 'Red', swatch: '#e11d48', exportBg: '#110608' },
  { id: 'yellow', label: 'Yellow', swatch: '#eab308', exportBg: '#0f0c04' },
];

export function getThemeById(id: ThemeId): ThemeDefinition {
  return THEMES.find((theme) => theme.id === id) ?? THEMES[0];
}

export function loadSavedThemeId(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && THEMES.some((theme) => theme.id === saved)) {
      return saved as ThemeId;
    }
  } catch {
    // Ignore storage errors (e.g. private browsing)
  }
  return DEFAULT_THEME_ID;
}

export function saveThemeId(id: ThemeId): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Ignore storage errors
  }
}
