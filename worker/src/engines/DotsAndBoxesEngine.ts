import {
  DOTS_BOXES_GRID,
  DOTS_GRID_POINTS,
  DOTS_TOTAL_BOXES,
  DOTS_TOTAL_EDGES,
  getBoxesCompletedByEdge,
  isDotsEdgeInBounds,
  type DotsAndBoxesAction,
  type DotsAndBoxesLastMove,
  type DotsAndBoxesPhase,
  type DotsAndBoxesView,
  type GameEvent,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface DotsAndBoxesState {
  playerIds: [string, string];
  phase: DotsAndBoxesPhase;
  currentTurnPlayerId: string;
  hEdges: (string | null)[][];
  vEdges: (string | null)[][];
  boxes: (string | null)[][];
  scores: Record<string, number>;
  chainStreaks: Record<string, number>;
  bestChains: Record<string, number>;
  claimedBoxes: number;
  placedEdges: number;
  moveCount: number;
  lastMove: DotsAndBoxesLastMove | null;
  winnerId: string | null;
}

function createMatrix(rows: number, cols: number): (string | null)[][] {
  return Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  );
}

function cloneMatrix(matrix: readonly (readonly (string | null)[])[]): (string | null)[][] {
  return matrix.map((row) => [...row]);
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

export class DotsAndBoxesEngine
  implements IGameEngine<DotsAndBoxesState, DotsAndBoxesAction, DotsAndBoxesView>
{
  readonly id = "dots-and-boxes";
  readonly name = "Dots & Boxes";
  readonly tagline =
    "Sambung titik di papan 5×5 (25 kotak, anti-seri) — tutup kotak dapat jalan lagi & panen rantai!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  constructor(private readonly rng: () => number = Math.random) {}

  initState(playerIds: [string, string]): DotsAndBoxesState {
    const [p1, p2] = playerIds;
    const starter = this.rng() < 0.5 ? p1 : p2;

    return {
      playerIds: [p1, p2],
      phase: "PLAYING",
      currentTurnPlayerId: starter,
      hEdges: createMatrix(DOTS_GRID_POINTS, DOTS_BOXES_GRID),
      vEdges: createMatrix(DOTS_BOXES_GRID, DOTS_GRID_POINTS),
      boxes: createMatrix(DOTS_BOXES_GRID, DOTS_BOXES_GRID),
      scores: { [p1]: 0, [p2]: 0 },
      chainStreaks: { [p1]: 0, [p2]: 0 },
      bestChains: { [p1]: 0, [p2]: 0 },
      claimedBoxes: 0,
      placedEdges: 0,
      moveCount: 0,
      lastMove: null,
      winnerId: null,
    };
  }

  handleAction(
    state: DotsAndBoxesState,
    playerId: string,
    action: DotsAndBoxesAction
  ): EngineResult<DotsAndBoxesState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Match sudah selesai.");
    }

    const opponentId = getOpponentId(state.playerIds, playerId);
    if (state.currentTurnPlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Belum giliranmu.");
    }

    if (!action || typeof action !== "object" || action.type !== "PLACE_EDGE") {
      throw new EngineError("BAD_MESSAGE", "Tipe aksi Dots & Boxes tidak dikenal.");
    }

    const { orientation, row, col } = action;
    if (!isDotsEdgeInBounds(orientation, row, col)) {
      throw new EngineError("INVALID_ACTION", "Posisi garis di luar papan.");
    }

    const alreadyTaken =
      orientation === "H" ? state.hEdges[row]![col] : state.vEdges[row]![col];
    if (alreadyTaken !== null) {
      throw new EngineError("INVALID_ACTION", "Garis ini sudah ditarik.");
    }

    const completedBoxes = getBoxesCompletedByEdge(
      state.hEdges,
      state.vEdges,
      orientation,
      row,
      col
    );

    const nextHEdges = cloneMatrix(state.hEdges);
    const nextVEdges = cloneMatrix(state.vEdges);
    const nextBoxes = cloneMatrix(state.boxes);

    if (orientation === "H") {
      nextHEdges[row]![col] = playerId;
    } else {
      nextVEdges[row]![col] = playerId;
    }

    for (const box of completedBoxes) {
      nextBoxes[box.row]![box.col] = playerId;
    }

    const completedCount = completedBoxes.length;
    const nextMoveCount = state.moveCount + 1;
    const nextPlacedEdges = state.placedEdges + 1;
    const nextClaimedBoxes = state.claimedBoxes + completedCount;

    const nextScores: Record<string, number> = {
      ...state.scores,
      [playerId]: (state.scores[playerId] ?? 0) + completedCount,
    };

    const nextChainStreaks: Record<string, number> = {
      ...state.chainStreaks,
    };
    const nextBestChains: Record<string, number> = {
      ...state.bestChains,
    };

    let nextTurnPlayerId = opponentId;
    if (completedCount > 0) {
      const updatedChain = (state.chainStreaks[playerId] ?? 0) + completedCount;
      nextChainStreaks[playerId] = updatedChain;
      nextChainStreaks[opponentId] = 0;
      nextBestChains[playerId] = Math.max(
        state.bestChains[playerId] ?? 0,
        updatedChain
      );
      nextTurnPlayerId = playerId;
    } else {
      nextChainStreaks[playerId] = 0;
    }

    const chainCount = nextChainStreaks[playerId] ?? 0;

    const lastMove: DotsAndBoxesLastMove = {
      nonce: nextMoveCount,
      playerId,
      orientation,
      row,
      col,
      completedBoxes,
      chainCount,
    };

    const events: GameEvent[] = [
      {
        type: "EDGE_PLACED",
        payload: {
          playerId,
          orientation,
          row,
          col,
          completedCount,
        },
      },
    ];

    if (completedCount > 0) {
      events.push({
        type: "BOXES_CLAIMED",
        payload: {
          playerId,
          boxes: completedBoxes,
          count: completedCount,
          chainCount,
        },
      });
    }

    const isFinished =
      nextClaimedBoxes >= DOTS_TOTAL_BOXES ||
      nextPlacedEdges >= DOTS_TOTAL_EDGES;

    if (isFinished) {
      const [p1, p2] = state.playerIds;
      const p1Score = nextScores[p1] ?? 0;
      const p2Score = nextScores[p2] ?? 0;
      // 5x5 = 25 boxes (odd), so scores can never tie when all boxes are claimed.
      const winnerId = p1Score >= p2Score ? p1 : p2;

      events.push({
        type: "MATCH_WON",
        payload: {
          winnerId,
          scores: nextScores,
        },
      });

      return {
        newState: {
          ...state,
          phase: "MATCH_END",
          currentTurnPlayerId: nextTurnPlayerId,
          hEdges: nextHEdges,
          vEdges: nextVEdges,
          boxes: nextBoxes,
          scores: nextScores,
          chainStreaks: nextChainStreaks,
          bestChains: nextBestChains,
          claimedBoxes: nextClaimedBoxes,
          placedEdges: nextPlacedEdges,
          moveCount: nextMoveCount,
          lastMove,
          winnerId,
        },
        events,
        roundWinnerId: winnerId,
        matchWinnerId: winnerId,
      };
    }

    return {
      newState: {
        ...state,
        currentTurnPlayerId: nextTurnPlayerId,
        hEdges: nextHEdges,
        vEdges: nextVEdges,
        boxes: nextBoxes,
        scores: nextScores,
        chainStreaks: nextChainStreaks,
        bestChains: nextBestChains,
        claimedBoxes: nextClaimedBoxes,
        placedEdges: nextPlacedEdges,
        moveCount: nextMoveCount,
        lastMove,
      },
      events,
    };
  }

  getViewForPlayer(state: DotsAndBoxesState, playerId: string): DotsAndBoxesView {
    getOpponentId(state.playerIds, playerId);

    return {
      phase: state.phase,
      gridSize: DOTS_BOXES_GRID,
      totalBoxes: DOTS_TOTAL_BOXES,
      claimedBoxes: state.claimedBoxes,
      totalEdges: DOTS_TOTAL_EDGES,
      placedEdges: state.placedEdges,
      currentTurnPlayerId: state.currentTurnPlayerId,
      hEdges: cloneMatrix(state.hEdges),
      vEdges: cloneMatrix(state.vEdges),
      boxes: cloneMatrix(state.boxes),
      scores: { ...state.scores },
      chainStreaks: { ...state.chainStreaks },
      bestChains: { ...state.bestChains },
      moveCount: state.moveCount,
      lastMove: state.lastMove
        ? {
            ...state.lastMove,
            completedBoxes: state.lastMove.completedBoxes.map((b) => ({ ...b })),
          }
        : null,
      winnerId: state.winnerId,
    };
  }
}

export const dotsAndBoxesEngine = new DotsAndBoxesEngine();
