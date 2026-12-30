import { useMemo, useRef, useState } from 'react';
import { slugifyTitle } from '../config';
import type { RankedEntry, SorterItem } from '../types';
import type { ExportRow } from '../utils/exportResults';
import {
  exportResultsAsCsv,
  exportResultsAsJson,
  exportResultsAsPng,
} from '../utils/exportResults';
import { getTopNOptions } from '../utils/topNOptions';

interface ResultsTableProps {
  entries: RankedEntry[];
  itemsById: Map<string, SorterItem>;
  onSortAgain: () => void;
  onBackToSetup: () => void;
  title: string;
}

type LayoutMode = 'columns' | 'grid';

export default function ResultsTable({
  entries,
  itemsById,
  onSortAgain,
  onBackToSetup,
  title,
}: ResultsTableProps) {
  const totalCount = entries.length;
  const topNOptions = useMemo(() => getTopNOptions(totalCount), [totalCount]);
  const [limit, setLimit] = useState<number>(totalCount);
  const [includeCutoffTies, setIncludeCutoffTies] = useState<boolean>(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('columns');
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const captureRef = useRef<HTMLDivElement>(null);

  const visibleEntries = useMemo(() => {
    if (includeCutoffTies) {
      return entries.filter((entry) => entry.position <= limit);
    }
    return entries.slice(0, limit);
  }, [entries, limit, includeCutoffTies]);

  const exportRows = useMemo<ExportRow[]>(() => {
    return visibleEntries
      .map((entry) => {
        const item = itemsById.get(entry.itemId);
        if (!item) return null;
        return {
          position: entry.position,
          label: item.label,
          fileName: item.fileName,
        };
      })
      .filter((row): row is ExportRow => row !== null);
  }, [visibleEntries, itemsById]);

  const slug = slugifyTitle(title);
  const exportBaseName = limit === totalCount ? `${slug}-results` : `${slug}-top-${limit}`;

  async function handleExportPng() {
    if (!captureRef.current || isExportingPng) return;
    setIsExportingPng(true);
    setExportError(null);
    try {
      await exportResultsAsPng(captureRef.current, exportBaseName);
    } catch (err) {
      setExportError(
        err instanceof Error
          ? err.message
          : 'Could not export PNG. Try switching layout to Left→Right and retry.',
      );
    } finally {
      setIsExportingPng(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <h2 className="text-lg font-semibold text-white">Results</h2>

            <label className="flex items-center gap-2 text-sm text-slate-300">
              Show Top:
              <select
                value={limit}
                onChange={(e) => setLimit(Number(e.target.value))}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {topNOptions.map((option) => (
                  <option key={option} value={option}>
                    {option === totalCount ? `All (${option})` : `Top ${option}`}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={includeCutoffTies}
                onChange={(e) => setIncludeCutoffTies(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              Include ties at cutoff
            </label>

            <div className="flex overflow-hidden rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => setLayoutMode('columns')}
                className={`px-3 py-1.5 cursor-pointer ${
                  layoutMode === 'columns'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Top→Bottom
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('grid')}
                className={`px-3 py-1.5 cursor-pointer ${
                  layoutMode === 'grid'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Left→Right
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onSortAgain}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 cursor-pointer"
            >
              Sort Again
            </button>
            <button
              type="button"
              onClick={onBackToSetup}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-700 cursor-pointer"
            >
              Edit Items / New Folder
            </button>
          </div>
        </div>

        {/* Export Bar */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3">
          <span className="mr-1 text-xs font-medium text-slate-400">Export current view:</span>
          <button
            type="button"
            disabled={isExportingPng || exportRows.length === 0}
            onClick={handleExportPng}
            className="rounded-lg border border-emerald-800/70 bg-emerald-950/60 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            {isExportingPng ? 'Rendering PNG…' : 'Download PNG'}
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() => exportResultsAsCsv(exportRows, exportBaseName)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Download CSV
          </button>
          <button
            type="button"
            disabled={exportRows.length === 0}
            onClick={() => exportResultsAsJson(exportRows, exportBaseName, totalCount, title)}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
          >
            Download JSON
          </button>
        </div>

        {exportError && (
          <p className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
            PNG export error: {exportError}
          </p>
        )}
      </div>

      {/* Captured Region for PNG Export */}
      <div
        ref={captureRef}
        className="rounded-2xl border border-slate-800/80 bg-slate-950 p-4 sm:p-5"
      >
        <div className="mb-4 flex items-baseline justify-between gap-2 border-b border-slate-800/80 pb-2">
          <h3 className="text-base font-semibold text-white">{title} Rankings</h3>
          <span className="text-xs text-slate-400">
            {limit === totalCount
              ? `All ${totalCount} items`
              : `Top ${limit} of ${totalCount}${
                  visibleEntries.length > limit ? ` (+${visibleEntries.length - limit} tied)` : ''
                }`}
          </span>
        </div>

        {/* Responsive Table: [position - name - {Picture}] */}
        <div
          className={
            layoutMode === 'columns'
              ? 'columns-1 gap-4 md:columns-2 lg:columns-3 xl:columns-4 2xl:columns-5'
              : 'grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5'
          }
        >
          {visibleEntries.map((entry) => {
            const item = itemsById.get(entry.itemId);
            if (!item) return null;

            return (
              <div
                key={item.id}
                className={`grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-2.5 ${
                  layoutMode === 'columns' ? 'mb-3 break-inside-avoid' : ''
                }`}
              >
                <span className="text-center text-sm font-bold text-indigo-400">
                  #{entry.position}
                </span>
                <span className="truncate text-sm font-medium text-white" title={item.label}>
                  {item.label}
                </span>
                <img
                  src={item.imageUrl}
                  alt={item.label}
                  className="h-14 w-14 rounded-lg object-cover bg-slate-950"
                />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
