import {
  BLACKJACK_MAX_ROUNDS,
  BLACKJACK_MIN_BET,
  BLACKJACK_STARTING_CHIPS,
  evaluateBlackjackHand,
  TEPOK_RANKS,
  TEPOK_SUITS,
  type BlackjackAction,
  type BlackjackMatchEndReason,
  type BlackjackPhase,
  type BlackjackPlayerStatus,
  type BlackjackRoundOutcome,
  type BlackjackRoundSummary,
  type BlackjackView,
  type GameEvent,
  type TepokCard,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface BlackjackState {
  playerIds: [string, string];
  phase: BlackjackPhase;
  roundNumber: number;
  chips: Record<string, number>;
  bets: Record<string, number | null>;
  currentStake: number;
  pot: number;
  deck: TepokCard[];
  hands: Record<string, TepokCard[]>;
  statuses: Record<string, BlackjackPlayerStatus>;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: BlackjackRoundSummary | null;
  winnerId: string | null;
  matchEndReason: BlackjackMatchEndReason | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function createShuffledDeck(rng: () => number): TepokCard[] {
  const deck: TepokCard[] = [];
  for (const suit of TEPOK_SUITS) {
    for (const rank of TEPOK_RANKS) {
      deck.push({ id: `${suit}-${rank}`, suit, rank });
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

function computeMatchedStake(
  bet1: number,
  bet2: number,
  chips1: number,
  chips2: number
): number {
  const maxAffordable = Math.min(chips1, chips2);
  if (maxAffordable <= 0) return 0;
  const avg = (bet1 + bet2) / 2;
  const rounded = Math.round(avg / 10) * 10;
  const minAllowed = Math.min(BLACKJACK_MIN_BET, maxAffordable);
  return Math.max(minAllowed, Math.min(maxAffordable, rounded));
}

function isPlayerDone(status: BlackjackPlayerStatus): boolean {
  return status !== "ACTING";
}

function resolveShowdown(
  state: BlackjackState
): {
  nextState: BlackjackState;
  events: GameEvent[];
  matchWinnerId?: string;
} {
  const [p1, p2] = state.playerIds;
  const hand1 = state.hands[p1]!;
  const hand2 = state.hands[p2]!;
  const eval1 = evaluateBlackjackHand(hand1);
  const eval2 = evaluateBlackjackHand(hand2);

  let winnerId: string | null = null;
  let outcome: BlackjackRoundOutcome;

  if (eval1.isBust && eval2.isBust) {
    outcome = "PUSH_BOTH_BUST";
  } else if (eval1.isBust) {
    winnerId = p2;
    outcome = "WIN_OPPONENT_BUST";
  } else if (eval2.isBust) {
    winnerId = p1;
    outcome = "WIN_OPPONENT_BUST";
  } else if (eval1.isBlackjack && !eval2.isBlackjack) {
    winnerId = p1;
    outcome = "WIN_BLACKJACK";
  } else if (eval2.isBlackjack && !eval1.isBlackjack) {
    winnerId = p2;
    outcome = "WIN_BLACKJACK";
  } else if (eval1.total > eval2.total) {
    winnerId = p1;
    outcome = "WIN_HIGHER";
  } else if (eval2.total > eval1.total) {
    winnerId = p2;
    outcome = "WIN_HIGHER";
  } else {
    outcome = "PUSH_TIE";
  }

  const nextChips = { ...state.chips };
  const chipDeltas: Record<string, number> = { [p1]: 0, [p2]: 0 };

  if (winnerId === null) {
    // Push: refund stake to both
    nextChips[p1] = (nextChips[p1] ?? 0) + state.currentStake;
    nextChips[p2] = (nextChips[p2] ?? 0) + state.currentStake;
  } else {
    const loserId = winnerId === p1 ? p2 : p1;
    nextChips[winnerId] = (nextChips[winnerId] ?? 0) + state.pot;
    chipDeltas[winnerId] = state.currentStake;
    chipDeltas[loserId] = -state.currentStake;
  }

  const summary: BlackjackRoundSummary = {
    roundNumber: state.roundNumber,
    stake: state.currentStake,
    pot: state.pot,
    winnerId,
    outcome,
    hands: {
      [p1]: hand1.map((c) => ({ ...c })),
      [p2]: hand2.map((c) => ({ ...c })),
    },
    totals: {
      [p1]: eval1.total,
      [p2]: eval2.total,
    },
    chipDeltas,
  };

  const events: GameEvent[] = [
    {
      type: "BLACKJACK_ROUND_END",
      payload: {
        roundNumber: state.roundNumber,
        winnerId,
        outcome,
        pot: state.pot,
      },
    },
  ];

  // Check match end conditions
  let matchWinnerId: string | undefined;
  let matchEndReason: BlackjackMatchEndReason | null = null;

  if ((nextChips[p1] ?? 0) <= 0) {
    matchWinnerId = p2;
    matchEndReason = "BANKRUPT";
  } else if ((nextChips[p2] ?? 0) <= 0) {
    matchWinnerId = p1;
    matchEndReason = "BANKRUPT";
  } else if (state.roundNumber >= BLACKJACK_MAX_ROUNDS) {
    if ((nextChips[p1] ?? 0) > (nextChips[p2] ?? 0)) {
      matchWinnerId = p1;
      matchEndReason = "CHIP_LEAD";
    } else if ((nextChips[p2] ?? 0) > (nextChips[p1] ?? 0)) {
      matchWinnerId = p2;
      matchEndReason = "CHIP_LEAD";
    }
    // If chips are equal after round 7+, continue to Sudden Death!
  }

  if (matchWinnerId) {
    events.push({
      type: "BLACKJACK_MATCH_WON",
      payload: { winnerId: matchWinnerId, reason: matchEndReason },
    });
    return {
      nextState: {
        ...state,
        phase: "MATCH_END",
        chips: nextChips,
        lastRoundSummary: summary,
        winnerId: matchWinnerId,
        matchEndReason,
      },
      events,
      matchWinnerId,
    };
  }

  return {
    nextState: {
      ...state,
      phase: "ROUND_END",
      chips: nextChips,
      readyForNextRound: { [p1]: false, [p2]: false },
      lastRoundSummary: summary,
    },
    events,
  };
}

export class BlackjackEngine
  implements IGameEngine<BlackjackState, BlackjackAction, BlackjackView>
{
  readonly id = "blackjack";
  readonly name = "Blackjack 1v1";
  readonly tagline =
    "Adu chip kejar angka 21 secara simultan (modal 500 chip, 7 ronde): Hit, Stand, & gertak lawan lewat 1 kartu tertutup!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  initState(playerIds: [string, string]): BlackjackState {
    const [p1, p2] = playerIds;
    return {
      playerIds: [p1, p2],
      phase: "BETTING",
      roundNumber: 1,
      chips: {
        [p1]: BLACKJACK_STARTING_CHIPS,
        [p2]: BLACKJACK_STARTING_CHIPS,
      },
      bets: { [p1]: null, [p2]: null },
      currentStake: 0,
      pot: 0,
      deck: [],
      hands: { [p1]: [], [p2]: [] },
      statuses: { [p1]: "ACTING", [p2]: "ACTING" },
      readyForNextRound: { [p1]: false, [p2]: false },
      lastRoundSummary: null,
      winnerId: null,
      matchEndReason: null,
    };
  }

  handleAction(
    state: BlackjackState,
    playerId: string,
    action: BlackjackAction
  ): EngineResult<BlackjackState> {
    if (!state.playerIds.includes(playerId)) {
      throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
    }

    if (state.phase === "MATCH_END") {
      throw new EngineError("INVALID_ACTION", "Pertandingan sudah selesai.");
    }

    if (!action) {
      throw new EngineError("INVALID_ACTION", "Aksi tidak valid.");
    }

    const [p1, p2] = state.playerIds;
    const opponentId = getOpponentId(state.playerIds, playerId);

    if (action.type === "PLACE_BET") {
      if (state.phase !== "BETTING") {
        throw new EngineError("INVALID_ACTION", "Taruhan hanya bisa dipasang di fase taruhan.");
      }

      const myChips = state.chips[playerId] ?? 0;
      const minBet = Math.min(BLACKJACK_MIN_BET, myChips);
      const amount = Math.floor(action.amount);

      if (
        !Number.isFinite(amount) ||
        amount < minBet ||
        amount > myChips
      ) {
        throw new EngineError(
          "INVALID_ACTION",
          `Taruhan harus antara ${minBet} dan ${myChips} chip.`
        );
      }

      const nextBets = { ...state.bets, [playerId]: amount };
      const events: GameEvent[] = [
        { type: "BLACKJACK_BET_PLACED", payload: { playerId } },
      ];

      // Wait until both players have placed their bets
      if (nextBets[opponentId] === null) {
        return {
          newState: {
            ...state,
            bets: nextBets,
          },
          events,
        };
      }

      // Both bets locked: compute fair matched stake, deduct, and deal 2 cards each
      const stake = computeMatchedStake(
        nextBets[p1]!,
        nextBets[p2]!,
        state.chips[p1]!,
        state.chips[p2]!
      );
      const nextChips = {
        [p1]: state.chips[p1]! - stake,
        [p2]: state.chips[p2]! - stake,
      };
      const deck = createShuffledDeck(this.rng);
      const hand1 = [deck.shift()!, deck.shift()!];
      const hand2 = [deck.shift()!, deck.shift()!];
      const eval1 = evaluateBlackjackHand(hand1);
      const eval2 = evaluateBlackjackHand(hand2);

      const status1: BlackjackPlayerStatus = eval1.isBlackjack ? "BLACKJACK" : "ACTING";
      const status2: BlackjackPlayerStatus = eval2.isBlackjack ? "BLACKJACK" : "ACTING";

      const dealtState: BlackjackState = {
        ...state,
        phase: "PLAYING",
        chips: nextChips,
        bets: nextBets,
        currentStake: stake,
        pot: stake * 2,
        deck,
        hands: { [p1]: hand1, [p2]: hand2 },
        statuses: { [p1]: status1, [p2]: status2 },
      };

      events.push({
        type: "BLACKJACK_DEALT",
        payload: { stake, pot: stake * 2 },
      });

      // If both immediately have Natural Blackjack, resolve right away
      if (isPlayerDone(status1) && isPlayerDone(status2)) {
        const resolved = resolveShowdown(dealtState);
        return {
          newState: resolved.nextState,
          events: [...events, ...resolved.events],
          matchWinnerId: resolved.matchWinnerId,
        };
      }

      return {
        newState: dealtState,
        events,
      };
    }

    if (action.type === "HIT" || action.type === "STAND") {
      if (state.phase !== "PLAYING") {
        throw new EngineError("INVALID_ACTION", "Belum waktunya Hit atau Stand.");
      }

      if (state.statuses[playerId] !== "ACTING") {
        throw new EngineError("INVALID_ACTION", "Kamu sudah mengunci kartu di ronde ini.");
      }

      const nextDeck = [...state.deck];
      const nextHands = {
        [p1]: [...state.hands[p1]!],
        [p2]: [...state.hands[p2]!],
      };
      const nextStatuses = { ...state.statuses };
      const events: GameEvent[] = [];

      if (action.type === "HIT") {
        const drawn = nextDeck.shift();
        if (!drawn) {
          throw new EngineError("INVALID_ACTION", "Dek kartu habis.");
        }
        nextHands[playerId]!.push(drawn);
        const evalNow = evaluateBlackjackHand(nextHands[playerId]!);

        if (evalNow.isBust) {
          nextStatuses[playerId] = "BUST";
          events.push({ type: "BLACKJACK_BUST", payload: { playerId } });
        } else if (evalNow.total === 21) {
          nextStatuses[playerId] = "STAND";
          events.push({ type: "BLACKJACK_HIT", payload: { playerId, autoStand: true } });
        } else {
          events.push({ type: "BLACKJACK_HIT", payload: { playerId } });
        }
      } else {
        nextStatuses[playerId] = "STAND";
        events.push({ type: "BLACKJACK_STAND", payload: { playerId } });
      }

      const updatedState: BlackjackState = {
        ...state,
        deck: nextDeck,
        hands: nextHands,
        statuses: nextStatuses,
      };

      if (isPlayerDone(nextStatuses[p1]!) && isPlayerDone(nextStatuses[p2]!)) {
        const resolved = resolveShowdown(updatedState);
        return {
          newState: resolved.nextState,
          events: [...events, ...resolved.events],
          matchWinnerId: resolved.matchWinnerId,
        };
      }

      return {
        newState: updatedState,
        events,
      };
    }

    if (action.type === "NEXT_ROUND") {
      if (state.phase !== "ROUND_END") {
        throw new EngineError("INVALID_ACTION", "Ronde belum selesai.");
      }

      const nextReady = {
        ...state.readyForNextRound,
        [playerId]: true,
      };

      if (!nextReady[opponentId]) {
        return {
          newState: {
            ...state,
            readyForNextRound: nextReady,
          },
          events: [],
        };
      }

      return {
        newState: {
          ...state,
          phase: "BETTING",
          roundNumber: state.roundNumber + 1,
          bets: { [p1]: null, [p2]: null },
          currentStake: 0,
          pot: 0,
          deck: [],
          hands: { [p1]: [], [p2]: [] },
          statuses: { [p1]: "ACTING", [p2]: "ACTING" },
          readyForNextRound: { [p1]: false, [p2]: false },
        },
        events: [
          {
            type: "BLACKJACK_NEW_ROUND",
            payload: { roundNumber: state.roundNumber + 1 },
          },
        ],
      };
    }

    throw new EngineError("INVALID_ACTION", "Aksi tidak dikenal.");
  }

  getViewForPlayer(state: BlackjackState, playerId: string): BlackjackView {
    const [p1, p2] = state.playerIds;
    const opponentId = p1 === playerId ? p2 : p1;

    const myHand = (state.hands[playerId] ?? []).map((c) => ({ ...c }));
    const oppRawHand = state.hands[opponentId] ?? [];
    const revealOpponent =
      state.phase === "ROUND_END" || state.phase === "MATCH_END";

    const opponentHand: (TepokCard | null)[] = oppRawHand.map((c, idx) =>
      !revealOpponent && idx === 0 ? null : { ...c }
    );

    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      maxRounds: BLACKJACK_MAX_ROUNDS,
      isSuddenDeath: state.roundNumber > BLACKJACK_MAX_ROUNDS,
      chips: { ...state.chips },
      myBet: state.bets[playerId] ?? null,
      opponentBetPlaced: state.bets[opponentId] !== null,
      currentStake: state.currentStake,
      pot: state.pot,
      myHand,
      myEval: evaluateBlackjackHand(myHand),
      myStatus: state.statuses[playerId] ?? "ACTING",
      opponentHand,
      opponentStatus: state.statuses[opponentId] ?? "ACTING",
      opponentTotal: revealOpponent ? evaluateBlackjackHand(oppRawHand).total : null,
      readyForNextRound: { ...state.readyForNextRound },
      lastRoundSummary: state.lastRoundSummary
        ? {
            ...state.lastRoundSummary,
            hands: {
              [p1]: state.lastRoundSummary.hands[p1]!.map((c) => ({ ...c })),
              [p2]: state.lastRoundSummary.hands[p2]!.map((c) => ({ ...c })),
            },
            totals: { ...state.lastRoundSummary.totals },
            chipDeltas: { ...state.lastRoundSummary.chipDeltas },
          }
        : null,
      winnerId: state.winnerId,
      matchEndReason: state.matchEndReason,
    };
  }
}

export const blackjackEngine = new BlackjackEngine();
