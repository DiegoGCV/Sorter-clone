import { useEffect } from 'react';
import type { ImageFit, SortChoice, SorterItem } from '../types';

interface MatchupArenaProps {
  leftItem: SorterItem;
  rightItem: SorterItem;
  leftGroupSize: number;
  rightGroupSize: number;
  progress: number;
  comparisonsDone: number;
  undoCount: number;
  maxUndo: number;
  allowTies: boolean;
  imageFit: ImageFit;
  onImageFitChange: (fit: ImageFit) => void;
  onChoose: (choice: SortChoice) => void;
  onExclude: (itemId: string) => void;
  onUndo: () => void;
  onBackToSetup: () => void;
}

export default function MatchupArena({
  leftItem,
  rightItem,
  leftGroupSize,
  rightGroupSize,
  progress,
  comparisonsDone,
  undoCount,
  maxUndo,
  allowTies,
  imageFit,
  onImageFitChange,
  onChoose,
  onExclude,
  onUndo,
  onBackToSetup,
}: MatchupArenaProps) {
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        onChoose('left');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        onChoose('right');
      } else if (allowTies && (e.key === 'ArrowDown' || e.key === ' ')) {
        e.preventDefault();
        onChoose('tie');
      } else if (
        (e.key.toLowerCase() === 'z' && (e.ctrlKey || e.metaKey)) ||
        e.key === 'Backspace'
      ) {
        e.preventDefault();
        onUndo();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [allowTies, onChoose, onUndo]);

  const imgFitClass =
    imageFit === 'cover' ? 'object-cover w-full h-full' : 'object-contain max-h-full max-w-full';

  return (
    <div className="space-y-6">
      {/* Progress & Top Controls */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
          <span className="font-medium text-slate-200">
            Progress: <span className="text-indigo-400">{progress}%</span> · Picks made:{' '}
            {comparisonsDone}
          </span>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex overflow-hidden rounded-lg border border-slate-700 text-xs">
              <button
                type="button"
                onClick={() => onImageFitChange('contain')}
                className={`px-2.5 py-1 cursor-pointer ${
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
                className={`px-2.5 py-1 cursor-pointer ${
                  imageFit === 'cover'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                Cover
              </button>
            </div>

            <button
              type="button"
              onClick={onBackToSetup}
              className="text-xs text-slate-400 hover:text-slate-200 underline cursor-pointer"
            >
              Back to Setup
            </button>
          </div>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
          <div
            className="h-full rounded-full bg-indigo-500 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Matchup Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onChoose('left')}
            className="group flex w-full flex-col items-center rounded-2xl border-2 border-slate-800 bg-slate-900/80 p-4 transition hover:border-indigo-500 hover:bg-slate-900 cursor-pointer"
          >
            <div className="flex h-72 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950 sm:h-80">
              <img
                src={leftItem.imageUrl}
                alt={leftItem.label}
                className={`transition duration-200 group-hover:scale-[1.03] ${imgFitClass}`}
              />
            </div>
            <span className="mt-4 text-center text-lg font-semibold text-white">
              {leftItem.label}
            </span>
            {leftGroupSize > 1 && (
              <span className="mt-1 rounded-full border border-amber-800/60 bg-amber-950 px-2.5 py-0.5 text-xs text-amber-300">
                Tied group ({leftGroupSize})
              </span>
            )}
            <span className="mt-2 text-xs text-slate-500">Press ←</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onExclude(leftItem.id)}
              title="Remove this item from the current sort (clears undo history)"
              className="rounded-lg px-3 py-1 text-xs text-slate-400 hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
            >
              Exclude “{leftItem.label}”
            </button>
          </div>
        </div>

        {/* Center Actions */}
        <div className="flex flex-row items-center justify-center gap-3 md:flex-col md:pt-32">
          {allowTies && (
            <button
              type="button"
              onClick={() => onChoose('tie')}
              className="rounded-xl border border-amber-700/70 bg-amber-950/70 px-6 py-3 text-sm font-semibold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              Tie
              <span className="block text-[10px] font-normal text-amber-300/70">↓ / Space</span>
            </button>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={undoCount === 0}
            className="rounded-xl border border-slate-700 bg-slate-800 px-5 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700 disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
          >
            Undo ({undoCount}/{maxUndo})
            <span className="block text-[10px] font-normal text-slate-400">Ctrl+Z</span>
          </button>
        </div>

        <div className="space-y-2">
          <button
            type="button"
            onClick={() => onChoose('right')}
            className="group flex w-full flex-col items-center rounded-2xl border-2 border-slate-800 bg-slate-900/80 p-4 transition hover:border-indigo-500 hover:bg-slate-900 cursor-pointer"
          >
            <div className="flex h-72 w-full items-center justify-center overflow-hidden rounded-xl bg-slate-950 sm:h-80">
              <img
                src={rightItem.imageUrl}
                alt={rightItem.label}
                className={`transition duration-200 group-hover:scale-[1.03] ${imgFitClass}`}
              />
            </div>
            <span className="mt-4 text-center text-lg font-semibold text-white">
              {rightItem.label}
            </span>
            {rightGroupSize > 1 && (
              <span className="mt-1 rounded-full border border-amber-800/60 bg-amber-950 px-2.5 py-0.5 text-xs text-amber-300">
                Tied group ({rightGroupSize})
              </span>
            )}
            <span className="mt-2 text-xs text-slate-500">Press →</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => onExclude(rightItem.id)}
              title="Remove this item from the current sort (clears undo history)"
              className="rounded-lg px-3 py-1 text-xs text-slate-400 hover:bg-rose-950/60 hover:text-rose-300 cursor-pointer"
            >
              Exclude “{rightItem.label}”
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
