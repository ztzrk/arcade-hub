import type { TepokCard } from "./tepokNyamuk.ts";

export const BLACKJACK_STARTING_CHIPS = 500;
export const BLACKJACK_MIN_BET = 50;
export const BLACKJACK_MAX_ROUNDS = 7;
export const BLACKJACK_BET_PRESETS = [50, 100, 200] as const;

export type BlackjackPhase = "BETTING" | "PLAYING" | "ROUND_END" | "MATCH_END";

export type BlackjackPlayerStatus = "ACTING" | "STAND" | "BLACKJACK" | "BUST";

export type BlackjackAction =
  | { type: "PLACE_BET"; amount: number }
  | { type: "HIT" }
  | { type: "STAND" }
  | { type: "NEXT_ROUND" };

export interface BlackjackHandEval {
  total: number;
  isSoft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
}

export function evaluateBlackjackHand(cards: readonly TepokCard[]): BlackjackHandEval {
  let total = 0;
  let aceCount = 0;

  for (const c of cards) {
    if (c.rank === 1) {
      aceCount += 1;
      total += 11;
    } else if (c.rank >= 10) {
      total += 10;
    } else {
      total += c.rank;
    }
  }

  let softAces = aceCount;
  while (total > 21 && softAces > 0) {
    total -= 10;
    softAces -= 1;
  }

  const isBlackjack = cards.length === 2 && total === 21;
  return {
    total,
    isSoft: softAces > 0,
    isBlackjack,
    isBust: total > 21,
  };
}

export type BlackjackRoundOutcome =
  | "WIN_HIGHER"
  | "WIN_BLACKJACK"
  | "WIN_OPPONENT_BUST"
  | "PUSH_TIE"
  | "PUSH_BOTH_BUST";

export interface BlackjackRoundSummary {
  roundNumber: number;
  stake: number;
  pot: number;
  winnerId: string | null;
  outcome: BlackjackRoundOutcome;
  hands: Record<string, TepokCard[]>;
  totals: Record<string, number>;
  chipDeltas: Record<string, number>;
}

export type BlackjackMatchEndReason = "BANKRUPT" | "CHIP_LEAD";

export interface BlackjackView {
  phase: BlackjackPhase;
  roundNumber: number;
  maxRounds: number;
  isSuddenDeath: boolean;
  chips: Record<string, number>;
  myBet: number | null;
  opponentBetPlaced: boolean;
  currentStake: number;
  pot: number;
  myHand: TepokCard[];
  myEval: BlackjackHandEval;
  myStatus: BlackjackPlayerStatus;
  /** Opponent's hole card (index 0) is null while phase === "PLAYING" */
  opponentHand: (TepokCard | null)[];
  opponentStatus: BlackjackPlayerStatus;
  /** Only revealed once phase is ROUND_END or MATCH_END */
  opponentTotal: number | null;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: BlackjackRoundSummary | null;
  winnerId: string | null;
  matchEndReason: BlackjackMatchEndReason | null;
}
