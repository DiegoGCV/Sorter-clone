import { describe, expect, it } from 'vitest';
import {
  applyChoice,
  createInitialSortState,
  excludeItemFromState,
  getCurrentPair,
  getProgressPercent,
  getRankedEntries,
} from '../mergeSorter';

describe('mergeSorter', () => {
  it('handles 0 and 1 items as immediately finished', () => {
    const empty = createInitialSortState([]);
    expect(empty.isDone).toBe(true);
    expect(getProgressPercent(empty)).toBe(100);
    expect(getRankedEntries(empty)).toEqual([]);

    const single = createInitialSortState(['only']);
    expect(single.isDone).toBe(true);
    expect(getProgressPercent(single)).toBe(100);
    expect(getRankedEntries(single)).toEqual([{ position: 1, itemId: 'only' }]);
  });

  it('ranks a 2-item matchup with left, right, and tie choices', () => {
    const base = createInitialSortState(['a', 'b']);
    const pair = getCurrentPair(base);
    expect(pair).not.toBeNull();
    if (!pair) return;

    const leftWin = applyChoice(base, 'left');
    expect(leftWin.isDone).toBe(true);
    expect(getProgressPercent(leftWin)).toBe(100);
    expect(getRankedEntries(leftWin)).toEqual([
      { position: 1, itemId: pair[0] },
      { position: 2, itemId: pair[1] },
    ]);

    const rightWin = applyChoice(base, 'right');
    expect(getRankedEntries(rightWin)).toEqual([
      { position: 1, itemId: pair[1] },
      { position: 2, itemId: pair[0] },
    ]);

    const tie = applyChoice(base, 'tie');
    expect(getRankedEntries(tie)).toEqual([
      { position: 1, itemId: pair[0] },
      { position: 1, itemId: pair[1] },
    ]);
  });

  it('uses competition ranking (1, 1, 3) when ties occur in larger sorts', () => {
    let state = createInitialSortState(['a', 'b', 'c']);
    let steps = 0;
    while (!state.isDone && steps < 10) {
      state = applyChoice(state, steps === 0 ? 'tie' : 'left');
      steps++;
    }
    expect(state.isDone).toBe(true);
    const positions = getRankedEntries(state).map((entry) => entry.position);
    expect(positions).toHaveLength(3);
    expect(Math.min(...positions)).toBe(1);
    expect(getProgressPercent(state)).toBe(100);
  });

  it('completes a 6-item sort preserving every item exactly once', () => {
    const ids = ['1', '2', '3', '4', '5', '6'];
    let state = createInitialSortState(ids);

    while (!state.isDone) {
      state = applyChoice(state, 'left');
    }

    expect(getProgressPercent(state)).toBe(100);
    const rankedIds = getRankedEntries(state)
      .map((entry) => entry.itemId)
      .sort();
    expect(rankedIds).toEqual(ids);
  });

  it('excludes an active item mid-sort without losing other items', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const initial = createInitialSortState(ids);
    const pair = getCurrentPair(initial);
    expect(pair).not.toBeNull();
    if (!pair) return;

    const removedId = pair[0];
    let state = excludeItemFromState(initial, removedId);

    while (!state.isDone) {
      state = applyChoice(state, 'left');
    }

    const rankedIds = getRankedEntries(state).map((entry) => entry.itemId);
    expect(rankedIds).not.toContain(removedId);
    expect(rankedIds.sort()).toEqual(ids.filter((id) => id !== removedId).sort());
  });

  it('finishes immediately if excluding leaves only 1 item', () => {
    const initial = createInitialSortState(['a', 'b']);
    const pair = getCurrentPair(initial);
    expect(pair).not.toBeNull();
    if (!pair) return;

    const afterExclude = excludeItemFromState(initial, pair[0]);
    expect(afterExclude.isDone).toBe(true);
    expect(getProgressPercent(afterExclude)).toBe(100);
    expect(getRankedEntries(afterExclude)).toEqual([{ position: 1, itemId: pair[1] }]);
  });
});
