import type { RankedEntry, RankGroup, SortChoice, SortState } from '../types';

export const MAX_UNDO = 5;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function calcTotalUnits(itemCount: number): number {
  const sizes = Array.from({ length: itemCount }, () => 1);
  let total = 0;
  while (sizes.length > 1) {
    const a = sizes.shift();
    const b = sizes.shift();
    if (a === undefined || b === undefined) break;
    total += a + b;
    sizes.push(a + b);
  }
  return total;
}

export function createInitialSortState(itemIds: string[]): SortState {
  const initialLists: RankGroup[][] = shuffle(itemIds).map((id) => [[id]]);
  const totalUnits = calcTotalUnits(itemIds.length);

  if (initialLists.length <= 1) {
    return {
      queue: initialLists,
      left: [],
      right: [],
      leftIdx: 0,
      rightIdx: 0,
      merged: [],
      comparisonsDone: 0,
      completedUnits: totalUnits,
      totalUnits,
      isDone: true,
    };
  }

  const [left, right, ...rest] = initialLists;
  return {
    queue: rest,
    left,
    right,
    leftIdx: 0,
    rightIdx: 0,
    merged: [],
    comparisonsDone: 0,
    completedUnits: 0,
    totalUnits,
    isDone: false,
  };
}

export function applyChoice(state: SortState, choice: SortChoice): SortState {
  if (state.isDone) return state;

  let { leftIdx, rightIdx, completedUnits } = state;
  const merged = [...state.merged];

  if (choice === 'left') {
    const g = state.left[leftIdx++];
    merged.push(g);
    completedUnits += g.length;
  } else if (choice === 'right') {
    const g = state.right[rightIdx++];
    merged.push(g);
    completedUnits += g.length;
  } else {
    const gL = state.left[leftIdx++];
    const gR = state.right[rightIdx++];
    merged.push([...gL, ...gR]);
    completedUnits += gL.length + gR.length;
  }

  const leftExhausted = leftIdx >= state.left.length;
  const rightExhausted = rightIdx >= state.right.length;

  if (!leftExhausted && !rightExhausted) {
    return {
      ...state,
      leftIdx,
      rightIdx,
      merged,
      comparisonsDone: state.comparisonsDone + 1,
      completedUnits,
    };
  }

  // Drain any remaining groups on either side
  while (leftIdx < state.left.length) {
    const g = state.left[leftIdx++];
    merged.push(g);
    completedUnits += g.length;
  }
  while (rightIdx < state.right.length) {
    const g = state.right[rightIdx++];
    merged.push(g);
    completedUnits += g.length;
  }

  const nextQueue = [...state.queue, merged];

  if (nextQueue.length === 1) {
    return {
      queue: nextQueue,
      left: [],
      right: [],
      leftIdx: 0,
      rightIdx: 0,
      merged: [],
      comparisonsDone: state.comparisonsDone + 1,
      completedUnits,
      totalUnits: state.totalUnits,
      isDone: true,
    };
  }

  const [nextLeft, nextRight, ...rest] = nextQueue;
  return {
    queue: rest,
    left: nextLeft,
    right: nextRight,
    leftIdx: 0,
    rightIdx: 0,
    merged: [],
    comparisonsDone: state.comparisonsDone + 1,
    completedUnits,
    totalUnits: state.totalUnits,
    isDone: false,
  };
}

export function getCurrentPair(state: SortState): [string, string] | null {
  if (state.isDone) return null;
  return [state.left[state.leftIdx][0], state.right[state.rightIdx][0]];
}

export function getCurrentGroupSizes(state: SortState): [number, number] {
  if (state.isDone) return [0, 0];
  return [state.left[state.leftIdx].length, state.right[state.rightIdx].length];
}

export function getProgressPercent(state: SortState): number {
  if (state.totalUnits === 0) return 100;
  return Math.round((state.completedUnits / state.totalUnits) * 100);
}

/** Standard competition ranking for ties (e.g. 1, 1, 3, 4) */
export function getRankedEntries(state: SortState): RankedEntry[] {
  if (!state.isDone || state.queue.length === 0) return [];
  const entries: RankedEntry[] = [];
  let rank = 1;
  for (const group of state.queue[0]) {
    for (const itemId of group) {
      entries.push({ position: rank, itemId });
    }
    rank += group.length;
  }
  return entries;
}
