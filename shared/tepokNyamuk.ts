export type TepokSuit = "spades" | "hearts" | "diamonds" | "clubs";

/** 1 = A, 2..10 = angka, 11 = J, 12 = Q, 13 = K */
export type TepokRank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export const TEPOK_RANKS: readonly TepokRank[] = [
  1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13,
] as const;

export const TEPOK_SUITS: readonly TepokSuit[] = [
  "spades",
  "hearts",
  "diamonds",
  "clubs",
] as const;

export function formatTepokRank(rank: TepokRank): string {
  if (rank === 1) return "A";
  if (rank === 11) return "J";
  if (rank === 12) return "Q";
  if (rank === 13) return "K";
  return String(rank);
}

export function getTepokSuitSymbol(suit: TepokSuit): string {
  switch (suit) {
    case "spades":
      return "♠";
    case "hearts":
      return "♥";
    case "diamonds":
      return "♦";
    case "clubs":
      return "♣";
  }
}

export function isRedTepokSuit(suit: TepokSuit): boolean {
  return suit === "hearts" || suit === "diamonds";
}

export interface TepokCard {
  id: string;
  suit: TepokSuit;
  rank: TepokRank;
}

export type TepokNyamukPhase = "PLAYING" | "MATCH_END";

export type TepokNyamukAction =
  | { type: "FLIP_CARD" }
  | { type: "SLAP" };

export type TepokSlapOutcomeKind =
  | "VALID_SLAP"
  | "FALSE_SLAP_PILE"
  | "FALSE_SLAP_EMPTY";

export interface TepokLastSlap {
  nonce: number;
  kind: TepokSlapOutcomeKind;
  slapperId: string;
  loserId: string;
  cardsTaken: number;
  reactionMs: number | null;
  matchedRank: TepokRank | null;
}

export interface TepokNyamukView {
  phase: TepokNyamukPhase;
  currentTurnPlayerId: string;
  handCounts: Record<string, number>;
  pileCount: number;
  /** Up to top 6 cards of the center pile (last element is top-most) */
  visiblePile: TepokCard[];
  /** Current spoken count rank (A..K) for the top card, or null if pile is empty */
  currentCountRank: TepokRank | null;
  /** Next spoken count rank when the next card is flipped */
  nextCountRank: TepokRank;
  /** True while a matching card is on top waiting for the first slap */
  slapOpen: boolean;
  /** Last player who flipped a card onto the pile */
  lastFlipPlayerId: string | null;
  flipNonce: number;
  lastSlap: TepokLastSlap | null;
  winnerId: string | null;
}
