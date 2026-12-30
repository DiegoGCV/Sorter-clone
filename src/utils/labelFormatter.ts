import type { RegexRule } from '../types';

export const DEFAULT_RULE: RegexRule = {
  stripExtension: true,
  pattern: '[-_]+',
  replacement: ' ',
  flags: 'g',
  titleCase: true,
};

export interface RulePreset {
  name: string;
  rule: RegexRule;
}

export const RULE_PRESETS: RulePreset[] = [
  {
    name: 'Hyphens/Underscores → Space',
    rule: DEFAULT_RULE,
  },
  {
    name: 'Strip Leading Numbers',
    rule: {
      stripExtension: true,
      pattern: '^\\d+[\\s._-]*',
      replacement: '',
      flags: 'g',
      titleCase: true,
    },
  },
  {
    name: 'Remove (Notes) & [Tags]',
    rule: {
      stripExtension: true,
      pattern: '\\s*[([][^\\])]*[\\])]\\s*',
      replacement: ' ',
      flags: 'g',
      titleCase: true,
    },
  },
  {
    name: 'Split camelCase',
    rule: {
      stripExtension: true,
      pattern: '([a-z])([A-Z])',
      replacement: '$1 $2',
      flags: 'g',
      titleCase: true,
    },
  },
  {
    name: 'Raw Filename',
    rule: {
      stripExtension: false,
      pattern: '',
      replacement: '',
      flags: 'g',
      titleCase: false,
    },
  },
];

export interface FormatResult {
  label: string;
  error: string | null;
}

export function formatLabel(fileName: string, rule: RegexRule): FormatResult {
  let text = rule.stripExtension ? fileName.replace(/\.[^/.]+$/, '') : fileName;

  if (rule.pattern.length > 0) {
    try {
      const regex = new RegExp(rule.pattern, rule.flags);
      text = text.replace(regex, rule.replacement);
    } catch (err) {
      return {
        label: text.trim(),
        error: err instanceof Error ? err.message : 'Invalid regular expression',
      };
    }
  }

  text = text.replace(/\s+/g, ' ').trim();

  if (rule.titleCase) {
    text = text.replace(/\p{L}[\p{L}\p{M}'’]*/gu, (word) => {
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    });
  }

  return { label: text || fileName, error: null };
}
