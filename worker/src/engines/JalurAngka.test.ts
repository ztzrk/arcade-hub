import { describe, expect, it } from "vitest";
import {
  applyJalurMove,
  canStepBetween,
  computeSmartHint,
  generateJalurPuzzle,
  getStartCellIndex,
  isJalurSolved,
  type JalurGridSize,
} from "@arcade-hub/shared";

describe("Jalur Angka generator & solver rules", () => {
  it("generates deterministic, 100% solvable Hamiltonian puzzles with valid walls for 5x5, 6x6, and 7x7", () => {
    const sizes: JalurGridSize[] = [5, 6, 7];
    for (const size of sizes) {
      for (let i = 0; i < 5; i++) {
        const seed = `test-seed-${size}-${i}`;
        const p1 = generateJalurPuzzle(size, seed);
        const p2 = generateJalurPuzzle(size, seed);

        // Deterministic check
        expect(p1).toEqual(p2);

        // Solution path covers all N*N cells uniquely and solves the puzzle
        expect(p1.solutionPath).toHaveLength(size * size);
        expect(new Set(p1.solutionPath).size).toBe(size * size);
        expect(isJalurSolved(p1, p1.solutionPath)).toBe(true);

        // Walls exist and never block consecutive cells of solutionPath
        expect(p1.walls.length).toBeGreaterThan(0);
        for (let step = 0; step < p1.solutionPath.length - 1; step++) {
          expect(
            canStepBetween(p1, p1.solutionPath[step]!, p1.solutionPath[step + 1]!)
          ).toBe(true);
        }
      }
    }
  });

  it("enforces walls, checkpoint ordering, and backtracking in applyJalurMove", () => {
    const puzzle = generateJalurPuzzle(6, "daily-2026-12-09");
    const start = getStartCellIndex(puzzle);
    const second = puzzle.solutionPath[1]!;
    const third = puzzle.solutionPath[2]!;

    // Step forward along solution
    let path = [start];
    const m1 = applyJalurMove(puzzle, path, second);
    expect(m1.changed).toBe(true);
    path = m1.path;

    const m2 = applyJalurMove(puzzle, path, third);
    expect(m2.changed).toBe(true);
    path = m2.path;
    expect(path).toEqual([start, second, third]);

    // Backtrack by clicking start
    const back = applyJalurMove(puzzle, path, start);
    expect(back.changed).toBe(true);
    expect(back.path).toEqual([start]);

    // Attempting to step across a wall is blocked
    const [wallA, wallB] = puzzle.walls[0]!.split("-").map(Number) as [
      number,
      number,
    ];
    const wallBlocked = applyJalurMove(puzzle, [wallA], wallB);
    expect(wallBlocked.changed).toBe(false);
    expect(wallBlocked.blockedReason).toBe("WALL");

    // Attempting to step directly onto checkpoint #3 from a neighbor before #2 is blocked
    const cp3Cell = Number(
      Object.entries(puzzle.checkpoints).find(([, n]) => n === 3)?.[0]
    );
    const cp3IdxInSol = puzzle.solutionPath.indexOf(cp3Cell);
    const beforeCp3 = puzzle.solutionPath[cp3IdxInSol - 1]!;
    const wrongOrder = applyJalurMove(puzzle, [beforeCp3], cp3Cell);
    expect(wrongOrder.changed).toBe(false);
    expect(wrongOrder.blockedReason).toBe("WRONG_ORDER");
  });

  it("computes smart hints by trimming off-track steps and advancing toward the solution", () => {
    const puzzle = generateJalurPuzzle(5, "hint-test-seed");
    const start = puzzle.solutionPath[0]!;
    const wrongNext = puzzle.solutionPath[10]!;

    // Off-track path gets trimmed back to matching prefix and extended by 2 steps
    const h1 = computeSmartHint(puzzle, [start, wrongNext]);
    expect(h1.backtracked).toBe(true);
    expect(h1.nextPath).toEqual(puzzle.solutionPath.slice(0, 3));

    // Repeated hints eventually complete the puzzle
    let cur = h1.nextPath;
    while (!isJalurSolved(puzzle, cur)) {
      const next = computeSmartHint(puzzle, cur);
      expect(next.nextPath.length).toBeGreaterThan(cur.length);
      cur = next.nextPath;
    }
    expect(isJalurSolved(puzzle, cur)).toBe(true);
  });
});
