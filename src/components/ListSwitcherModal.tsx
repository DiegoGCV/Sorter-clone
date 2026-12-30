import { useEffect } from 'react';
import type { SlotSummary } from '../utils/storage';

interface ListSwitcherModalProps {
  isOpen: boolean;
  slots: SlotSummary[];
  activeSlotId: string;
  onClose: () => void;
  onSelectSlot: (slotId: string) => void;
  onCreateNewSlot: () => void;
  onDeleteSlot: (slotId: string) => void;
}

function formatPhaseBadge(slot: SlotSummary): { label: string; className: string } {
  if (slot.phase === 'results') {
    return {
      label: 'Results Ready',
      className: 'border-emerald-800/70 bg-emerald-950/60 text-emerald-300',
    };
  }
  if (slot.phase === 'sorting') {
    return {
      label: `Sorting · ${slot.progress}%`,
      className: 'border-indigo-700/70 bg-indigo-950/70 text-indigo-300',
    };
  }
  return {
    label: 'Setup',
    className: 'border-slate-700 bg-slate-800 text-slate-300',
  };
}

export default function ListSwitcherModal({
  isOpen,
  slots,
  activeSlotId,
  onClose,
  onSelectSlot,
  onCreateNewSlot,
  onDeleteSlot,
}: ListSwitcherModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="list-switcher-title"
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 id="list-switcher-title" className="text-lg font-semibold text-white">
              Saved Lists ({slots.length})
            </h2>
            <p className="text-xs text-slate-400">
              Keep multiple sorters saved side-by-side on this device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saved lists"
            className="rounded-lg px-2.5 py-1 text-sm text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <button
          type="button"
          onClick={onCreateNewSlot}
          className="w-full rounded-xl border border-dashed border-indigo-500/70 bg-indigo-950/50 px-4 py-3 text-sm font-medium text-indigo-300 hover:bg-indigo-900/50 cursor-pointer"
        >
          + Create New Empty List
        </button>

        {slots.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">
            No saved lists yet. Upload images to automatically save your first list!
          </p>
        ) : (
          <div className="space-y-2">
            {slots.map((slot) => {
              const isActive = slot.id === activeSlotId;
              const badge = formatPhaseBadge(slot);
              return (
                <div
                  key={slot.id}
                  className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                    isActive
                      ? 'border-indigo-500 bg-indigo-950/50'
                      : 'border-slate-800 bg-slate-950/70 hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectSlot(slot.id)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold text-white">
                        {slot.title}
                      </span>
                      {isActive && (
                        <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-medium text-white">
                          Active
                        </span>
                      )}
                    </div>

                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span>{slot.itemCount} items</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span>
                        {new Date(slot.savedAt).toLocaleDateString([], {
                          month: 'short',
                          day: 'numeric',
                        })}{' '}
                        {new Date(slot.savedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    title={`Delete ${slot.title}`}
                    aria-label={`Delete list ${slot.title}`}
                    onClick={() => onDeleteSlot(slot.id)}
                    className="rounded-lg px-2.5 py-1.5 text-xs text-slate-400 hover:bg-rose-950 hover:text-rose-300 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
