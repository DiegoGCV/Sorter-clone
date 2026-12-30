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

function filterSublist(sublist: RankGroup[], excludedId: string): RankGroup[] {
  return sublist
    .map((group) => group.filter((id) => id !== excludedId))
    .filter((group) => group.length > 0);
}

function countSublistItems(sublist: RankGroup[]): number {
  return sublist.reduce((sum, group) => sum + group.length, 0);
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
      completedUnits: state.totalUnits,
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

export function excludeItemFromState(state: SortState, excludedId: string): SortState {
  if (state.isDone) {
    const nextQueue = state.queue
      .map((sub) => filterSublist(sub, excludedId))
      .filter((sub) => sub.length > 0);
    const remaining = nextQueue.reduce((sum, sub) => sum + countSublistItems(sub), 0);
    const nextTotal = calcTotalUnits(remaining);
    return {
      ...state,
      queue: nextQueue,
      completedUnits: nextTotal,
      totalUnits: nextTotal,
    };
  }

  const removedBeforeLeft = state.left
    .slice(0, state.leftIdx)
    .filter((group) => group.every((id) => id === excludedId)).length;
  const removedBeforeRight = state.right
    .slice(0, state.rightIdx)
    .filter((group) => group.every((id) => id === excludedId)).length;

  const nextLeft = filterSublist(state.left, excludedId);
  const nextRight = filterSublist(state.right, excludedId);
  const nextLeftIdx = Math.max(0, state.leftIdx - removedBeforeLeft);
  const nextRightIdx = Math.max(0, state.rightIdx - removedBeforeRight);
  const nextMerged = filterSublist(state.merged, excludedId);
  const nextQueue = state.queue
    .map((sub) => filterSublist(sub, excludedId))
    .filter((sub) => sub.length > 0);

  const uniqueRemaining =
    countSublistItems(nextMerged) +
    countSublistItems(nextLeft.slice(nextLeftIdx)) +
    countSublistItems(nextRight.slice(nextRightIdx)) +
    nextQueue.reduce((sum, sub) => sum + countSublistItems(sub), 0);

  const ratio = state.totalUnits > 0 ? state.completedUnits / state.totalUnits : 0;
  const nextTotal = calcTotalUnits(uniqueRemaining);
  const nextCompleted = Math.min(nextTotal, Math.round(ratio * nextTotal));

  if (nextLeftIdx < nextLeft.length && nextRightIdx < nextRight.length) {
    return {
      ...state,
      queue: nextQueue,
      left: nextLeft,
      right: nextRight,
      leftIdx: nextLeftIdx,
      rightIdx: nextRightIdx,
      merged: nextMerged,
      completedUnits: nextCompleted,
      totalUnits: nextTotal,
    };
  }

  const drainedMerged = [
    ...nextMerged,
    ...nextLeft.slice(nextLeftIdx),
    ...nextRight.slice(nextRightIdx),
  ];

  if (drainedMerged.length > 0) {
    nextQueue.push(drainedMerged);
  }

  if (nextQueue.length <= 1) {
    return {
      queue: nextQueue,
      left: [],
      right: [],
      leftIdx: 0,
      rightIdx: 0,
      merged: [],
      comparisonsDone: state.comparisonsDone,
      completedUnits: nextTotal,
      totalUnits: nextTotal,
      isDone: true,
    };
  }

  const [first, second, ...rest] = nextQueue;
  return {
    queue: rest,
    left: first,
    right: second,
    leftIdx: 0,
    rightIdx: 0,
    merged: [],
    comparisonsDone: state.comparisonsDone,
    completedUnits: nextCompleted,
    totalUnits: nextTotal,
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
  if (state.isDone || state.totalUnits === 0) return 100;
  return Math.min(100, Math.round((state.completedUnits / state.totalUnits) * 100));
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
