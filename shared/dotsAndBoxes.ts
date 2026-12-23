export const DOTS_BOXES_GRID = 5; // 5x5 boxes = 25 total boxes (odd -> anti-draw)
export const DOTS_GRID_POINTS = DOTS_BOXES_GRID + 1; // 6x6 dots
export const DOTS_TOTAL_BOXES = DOTS_BOXES_GRID * DOTS_BOXES_GRID; // 25
export const DOTS_TOTAL_EDGES =
  DOTS_GRID_POINTS * DOTS_BOXES_GRID + DOTS_BOXES_GRID * DOTS_GRID_POINTS; // 60
export const DOTS_MAJORITY_BOXES = Math.floor(DOTS_TOTAL_BOXES / 2) + 1; // 13

export type DotsEdgeOrientation = "H" | "V";

export interface DotsBoxCoord {
  row: number;
  col: number;
}

export type DotsAndBoxesPhase = "PLAYING" | "MATCH_END";

export type DotsAndBoxesAction = {
  type: "PLACE_EDGE";
  orientation: DotsEdgeOrientation;
  row: number;
  col: number;
};

export interface DotsAndBoxesLastMove {
  nonce: number;
  playerId: string;
  orientation: DotsEdgeOrientation;
  row: number;
  col: number;
  completedBoxes: DotsBoxCoord[];
  chainCount: number;
}

export interface DotsAndBoxesView {
  phase: DotsAndBoxesPhase;
  gridSize: number;
  totalBoxes: number;
  claimedBoxes: number;
  totalEdges: number;
  placedEdges: number;
  currentTurnPlayerId: string;
  /** Horizontal edges: 6 rows x 5 cols. Value is owner playerId or null. */
  hEdges: (string | null)[][];
  /** Vertical edges: 5 rows x 6 cols. Value is owner playerId or null. */
  vEdges: (string | null)[][];
  /** Boxes: 5 rows x 5 cols. Value is owner playerId or null. */
  boxes: (string | null)[][];
  scores: Record<string, number>;
  chainStreaks: Record<string, number>;
  bestChains: Record<string, number>;
  moveCount: number;
  lastMove: DotsAndBoxesLastMove | null;
  winnerId: string | null;
}

export function isDotsEdgeInBounds(
  orientation: DotsEdgeOrientation,
  row: number,
  col: number
): boolean {
  if (!Number.isInteger(row) || !Number.isInteger(col)) return false;
  if (orientation === "H") {
    return (
      row >= 0 &&
      row < DOTS_GRID_POINTS &&
      col >= 0 &&
      col < DOTS_BOXES_GRID
    );
  }
  if (orientation === "V") {
    return (
      row >= 0 &&
      row < DOTS_BOXES_GRID &&
      col >= 0 &&
      col < DOTS_GRID_POINTS
    );
  }
  return false;
}

export function getAdjacentBoxesForEdge(
  orientation: DotsEdgeOrientation,
  row: number,
  col: number
): DotsBoxCoord[] {
  const result: DotsBoxCoord[] = [];
  if (orientation === "H") {
    if (row > 0) result.push({ row: row - 1, col });
    if (row < DOTS_BOXES_GRID) result.push({ row, col });
  } else {
    if (col > 0) result.push({ row, col: col - 1 });
    if (col < DOTS_BOXES_GRID) result.push({ row, col });
  }
  return result;
}

export function countBoxDrawnSides(
  hEdges: readonly (readonly (string | null)[])[],
  vEdges: readonly (readonly (string | null)[])[],
  row: number,
  col: number
): number {
  let count = 0;
  if (hEdges[row]?.[col] != null) count++;
  if (hEdges[row + 1]?.[col] != null) count++;
  if (vEdges[row]?.[col] != null) count++;
  if (vEdges[row]?.[col + 1] != null) count++;
  return count;
}

/**
 * Returns the coordinates of any boxes (0, 1, or 2) that would be completed
 * by placing an unclaimed edge at `(orientation, row, col)`.
 */
export function getBoxesCompletedByEdge(
  hEdges: readonly (readonly (string | null)[])[],
  vEdges: readonly (readonly (string | null)[])[],
  orientation: DotsEdgeOrientation,
  row: number,
  col: number
): DotsBoxCoord[] {
  if (!isDotsEdgeInBounds(orientation, row, col)) return [];
  const current =
    orientation === "H" ? hEdges[row]?.[col] : vEdges[row]?.[col];
  if (current != null) return [];

  const adjacent = getAdjacentBoxesForEdge(orientation, row, col);
  const completed: DotsBoxCoord[] = [];
  for (const box of adjacent) {
    if (countBoxDrawnSides(hEdges, vEdges, box.row, box.col) === 3) {
      completed.push(box);
    }
  }
  return completed;
}
