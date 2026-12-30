import { describe, expect, it } from 'vitest';
import { getTopNOptions } from '../topNOptions';

describe('getTopNOptions', () => {
  it('returns empty array for 0 or negative n', () => {
    expect(getTopNOptions(0)).toEqual([]);
    expect(getTopNOptions(-5)).toEqual([]);
  });

  it('returns only [n] when n <= 5', () => {
    expect(getTopNOptions(1)).toEqual([1]);
    expect(getTopNOptions(3)).toEqual([3]);
    expect(getTopNOptions(5)).toEqual([5]);
  });

  it('uses jumps of 5 and appends n without duplicating multiples of 5', () => {
    expect(getTopNOptions(6)).toEqual([5, 6]);
    expect(getTopNOptions(20)).toEqual([5, 10, 15, 20]);
    expect(getTopNOptions(23)).toEqual([5, 10, 15, 20, 23]);
  });
});
