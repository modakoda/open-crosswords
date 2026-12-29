export * from "./types";

import type { Candidate, Crossword, GenerateOptions } from "./types";
import { selectCandidates, type SelectOptions } from "./select";
import { generateCrossword } from "./generate";

export interface BuildOptions extends SelectOptions, GenerateOptions {}

/** How many orderings to try before settling for the best grid found. */
const MAX_ATTEMPTS = 8;
/** A grid this full is good enough to stop re-rolling for. */
const ENOUGH_WORDS = 6;

/**
 * One-shot: smart-select a pool from raw candidates, then build the crossword.
 *
 * A single greedy pass hinges entirely on which candidate happens to land
 * first: pick one that interlocks badly and the build collapses to a couple of
 * words, even though the very same pool interlocks fine in another order. So
 * re-roll the ordering and keep the fullest grid. Every attempt derives its
 * seed from the caller's, so a given seed still maps to one fixed result.
 */
export function buildCrossword(
  candidates: Candidate[],
  options: BuildOptions = {},
): Crossword {
  const target = options.targetWords ?? 18;
  const enough = Math.min(target, ENOUGH_WORDS);
  const baseSeed = options.seed ?? "default";

  let best: Crossword = { width: 0, height: 0, grid: [], placements: [], unplaced: [] };

  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    // Attempt 0 keeps the caller's own seed and pool size, so the common case
    // (a pool that interlocks on the first try) costs exactly one pass.
    // Later attempts re-roll the seed, and every other one also widens the
    // pool so a narrow selection is not what is keeping the grid empty.
    const attemptOptions: BuildOptions =
      attempt === 0
        ? options
        : {
            ...options,
            seed: `${baseSeed}#${attempt}`,
            poolSize: attempt % 2 === 1 ? candidates.length : options.poolSize,
          };

    const pool = selectCandidates(candidates, attemptOptions);
    if (pool.length === 0) break;

    const crossword = generateCrossword(pool, attemptOptions);
    if (crossword.placements.length > best.placements.length) best = crossword;
    if (best.placements.length >= enough) break;
  }

  return best;
}
