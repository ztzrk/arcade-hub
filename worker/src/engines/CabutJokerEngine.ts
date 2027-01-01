import {
  CABUT_JOKER_TOTAL_PAIRS,
  TEPOK_RANKS,
  TEPOK_SUITS,
  type CabutCard,
  type CabutJokerAction,
  type CabutJokerPhase,
  type CabutJokerView,
  type CabutLastDraw,
  type GameEvent,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface CabutJokerState {
  playerIds: [string, string];
  phase: CabutJokerPhase;
  hands: Record<string, CabutCard[]>;
  currentTurnPlayerId: string;
  initialPairsDiscarded: Record<string, number>;
  totalPairsDiscarded: number;
  drawNonce: number;
  lastDraw: CabutLastDraw | null;
  shuffleNonceByPlayer: Record<string, number>;
  winnerId: string | null;
  loserId: string | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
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

function createFullDeck(rng: () => number): CabutCard[] {
  const deck: CabutCard[] = [];
  for (const suit of TEPOK_SUITS) {
    for (const rank of TEPOK_RANKS) {
      deck.push({
        kind: "STANDARD",
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }
  deck.push({ kind: "JOKER", id: "joker" });
  return shuffleInPlace(deck, rng);
}

/**
 * Removes all same-rank pairs from a hand, returning the remaining unpaired cards
 * and the count of discarded pairs.
 */
export function discardInitialPairs(hand: readonly CabutCard[]): {
  remaining: CabutCard[];
  pairsDiscarded: number;
} {
  const remaining: CabutCard[] = [];
  const waitingByRank = new Map<number, number>(); // rank -> index in remaining
  let pairsDiscarded = 0;

  for (const card of hand) {
    if (card.kind === "JOKER") {
      remaining.push(card);
      continue;
    }

    const existingIdx = waitingByRank.get(card.rank);
    if (existingIdx !== undefined) {
      remaining[existingIdx] = null as unknown as CabutCard;
      waitingByRank.delete(card.rank);
      pairsDiscarded += 1;
    } else {
      waitingByRank.set(card.rank, remaining.length);
      remaining.push(card);
    }
  }

  return {
    remaining: remaining.filter(Boolean),
    pairsDiscarded,
  };
}

function cloneHands(hands: Record<string, CabutCard[]>): Record<string, CabutCard[]> {
  const copy: Record<string, CabutCard[]> = {};
  for (const [k, v] of Object.entries(hands)) {
    copy[k] = [...v];
  }
  return copy;
}

export class CabutJokerEngine
  implements IGameEngine<CabutJokerState, CabutJokerAction, CabutJokerView>
{
  readonly id = "cabut-joker";
  readonly name = "Cabut Joker";
  readonly tagline =
    "52 kartu + 1 Joker: pasangan angka sama langsung dibuang, cabut kartu lawan bergantian — siapa tersisa pegang Joker kalah!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  initState(playerIds: [string, string]): CabutJokerState {
    const [p1, p2] = playerIds;

    // Deal and auto-discard pairs; retry if an ultra-rare deal leaves someone with 0 cards
    let hand1: CabutCard[] = [];
    let hand2: CabutCard[] = [];
    let pairs1 = 0;
    let pairs2 = 0;

    for (let attempt = 0; attempt < 10; attempt++) {
      const deck = createFullDeck(this.rng);
      const firstGetsExtra = this.rng() < 0.5;
      const raw1 = firstGetsExtra ? deck.slice(0, 27) : deck.slice(0, 26);
      const raw2 = firstGetsExtra ? deck.slice(27) : deck.slice(26);

      const d1 = discardInitialPairs(raw1);
      const d2 = discardInitialPairs(raw2);

      hand1 = shuffleInPlace(d1.remaining, this.rng);
      hand2 = shuffleInPlace(d2.remaining, this.rng);
      pairs1 = d1.pairsDiscarded;
      pairs2 = d2.pairsDiscarded;

      if (hand1.length > 0 && hand2.length > 0) {
        break;
      }
    }

    // Player without the Joker (fewer cards) draws first from the Joker holder
    const startingPlayerId = hand1.length <= hand2.length ? p1 : p2;

    return {
      playerIds: [p1, p2],
      phase: "PLAYING",
      hands: {
        [p1]: hand1,
        [p2]: hand2,
      },
      currentTurnPlayerId: startingPlayerId,
      initialPairsDiscarded: {
        [p1]: pairs1,
        [p2]: pairs2,
      },
      totalPairsDiscarded: pairs1 + pairs2,
      drawNonce: 0,
      lastDraw: null,
      shuffleNonceByPlayer: {
        [p1]: 0,
        [p2]: 0,
      },
      winnerId: null,
      loserId: null,
    };
  }

  handleAction(
    state: CabutJokerState,
    playerId: string,
    action: CabutJokerAction
  ): EngineResult<CabutJokerState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Permainan sudah selesai.");
    }

    if (!state.playerIds.includes(playerId)) {
      throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
    }

    if (!action || (action.type !== "DRAW_CARD" && action.type !== "SHUFFLE_HAND")) {
      throw new EngineError("INVALID_ACTION", "Aksi tidak valid.");
    }

    if (action.type === "SHUFFLE_HAND") {
      const hands = cloneHands(state.hands);
      const myHand = hands[playerId]!;
      if (myHand.length < 2) {
        return { newState: state, events: [] };
      }

      // Ensure order visibly changes when shuffling 2 cards
      if (myHand.length === 2) {
        const tmp = myHand[0]!;
        myHand[0] = myHand[1]!;
        myHand[1] = tmp;
      } else {
        shuffleInPlace(myHand, this.rng);
      }

      const nextShuffleNonces = {
        ...state.shuffleNonceByPlayer,
        [playerId]: (state.shuffleNonceByPlayer[playerId] ?? 0) + 1,
      };

      return {
        newState: {
          ...state,
          hands,
          shuffleNonceByPlayer: nextShuffleNonces,
        },
        events: [
          {
            type: "CABUT_HAND_SHUFFLED",
            payload: { playerId },
          },
        ],
      };
    }

    // action.type === "DRAW_CARD"
    if (state.currentTurnPlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Tunggu giliran lawan mencabut kartu.");
    }

    const opponentId = getOpponentId(state.playerIds, playerId);
    const hands = cloneHands(state.hands);
    const myHand = hands[playerId]!;
    const oppHand = hands[opponentId]!;

    const { targetIndex } = action;
    if (
      typeof targetIndex !== "number" ||
      !Number.isInteger(targetIndex) ||
      targetIndex < 0 ||
      targetIndex >= oppHand.length
    ) {
      throw new EngineError("INVALID_ACTION", "Pilihan kartu lawan tidak valid.");
    }

    const drawnCard = oppHand.splice(targetIndex, 1)[0]!;
    const nextDrawNonce = state.drawNonce + 1;
    let totalPairsDiscarded = state.totalPairsDiscarded;
    let lastDraw: CabutLastDraw;

    const events: GameEvent[] = [];

    if (drawnCard.kind === "JOKER") {
      // Insert Joker at a random position in drawer's hand
      const insertIdx = Math.floor(this.rng() * (myHand.length + 1));
      myHand.splice(insertIdx, 0, drawnCard);

      lastDraw = {
        nonce: nextDrawNonce,
        drawerId: playerId,
        targetPlayerId: opponentId,
        outcome: "JOKER",
        pairedCards: null,
      };
      events.push({
        type: "CABUT_DREW_JOKER",
        payload: { drawerId: playerId },
      });
    } else {
      const matchIdx = myHand.findIndex(
        (c) => c.kind === "STANDARD" && c.rank === drawnCard.rank
      );

      if (matchIdx !== -1) {
        const matchedCard = myHand.splice(matchIdx, 1)[0]!;
        totalPairsDiscarded += 1;
        lastDraw = {
          nonce: nextDrawNonce,
          drawerId: playerId,
          targetPlayerId: opponentId,
          outcome: "PAIR",
          pairedCards: [matchedCard, drawnCard],
        };
        events.push({
          type: "CABUT_PAIR_DISCARDED",
          payload: { drawerId: playerId, rank: drawnCard.rank },
        });
      } else {
        myHand.push(drawnCard);
        lastDraw = {
          nonce: nextDrawNonce,
          drawerId: playerId,
          targetPlayerId: opponentId,
          outcome: "PAIR",
          pairedCards: null,
        };
      }
    }

    // Check win condition: whoever reaches 0 cards wins immediately!
    let winnerId: string | null = null;
    let loserId: string | null = null;
    if (myHand.length === 0) {
      winnerId = playerId;
      loserId = opponentId;
    } else if (oppHand.length === 0) {
      winnerId = opponentId;
      loserId = playerId;
    }

    if (winnerId) {
      const nextState: CabutJokerState = {
        ...state,
        phase: "MATCH_END",
        hands,
        totalPairsDiscarded,
        drawNonce: nextDrawNonce,
        lastDraw,
        winnerId,
        loserId,
      };
      events.push({
        type: "CABUT_MATCH_WON",
        payload: { winnerId, loserId },
      });
      return {
        newState: nextState,
        events,
        matchWinnerId: winnerId,
      };
    }

    return {
      newState: {
        ...state,
        hands,
        currentTurnPlayerId: opponentId,
        totalPairsDiscarded,
        drawNonce: nextDrawNonce,
        lastDraw,
      },
      events,
    };
  }

  getViewForPlayer(state: CabutJokerState, playerId: string): CabutJokerView {
    const [p1, p2] = state.playerIds;
    const opponentId = p1 === playerId ? p2 : p1;

    return {
      phase: state.phase,
      currentTurnPlayerId: state.currentTurnPlayerId,
      myHand: (state.hands[playerId] ?? []).map((c) => ({ ...c })),
      opponentCardCount: state.hands[opponentId]?.length ?? 0,
      handCounts: {
        [p1]: state.hands[p1]?.length ?? 0,
        [p2]: state.hands[p2]?.length ?? 0,
      },
      initialPairsDiscarded: { ...state.initialPairsDiscarded },
      totalPairsDiscarded: state.totalPairsDiscarded,
      totalPairs: CABUT_JOKER_TOTAL_PAIRS,
      lastDraw: state.lastDraw
        ? {
            ...state.lastDraw,
            pairedCards: state.lastDraw.pairedCards
              ? [{ ...state.lastDraw.pairedCards[0] }, { ...state.lastDraw.pairedCards[1] }]
              : null,
          }
        : null,
      shuffleNonceByPlayer: { ...state.shuffleNonceByPlayer },
      winnerId: state.winnerId,
      loserId: state.loserId,
    };
  }
}

export const cabutJokerEngine = new CabutJokerEngine();
