import { useMemo, useRef, useState } from 'react';
import { slugifyTitle } from '../config';
import type { ImageFit, PreviousRankingData, RankedEntry, SorterItem } from '../types';
import type { ExportRow } from '../utils/exportResults';
import {
  copyResultsAsText,
  exportResultsAsCsv,
  exportResultsAsJson,
  exportResultsAsPng,
  parsePreviousResultsJson,
} from '../utils/exportResults';
import { getTopNOptions } from '../utils/topNOptions';

interface ResultsTableProps {
  title: string;
  exportBg: string;
  imageFit: ImageFit;
  entries: RankedEntry[];
  itemsById: Map<string, SorterItem>;
  onImageFitChange: (fit: ImageFit) => void;
  onSortAgain: () => void;
  onBackToSetup: () => void;
}

type LayoutMode = 'columns' | 'grid' | 'tier';

const TIER_DEFS = [
  { key: 'S', bg: 'bg-rose-600 text-white' },
  { key: 'A', bg: 'bg-amber-500 text-slate-950' },
  { key: 'B', bg: 'bg-yellow-400 text-slate-950' },
  { key: 'C', bg: 'bg-emerald-500 text-slate-950' },
  { key: 'D', bg: 'bg-sky-500 text-slate-950' },
] as const;

function getTierIndex(position: number, total: number): number {
  if (total <= 1) return 0;
  const percentile = (position - 1) / total;
  if (percentile < 0.15) return 0;
  if (percentile < 0.35) return 1;
  if (percentile < 0.6) return 2;
  if (percentile < 0.8) return 3;
  return 4;
}

function getDelta(
  item: SorterItem,
  currentPos: number,
  previous: PreviousRankingData | null,
): { label: string; className: string } | null {
  if (!previous) return null;
  const prevPos =
    previous.byFileName.get(item.fileName.toLowerCase()) ??
    previous.byLabel.get(item.label.toLowerCase());

  if (prevPos === undefined) {
    return {
      label: 'NEW',
      className: 'border-indigo-700/70 bg-indigo-950/70 text-indigo-300',
    };
  }
  const diff = prevPos - currentPos;
  if (diff > 0) {
    return {
      label: `↑${diff}`,
      className: 'border-emerald-800/70 bg-emerald-950/60 text-emerald-300',
    };
  }
  if (diff < 0) {
    return {
      label: `↓${Math.abs(diff)}`,
      className: 'border-rose-800/70 bg-rose-950/60 text-rose-300',
    };
  }
  return {
    label: '=',
    className: 'border-slate-700 bg-slate-800 text-slate-400',
  };
}

function getPodiumBorder(position: number): string {
  if (position === 1) return 'border-amber-400/80';
  if (position === 2) return 'border-slate-300/80';
  if (position === 3) return 'border-orange-500/80';
  return 'border-slate-800';
}

export default function ResultsTable({
  title,
  exportBg,
  imageFit,
  entries,
  itemsById,
  onImageFitChange,
  onSortAgain,
  onBackToSetup,
}: ResultsTableProps) {
  const totalCount = entries.length;
  const topNOptions = useMemo(() => getTopNOptions(totalCount), [totalCount]);
  const [limit, setLimit] = useState<number>(totalCount);
  const [includeCutoffTies, setIncludeCutoffTies] = useState<boolean>(false);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('columns');
  const [showPodium, setShowPodium] = useState<boolean>(true);
  const [isExportingPng, setIsExportingPng] = useState<boolean>(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState<string | null>(null);
  const [previousData, setPreviousData] = useState<PreviousRankingData | null>(null);
  const [compareError, setCompareError] = useState<string | null>(null);

  const captureRef = useRef<HTMLDivElement>(null);
  const compareInputRef = useRef<HTMLInputElement>(null);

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

  const podiumEntries = useMemo(() => {
    if (!showPodium || layoutMode === 'tier' || visibleEntries.length < 3) return [];
    return visibleEntries.slice(0, 3);
  }, [showPodium, layoutMode, visibleEntries]);

  const tierBuckets = useMemo(() => {
    const buckets: Array<Array<{ entry: RankedEntry; item: SorterItem }>> = TIER_DEFS.map(() => []);
    for (const entry of visibleEntries) {
      const item = itemsById.get(entry.itemId);
      if (!item) continue;
      const idx = getTierIndex(entry.position, visibleEntries.length);
      buckets[idx].push({ entry, item });
    }
    return buckets;
  }, [visibleEntries, itemsById]);

  const slug = slugifyTitle(title);
  const exportBaseName = limit === totalCount ? `${slug}-results` : `${slug}-top-${limit}`;

  const imgFitClass = imageFit === 'cover' ? 'object-cover' : 'object-contain';

  async function handleExportPng() {
    if (!captureRef.current || isExportingPng) return;
    setIsExportingPng(true);
    setExportError(null);
    try {
      await exportResultsAsPng(captureRef.current, exportBaseName, exportBg);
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

  async function handleCopy(format: 'plain' | 'markdown') {
    try {
      await copyResultsAsText(exportRows, title, format);
      setCopyFeedback(format === 'markdown' ? 'Copied Markdown!' : 'Copied Text!');
      setTimeout(() => setCopyFeedback(null), 2000);
    } catch {
      setExportError('Clipboard access was denied by the browser.');
    }
  }

  async function handleImportCompare(file: File | undefined) {
    if (!file) return;
    setCompareError(null);
    try {
      const text = await file.text();
      setPreviousData(parsePreviousResultsJson(text, file.name));
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Could not parse JSON file.');
    }
  }

  return (
    <div className="space-y-6">
      {/* Controls Bar */}
      <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-lg font-semibold text-white">Results</h2>

            <label className="flex items-center gap-2 text-sm text-slate-300">
              Show:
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
              Cutoff ties
            </label>

            <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
              <input
                type="checkbox"
                checked={showPodium}
                onChange={(e) => setShowPodium(e.target.checked)}
                className="h-4 w-4 rounded accent-indigo-500"
              />
              Top-3 podium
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
              <button
                type="button"
                onClick={() => setLayoutMode('tier')}
                className={`px-3 py-1.5 cursor-pointer ${
                  layoutMode === 'tier'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Tier List
              </button>
            </div>

            <div className="flex overflow-hidden rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => onImageFitChange('contain')}
                className={`px-2.5 py-1.5 cursor-pointer ${
                  imageFit === 'contain'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Contain
              </button>
              <button
                type="button"
                onClick={() => onImageFitChange('cover')}
                className={`px-2.5 py-1.5 cursor-pointer ${
                  imageFit === 'cover'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cover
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

        {/* Export & Compare Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-medium text-slate-400">Export:</span>
            <button
              type="button"
              disabled={isExportingPng || exportRows.length === 0}
              onClick={handleExportPng}
              className="rounded-lg border border-emerald-800/70 bg-emerald-950/60 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-900/60 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              {isExportingPng ? 'Rendering PNG…' : 'PNG'}
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => exportResultsAsCsv(exportRows, exportBaseName)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              CSV
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => exportResultsAsJson(exportRows, exportBaseName, totalCount, title)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              JSON
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => handleCopy('plain')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Copy Text
            </button>
            <button
              type="button"
              disabled={exportRows.length === 0}
              onClick={() => handleCopy('markdown')}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Copy Markdown
            </button>
            {copyFeedback && (
              <span className="text-xs font-medium text-emerald-400">{copyFeedback}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={compareInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                handleImportCompare(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => compareInputRef.current?.click()}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 hover:bg-slate-700 cursor-pointer"
            >
              Compare Previous JSON
            </button>
            {previousData && (
              <button
                type="button"
                onClick={() => setPreviousData(null)}
                className="rounded-lg border border-indigo-700/70 bg-indigo-950/70 px-2.5 py-1.5 text-xs text-indigo-300 hover:bg-indigo-900/70 cursor-pointer"
              >
                {previousData.sourceName} ✕
              </button>
            )}
          </div>
        </div>

        {(exportError || compareError) && (
          <p className="rounded-lg border border-rose-800 bg-rose-950/60 px-3 py-2 text-xs text-rose-300">
            {exportError ?? compareError}
          </p>
        )}
      </div>

      {/* Captured Region for PNG Export */}
      <div
        ref={captureRef}
        className="rounded-2xl border border-slate-800/80 bg-slate-950 p-4 sm:p-5 space-y-5"
      >
        <div className="flex items-baseline justify-between gap-2 border-b border-slate-800/80 pb-2">
          <h3 className="text-base font-semibold text-white">{title} Rankings</h3>
          <span className="text-xs text-slate-400">
            {limit === totalCount
              ? `All ${totalCount} items`
              : `Top ${limit} of ${totalCount}${
                  visibleEntries.length > limit ? ` (+${visibleEntries.length - limit} tied)` : ''
                }`}
          </span>
        </div>

        {/* Top-3 Podium */}
        {podiumEntries.length === 3 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {podiumEntries.map((entry) => {
              const item = itemsById.get(entry.itemId);
              if (!item) return null;
              const delta = getDelta(item, entry.position, previousData);
              return (
                <div
                  key={`podium-${item.id}`}
                  className={`flex flex-col items-center rounded-xl border-2 bg-slate-900/90 p-3 ${getPodiumBorder(
                    entry.position,
                  )}`}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-sm font-bold text-indigo-400">#{entry.position}</span>
                    {delta && (
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${delta.className}`}
                      >
                        {delta.label}
                      </span>
                    )}
                  </div>
                  <div className="flex h-36 w-full items-center justify-center overflow-hidden rounded-lg bg-slate-950">
                    <img
                      src={item.imageUrl}
                      alt={item.label}
                      className={`h-full w-full ${imgFitClass}`}
                    />
                  </div>
                  <span className="mt-2.5 truncate text-center text-sm font-semibold text-white max-w-full">
                    {item.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Main Output */}
        {layoutMode === 'tier' ? (
          <div className="space-y-2">
            {TIER_DEFS.map((tier, idx) => {
              const members = tierBuckets[idx];
              if (members.length === 0) return null;
              return (
                <div
                  key={tier.key}
                  className="flex items-stretch overflow-hidden rounded-xl border border-slate-800 bg-slate-900/70"
                >
                  <div
                    className={`flex w-14 shrink-0 items-center justify-center text-lg font-bold ${tier.bg}`}
                  >
                    {tier.key}
                  </div>
                  <div className="flex flex-wrap gap-2 p-2.5">
                    {members.map(({ entry, item }) => {
                      const delta = getDelta(item, entry.position, previousData);
                      return (
                        <div
                          key={item.id}
                          title={`#${entry.position} ${item.label}`}
                          className="flex w-20 flex-col items-center rounded-lg border border-slate-800 bg-slate-950/90 p-1.5"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.label}
                            className={`h-16 w-16 rounded bg-slate-900 ${imgFitClass}`}
                          />
                          <span className="mt-1 w-full truncate text-center text-[10px] font-medium text-white">
                            {item.label}
                          </span>
                          <span className="text-[9px] text-slate-400">
                            #{entry.position}
                            {delta ? ` ${delta.label}` : ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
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
              const delta = getDelta(item, entry.position, previousData);

              return (
                <div
                  key={item.id}
                  className={`grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3 rounded-xl border bg-slate-900/80 p-2.5 ${getPodiumBorder(
                    entry.position,
                  )} ${layoutMode === 'columns' ? 'mb-3 break-inside-avoid' : ''}`}
                >
                  <div className="flex flex-col items-center">
                    <span className="text-center text-sm font-bold text-indigo-400">
                      #{entry.position}
                    </span>
                    {delta && (
                      <span
                        className={`mt-0.5 rounded-full border px-1.5 text-[9px] font-semibold ${delta.className}`}
                      >
                        {delta.label}
                      </span>
                    )}
                  </div>
                  <span className="truncate text-sm font-medium text-white" title={item.label}>
                    {item.label}
                  </span>
                  <img
                    src={item.imageUrl}
                    alt={item.label}
                    className={`h-14 w-14 rounded-lg bg-slate-950 ${imgFitClass}`}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
