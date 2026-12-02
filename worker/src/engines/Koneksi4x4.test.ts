import { describe, expect, it } from "vitest";
import {
  buildInitialBoardWords,
  createSeededRng,
  evaluateKoneksiGuess,
  getPreviousDateKey,
  normalizeSelectionKey,
  pickDailyKoneksiIndex,
  type KoneksiPuzzle,
} from "@arcade-hub/shared";
import puzzlesJson from "../../../client/src/games/koneksi-4x4/puzzles.json";

const SAMPLE_PUZZLE: KoneksiPuzzle = {
  id: 1,
  date: "2023-06-12",
  groups: [
    { level: 1, category: "WET WEATHER", words: ["HAIL", "RAIN", "SLEET", "SNOW"] },
    { level: 2, category: "NBA TEAMS", words: ["BUCKS", "HEAT", "JAZZ", "NETS"] },
    {
      level: 3,
      category: "KEYBOARD KEYS",
      words: ["OPTION", "RETURN", "SHIFT", "TAB"],
    },
    {
      level: 4,
      category: "PALINDROMES",
      words: ["KAYAK", "LEVEL", "MOM", "RACECAR"],
    },
  ],
};

describe("Koneksi 4x4 shared logic & puzzle bank", () => {
  it("picks a deterministic daily puzzle index and initial board order", () => {
    const idxA = pickDailyKoneksiIndex(830, "2026-12-02");
    const idxB = pickDailyKoneksiIndex(830, "2026-12-02");
    expect(idxA).toBe(idxB);
    expect(idxA).toBeGreaterThanOrEqual(0);
    expect(idxA).toBeLessThan(830);

    const boardA = buildInitialBoardWords(
      SAMPLE_PUZZLE,
      createSeededRng("koneksi-daily-board:2026-12-02")
    );
    const boardB = buildInitialBoardWords(
      SAMPLE_PUZZLE,
      createSeededRng("koneksi-daily-board:2026-12-02")
    );
    expect(boardA).toEqual(boardB);
    expect(new Set(boardA).size).toBe(16);
  });

  it("evaluates CORRECT, ONE_AWAY, WRONG, DUPLICATE, and INVALID guesses", () => {
    const correct = evaluateKoneksiGuess(
      SAMPLE_PUZZLE,
      ["HAIL", "RAIN", "SLEET", "SNOW"],
      []
    );
    expect(correct.kind).toBe("CORRECT");
    if (correct.kind === "CORRECT") {
      expect(correct.matchedGroup.level).toBe(1);
      expect(correct.record.levels).toEqual([1, 1, 1, 1]);
    }

    const oneAway = evaluateKoneksiGuess(
      SAMPLE_PUZZLE,
      ["HAIL", "RAIN", "SLEET", "BUCKS"],
      []
    );
    expect(oneAway.kind).toBe("ONE_AWAY");
    if (oneAway.kind === "ONE_AWAY") {
      expect(oneAway.record.oneAway).toBe(true);
      expect(oneAway.record.levels).toEqual([1, 1, 1, 2]);
    }

    const duplicate = evaluateKoneksiGuess(
      SAMPLE_PUZZLE,
      ["BUCKS", "SLEET", "RAIN", "HAIL"],
      [normalizeSelectionKey(["HAIL", "RAIN", "SLEET", "BUCKS"])]
    );
    expect(duplicate.kind).toBe("DUPLICATE");

    const wrong = evaluateKoneksiGuess(
      SAMPLE_PUZZLE,
      ["HAIL", "BUCKS", "SHIFT", "KAYAK"],
      []
    );
    expect(wrong.kind).toBe("WRONG");

    const invalid = evaluateKoneksiGuess(SAMPLE_PUZZLE, ["HAIL", "RAIN"], []);
    expect(invalid.kind).toBe("INVALID");
  });

  it("computes previous calendar date keys across month and year boundaries", () => {
    expect(getPreviousDateKey("2026-01-01")).toBe("2025-12-31");
    expect(getPreviousDateKey("2024-03-01")).toBe("2024-02-29");
    expect(getPreviousDateKey("2026-12-02")).toBe("2026-12-01");
  });

  it("validates every puzzle in puzzles.json has 4 levels and 16 unique words", () => {
    const puzzles = puzzlesJson as KoneksiPuzzle[];
    expect(puzzles.length).toBeGreaterThanOrEqual(800);

    for (const puzzle of puzzles) {
      expect(puzzle.groups).toHaveLength(4);
      expect(puzzle.groups.map((g) => g.level)).toEqual([1, 2, 3, 4]);
      const allWords = puzzle.groups.flatMap((g) =>
        g.words.map((w) => w.trim().toUpperCase())
      );
      expect(new Set(allWords).size).toBe(16);
      for (const g of puzzle.groups) {
        expect(g.category.trim().length).toBeGreaterThan(0);
        expect(g.words).toHaveLength(4);
      }
    }
  });
});
