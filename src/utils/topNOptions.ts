/**
 * Generates jumps of 5 plus n as the final option (never duplicated).
 * e.g. n = 23 -> [5, 10, 15, 20, 23]
 *      n = 20 -> [5, 10, 15, 20]
 *      n = 3  -> [3]
 */
export function getTopNOptions(n: number): number[] {
  if (n <= 0) return [];
  const options: number[] = [];
  for (let i = 5; i < n; i += 5) {
    options.push(i);
  }
  options.push(n);
  return options;
}
