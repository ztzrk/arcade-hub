import type { TepokRank, TepokSuit } from "./tepokNyamuk.ts";

export type CabutCard =
  | {
      kind: "STANDARD";
      id: string;
      suit: TepokSuit;
      rank: TepokRank;
    }
  | {
      kind: "JOKER";
      id: "joker";
    };

export const CABUT_JOKER_TOTAL_PAIRS = 26;

export type CabutJokerPhase = "PLAYING" | "MATCH_END";

export type CabutJokerAction =
  | { type: "DRAW_CARD"; targetIndex: number }
  | { type: "SHUFFLE_HAND" };

export interface CabutLastDraw {
  nonce: number;
  drawerId: string;
  targetPlayerId: string;
  outcome: "PAIR" | "JOKER";
  /** Populated when outcome === "PAIR" */
  pairedCards: [CabutCard, CabutCard] | null;
}

export interface CabutJokerView {
  phase: CabutJokerPhase;
  currentTurnPlayerId: string;
  /** Only the viewing player's own cards (face-up) */
  myHand: CabutCard[];
  opponentCardCount: number;
  handCounts: Record<string, number>;
  initialPairsDiscarded: Record<string, number>;
  totalPairsDiscarded: number;
  totalPairs: number;
  lastDraw: CabutLastDraw | null;
  shuffleNonceByPlayer: Record<string, number>;
  winnerId: string | null;
  loserId: string | null;
}
