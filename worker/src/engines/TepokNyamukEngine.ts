import {
  TEPOK_RANKS,
  TEPOK_SUITS,
  type GameEvent,
  type TepokCard,
  type TepokLastSlap,
  type TepokNyamukAction,
  type TepokNyamukPhase,
  type TepokNyamukView,
  type TepokRank,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

/** Grace window after a slap resolves so an in-flight losing slap isn't double-penalized as a false slap */
export const TEPOK_SLAP_GRACE_MS = 900;
const EMPTY_PILE_FALSE_SLAP_PENALTY = 2;

export interface TepokNyamukState {
  playerIds: [string, string];
  phase: TepokNyamukPhase;
  hands: Record<string, TepokCard[]>;
  pile: TepokCard[];
  currentTurnPlayerId: string;
  currentCountRank: TepokRank | null;
  slapOpen: boolean;
  slapOpenedAt: number | null;
  slapGraceUntilAt: number | null;
  lastFlipPlayerId: string | null;
  flipNonce: number;
  slapNonce: number;
  lastSlap: TepokLastSlap | null;
  winnerId: string | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function nextRank(current: TepokRank | null): TepokRank {
  if (current === null || current === 13) return 1;
  return (current + 1) as TepokRank;
}

function createShuffledDeck(rng: () => number): TepokCard[] {
  const deck: TepokCard[] = [];
  for (const suit of TEPOK_SUITS) {
    for (const rank of TEPOK_RANKS) {
      deck.push({
        id: `${suit}-${rank}`,
        suit,
        rank,
      });
    }
  }

  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = deck[i]!;
    deck[i] = deck[j]!;
    deck[j] = tmp;
  }

  return deck;
}

function cloneHands(hands: Record<string, TepokCard[]>): Record<string, TepokCard[]> {
  const copy: Record<string, TepokCard[]> = {};
  for (const [k, v] of Object.entries(hands)) {
    copy[k] = [...v];
  }
  return copy;
}

export class TepokNyamukEngine
  implements IGameEngine<TepokNyamukState, TepokNyamukAction, TepokNyamukView>
{
  readonly id = "tepok-nyamuk";
  readonly name = "Tepok Nyamuk";
  readonly tagline =
    "Buka kartu sambil hitung A–K: cocok langsung TEPOK! Yang telat atau salah tepok ambil semua tumpukan — habiskan kartumu duluan!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  initState(playerIds: [string, string]): TepokNyamukState {
    const deck = createShuffledDeck(this.rng);
    const startingPlayerId = this.rng() < 0.5 ? playerIds[0] : playerIds[1];

    return {
      playerIds: [playerIds[0], playerIds[1]],
      phase: "PLAYING",
      hands: {
        [playerIds[0]]: deck.slice(0, 26),
        [playerIds[1]]: deck.slice(26, 52),
      },
      pile: [],
      currentTurnPlayerId: startingPlayerId,
      currentCountRank: null,
      slapOpen: false,
      slapOpenedAt: null,
      slapGraceUntilAt: null,
      lastFlipPlayerId: null,
      flipNonce: 0,
      slapNonce: 0,
      lastSlap: null,
      winnerId: null,
    };
  }

  handleAction(
    state: TepokNyamukState,
    playerId: string,
    action: TepokNyamukAction,
    now: number = Date.now()
  ): EngineResult<TepokNyamukState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Permainan sudah selesai.");
    }

    if (!state.playerIds.includes(playerId)) {
      throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
    }

    if (!action || (action.type !== "FLIP_CARD" && action.type !== "SLAP")) {
      throw new EngineError("INVALID_ACTION", "Aksi tidak valid.");
    }

    const opponentId = getOpponentId(state.playerIds, playerId);

    if (action.type === "FLIP_CARD") {
      if (state.slapOpen) {
        throw new EngineError(
          "INVALID_ACTION",
          "Kartu cocok dengan hitungan! Cepat tekan TEPOK!"
        );
      }

      if (state.currentTurnPlayerId !== playerId) {
        throw new EngineError("NOT_YOUR_TURN", "Tunggu giliran lawan membuka kartu.");
      }

      const hands = cloneHands(state.hands);
      const myHand = hands[playerId]!;
      if (myHand.length === 0) {
        throw new EngineError("INVALID_ACTION", "Kartumu sudah habis.");
      }

      const flippedCard = myHand.shift()!;
      const nextPile = [...state.pile, flippedCard];
      const nextCount = nextRank(state.currentCountRank);
      const isMatch = flippedCard.rank === nextCount;
      const nextFlipNonce = state.flipNonce + 1;

      const events: GameEvent[] = [
        {
          type: "TEPOK_CARD_FLIPPED",
          payload: {
            playerId,
            rank: flippedCard.rank,
            suit: flippedCard.suit,
            countRank: nextCount,
            isMatch,
          },
        },
      ];

      // If player just played their last card and it did NOT trigger a slap race, they win immediately!
      if (myHand.length === 0 && !isMatch) {
        const nextState: TepokNyamukState = {
          ...state,
          phase: "MATCH_END",
          hands,
          pile: nextPile,
          currentCountRank: nextCount,
          slapOpen: false,
          slapOpenedAt: null,
          slapGraceUntilAt: null,
          lastFlipPlayerId: playerId,
          flipNonce: nextFlipNonce,
          winnerId: playerId,
        };
        events.push({
          type: "TEPOK_MATCH_WON",
          payload: { winnerId: playerId },
        });
        return {
          newState: nextState,
          events,
          matchWinnerId: playerId,
        };
      }

      const nextState: TepokNyamukState = {
        ...state,
        hands,
        pile: nextPile,
        currentTurnPlayerId: opponentId,
        currentCountRank: nextCount,
        slapOpen: isMatch,
        slapOpenedAt: isMatch ? now : null,
        slapGraceUntilAt: null,
        lastFlipPlayerId: playerId,
        flipNonce: nextFlipNonce,
      };

      return {
        newState: nextState,
        events,
      };
    }

    // action.type === "SLAP"
    if (state.slapOpen) {
      // Valid slap! First slapper is safe; slower opponent takes the entire center pile.
      const hands = cloneHands(state.hands);
      const cardsTaken = state.pile.length;
      hands[opponentId]!.push(...state.pile);

      const reactionMs =
        state.slapOpenedAt !== null ? Math.max(0, now - state.slapOpenedAt) : null;
      const nextSlapNonce = state.slapNonce + 1;
      const lastSlap: TepokLastSlap = {
        nonce: nextSlapNonce,
        kind: "VALID_SLAP",
        slapperId: playerId,
        loserId: opponentId,
        cardsTaken,
        reactionMs,
        matchedRank: state.currentCountRank,
      };

      const events: GameEvent[] = [
        {
          type: "TEPOK_VALID_SLAP",
          payload: {
            slapperId: playerId,
            loserId: opponentId,
            cardsTaken,
            reactionMs,
          },
        },
      ];

      // Check if slapper had 0 cards (they played their last card, triggered a match, and won the slap!)
      const slapperWon = hands[playerId]!.length === 0;
      const nextState: TepokNyamukState = {
        ...state,
        phase: slapperWon ? "MATCH_END" : "PLAYING",
        hands,
        pile: [],
        // The loser who took the pile starts the next count from A
        currentTurnPlayerId: opponentId,
        currentCountRank: null,
        slapOpen: false,
        slapOpenedAt: null,
        slapGraceUntilAt: now + TEPOK_SLAP_GRACE_MS,
        lastSlap,
        slapNonce: nextSlapNonce,
        winnerId: slapperWon ? playerId : null,
      };

      if (slapperWon) {
        events.push({
          type: "TEPOK_MATCH_WON",
          payload: { winnerId: playerId },
        });
        return {
          newState: nextState,
          events,
          matchWinnerId: playerId,
        };
      }

      return {
        newState: nextState,
        events,
      };
    }

    // Not slapOpen: ignore late in-flight slaps during the brief grace window
    if (state.slapGraceUntilAt !== null && now < state.slapGraceUntilAt) {
      return {
        newState: state,
        events: [],
      };
    }

    // False slap!
    const hands = cloneHands(state.hands);
    const nextSlapNonce = state.slapNonce + 1;
    let cardsTaken = 0;
    let kind: TepokLastSlap["kind"] = "FALSE_SLAP_PILE";

    if (state.pile.length > 0) {
      cardsTaken = state.pile.length;
      hands[playerId]!.push(...state.pile);
      kind = "FALSE_SLAP_PILE";
    } else {
      // Pile is empty: transfer up to 2 penalty cards from opponent to the false slapper
      const oppHand = hands[opponentId]!;
      const takeCount = Math.min(EMPTY_PILE_FALSE_SLAP_PENALTY, oppHand.length);
      const transferred = oppHand.splice(0, takeCount);
      hands[playerId]!.push(...transferred);
      cardsTaken = transferred.length;
      kind = "FALSE_SLAP_EMPTY";
    }

    const lastSlap: TepokLastSlap = {
      nonce: nextSlapNonce,
      kind,
      slapperId: playerId,
      loserId: playerId,
      cardsTaken,
      reactionMs: null,
      matchedRank: null,
    };

    const events: GameEvent[] = [
      {
        type: "TEPOK_FALSE_SLAP",
        payload: {
          slapperId: playerId,
          cardsTaken,
          kind,
        },
      },
    ];

    const opponentWon = hands[opponentId]!.length === 0;
    const nextState: TepokNyamukState = {
      ...state,
      phase: opponentWon ? "MATCH_END" : "PLAYING",
      hands,
      pile: [],
      currentTurnPlayerId: playerId,
      currentCountRank: null,
      slapOpen: false,
      slapOpenedAt: null,
      slapGraceUntilAt: now + TEPOK_SLAP_GRACE_MS,
      lastSlap,
      slapNonce: nextSlapNonce,
      winnerId: opponentWon ? opponentId : null,
    };

    if (opponentWon) {
      events.push({
        type: "TEPOK_MATCH_WON",
        payload: { winnerId: opponentId },
      });
      return {
        newState: nextState,
        events,
        matchWinnerId: opponentId,
      };
    }

    return {
      newState: nextState,
      events,
    };
  }

  getViewForPlayer(state: TepokNyamukState, _playerId: string): TepokNyamukView {
    const [p1, p2] = state.playerIds;
    return {
      phase: state.phase,
      currentTurnPlayerId: state.currentTurnPlayerId,
      handCounts: {
        [p1]: state.hands[p1]?.length ?? 0,
        [p2]: state.hands[p2]?.length ?? 0,
      },
      pileCount: state.pile.length,
      visiblePile: state.pile.slice(-6).map((c) => ({ ...c })),
      currentCountRank: state.currentCountRank,
      nextCountRank: nextRank(state.currentCountRank),
      slapOpen: state.slapOpen,
      lastFlipPlayerId: state.lastFlipPlayerId,
      flipNonce: state.flipNonce,
      lastSlap: state.lastSlap ? { ...state.lastSlap } : null,
      winnerId: state.winnerId,
    };
  }
}

export const tepokNyamukEngine = new TepokNyamukEngine();
