import {
  BLOCKABLE_SIZE,
  BLOCKABLE_WALL_LIMIT,
  getLegalPawnMoves,
  validateWallPlacement,
  type BlockableAction,
  type BlockableLastMove,
  type BlockablePhase,
  type BlockablePlayerView,
  type BlockablePos,
  type BlockableView,
  type BlockableWall,
  type GameEvent,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface BlockableState {
  playerIds: [string, string];
  phase: BlockablePhase;
  currentTurnPlayerId: string;
  moveCount: number;
  players: Record<string, BlockablePlayerView>;
  walls: BlockableWall[];
  lastMove: BlockableLastMove | null;
  winnerId: string | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

export class BlockableEngine
  implements IGameEngine<BlockableState, BlockableAction, BlockableView>
{
  readonly id = "blockable";
  readonly name = "Blockable";
  readonly tagline =
    "Adu cepat capai garis lawan sambil pasang tembok penghalang — jangan sampai terblokir!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  constructor(private readonly rng: () => number = Math.random) {}

  initState(playerIds: [string, string]): BlockableState {
    const [p1, p2] = playerIds;
    const centerCol = Math.floor(BLOCKABLE_SIZE / 2);
    const starter = this.rng() < 0.5 ? p1 : p2;

    return {
      playerIds: [p1, p2],
      phase: "PLAYING",
      currentTurnPlayerId: starter,
      moveCount: 0,
      players: {
        [p1]: {
          pos: { row: BLOCKABLE_SIZE - 1, col: centerCol },
          goalRow: 0,
          wallsRemaining: BLOCKABLE_WALL_LIMIT,
        },
        [p2]: {
          pos: { row: 0, col: centerCol },
          goalRow: BLOCKABLE_SIZE - 1,
          wallsRemaining: BLOCKABLE_WALL_LIMIT,
        },
      },
      walls: [],
      lastMove: null,
      winnerId: null,
    };
  }

  handleAction(
    state: BlockableState,
    playerId: string,
    action: BlockableAction
  ): EngineResult<BlockableState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Match sudah selesai.");
    }

    const opponentId = getOpponentId(state.playerIds, playerId);
    if (state.currentTurnPlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Belum giliranmu.");
    }

    if (!action || typeof action !== "object") {
      throw new EngineError("BAD_MESSAGE", "Aksi tidak valid.");
    }

    const me = state.players[playerId]!;
    const opponent = state.players[opponentId]!;

    if (action.type === "MOVE_PAWN") {
      return this.handleMovePawn(state, playerId, opponentId, me, opponent, action);
    }

    if (action.type === "PLACE_WALL") {
      return this.handlePlaceWall(state, playerId, opponentId, me, opponent, action);
    }

    throw new EngineError("BAD_MESSAGE", "Tipe aksi Blockable tidak dikenal.");
  }

  private handleMovePawn(
    state: BlockableState,
    playerId: string,
    opponentId: string,
    me: BlockablePlayerView,
    opponent: BlockablePlayerView,
    action: Extract<BlockableAction, { type: "MOVE_PAWN" }>
  ): EngineResult<BlockableState> {
    const legalMoves = getLegalPawnMoves(me.pos, opponent.pos, state.walls);
    const isLegal = legalMoves.some(
      (m) => m.row === action.row && m.col === action.col
    );
    if (!isLegal) {
      throw new EngineError("INVALID_ACTION", "Langkah pion tidak valid.");
    }

    const nextPos: BlockablePos = { row: action.row, col: action.col };
    const nextMoveCount = state.moveCount + 1;
    const reachedGoal = nextPos.row === me.goalRow;
    const lastMove: BlockableLastMove = {
      nonce: nextMoveCount,
      playerId,
      kind: "MOVE",
      from: { ...me.pos },
      to: nextPos,
    };

    const nextPlayers: Record<string, BlockablePlayerView> = {
      ...state.players,
      [playerId]: {
        ...me,
        pos: nextPos,
      },
    };

    const events: GameEvent[] = [
      {
        type: "PAWN_MOVED",
        payload: { playerId, from: me.pos, to: nextPos },
      },
    ];

    if (reachedGoal) {
      events.push({
        type: "MATCH_WON",
        payload: { winnerId: playerId },
      });

      return {
        newState: {
          ...state,
          phase: "MATCH_END",
          moveCount: nextMoveCount,
          players: nextPlayers,
          lastMove,
          winnerId: playerId,
        },
        events,
        roundWinnerId: playerId,
        matchWinnerId: playerId,
      };
    }

    return {
      newState: {
        ...state,
        currentTurnPlayerId: opponentId,
        moveCount: nextMoveCount,
        players: nextPlayers,
        lastMove,
      },
      events,
    };
  }

  private handlePlaceWall(
    state: BlockableState,
    playerId: string,
    opponentId: string,
    me: BlockablePlayerView,
    opponent: BlockablePlayerView,
    action: Extract<BlockableAction, { type: "PLACE_WALL" }>
  ): EngineResult<BlockableState> {
    const validation = validateWallPlacement({
      row: action.row,
      col: action.col,
      orientation: action.orientation,
      wallsRemaining: me.wallsRemaining,
      existingWalls: state.walls,
      pawns: [
        { pos: me.pos, goalRow: me.goalRow },
        { pos: opponent.pos, goalRow: opponent.goalRow },
      ],
    });

    if (!validation.valid) {
      throw new EngineError("INVALID_ACTION", validation.message);
    }

    const placedWall: BlockableWall = {
      row: action.row,
      col: action.col,
      orientation: action.orientation,
      ownerId: playerId,
    };
    const nextMoveCount = state.moveCount + 1;
    const lastMove: BlockableLastMove = {
      nonce: nextMoveCount,
      playerId,
      kind: "WALL",
      wall: placedWall,
    };

    const nextPlayers: Record<string, BlockablePlayerView> = {
      ...state.players,
      [playerId]: {
        ...me,
        wallsRemaining: me.wallsRemaining - 1,
      },
    };

    return {
      newState: {
        ...state,
        currentTurnPlayerId: opponentId,
        moveCount: nextMoveCount,
        players: nextPlayers,
        walls: [...state.walls, placedWall],
        lastMove,
      },
      events: [
        {
          type: "WALL_PLACED",
          payload: {
            playerId,
            row: placedWall.row,
            col: placedWall.col,
            orientation: placedWall.orientation,
          },
        },
      ],
    };
  }

  getViewForPlayer(state: BlockableState, playerId: string): BlockableView {
    getOpponentId(state.playerIds, playerId);

    const players: Record<string, BlockablePlayerView> = {};
    for (const id of state.playerIds) {
      const p = state.players[id]!;
      players[id] = {
        pos: { ...p.pos },
        goalRow: p.goalRow,
        wallsRemaining: p.wallsRemaining,
      };
    }

    return {
      phase: state.phase,
      boardSize: BLOCKABLE_SIZE,
      currentTurnPlayerId: state.currentTurnPlayerId,
      moveCount: state.moveCount,
      players,
      walls: state.walls.map((w) => ({ ...w })),
      lastMove: state.lastMove
        ? {
            ...state.lastMove,
            from: state.lastMove.from ? { ...state.lastMove.from } : undefined,
            to: state.lastMove.to ? { ...state.lastMove.to } : undefined,
            wall: state.lastMove.wall ? { ...state.lastMove.wall } : undefined,
          }
        : null,
      winnerId: state.winnerId,
    };
  }
}

export const blockableEngine = new BlockableEngine();
