export interface SorterItem {
  id: string;
  fileName: string;
  label: string;
  imageUrl: string;
  isManuallyEdited: boolean;
}

export interface RegexRule {
  stripExtension: boolean;
  pattern: string;
  replacement: string;
  flags: string;
  titleCase: boolean;
}

// Each rank bucket holds 1 or more item IDs (multiple IDs = tied)
export type RankGroup = string[];

export interface SortState {
  queue: RankGroup[][];
  left: RankGroup[];
  right: RankGroup[];
  leftIdx: number;
  rightIdx: number;
  merged: RankGroup[];
  comparisonsDone: number;
  completedUnits: number;
  totalUnits: number;
  isDone: boolean;
}

export type SortChoice = 'left' | 'right' | 'tie';

export interface RankedEntry {
  position: number;
  itemId: string;
}
