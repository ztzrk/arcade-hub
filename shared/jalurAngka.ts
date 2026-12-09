import { createSeededRng } from "./haikyuuHaruko.ts";

export type JalurGridSize = 5 | 6 | 7;

export interface JalurDifficultyMeta {
  size: JalurGridSize;
  label: string;
  checkpointCount: number;
  wallCount: number;
}

export const JALUR_DIFFICULTIES: Record<JalurGridSize, JalurDifficultyMeta> = {
  5: { size: 5, label: "Mudah (5×5)", checkpointCount: 6, wallCount: 8 },
  6: { size: 6, label: "Standar (6×6)", checkpointCount: 8, wallCount: 11 },
  7: { size: 7, label: "Sulit (7×7)", checkpointCount: 10, wallCount: 14 },
};

export interface JalurPuzzle {
  id: string;
  seed: string;
  size: JalurGridSize;
  /** Map from cell index (0..size*size-1) to checkpoint number (1..maxNumber) */
  checkpoints: Record<number, number>;
  maxNumber: number;
  /** Canonical wall edge keys "minIdx-maxIdx" between orthogonal neighbors */
  walls: string[];
  /** Guaranteed valid Hamiltonian solution path from checkpoint 1 to maxNumber */
  solutionPath: number[];
}

export function makeWallKey(a: number, b: number): string {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

export function getOrthogonalNeighbors(idx: number, size: number): number[] {
  const r = Math.floor(idx / size);
  const c = idx % size;
  const out: number[] = [];
  if (r > 0) out.push((r - 1) * size + c);
  if (r < size - 1) out.push((r + 1) * size + c);
  if (c > 0) out.push(r * size + (c - 1));
  if (c < size - 1) out.push(r * size + (c + 1));
  return out;
}

export function areAdjacent(a: number, b: number, size: number): boolean {
  const ra = Math.floor(a / size);
  const ca = a % size;
  const rb = Math.floor(b / size);
  const cb = b % size;
  return Math.abs(ra - rb) + Math.abs(ca - cb) === 1;
}

function shuffleInPlace<T>(arr: T[], rng: () => number): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
  return arr;
}

function buildFallbackSnakePath(size: number, rng: () => number): number[] {
  const transpose = rng() < 0.5;
  const flipRow = rng() < 0.5;
  const flipCol = rng() < 0.5;
  const path: number[] = [];

  for (let r0 = 0; r0 < size; r0++) {
    for (let c0 = 0; c0 < size; c0++) {
      const cZig = r0 % 2 === 0 ? c0 : size - 1 - c0;
      let r = flipRow ? size - 1 - r0 : r0;
      let c = flipCol ? size - 1 - cZig : cZig;
      if (transpose) {
        const t = r;
        r = c;
        c = t;
      }
      path.push(r * size + c);
    }
  }
  return path;
}

function generateHamiltonianPath(size: number, rng: () => number): number[] {
  const total = size * size;
  const neighbors = Array.from({ length: total }, (_, idx) =>
    getOrthogonalNeighbors(idx, size)
  );

  // Valid start cells: on odd-sized grids, must have even parity (r+c)%2 === 0
  const startCandidates: number[] = [];
  for (let idx = 0; idx < total; idx++) {
    const r = Math.floor(idx / size);
    const c = idx % size;
    if (size % 2 === 0 || (r + c) % 2 === 0) {
      startCandidates.push(idx);
    }
  }
  shuffleInPlace(startCandidates, rng);

  const visited = new Uint8Array(total);
  const path: number[] = new Array(total);

  for (let attempt = 0; attempt < Math.min(8, startCandidates.length); attempt++) {
    const start = startCandidates[attempt]!;
    visited.fill(0);
    visited[start] = 1;
    path[0] = start;
    let steps = 0;
    const maxSteps = 2200;

    const dfs = (depth: number): boolean => {
      if (depth === total) return true;
      steps++;
      if (steps > maxSteps) return false;

      const cur = path[depth - 1]!;
      const cands: { next: number; degree: number; tie: number }[] = [];

      for (const nb of neighbors[cur]!) {
        if (visited[nb]) continue;
        let deg = 0;
        for (const nb2 of neighbors[nb]!) {
          if (!visited[nb2]) deg++;
        }
        // Dead-end pruning: if an unvisited neighbor has 0 onward exits and it's not the last cell
        if (deg === 0 && depth < total - 1) continue;
        cands.push({ next: nb, degree: deg, tie: rng() });
      }

      // Warnsdorff heuristic: visit cells with fewest onward moves first
      cands.sort((a, b) => a.degree - b.degree || a.tie - b.tie);

      for (const cand of cands) {
        visited[cand.next] = 1;
        path[depth] = cand.next;
        if (dfs(depth + 1)) return true;
        visited[cand.next] = 0;
      }

      return false;
    };

    if (dfs(1)) {
      return [...path];
    }
  }

  return buildFallbackSnakePath(size, rng);
}

export function generateJalurPuzzle(
  size: JalurGridSize,
  seed: string,
  id = seed
): JalurPuzzle {
  const rng = createSeededRng(`jalur-angka:${size}:${seed}`);
  const meta = JALUR_DIFFICULTIES[size];
  const total = size * size;
  const solutionPath = generateHamiltonianPath(size, rng);

  // Place checkpoints 1..K along solutionPath
  const count = meta.checkpointCount;
  const checkpoints: Record<number, number> = {};
  const chosenPositions = new Set<number>([0, total - 1]);
  const positions: number[] = [0];

  for (let k = 1; k < count - 1; k++) {
    const ideal = Math.round((k * (total - 1)) / (count - 1));
    const jitter = Math.floor(rng() * 3) - 1; // -1, 0, or +1
    let pos = Math.max(1, Math.min(total - 2, ideal + jitter));
    while (chosenPositions.has(pos) && pos < total - 2) pos++;
    while (chosenPositions.has(pos) && pos > 1) pos--;
    chosenPositions.add(pos);
    positions.push(pos);
  }
  positions.push(total - 1);
  positions.sort((a, b) => a - b);

  positions.forEach((pathIdx, idx) => {
    const cellIdx = solutionPath[pathIdx]!;
    checkpoints[cellIdx] = idx + 1;
  });

  // Collect all solution edges so walls NEVER block the solution
  const solutionEdges = new Set<string>();
  for (let i = 0; i < solutionPath.length - 1; i++) {
    solutionEdges.add(makeWallKey(solutionPath[i]!, solutionPath[i + 1]!));
  }

  // Collect all candidate non-solution orthogonal edges
  const nonSolutionEdges: string[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const idx = r * size + c;
      if (c + 1 < size) {
        const key = makeWallKey(idx, idx + 1);
        if (!solutionEdges.has(key)) nonSolutionEdges.push(key);
      }
      if (r + 1 < size) {
        const key = makeWallKey(idx, idx + size);
        if (!solutionEdges.has(key)) nonSolutionEdges.push(key);
      }
    }
  }

  shuffleInPlace(nonSolutionEdges, rng);
  const walls = nonSolutionEdges.slice(0, meta.wallCount);

  return {
    id,
    seed,
    size,
    checkpoints,
    maxNumber: count,
    walls,
    solutionPath,
  };
}

export function getStartCellIndex(puzzle: JalurPuzzle): number {
  for (const [cellStr, num] of Object.entries(puzzle.checkpoints)) {
    if (num === 1) return Number(cellStr);
  }
  return puzzle.solutionPath[0] ?? 0;
}

export function getEndCellIndex(puzzle: JalurPuzzle): number {
  for (const [cellStr, num] of Object.entries(puzzle.checkpoints)) {
    if (num === puzzle.maxNumber) return Number(cellStr);
  }
  return puzzle.solutionPath[puzzle.solutionPath.length - 1] ?? 0;
}

export function canStepBetween(
  puzzle: JalurPuzzle,
  fromIdx: number,
  toIdx: number
): boolean {
  if (!areAdjacent(fromIdx, toIdx, puzzle.size)) return false;
  const key = makeWallKey(fromIdx, toIdx);
  return !puzzle.walls.includes(key);
}

export function getHighestVisitedCheckpoint(
  puzzle: JalurPuzzle,
  path: readonly number[]
): number {
  let highest = 0;
  for (const cell of path) {
    const num = puzzle.checkpoints[cell];
    if (num && num > highest) highest = num;
  }
  return highest;
}

export interface JalurMoveResult {
  changed: boolean;
  path: number[];
  blockedReason?: "WALL" | "WRONG_ORDER" | "AT_END" | "NOT_ADJACENT";
}

export function applyJalurMove(
  puzzle: JalurPuzzle,
  currentPath: readonly number[],
  targetIdx: number
): JalurMoveResult {
  const startIdx = getStartCellIndex(puzzle);
  const basePath = currentPath.length > 0 ? [...currentPath] : [startIdx];

  // If clicking/dragging back onto an already-visited cell -> backtrack to it
  const existingPos = basePath.indexOf(targetIdx);
  if (existingPos !== -1) {
    if (existingPos === basePath.length - 1) {
      return { changed: false, path: basePath };
    }
    return {
      changed: true,
      path: basePath.slice(0, existingPos + 1),
    };
  }

  const tail = basePath[basePath.length - 1]!;

  // Cannot extend past the final checkpoint number
  if (puzzle.checkpoints[tail] === puzzle.maxNumber) {
    return { changed: false, path: basePath, blockedReason: "AT_END" };
  }

  if (!areAdjacent(tail, targetIdx, puzzle.size)) {
    return { changed: false, path: basePath, blockedReason: "NOT_ADJACENT" };
  }

  if (!canStepBetween(puzzle, tail, targetIdx)) {
    return { changed: false, path: basePath, blockedReason: "WALL" };
  }

  const targetNum = puzzle.checkpoints[targetIdx];
  if (targetNum !== undefined) {
    const highest = getHighestVisitedCheckpoint(puzzle, basePath);
    if (targetNum !== highest + 1) {
      return { changed: false, path: basePath, blockedReason: "WRONG_ORDER" };
    }
  }

  return {
    changed: true,
    path: [...basePath, targetIdx],
  };
}

export function isJalurSolved(
  puzzle: JalurPuzzle,
  path: readonly number[]
): boolean {
  const total = puzzle.size * puzzle.size;
  if (path.length !== total) return false;
  if (path[0] !== getStartCellIndex(puzzle)) return false;
  if (path[path.length - 1] !== getEndCellIndex(puzzle)) return false;

  const seen = new Set<number>();
  let expectedCheckpoint = 1;

  for (let i = 0; i < path.length; i++) {
    const cell = path[i]!;
    if (seen.has(cell)) return false;
    seen.add(cell);

    if (i > 0 && !canStepBetween(puzzle, path[i - 1]!, cell)) {
      return false;
    }

    const num = puzzle.checkpoints[cell];
    if (num !== undefined) {
      if (num !== expectedCheckpoint) return false;
      expectedCheckpoint++;
    }
  }

  return expectedCheckpoint === puzzle.maxNumber + 1;
}

export interface JalurHintResult {
  nextPath: number[];
  backtracked: boolean;
  stepsAdded: number;
}

/**
 * Finds the longest matching prefix of currentPath against puzzle.solutionPath,
 * trims any off-track suffix, and extends by 2 steps (or up to the end).
 */
export function computeSmartHint(
  puzzle: JalurPuzzle,
  currentPath: readonly number[]
): JalurHintResult {
  const sol = puzzle.solutionPath;
  let matchLen = 0;
  while (
    matchLen < currentPath.length &&
    matchLen < sol.length &&
    currentPath[matchLen] === sol[matchLen]
  ) {
    matchLen++;
  }

  const safePrefixLen = Math.max(1, matchLen);
  const backtracked = safePrefixLen < currentPath.length;
  const targetLen = Math.min(sol.length, safePrefixLen + 2);
  const nextPath = sol.slice(0, targetLen);

  return {
    nextPath,
    backtracked,
    stepsAdded: Math.max(0, nextPath.length - safePrefixLen),
  };
}

export function formatJalurDuration(elapsedMs: number): string {
  const totalSec = Math.max(0, Math.floor(elapsedMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}
