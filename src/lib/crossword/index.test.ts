import { describe, expect, it } from "vitest";
import { buildCrossword } from "./index";
import { generateCrossword } from "./generate";
import { selectCandidates } from "./select";
import type { Candidate } from "./types";

const WORDS = [
  "PARIS", "ICE", "LION", "MARS", "BIOLOGY", "TENNIS",
  "LEMON", "ELEPHANT", "DAY", "SORBET", "OBOE", "OWL",
];

const pool: Candidate[] = WORDS.map((answer, i) => ({
  id: `e${i}`,
  clue: `Clue for ${answer}`,
  answer,
  answerNormalized: answer,
  categoryId: null,
  difficulty: 3,
  timesUsed: 0,
  lastUsedAt: null,
}));

const seeds = Array.from({ length: 40 }, (_, i) => `seed-${i}`);

describe("buildCrossword", () => {
  it("is deterministic for a given seed", () => {
    const a = buildCrossword(pool, { seed: "repeatable" });
    const b = buildCrossword(pool, { seed: "repeatable" });
    expect(b.placements).toEqual(a.placements);
    expect(b.grid).toEqual(a.grid);
  });

  it("interlocks a usable pool for every seed", () => {
    // The regression this guards: a single greedy pass hinges on whichever
    // candidate lands first, so some seeds collapsed to a grid too empty to
    // persist and generation failed on a library that interlocks fine.
    for (const seed of seeds) {
      expect(buildCrossword(pool, { seed }).placements.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("recovers on every seed a single greedy pass gives up on", () => {
    const abandoned = seeds.filter(
      (seed) =>
        generateCrossword(selectCandidates(pool, { seed }), { seed }).placements.length < 4,
    );
    for (const seed of abandoned) {
      expect(buildCrossword(pool, { seed }).placements.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("keeps every placed answer consistent with the grid it returns", () => {
    const cw = buildCrossword(pool, { seed: "grid-check" });
    for (const p of cw.placements) {
      for (let i = 0; i < p.answer.length; i++) {
        const r = p.direction === "down" ? p.row + i : p.row;
        const c = p.direction === "across" ? p.col + i : p.col;
        expect(cw.grid[r][c]?.solution).toBe(p.answer[i]);
      }
    }
  });

  it("returns an empty crossword when nothing is eligible", () => {
    expect(buildCrossword([], { seed: "none" })).toEqual({
      width: 0,
      height: 0,
      grid: [],
      placements: [],
      unplaced: [],
    });
    // Every answer below the default minimum length filters the pool to empty.
    const tooShort = pool.map((c) => ({ ...c, answer: "AB", answerNormalized: "AB" }));
    expect(buildCrossword(tooShort, { seed: "none" }).placements).toEqual([]);
  });
});
