import { useCallback, useEffect, useMemo, useState } from 'react';
import MatchupArena from './components/MatchupArena';
import ResultsTable from './components/ResultsTable';
import UploadAndRules from './components/UploadAndRules';
import { DEFAULT_APP_SUBTITLE, DEFAULT_APP_TITLE } from './config';
import type { RegexRule, SortChoice, SorterItem, SortState } from './types';
import { DEFAULT_RULE, formatLabel } from './utils/labelFormatter';
import {
  applyChoice,
  createInitialSortState,
  getCurrentGroupSizes,
  getCurrentPair,
  getProgressPercent,
  getRankedEntries,
  MAX_UNDO,
} from './utils/mergeSorter';
import type { AppPhase } from './utils/storage';
import {
  clearSavedSession,
  deleteBlob,
  loadSession,
  saveBlobs,
  saveSessionMeta,
} from './utils/storage';

const IMAGE_EXTENSION_REGEX = /\.(png|jpe?g|webp|gif|avif|bmp|svg)$/i;

function isImageFile(file: File): boolean {
  return file.type.startsWith('image/') || IMAGE_EXTENSION_REGEX.test(file.name);
}

export default function App() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const [phase, setPhase] = useState<AppPhase>('setup');
  const [title, setTitle] = useState<string>(DEFAULT_APP_TITLE);
  const displayTitle = title.trim() || DEFAULT_APP_TITLE;

  useEffect(() => {
    document.title = displayTitle;
  }, [displayTitle]);
  const [items, setItems] = useState<SorterItem[]>([]);
  const [rule, setRule] = useState<RegexRule>(DEFAULT_RULE);
  const [regexError, setRegexError] = useState<string | null>(null);
  const [sortState, setSortState] = useState<SortState | null>(null);
  const [history, setHistory] = useState<SortState[]>([]);

  // Restore saved session from IndexedDB once on mount
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const session = await loadSession();
        if (!session) return;

        const restoredItems: SorterItem[] = [];
        const createdUrls: string[] = [];

        for (const metaItem of session.meta.items) {
          const blob = session.blobsById.get(metaItem.id);
          if (!blob) continue;
          const imageUrl = URL.createObjectURL(blob);
          createdUrls.push(imageUrl);
          restoredItems.push({
            ...metaItem,
            imageUrl,
          });
        }

        if (cancelled) {
          for (const url of createdUrls) {
            URL.revokeObjectURL(url);
          }
          return;
        }

        if (restoredItems.length === 0) return;

        if (session.meta.title?.trim()) {
          setTitle(session.meta.title);
        }
        setItems(restoredItems);
        setRule(session.meta.rule);
        setRegexError(formatLabel('Tamamo-cross.png', session.meta.rule).error);
        setLastSavedAt(session.meta.savedAt);

        // Only restore sorting/results phase if all items still have valid blobs
        const hasAllItems = restoredItems.length === session.meta.items.length;
        if (hasAllItems && session.meta.sortState) {
          setSortState(session.meta.sortState);
          setHistory(session.meta.history.slice(-MAX_UNDO));
          setPhase(session.meta.phase);
        } else {
          setPhase('setup');
        }
      } catch {
        if (!cancelled) {
          setStorageWarning('Local session storage is unavailable in this browser context.');
        }
      } finally {
        if (!cancelled) {
          setIsHydrated(true);
        }
      }
    }

    hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  // Auto-save lightweight metadata (never re-writes image blobs)
  useEffect(() => {
    if (!isHydrated) return;

    if (items.length === 0) {
      setLastSavedAt(null);
      return;
    }

    const now = Date.now();
    saveSessionMeta({
      title,
      phase,
      rule,
      items: items.map(({ id, fileName, label, isManuallyEdited }) => ({
        id,
        fileName,
        label,
        isManuallyEdited,
      })),
      sortState,
      history,
      savedAt: now,
    })
      .then(() => {
        setLastSavedAt(now);
        setStorageWarning(null);
      })
      .catch(() => {
        setStorageWarning('Could not save session locally (storage may be full or blocked).');
      });
  }, [isHydrated, phase, rule, items, sortState, history, title]);

  const itemsById = useMemo(() => {
    const map = new Map<string, SorterItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const handleFilesSelected = useCallback(
    (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;

      const imageFiles = Array.from(fileList)
        .filter(isImageFile)
        .sort((a, b) => a.name.localeCompare(b.name));

      const blobEntries: Array<{ id: string; blob: Blob }> = [];
      const newItems: SorterItem[] = imageFiles.map((file) => {
        const id = crypto.randomUUID();
        blobEntries.push({ id, blob: file });
        const formatted = formatLabel(file.name, rule);
        return {
          id,
          fileName: file.name,
          label: formatted.label,
          imageUrl: URL.createObjectURL(file),
          isManuallyEdited: false,
        };
      });

      // Persist image blobs first, then update state (auto-save writes metadata)
      saveBlobs(blobEntries).catch(() => {
        setStorageWarning('Images loaded, but could not persist them locally (storage full?).');
      });

      setItems((prev) => [...prev, ...newItems]);
    },
    [rule],
  );

  const handleRuleChange = useCallback((nextRule: RegexRule) => {
    setRule(nextRule);
    const testResult = formatLabel('Tamamo-cross.png', nextRule);
    setRegexError(testResult.error);

    if (testResult.error) return;

    setItems((prev) =>
      prev.map((item) => {
        if (item.isManuallyEdited) return item;
        return {
          ...item,
          label: formatLabel(item.fileName, nextRule).label,
        };
      }),
    );
  }, []);

  const handleReapplyRuleToAll = useCallback(() => {
    const testResult = formatLabel('Tamamo-cross.png', rule);
    setRegexError(testResult.error);
    if (testResult.error) return;

    setItems((prev) =>
      prev.map((item) => ({
        ...item,
        label: formatLabel(item.fileName, rule).label,
        isManuallyEdited: false,
      })),
    );
  }, [rule]);

  const handleItemLabelChange = useCallback((id: string, label: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label, isManuallyEdited: true } : item)),
    );
  }, []);

  const handleRemoveItem = useCallback((id: string) => {
    deleteBlob(id).catch(() => {
      // Non-fatal: metadata will still exclude the deleted item
    });

    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.imageUrl);
      }
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        clearSavedSession().catch(() => {});
        setSortState(null);
        setHistory([]);
      }
      return next;
    });
  }, []);

  const handleClearAll = useCallback(() => {
    clearSavedSession().catch(() => {
      setStorageWarning('Could not clear saved local storage.');
    });

    setItems((prev) => {
      for (const item of prev) {
        URL.revokeObjectURL(item.imageUrl);
      }
      return [];
    });
    setSortState(null);
    setHistory([]);
    setLastSavedAt(null);
    setPhase('setup');
    setTitle(DEFAULT_APP_TITLE);
  }, []);

  const handleStartSorting = useCallback(() => {
    if (items.length < 2) return;
    const initial = createInitialSortState(items.map((item) => item.id));
    setSortState(initial);
    setHistory([]);
    setPhase(initial.isDone ? 'results' : 'sorting');
  }, [items]);

  const handleChoose = useCallback(
    (choice: SortChoice) => {
      if (!sortState || sortState.isDone) return;
      const next = applyChoice(sortState, choice);
      setHistory((prev) => [...prev, sortState].slice(-MAX_UNDO));
      setSortState(next);
      if (next.isDone) {
        setPhase('results');
      }
    },
    [sortState],
  );

  const handleUndo = useCallback(() => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setSortState(previous);
    setPhase('sorting');
  }, [history]);

  const currentPair = sortState ? getCurrentPair(sortState) : null;
  const leftItem = currentPair ? itemsById.get(currentPair[0]) : undefined;
  const rightItem = currentPair ? itemsById.get(currentPair[1]) : undefined;
  const [leftGroupSize, rightGroupSize] = sortState ? getCurrentGroupSizes(sortState) : [0, 0];
  const rankedEntries = sortState ? getRankedEntries(sortState) : [];

  if (!isHydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading saved session…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-800 pb-4">
          <div className="flex items-baseline gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-white">{displayTitle}</h1>
            {lastSavedAt && (
              <span className="text-xs text-emerald-400/90">
                Saved locally ·{' '}
                {new Date(lastSavedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-500">
            <span>{DEFAULT_APP_SUBTITLE}</span>
            {sortState && phase === 'setup' && items.length >= 2 && !sortState.isDone && (
              <button
                type="button"
                onClick={() => setPhase('sorting')}
                className="rounded border border-indigo-700/70 bg-indigo-950/70 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-900/70 cursor-pointer"
              >
                Resume Sort ({getProgressPercent(sortState)}%)
              </button>
            )}
          </div>
        </header>

        {storageWarning && (
          <div className="mb-6 rounded-lg border border-amber-800/70 bg-amber-950/50 px-4 py-2.5 text-xs text-amber-300">
            {storageWarning}
          </div>
        )}

        {phase === 'setup' && (
          <UploadAndRules
            title={title}
            items={items}
            rule={rule}
            regexError={regexError}
            onTitleChange={setTitle}
            onFilesSelected={handleFilesSelected}
            onRuleChange={handleRuleChange}
            onReapplyRuleToAll={handleReapplyRuleToAll}
            onItemLabelChange={handleItemLabelChange}
            onRemoveItem={handleRemoveItem}
            onClearAll={handleClearAll}
            onStartSorting={handleStartSorting}
          />
        )}

        {phase === 'sorting' && sortState && leftItem && rightItem && (
          <MatchupArena
            leftItem={leftItem}
            rightItem={rightItem}
            leftGroupSize={leftGroupSize}
            rightGroupSize={rightGroupSize}
            progress={getProgressPercent(sortState)}
            comparisonsDone={sortState.comparisonsDone}
            undoCount={history.length}
            maxUndo={MAX_UNDO}
            onChoose={handleChoose}
            onUndo={handleUndo}
            onBackToSetup={() => setPhase('setup')}
          />
        )}

        {phase === 'results' && (
          <ResultsTable
            title={displayTitle}
            entries={rankedEntries}
            itemsById={itemsById}
            onSortAgain={handleStartSorting}
            onBackToSetup={() => setPhase('setup')}
          />
        )}
      </div>
    </div>
  );
}
