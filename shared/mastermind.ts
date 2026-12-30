export const MASTERMIND_CODE_LENGTH = 5;
export const MASTERMIND_MAX_TURNS = 30;

export type MastermindColorId =
  | "red"
  | "blue"
  | "yellow"
  | "green"
  | "purple"
  | "orange";

export interface MastermindColorMeta {
  id: MastermindColorId;
  label: string;
  shortLabel: string;
  hex: string;
  highlightHex: string;
  borderHex: string;
  textDark: boolean;
}

export const MASTERMIND_COLORS: readonly MastermindColorMeta[] = [
  {
    id: "red",
    label: "Merah",
    shortLabel: "M",
    hex: "#ef4444",
    highlightHex: "#fca5a5",
    borderHex: "#b91c1c",
    textDark: false,
  },
  {
    id: "blue",
    label: "Biru",
    shortLabel: "B",
    hex: "#3b82f6",
    highlightHex: "#93c5fd",
    borderHex: "#1d4ed8",
    textDark: false,
  },
  {
    id: "yellow",
    label: "Kuning",
    shortLabel: "K",
    hex: "#eab308",
    highlightHex: "#fef08a",
    borderHex: "#a16207",
    textDark: true,
  },
  {
    id: "green",
    label: "Hijau",
    shortLabel: "H",
    hex: "#22c55e",
    highlightHex: "#86efac",
    borderHex: "#15803d",
    textDark: true,
  },
  {
    id: "purple",
    label: "Ungu",
    shortLabel: "U",
    hex: "#a855f7",
    highlightHex: "#d8b4fe",
    borderHex: "#7e22ce",
    textDark: false,
  },
  {
    id: "orange",
    label: "Oranye",
    shortLabel: "O",
    hex: "#f97316",
    highlightHex: "#fdba74",
    borderHex: "#c2410c",
    textDark: true,
  },
] as const;

export const MASTERMIND_COLOR_IDS: readonly MastermindColorId[] =
  MASTERMIND_COLORS.map((c) => c.id);

export const MASTERMIND_COLOR_BY_ID = new Map<
  MastermindColorId,
  MastermindColorMeta
>(MASTERMIND_COLORS.map((c) => [c.id, c]));

export type MastermindPhase = "PLAYING" | "MATCH_END";

export type MastermindWinReason = "CRACKED" | "MAX_TURNS_BEST_MATCH";

export type MastermindAction = {
  type: "SUBMIT_GUESS";
  guess: MastermindColorId[];
};

export interface MastermindGuessEntry {
  turnNumber: number;
  playerId: string;
  guess: MastermindColorId[];
  /** Jumlah warna yang benar DAN berada di posisi yang tepat (0..5) */
  exactMatches: number;
}

export interface MastermindView {
  phase: MastermindPhase;
  codeLength: number;
  maxTurns: number;
  currentTurnPlayerId: string;
  startingPlayerId: string;
  guesses: MastermindGuessEntry[];
  bestExactByPlayer: Record<string, number>;
  /** Hanya terungkap setelah phase === "MATCH_END" agar tidak bocor di client */
  revealedCode: MastermindColorId[] | null;
  winnerId: string | null;
  winReason: MastermindWinReason | null;
}
