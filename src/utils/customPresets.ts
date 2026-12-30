import type { CustomRulePreset } from '../types';

const CUSTOM_PRESETS_KEY = 'sorter-clone-custom-presets';

export function loadCustomPresets(): CustomRulePreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CustomRulePreset =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof (entry as CustomRulePreset).id === 'string' &&
        typeof (entry as CustomRulePreset).name === 'string' &&
        typeof (entry as CustomRulePreset).rule === 'object' &&
        (entry as CustomRulePreset).rule !== null,
    );
  } catch {
    return [];
  }
}

export function saveCustomPresets(presets: CustomRulePreset[]): void {
  try {
    localStorage.setItem(CUSTOM_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage errors (private browsing / quota)
  }
}
