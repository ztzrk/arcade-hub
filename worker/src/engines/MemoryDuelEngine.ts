import {
  MEMORY_DUEL_CARD_COUNT,
  MEMORY_DUEL_MISMATCH_REVEAL_MS,
  MEMORY_DUEL_PAIRS,
  MEMORY_DUEL_TOTAL_POINTS,
  MEMORY_SYMBOLS,
  MEMORY_SYMBOL_BY_ID,
  type GameEvent,
  type MemoryCardStatus,
  type MemoryCardView,
  type MemoryDuelAction,
  type MemoryDuelLastTurn,
  type MemoryDuelPhase,
  type MemoryDuelView,
  type MemorySymbolId,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface MemoryCardInternal {
  symbolId: MemorySymbolId;
  matchedByPlayerId: string | null;
}

export interface MemoryDuelState {
  playerIds: [string, string];
  phase: MemoryDuelPhase;
  currentTurnPlayerId: string;
  cards: MemoryCardInternal[];
  firstFlippedIndex: number | null;
  mismatchIndices: [number, number] | null;
  revealUntilAt: number | null;
  scores: Record<string, number>;
  streaks: Record<string, number>;
  bestStreaks: Record<string, number>;
  matchedPairs: number;
  turnCount: number;
  lastTurn: MemoryDuelLastTurn | null;
  winnerId: string | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1)) % (i + 1);
    const tmp = items[i]!;
    items[i] = items[j]!;
    items[j] = tmp;
  }
  return items;
}

export function buildMemoryDeck(rng: () => number): MemoryCardInternal[] {
  const cards: MemoryCardInternal[] = [];
  for (const sym of MEMORY_SYMBOLS) {
    cards.push({ symbolId: sym.id, matchedByPlayerId: null });
    cards.push({ symbolId: sym.id, matchedByPlayerId: null });
  }
  return shuffleInPlace(cards, rng);
}

export class MemoryDuelEngine
  implements IGameEngine<MemoryDuelState, MemoryDuelAction, MemoryDuelView>
{
  readonly id = "memory-duel";
  readonly name = "Memory Duel";
  readonly tagline =
    "Adu ingatan 4×6 (12 pasang) — cocok dapat jalan lagi, rebut Mahkota Emas +2 poin!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  constructor(private readonly rng: () => number = Math.random) {}

  initState(playerIds: [string, string]): MemoryDuelState {
    const [p1, p2] = playerIds;
    const starter = this.rng() < 0.5 ? p1 : p2;

    return {
      playerIds: [p1, p2],
      phase: "PLAYING",
      currentTurnPlayerId: starter,
      cards: buildMemoryDeck(this.rng),
      firstFlippedIndex: null,
      mismatchIndices: null,
      revealUntilAt: null,
      scores: { [p1]: 0, [p2]: 0 },
      streaks: { [p1]: 0, [p2]: 0 },
      bestStreaks: { [p1]: 0, [p2]: 0 },
      matchedPairs: 0,
      turnCount: 0,
      lastTurn: null,
      winnerId: null,
    };
  }

  getNextTimeoutAt(state: MemoryDuelState): number | null {
    if (state.phase !== "PLAYING") return null;
    return state.revealUntilAt;
  }

  handleTimeout(
    state: MemoryDuelState,
    now: number
  ): EngineResult<MemoryDuelState> | null {
    if (
      state.phase !== "PLAYING" ||
      state.revealUntilAt === null ||
      now < state.revealUntilAt
    ) {
      return null;
    }

    return {
      newState: {
        ...state,
        mismatchIndices: null,
        revealUntilAt: null,
      },
      events: [{ type: "MISMATCH_CLEARED" }],
    };
  }

  handleAction(
    state: MemoryDuelState,
    playerId: string,
    action: MemoryDuelAction,
    now = Date.now()
  ): EngineResult<MemoryDuelState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Match sudah selesai.");
    }

    const opponentId = getOpponentId(state.playerIds, playerId);

    if (!action || typeof action !== "object" || action.type !== "FLIP_CARD") {
      throw new EngineError("BAD_MESSAGE", "Aksi Memory Duel tidak valid.");
    }

    let workingState = state;
    if (workingState.mismatchIndices !== null) {
      if (workingState.revealUntilAt !== null && now < workingState.revealUntilAt) {
        throw new EngineError(
          "INVALID_ACTION",
          "Tunggu sebentar hingga kartu sebelumnya tertutup."
        );
      }
      workingState = {
        ...workingState,
        mismatchIndices: null,
        revealUntilAt: null,
      };
    }

    if (workingState.currentTurnPlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Belum giliranmu.");
    }

    const idx = action.index;
    if (
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx >= MEMORY_DUEL_CARD_COUNT
    ) {
      throw new EngineError("INVALID_ACTION", "Posisi kartu tidak valid.");
    }

    const targetCard = workingState.cards[idx]!;
    if (targetCard.matchedByPlayerId !== null) {
      throw new EngineError("INVALID_ACTION", "Kartu ini sudah cocok.");
    }
    if (workingState.firstFlippedIndex === idx) {
      throw new EngineError("INVALID_ACTION", "Pilih kartu lain untuk pasangan.");
    }

    // First flip of the turn
    if (workingState.firstFlippedIndex === null) {
      return {
        newState: {
          ...workingState,
          firstFlippedIndex: idx,
        },
        events: [
          {
            type: "CARD_FLIPPED",
            payload: { playerId, index: idx, symbolId: targetCard.symbolId },
          },
        ],
      };
    }

    // Second flip: evaluate pair
    const firstIdx = workingState.firstFlippedIndex;
    const firstCard = workingState.cards[firstIdx]!;
    const nextTurnCount = workingState.turnCount + 1;
    const events: GameEvent[] = [
      {
        type: "CARD_FLIPPED",
        payload: { playerId, index: idx, symbolId: targetCard.symbolId },
      },
    ];

    if (firstCard.symbolId === targetCard.symbolId) {
      const meta = MEMORY_SYMBOL_BY_ID.get(firstCard.symbolId)!;
      const nextCards = workingState.cards.map((c, i) =>
        i === firstIdx || i === idx ? { ...c, matchedByPlayerId: playerId } : c
      );
      const nextScores = {
        ...workingState.scores,
        [playerId]: (workingState.scores[playerId] ?? 0) + meta.points,
      };
      const nextStreak = (workingState.streaks[playerId] ?? 0) + 1;
      const nextStreaks = {
        ...workingState.streaks,
        [playerId]: nextStreak,
      };
      const nextBestStreaks = {
        ...workingState.bestStreaks,
        [playerId]: Math.max(workingState.bestStreaks[playerId] ?? 0, nextStreak),
      };
      const nextMatchedPairs = workingState.matchedPairs + 1;
      const lastTurn: MemoryDuelLastTurn = {
        nonce: nextTurnCount,
        playerId,
        outcome: meta.isGolden ? "GOLDEN_MATCH" : "MATCH",
        symbolIds: [firstCard.symbolId, targetCard.symbolId],
        pointsAwarded: meta.points,
      };

      events.push({
        type: "PAIR_MATCHED",
        payload: {
          playerId,
          symbolId: firstCard.symbolId,
          points: meta.points,
          isGolden: meta.isGolden,
          streak: nextStreak,
        },
      });

      if (nextMatchedPairs >= MEMORY_DUEL_PAIRS) {
        const [p1, p2] = workingState.playerIds;
        const winnerId =
          (nextScores[p1] ?? 0) >= (nextScores[p2] ?? 0) ? p1 : p2;
        events.push({
          type: "MATCH_WON",
          payload: { winnerId },
        });

        return {
          newState: {
            ...workingState,
            phase: "MATCH_END",
            cards: nextCards,
            firstFlippedIndex: null,
            mismatchIndices: null,
            revealUntilAt: null,
            scores: nextScores,
            streaks: nextStreaks,
            bestStreaks: nextBestStreaks,
            matchedPairs: nextMatchedPairs,
            turnCount: nextTurnCount,
            lastTurn,
            winnerId,
          },
          events,
          roundWinnerId: winnerId,
          matchWinnerId: winnerId,
        };
      }

      return {
        newState: {
          ...workingState,
          cards: nextCards,
          firstFlippedIndex: null,
          mismatchIndices: null,
          revealUntilAt: null,
          scores: nextScores,
          streaks: nextStreaks,
          bestStreaks: nextBestStreaks,
          matchedPairs: nextMatchedPairs,
          turnCount: nextTurnCount,
          lastTurn,
        },
        events,
      };
    }

    // Mismatch: keep both visible briefly, reset player's streak, pass turn to opponent
    const nextStreaks = {
      ...workingState.streaks,
      [playerId]: 0,
    };
    const lastTurn: MemoryDuelLastTurn = {
      nonce: nextTurnCount,
      playerId,
      outcome: "MISMATCH",
      symbolIds: [firstCard.symbolId, targetCard.symbolId],
      pointsAwarded: 0,
    };

    events.push({
      type: "PAIR_MISMATCH",
      payload: { playerId, indices: [firstIdx, idx] },
    });

    return {
      newState: {
        ...workingState,
        currentTurnPlayerId: opponentId,
        firstFlippedIndex: null,
        mismatchIndices: [firstIdx, idx],
        revealUntilAt: now + MEMORY_DUEL_MISMATCH_REVEAL_MS,
        streaks: nextStreaks,
        turnCount: nextTurnCount,
        lastTurn,
      },
      events,
    };
  }

  getViewForPlayer(state: MemoryDuelState, playerId: string): MemoryDuelView {
    getOpponentId(state.playerIds, playerId);

    const cards: MemoryCardView[] = state.cards.map((c, index) => {
      let status: MemoryCardStatus = "HIDDEN";
      if (c.matchedByPlayerId !== null) {
        status = "MATCHED";
      } else if (state.firstFlippedIndex === index) {
        status = "REVEALED";
      } else if (
        state.mismatchIndices !== null &&
        (state.mismatchIndices[0] === index || state.mismatchIndices[1] === index)
      ) {
        status = "MISMATCH";
      }

      return {
        index,
        status,
        symbolId: status === "HIDDEN" ? null : c.symbolId,
        matchedByPlayerId: c.matchedByPlayerId,
      };
    });

    return {
      phase: state.phase,
      currentTurnPlayerId: state.currentTurnPlayerId,
      cards,
      scores: { ...state.scores },
      streaks: { ...state.streaks },
      bestStreaks: { ...state.bestStreaks },
      matchedPairs: state.matchedPairs,
      totalPairs: MEMORY_DUEL_PAIRS,
      totalPoints: MEMORY_DUEL_TOTAL_POINTS,
      turnCount: state.turnCount,
      isResolvingMismatch: state.mismatchIndices !== null,
      revealUntilAt: state.revealUntilAt,
      lastTurn: state.lastTurn
        ? {
            ...state.lastTurn,
            symbolIds: [...state.lastTurn.symbolIds] as [
              MemorySymbolId,
              MemorySymbolId,
            ],
          }
        : null,
      winnerId: state.winnerId,
    };
  }
}

export const memoryDuelEngine = new MemoryDuelEngine();
