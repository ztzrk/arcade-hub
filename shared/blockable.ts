export const BLOCKABLE_SIZE = 9;
export const BLOCKABLE_WALL_LIMIT = 10;
export const BLOCKABLE_WALL_GRID = BLOCKABLE_SIZE - 1; // 8x8 wall intersections (0..7)

export type BlockableOrientation = "H" | "V";

export interface BlockablePos {
  row: number;
  col: number;
}

export interface BlockableWall {
  row: number;
  col: number;
  orientation: BlockableOrientation;
  ownerId: string;
}

export type BlockablePhase = "PLAYING" | "MATCH_END";

export type BlockableAction =
  | { type: "MOVE_PAWN"; row: number; col: number }
  | {
      type: "PLACE_WALL";
      row: number;
      col: number;
      orientation: BlockableOrientation;
    };

export interface BlockableLastMove {
  nonce: number;
  playerId: string;
  kind: "MOVE" | "WALL";
  from?: BlockablePos;
  to?: BlockablePos;
  wall?: BlockableWall;
}

export interface BlockablePlayerView {
  pos: BlockablePos;
  goalRow: number;
  wallsRemaining: number;
}

export interface BlockableView {
  phase: BlockablePhase;
  boardSize: number;
  currentTurnPlayerId: string;
  moveCount: number;
  players: Record<string, BlockablePlayerView>;
  walls: BlockableWall[];
  lastMove: BlockableLastMove | null;
  winnerId: string | null;
}

export type BlockableWallInvalidReason =
  | "OUT_OF_BOUNDS"
  | "NO_WALLS_LEFT"
  | "OVERLAPS_WALL"
  | "BLOCKS_PATH";

export type BlockableWallValidation =
  | { valid: true }
  | { valid: false; reason: BlockableWallInvalidReason; message: string };

export function isCellInBounds(pos: BlockablePos): boolean {
  return (
    Number.isInteger(pos.row) &&
    Number.isInteger(pos.col) &&
    pos.row >= 0 &&
    pos.row < BLOCKABLE_SIZE &&
    pos.col >= 0 &&
    pos.col < BLOCKABLE_SIZE
  );
}

export function isWallInBounds(
  row: number,
  col: number,
  orientation: BlockableOrientation
): boolean {
  return (
    Number.isInteger(row) &&
    Number.isInteger(col) &&
    row >= 0 &&
    row < BLOCKABLE_WALL_GRID &&
    col >= 0 &&
    col < BLOCKABLE_WALL_GRID &&
    (orientation === "H" || orientation === "V")
  );
}

/**
 * Checks whether a wall blocks orthogonal movement between two adjacent cells.
 */
export function isBlockedByWall(
  from: BlockablePos,
  to: BlockablePos,
  walls: readonly Pick<BlockableWall, "row" | "col" | "orientation">[]
): boolean {
  const dr = to.row - from.row;
  const dc = to.col - from.col;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return true;

  if (dc === 0) {
    const minRow = Math.min(from.row, to.row);
    const col = from.col;
    for (const w of walls) {
      if (
        w.orientation === "H" &&
        w.row === minRow &&
        (w.col === col || w.col === col - 1)
      ) {
        return true;
      }
    }
    return false;
  }

  const minCol = Math.min(from.col, to.col);
  const row = from.row;
  for (const w of walls) {
    if (
      w.orientation === "V" &&
      w.col === minCol &&
      (w.row === row || w.row === row - 1)
    ) {
      return true;
    }
  }
  return false;
}

const ORTHOGONAL_DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

/**
 * Computes all legal pawn destinations from `pos` under standard Quoridor rules
 * (orthogonal step, straight jump over adjacent opponent, or diagonal side-step when jump is blocked).
 */
export function getLegalPawnMoves(
  pos: BlockablePos,
  opponentPos: BlockablePos,
  walls: readonly Pick<BlockableWall, "row" | "col" | "orientation">[]
): BlockablePos[] {
  const moves: BlockablePos[] = [];

  for (const [dr, dc] of ORTHOGONAL_DIRS) {
    const adj: BlockablePos = { row: pos.row + dr, col: pos.col + dc };
    if (!isCellInBounds(adj) || isBlockedByWall(pos, adj, walls)) {
      continue;
    }

    if (adj.row !== opponentPos.row || adj.col !== opponentPos.col) {
      moves.push(adj);
      continue;
    }

    const jump: BlockablePos = { row: adj.row + dr, col: adj.col + dc };
    if (isCellInBounds(jump) && !isBlockedByWall(adj, jump, walls)) {
      moves.push(jump);
      continue;
    }

    const perpendiculars: readonly [number, number][] = [
      [-dc, dr],
      [dc, -dr],
    ];
    for (const [pdr, pdc] of perpendiculars) {
      const diag: BlockablePos = { row: adj.row + pdr, col: adj.col + pdc };
      if (isCellInBounds(diag) && !isBlockedByWall(adj, diag, walls)) {
        moves.push(diag);
      }
    }
  }

  return moves;
}

/**
 * Returns true if at least one open path exists from `start` to `goalRow`.
 */
export function hasPathToGoalRow(
  start: BlockablePos,
  goalRow: number,
  walls: readonly Pick<BlockableWall, "row" | "col" | "orientation">[]
): boolean {
  if (start.row === goalRow) return true;

  const visited = new Uint8Array(BLOCKABLE_SIZE * BLOCKABLE_SIZE);
  const queue: number[] = [start.row * BLOCKABLE_SIZE + start.col];
  visited[queue[0]!] = 1;

  for (let head = 0; head < queue.length; head++) {
    const idx = queue[head]!;
    const r = Math.floor(idx / BLOCKABLE_SIZE);
    const c = idx % BLOCKABLE_SIZE;
    const cur: BlockablePos = { row: r, col: c };

    for (const [dr, dc] of ORTHOGONAL_DIRS) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr >= BLOCKABLE_SIZE || nc < 0 || nc >= BLOCKABLE_SIZE) {
        continue;
      }
      const nextIdx = nr * BLOCKABLE_SIZE + nc;
      if (visited[nextIdx]) continue;
      if (isBlockedByWall(cur, { row: nr, col: nc }, walls)) continue;
      if (nr === goalRow) return true;
      visited[nextIdx] = 1;
      queue.push(nextIdx);
    }
  }

  return false;
}

export function doesWallOverlap(
  row: number,
  col: number,
  orientation: BlockableOrientation,
  walls: readonly Pick<BlockableWall, "row" | "col" | "orientation">[]
): boolean {
  for (const w of walls) {
    if (w.row === row && w.col === col) {
      return true;
    }
    if (w.orientation === orientation) {
      if (orientation === "H" && w.row === row && Math.abs(w.col - col) === 1) {
        return true;
      }
      if (orientation === "V" && w.col === col && Math.abs(w.row - row) === 1) {
        return true;
      }
    }
  }
  return false;
}

export function validateWallPlacement(params: {
  row: number;
  col: number;
  orientation: BlockableOrientation;
  wallsRemaining: number;
  existingWalls: readonly Pick<BlockableWall, "row" | "col" | "orientation">[];
  pawns: readonly { pos: BlockablePos; goalRow: number }[];
}): BlockableWallValidation {
  const { row, col, orientation, wallsRemaining, existingWalls, pawns } = params;

  if (wallsRemaining <= 0) {
    return {
      valid: false,
      reason: "NO_WALLS_LEFT",
      message: "Stok tembokmu sudah habis.",
    };
  }

  if (!isWallInBounds(row, col, orientation)) {
    return {
      valid: false,
      reason: "OUT_OF_BOUNDS",
      message: "Posisi tembok di luar papan.",
    };
  }

  if (doesWallOverlap(row, col, orientation, existingWalls)) {
    return {
      valid: false,
      reason: "OVERLAPS_WALL",
      message: "Tembok tidak boleh menimpa atau menyilang tembok lain.",
    };
  }

  const nextWalls = [...existingWalls, { row, col, orientation }];
  for (const pawn of pawns) {
    if (!hasPathToGoalRow(pawn.pos, pawn.goalRow, nextWalls)) {
      return {
        valid: false,
        reason: "BLOCKS_PATH",
        message: "Tembok tidak boleh menutup total jalur menuju finish.",
      };
    }
  }

  return { valid: true };
}
