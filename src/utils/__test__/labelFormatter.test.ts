import { describe, expect, it } from 'vitest';
import { DEFAULT_RULE, formatLabel, RULE_PRESETS } from '../labelFormatter';

describe('formatLabel', () => {
  it('converts Tamamo-cross.png to Tamamo Cross with default rule', () => {
    const result = formatLabel('Tamamo-cross.png', DEFAULT_RULE);
    expect(result.error).toBeNull();
    expect(result.label).toBe('Tamamo Cross');
  });

  it('collapses multiple hyphens and underscores into single spaces', () => {
    const result = formatLabel('oguri___cap--alt.webp', DEFAULT_RULE);
    expect(result.label).toBe('Oguri Cap Alt');
  });

  it('keeps file extension when stripExtension is false', () => {
    const result = formatLabel('sample-file.png', {
      ...DEFAULT_RULE,
      stripExtension: false,
      titleCase: false,
    });
    expect(result.label).toBe('sample file.png');
  });

  it('returns an inline error instead of throwing on invalid regex', () => {
    const result = formatLabel('test.png', {
      ...DEFAULT_RULE,
      pattern: '[unclosed',
    });
    expect(result.error).not.toBeNull();
    expect(result.label).toBe('test');
  });

  it('falls back to original filename when replacement strips everything', () => {
    const result = formatLabel('12345.png', {
      stripExtension: true,
      pattern: '\\d+',
      replacement: '',
      flags: 'g',
      titleCase: false,
    });
    expect(result.label).toBe('12345.png');
  });

  it('supports built-in camelCase preset', () => {
    const camelPreset = RULE_PRESETS.find((preset) => preset.name === 'Split camelCase');
    expect(camelPreset).toBeDefined();
    if (!camelPreset) return;
    expect(formatLabel('tamamoCross.png', camelPreset.rule).label).toBe('Tamamo Cross');
  });
});
