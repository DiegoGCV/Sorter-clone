import type { InputHTMLAttributes } from 'react';
import { useRef } from 'react';
import { DEFAULT_APP_TITLE } from '../config';
import type { RegexRule, SorterItem } from '../types';
import { formatLabel, RULE_PRESETS } from '../utils/labelFormatter';

interface UploadAndRulesProps {
  items: SorterItem[];
  rule: RegexRule;
  regexError: string | null;
  onFilesSelected: (files: FileList | null) => void;
  onRuleChange: (nextRule: RegexRule) => void;
  onReapplyRuleToAll: () => void;
  onItemLabelChange: (id: string, label: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onStartSorting: () => void;
  title: string;
  onTitleChange: (nextTitle: string) => void;
}

export default function UploadAndRules({
  items,
  rule,
  regexError,
  onFilesSelected,
  onRuleChange,
  onReapplyRuleToAll,
  onItemLabelChange,
  onRemoveItem,
  onClearAll,
  onStartSorting,
  title,
  onTitleChange,
}: UploadAndRulesProps) {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);

  const sampleSource = items[0]?.fileName ?? 'Tamamo-cross.png';
  const samplePreview = formatLabel(sampleSource, rule);

  return (
    <div className="space-y-6">
      {/* Title Card */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="space-y-1">
          <label htmlFor="sorter-title" className="text-lg font-semibold text-white">
            Sorter Title
          </label>
          <p className="text-sm text-slate-400">
            Updates the header, browser tab, results heading, and exported filenames.
          </p>
          <input
            id="sorter-title"
            type="text"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={DEFAULT_APP_TITLE}
            className="mt-2 w-full max-w-md rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </section>
      {/* Upload Card */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-white">1. Upload Images</h2>
            <p className="text-sm text-slate-400">
              Select a folder (or individual image files). Everything stays locally in your browser.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              ref={folderInputRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              {...({ webkitdirectory: '', directory: '' } as InputHTMLAttributes<HTMLInputElement>)}
              onChange={(e) => {
                onFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <input
              ref={filesInputRef}
              type="file"
              multiple
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                onFilesSelected(e.target.files);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => folderInputRef.current?.click()}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 cursor-pointer"
            >
              Upload Folder
            </button>
            <button
              type="button"
              onClick={() => filesInputRef.current?.click()}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Add Files
            </button>
            {items.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="rounded-lg border border-rose-900/70 bg-rose-950/60 px-4 py-2 text-sm font-medium text-rose-300 hover:bg-rose-900/60 cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Regex Rule Card */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-white">2. Label Rename Rule (Regex)</h2>
            <p className="text-sm text-slate-400">
              Turn raw filenames into clean labels automatically.
            </p>
          </div>

          <button
            type="button"
            onClick={onReapplyRuleToAll}
            disabled={items.length === 0}
            className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Re-apply to All (Overwrite Manual Edits)
          </button>
        </div>

        {/* Presets */}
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

        <div className="grid gap-4 md:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-slate-300">Regex Pattern (Find)</span>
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
            Strip file extension (.png, .jpg…)
          </label>

          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rule.titleCase}
              onChange={(e) => onRuleChange({ ...rule, titleCase: e.target.checked })}
              className="h-4 w-4 rounded accent-indigo-500"
            />
            Convert to Title Case
          </label>
        </div>

        {regexError && (
          <p className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
            Regex error: {regexError}
          </p>
        )}

        <div className="rounded-lg border border-slate-800 bg-slate-950/80 px-4 py-2.5 text-sm">
          <span className="text-slate-400">Preview: </span>
          <code className="text-slate-300">{sampleSource}</code>
          <span className="mx-2 text-slate-500">→</span>
          <span className="font-semibold text-emerald-400">{samplePreview.label}</span>
        </div>
      </section>

      {/* Preview List & Start */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-white">3. Review Items ({items.length})</h2>

          <button
            type="button"
            disabled={items.length < 2}
            onClick={onStartSorting}
            className="rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Start Sorting ({items.length} items)
          </button>
        </div>

        {items.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-700 py-10 text-center text-sm text-slate-400">
            No images loaded yet. Upload a folder to begin.
          </p>
        ) : (
          <div className="grid max-h-[420px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2"
              >
                <img
                  src={item.imageUrl}
                  alt={item.label}
                  className="h-12 w-12 shrink-0 rounded object-cover"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <input
                    type="text"
                    value={item.label}
                    onChange={(e) => onItemLabelChange(item.id, e.target.value)}
                    aria-label={`Label for ${item.fileName}`}
                    className="w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-sm text-white focus:border-indigo-500 focus:outline-none"
                  />
                  <p className="truncate text-[11px] text-slate-500" title={item.fileName}>
                    {item.fileName}
                    {item.isManuallyEdited ? ' (edited)' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveItem(item.id)}
                  title="Remove item"
                  className="rounded px-2 py-1 text-xs text-slate-400 hover:bg-rose-950 hover:text-rose-300 cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
