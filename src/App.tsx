import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ListSwitcherModal from './components/ListSwitcherModal';
import MatchupArena from './components/MatchupArena';
import ResultsTable from './components/ResultsTable';
import SettingsModal from './components/SettingsModal';
import ThemePicker from './components/ThemePicker';
import UploadAndRules from './components/UploadAndRules';
import { DEFAULT_APP_SUBTITLE, DEFAULT_APP_TITLE } from './config';
import type { ThemeId } from './themes';
import { getThemeById, loadSavedThemeId, saveThemeId } from './themes';
import type {
  CustomRulePreset,
  ImageFit,
  RegexRule,
  SortChoice,
  SorterItem,
  SortOptions,
  SortState,
} from './types';
import { loadCustomPresets, saveCustomPresets } from './utils/customPresets';
import { parseUploadBundle } from './utils/folderUpload';
import { DEFAULT_RULE, formatLabel } from './utils/labelFormatter';
import {
  applyChoice,
  createInitialSortState,
  excludeItemFromState,
  getCurrentGroupSizes,
  getCurrentPair,
  getProgressPercent,
  getRankedEntries,
  MAX_UNDO,
} from './utils/mergeSorter';
import type { AppPhase, LoadedSession, SlotSummary } from './utils/storage';
import {
  bootstrapStorage,
  deleteBlob,
  deleteSlotSession,
  loadSlotSession,
  saveBlobs,
  saveSlotSession,
  setActiveSlot,
} from './utils/storage';

const DEFAULT_OPTIONS: SortOptions = {
  allowTies: true,
  imageFit: 'contain',
};

function revokeItemUrls(items: SorterItem[]) {
  for (const item of items) {
    URL.revokeObjectURL(item.imageUrl);
  }
}

export default function App() {
  const [isHydrated, setIsHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);

  const [slots, setSlots] = useState<SlotSummary[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<string>(() => crypto.randomUUID());
  const [isListsOpen, setIsListsOpen] = useState(false);
  const isSwitchingRef = useRef(false);

  const [title, setTitle] = useState<string>(DEFAULT_APP_TITLE);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [themeId, setThemeId] = useState<ThemeId>(() => loadSavedThemeId());
  const activeTheme = useMemo(() => getThemeById(themeId), [themeId]);

  const [phase, setPhase] = useState<AppPhase>('setup');
  const [items, setItems] = useState<SorterItem[]>([]);
  const [rule, setRule] = useState<RegexRule>(DEFAULT_RULE);
  const [options, setOptions] = useState<SortOptions>(DEFAULT_OPTIONS);
  const [customPresets, setCustomPresets] = useState<CustomRulePreset[]>(() => loadCustomPresets());
  const [regexError, setRegexError] = useState<string | null>(null);
  const [sortState, setSortState] = useState<SortState | null>(null);
  const [history, setHistory] = useState<SortState[]>([]);

  const displayTitle = title.trim() || DEFAULT_APP_TITLE;

  const applyLoadedSession = useCallback(
    (slotId: string, session: LoadedSession, isCancelled?: () => boolean): boolean => {
      const restoredItems: SorterItem[] = [];
      const createdUrls: string[] = [];

      for (const metaItem of session.meta.items) {
        const blob = session.blobsById.get(metaItem.id);
        if (!blob) continue;
        const imageUrl = URL.createObjectURL(blob);
        createdUrls.push(imageUrl);
        restoredItems.push({ ...metaItem, imageUrl });
      }

      if (isCancelled?.()) {
        for (const url of createdUrls) {
          URL.revokeObjectURL(url);
        }
        return false;
      }

      if (restoredItems.length === 0) {
        return false;
      }

      setActiveSlotId(slotId);
      setTitle(session.meta.title?.trim() || DEFAULT_APP_TITLE);
      setOptions(session.meta.options ?? DEFAULT_OPTIONS);
      setItems((prev) => {
        revokeItemUrls(prev);
        return restoredItems;
      });
      setRule(session.meta.rule);
      setRegexError(formatLabel('Tamamo-cross.png', session.meta.rule).error);
      setLastSavedAt(session.meta.savedAt);

      const hasAllItems = restoredItems.length === session.meta.items.length;
      if (hasAllItems && session.meta.sortState) {
        setSortState(session.meta.sortState);
        setHistory(session.meta.history.slice(-MAX_UNDO));
        setPhase(session.meta.phase);
      } else {
        setSortState(null);
        setHistory([]);
        setPhase('setup');
      }
      return true;
    },
    [],
  );

  const resetToEmptySlot = useCallback((nextSlotId: string) => {
    setActiveSlotId(nextSlotId);
    setItems((prev) => {
      revokeItemUrls(prev);
      return [];
    });
    setTitle(DEFAULT_APP_TITLE);
    setRule(DEFAULT_RULE);
    setRegexError(null);
    setOptions(DEFAULT_OPTIONS);
    setSortState(null);
    setHistory([]);
    setLastSavedAt(null);
    setPhase('setup');
  }, []);

  useEffect(() => {
    document.title = displayTitle;
  }, [displayTitle]);

  useEffect(() => {
    document.documentElement.dataset.theme = themeId;
    saveThemeId(themeId);
  }, [themeId]);

  useEffect(() => {
    saveCustomPresets(customPresets);
  }, [customPresets]);

  // Bootstrap multi-list IndexedDB once on mount (migrating legacy single session cleanly)
  useEffect(() => {
    let cancelled = false;

    async function hydrate() {
      try {
        const boot = await bootstrapStorage();
        if (cancelled) return;

        setSlots(boot.slots);
        if (boot.activeSlotId && boot.activeSession) {
          applyLoadedSession(boot.activeSlotId, boot.activeSession, () => cancelled);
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
  }, [applyLoadedSession]);

  // Auto-save active slot metadata (never re-writes image blobs)
  useEffect(() => {
    if (!isHydrated || isSwitchingRef.current) return;

    if (items.length === 0) {
      setLastSavedAt(null);
      return;
    }

    const now = Date.now();
    saveSlotSession(activeSlotId, {
      title,
      options,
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
      .then((nextSlots) => {
        setSlots(nextSlots);
        setLastSavedAt(now);
        setStorageWarning(null);
      })
      .catch(() => {
        setStorageWarning('Could not save session locally (storage may be full or blocked).');
      });
  }, [isHydrated, activeSlotId, title, options, phase, rule, items, sortState, history]);

  const itemsById = useMemo(() => {
    const map = new Map<string, SorterItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    return map;
  }, [items]);

  const handleSelectSlot = useCallback(
    async (slotId: string) => {
      if (slotId === activeSlotId) {
        setIsListsOpen(false);
        return;
      }

      isSwitchingRef.current = true;
      try {
        const session = await loadSlotSession(slotId);
        await setActiveSlot(slotId);
        if (session) {
          applyLoadedSession(slotId, session);
        } else {
          resetToEmptySlot(slotId);
        }
        setIsListsOpen(false);
      } catch {
        setStorageWarning('Failed to load the selected list.');
      } finally {
        isSwitchingRef.current = false;
      }
    },
    [activeSlotId, applyLoadedSession, resetToEmptySlot],
  );

  const handleCreateNewSlot = useCallback(() => {
    isSwitchingRef.current = true;
    resetToEmptySlot(crypto.randomUUID());
    setIsListsOpen(false);
    queueMicrotask(() => {
      isSwitchingRef.current = false;
    });
  }, [resetToEmptySlot]);

  const handleDeleteSlot = useCallback(
    async (slotId: string) => {
      isSwitchingRef.current = true;
      try {
        const nextSlots = await deleteSlotSession(slotId);
        setSlots(nextSlots);

        if (slotId === activeSlotId) {
          if (nextSlots.length > 0) {
            const fallbackId = nextSlots[0].id;
            const session = await loadSlotSession(fallbackId);
            if (session) {
              applyLoadedSession(fallbackId, session);
            } else {
              resetToEmptySlot(fallbackId);
            }
          } else {
            resetToEmptySlot(crypto.randomUUID());
          }
        }
      } catch {
        setStorageWarning('Could not delete the saved list.');
      } finally {
        isSwitchingRef.current = false;
      }
    },
    [activeSlotId, applyLoadedSession, resetToEmptySlot],
  );

  const handleUploadFiles = useCallback(
    async (files: File[], droppedFolderName: string | null) => {
      if (files.length === 0) return;

      const bundle = await parseUploadBundle(files, droppedFolderName);
      const effectiveRule: RegexRule = bundle.detectedRule
        ? { ...rule, ...bundle.detectedRule }
        : rule;

      if (bundle.detectedRule) {
        setRule(effectiveRule);
        setRegexError(formatLabel('Tamamo-cross.png', effectiveRule).error);
      }

      if (
        bundle.detectedTitle &&
        (items.length === 0 || title.trim() === '' || title === DEFAULT_APP_TITLE)
      ) {
        setTitle(bundle.detectedTitle);
      }

      if (bundle.imageFiles.length === 0) return;

      const blobEntries: Array<{ id: string; blob: Blob }> = [];
      const newItems: SorterItem[] = bundle.imageFiles.map((file) => {
        const id = crypto.randomUUID();
        blobEntries.push({ id, blob: file });
        const formatted = formatLabel(file.name, effectiveRule);
        return {
          id,
          fileName: file.name,
          label: formatted.label,
          imageUrl: URL.createObjectURL(file),
          isManuallyEdited: false,
        };
      });

      saveBlobs(blobEntries).catch(() => {
        setStorageWarning('Images loaded, but could not persist them locally (storage full?).');
      });

      setItems((prev) => [...prev, ...newItems]);
    },
    [rule, items.length, title],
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

  const handleSaveCustomPreset = useCallback((name: string, ruleToSave: RegexRule) => {
    setCustomPresets((prev) => [
      ...prev,
      { id: crypto.randomUUID(), name, rule: { ...ruleToSave } },
    ]);
  }, []);

  const handleDeleteCustomPreset = useCallback((id: string) => {
    setCustomPresets((prev) => prev.filter((preset) => preset.id !== id));
  }, []);

  const handleImageFitChange = useCallback((imageFit: ImageFit) => {
    setOptions((prev) => ({ ...prev, imageFit }));
  }, []);

  const handleItemLabelChange = useCallback((id: string, label: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, label, isManuallyEdited: true } : item)),
    );
  }, []);

  const handleRemoveItem = useCallback(
    (id: string) => {
      deleteBlob(id).catch(() => {});

      setItems((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) URL.revokeObjectURL(target.imageUrl);
        const next = prev.filter((item) => item.id !== id);
        if (next.length === 0) {
          deleteSlotSession(activeSlotId)
            .then((nextSlots) => setSlots(nextSlots))
            .catch(() => {});
          setSortState(null);
          setHistory([]);
        }
        return next;
      });

      setSortState((prev) => (prev ? excludeItemFromState(prev, id) : null));
      setHistory([]);
    },
    [activeSlotId],
  );

  const handleExcludeDuringSort = useCallback(
    (id: string) => {
      deleteBlob(id).catch(() => {});

      setItems((prev) => {
        const target = prev.find((item) => item.id === id);
        if (target) URL.revokeObjectURL(target.imageUrl);
        return prev.filter((item) => item.id !== id);
      });

      if (!sortState) return;
      const nextSort = excludeItemFromState(sortState, id);
      setSortState(nextSort);
      setHistory([]);
      if (nextSort.isDone) {
        setPhase('results');
      }
    },
    [sortState],
  );

  const handleClearAll = useCallback(async () => {
    await handleDeleteSlot(activeSlotId);
  }, [activeSlotId, handleDeleteSlot]);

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
        Loading saved lists…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-baseline gap-3">
            {isEditingTitle ? (
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => setIsEditingTitle(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    setIsEditingTitle(false);
                  }
                }}
                ref={(input) => input?.focus()}
                aria-label="Edit sorter title"
                className="rounded-lg border border-indigo-500 bg-slate-900 px-2.5 py-0.5 text-2xl font-bold tracking-tight text-white focus:outline-none"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingTitle(true)}
                title="Click to rename"
                className="text-left text-2xl font-bold tracking-tight text-white hover:text-indigo-400 cursor-pointer"
              >
                {displayTitle}
              </button>
            )}
            {lastSavedAt && (
              <span className="text-xs text-emerald-400/90">
                Saved ·{' '}
                {new Date(lastSavedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
            <span className="hidden xl:inline">{DEFAULT_APP_SUBTITLE}</span>

            {sortState && phase === 'setup' && items.length >= 2 && !sortState.isDone && (
              <button
                type="button"
                onClick={() => setPhase('sorting')}
                className="rounded border border-indigo-700/70 bg-indigo-950/70 px-2.5 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-900/70 cursor-pointer"
              >
                Resume Sort ({getProgressPercent(sortState)}%)
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsListsOpen(true)}
              className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 cursor-pointer"
            >
              Lists ({slots.length})
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              className="rounded-full border border-slate-700 bg-slate-900/80 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-indigo-500 cursor-pointer"
            >
              ⚙ Settings
            </button>

            <ThemePicker themeId={themeId} onChange={setThemeId} />
          </div>
        </header>

        {storageWarning && (
          <div className="mb-6 rounded-lg border border-amber-800/70 bg-amber-950/50 px-4 py-2.5 text-xs text-amber-300">
            {storageWarning}
          </div>
        )}

        {phase === 'setup' && (
          <UploadAndRules
            items={items}
            rule={rule}
            options={options}
            onUploadFiles={handleUploadFiles}
            onOpenSettings={() => setIsSettingsOpen(true)}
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
            allowTies={options.allowTies}
            imageFit={options.imageFit}
            onImageFitChange={handleImageFitChange}
            onChoose={handleChoose}
            onExclude={handleExcludeDuringSort}
            onUndo={handleUndo}
            onBackToSetup={() => setPhase('setup')}
          />
        )}

        {phase === 'results' && (
          <ResultsTable
            title={displayTitle}
            exportBg={activeTheme.exportBg}
            imageFit={options.imageFit}
            entries={rankedEntries}
            itemsById={itemsById}
            onImageFitChange={handleImageFitChange}
            onSortAgain={handleStartSorting}
            onBackToSetup={() => setPhase('setup')}
          />
        )}
      </div>

      <SettingsModal
        isOpen={isSettingsOpen}
        title={title}
        rule={rule}
        regexError={regexError}
        options={options}
        sampleFileName={items[0]?.fileName ?? 'Tamamo-cross.png'}
        hasItems={items.length > 0}
        customPresets={customPresets}
        onClose={() => setIsSettingsOpen(false)}
        onTitleChange={setTitle}
        onRuleChange={handleRuleChange}
        onOptionsChange={setOptions}
        onReapplyRuleToAll={handleReapplyRuleToAll}
        onSaveCustomPreset={handleSaveCustomPreset}
        onDeleteCustomPreset={handleDeleteCustomPreset}
      />

      <ListSwitcherModal
        isOpen={isListsOpen}
        slots={slots}
        activeSlotId={activeSlotId}
        onClose={() => setIsListsOpen(false)}
        onSelectSlot={handleSelectSlot}
        onCreateNewSlot={handleCreateNewSlot}
        onDeleteSlot={handleDeleteSlot}
      />
    </div>
  );
}
