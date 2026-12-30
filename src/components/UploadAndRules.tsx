import type { DragEvent, InputHTMLAttributes } from 'react';
import { useRef, useState } from 'react';
import type { RegexRule, SorterItem, SortOptions } from '../types';
import { extractFilesFromDataTransfer } from '../utils/folderUpload';
import { formatLabel } from '../utils/labelFormatter';

interface UploadAndRulesProps {
  items: SorterItem[];
  rule: RegexRule;
  options: SortOptions;
  onUploadFiles: (files: File[], droppedFolderName: string | null) => void;
  onOpenSettings: () => void;
  onItemLabelChange: (id: string, label: string) => void;
  onRemoveItem: (id: string) => void;
  onClearAll: () => void;
  onStartSorting: () => void;
}

export default function UploadAndRules({
  items,
  rule,
  options,
  onUploadFiles,
  onOpenSettings,
  onItemLabelChange,
  onRemoveItem,
  onClearAll,
  onStartSorting,
}: UploadAndRulesProps) {
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const sampleSource = items[0]?.fileName ?? 'Tamamo-cross.png';
  const sampleLabel = formatLabel(sampleSource, rule).label;

  function handleDragOver(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  }

  function handleDragLeave(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragging(false);
    }
  }

  async function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const { files, folderName } = await extractFilesFromDataTransfer(e.dataTransfer);
    if (files.length > 0) {
      onUploadFiles(files, folderName);
    }
  }

  return (
    <div className="space-y-6">
      {/* Upload Dropzone */}
      <section
        aria-label="Upload dropzone"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-xl border-2 border-dashed p-6 transition ${
          isDragging ? 'border-indigo-500 bg-indigo-950/70' : 'border-slate-700 bg-slate-900/70'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-white">
              {isDragging ? 'Drop your folder or images here!' : '1. Upload or Drop Images'}
            </h2>
            <p className="text-sm text-slate-400">
              Drag &amp; drop a folder or images, or use the buttons. Optional{' '}
              <code className="text-slate-300">title.txt</code> or{' '}
              <code className="text-slate-300">sorter.json</code> inside a folder loads
              automatically.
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
                if (e.target.files) {
                  onUploadFiles(Array.from(e.target.files), null);
                }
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
                if (e.target.files) {
                  onUploadFiles(Array.from(e.target.files), null);
                }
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

      {/* Compact Settings Summary */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-900/70 px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
          <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1">
            Rule preview: <strong className="text-emerald-400">{sampleLabel}</strong>
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1">
            Ties: <strong>{options.allowTies ? 'Allowed' : 'Strict (Off)'}</strong>
          </span>
          <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-1">
            Images: <strong className="capitalize">{options.imageFit}</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 hover:bg-slate-700 cursor-pointer"
        >
          ⚙ Title, Regex &amp; Options
        </button>
      </section>

      {/* Preview List & Start */}
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-lg font-semibold text-white">2. Review Items ({items.length})</h2>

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
            No images loaded yet. Drop or upload a folder to begin.
          </p>
        ) : (
          <div className="grid max-h-[460px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-2"
              >
                <img
                  src={item.imageUrl}
                  alt={item.label}
                  className={`h-12 w-12 shrink-0 rounded bg-slate-900 ${
                    options.imageFit === 'cover' ? 'object-cover' : 'object-contain'
                  }`}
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
