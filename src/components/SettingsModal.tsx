import { useEffect, useState } from 'react';
import { DEFAULT_APP_TITLE } from '../config';
import type { CustomRulePreset, RegexRule, SortOptions } from '../types';
import { formatLabel, RULE_PRESETS } from '../utils/labelFormatter';

interface SettingsModalProps {
  isOpen: boolean;
  title: string;
  rule: RegexRule;
  regexError: string | null;
  options: SortOptions;
  sampleFileName: string;
  hasItems: boolean;
  customPresets: CustomRulePreset[];
  onClose: () => void;
  onTitleChange: (nextTitle: string) => void;
  onRuleChange: (nextRule: RegexRule) => void;
  onOptionsChange: (nextOptions: SortOptions) => void;
  onReapplyRuleToAll: () => void;
  onSaveCustomPreset: (name: string, rule: RegexRule) => void;
  onDeleteCustomPreset: (id: string) => void;
}

export default function SettingsModal({
  isOpen,
  title,
  rule,
  regexError,
  options,
  sampleFileName,
  hasItems,
  customPresets,
  onClose,
  onTitleChange,
  onRuleChange,
  onOptionsChange,
  onReapplyRuleToAll,
  onSaveCustomPreset,
  onDeleteCustomPreset,
}: SettingsModalProps) {
  const [presetName, setPresetName] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const samplePreview = formatLabel(sampleFileName, rule);

  function handleSavePreset() {
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed, rule);
    setPresetName('');
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 id="settings-modal-title" className="text-lg font-semibold text-white">
            Sorter Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg px-2.5 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Title */}
        <section className="space-y-1.5">
          <label htmlFor="modal-sorter-title" className="text-sm font-semibold text-white">
            Sorter Title
          </label>
          <p className="text-xs text-slate-400">
            Also editable by clicking the header title, or auto-loaded from a folder name,{' '}
            <code className="text-slate-300">title.txt</code>, or{' '}
            <code className="text-slate-300">sorter.json</code>.
          </p>
          <input
            id="modal-sorter-title"
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={DEFAULT_APP_TITLE}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </section>

        {/* Sorting Options */}
        <section className="space-y-3 border-t border-slate-800 pt-4">
          <h3 className="text-sm font-semibold text-white">Sorting &amp; Display Options</h3>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-800 bg-slate-950/60 p-3">
            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={options.allowTies}
                onChange={(e) => onOptionsChange({ ...options, allowTies: e.target.checked })}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              Allow Ties (turn off for strict 1–n ranking)
            </label>

            <div className="flex items-center gap-2 text-xs text-slate-300">
              <span>Image Fit:</span>
              <div className="flex overflow-hidden rounded-lg border border-slate-700">
                <button
                  type="button"
                  onClick={() => onOptionsChange({ ...options, imageFit: 'contain' })}
                  className={`px-2.5 py-1 cursor-pointer ${
                    options.imageFit === 'contain'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Contain
                </button>
                <button
                  type="button"
                  onClick={() => onOptionsChange({ ...options, imageFit: 'cover' })}
                  className={`px-2.5 py-1 cursor-pointer ${
                    options.imageFit === 'cover'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  Cover
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Regex Rules */}
        <section className="space-y-4 border-t border-slate-800 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Label Rename Rule (Regex)</h3>
            <button
              type="button"
              onClick={onReapplyRuleToAll}
              disabled={!hasItems}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Re-apply to All
            </button>
          </div>

          <div className="space-y-2">
            <p className="text-xs text-slate-400">Built-in presets:</p>
            <div className="flex flex-wrap gap-2">
              {RULE_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => onRuleChange(preset.rule)}
                  className="rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1 text-xs text-slate-200 hover:border-indigo-500 hover:text-white cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
          </div>

          {customPresets.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-slate-400">Your saved presets:</p>
              <div className="flex flex-wrap gap-2">
                {customPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center overflow-hidden rounded-full border border-indigo-700/70 bg-indigo-950/70 text-xs text-indigo-300"
                  >
                    <button
                      type="button"
                      onClick={() => onRuleChange(preset.rule)}
                      className="px-3 py-1 hover:bg-indigo-900/70 cursor-pointer"
                    >
                      {preset.name}
                    </button>
                    <button
                      type="button"
                      title={`Delete ${preset.name}`}
                      aria-label={`Delete preset ${preset.name}`}
                      onClick={() => onDeleteCustomPreset(preset.id)}
                      className="border-l border-indigo-700/60 px-2 py-1 hover:bg-rose-950 hover:text-rose-300 cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Regex Pattern</span>
              <input
                type="text"
                value={rule.pattern}
                onChange={(e) => onRuleChange({ ...rule, pattern: e.target.value })}
                placeholder="e.g. [-_]+"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Replacement</span>
              <input
                type="text"
                value={rule.replacement}
                onChange={(e) => onRuleChange({ ...rule, replacement: e.target.value })}
                placeholder="Space or empty"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Flags</span>
              <input
                type="text"
                value={rule.flags}
                onChange={(e) => onRuleChange({ ...rule, flags: e.target.value })}
                placeholder="g"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rule.stripExtension}
                onChange={(e) => onRuleChange({ ...rule, stripExtension: e.target.checked })}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              Strip file extension
            </label>

            <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={rule.titleCase}
                onChange={(e) => onRuleChange({ ...rule, titleCase: e.target.checked })}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              Title Case
            </label>
          </div>

          {regexError && (
            <p className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
              Regex error: {regexError}
            </p>
          )}

          <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-4 py-2.5 text-sm">
            <span className="text-slate-400">Preview: </span>
            <code className="text-slate-300">{sampleFileName}</code>
            <span className="mx-2 text-slate-500">→</span>
            <span className="font-semibold text-emerald-400">{samplePreview.label}</span>
          </div>

          {/* Save Custom Preset */}
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSavePreset();
              }}
              placeholder="Save current rule as preset…"
              className="flex-1 min-w-48 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSavePreset}
              disabled={!presetName.trim() || Boolean(regexError)}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Save Preset
            </button>
          </div>
        </section>

        <div className="flex justify-end border-t border-slate-800 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-500 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
