export const MEMORY_DUEL_PAIRS = 12;
export const MEMORY_DUEL_CARD_COUNT = MEMORY_DUEL_PAIRS * 2;
export const MEMORY_DUEL_MISMATCH_REVEAL_MS = 1150;

export type MemorySymbolId =
  | "crown"
  | "fox"
  | "octopus"
  | "frog"
  | "whale"
  | "strawberry"
  | "lemon"
  | "grape"
  | "bolt"
  | "flame"
  | "gem"
  | "rocket";

export interface MemorySymbolMeta {
  id: MemorySymbolId;
  emoji: string;
  label: string;
  accentHex: string;
  bgClass: string;
  borderClass: string;
  points: number;
  isGolden: boolean;
}

export const MEMORY_SYMBOLS: readonly MemorySymbolMeta[] = [
  {
    id: "crown",
    emoji: "👑",
    label: "Mahkota Emas",
    accentHex: "#f5c451",
    bgClass: "from-[#4b3812] via-[#34250c] to-[#1e1507]",
    borderClass: "border-[#f5c451]/80",
    points: 2,
    isGolden: true,
  },
  {
    id: "fox",
    emoji: "🦊",
    label: "Rubah",
    accentHex: "#f97316",
    bgClass: "from-[#3a2012] to-[#1c130e]",
    borderClass: "border-[#f97316]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "octopus",
    emoji: "🐙",
    label: "Gurita",
    accentHex: "#ec4899",
    bgClass: "from-[#38182a] to-[#1c1117]",
    borderClass: "border-[#ec4899]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "frog",
    emoji: "🐸",
    label: "Katak",
    accentHex: "#22c55e",
    bgClass: "from-[#143220] to-[#101c15]",
    borderClass: "border-[#22c55e]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "whale",
    emoji: "🐳",
    label: "Paus",
    accentHex: "#38bdf8",
    bgClass: "from-[#122b3a] to-[#0f181f]",
    borderClass: "border-[#38bdf8]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "strawberry",
    emoji: "🍓",
    label: "Stroberi",
    accentHex: "#ef4444",
    bgClass: "from-[#3a1618] to-[#1d1112]",
    borderClass: "border-[#ef4444]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "lemon",
    emoji: "🍋",
    label: "Lemon",
    accentHex: "#facc15",
    bgClass: "from-[#362e11] to-[#1b180e]",
    borderClass: "border-[#facc15]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "grape",
    emoji: "🍇",
    label: "Anggur",
    accentHex: "#a855f7",
    bgClass: "from-[#2c193d] to-[#17111f]",
    borderClass: "border-[#a855f7]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "bolt",
    emoji: "⚡",
    label: "Petir",
    accentHex: "#fbbf24",
    bgClass: "from-[#382a10] to-[#1c160c]",
    borderClass: "border-[#fbbf24]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "flame",
    emoji: "🔥",
    label: "Api",
    accentHex: "#fb7185",
    bgClass: "from-[#3b1821] to-[#1e1014]",
    borderClass: "border-[#fb7185]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "gem",
    emoji: "💎",
    label: "Permata",
    accentHex: "#2dd4bf",
    bgClass: "from-[#113330] to-[#0e1c1b]",
    borderClass: "border-[#2dd4bf]/55",
    points: 1,
    isGolden: false,
  },
  {
    id: "rocket",
    emoji: "🚀",
    label: "Roket",
    accentHex: "#60a5fa",
    bgClass: "from-[#162640] to-[#101621]",
    borderClass: "border-[#60a5fa]/55",
    points: 1,
    isGolden: false,
  },
] as const;

export const MEMORY_SYMBOL_BY_ID = new Map<MemorySymbolId, MemorySymbolMeta>(
  MEMORY_SYMBOLS.map((s) => [s.id, s])
);

export const MEMORY_DUEL_TOTAL_POINTS = MEMORY_SYMBOLS.reduce(
  (sum, s) => sum + s.points,
  0
);

export type MemoryDuelPhase = "PLAYING" | "MATCH_END";

export type MemoryDuelAction = { type: "FLIP_CARD"; index: number };

export type MemoryCardStatus = "HIDDEN" | "REVEALED" | "MISMATCH" | "MATCHED";

export interface MemoryCardView {
  index: number;
  status: MemoryCardStatus;
  /** Only exposed when status !== "HIDDEN" to prevent client-side peeking */
  symbolId: MemorySymbolId | null;
  matchedByPlayerId: string | null;
}

export interface MemoryDuelLastTurn {
  nonce: number;
  playerId: string;
  outcome: "MATCH" | "GOLDEN_MATCH" | "MISMATCH";
  symbolIds: [MemorySymbolId, MemorySymbolId];
  pointsAwarded: number;
}

export interface MemoryDuelView {
  phase: MemoryDuelPhase;
  currentTurnPlayerId: string;
  cards: MemoryCardView[];
  scores: Record<string, number>;
  streaks: Record<string, number>;
  bestStreaks: Record<string, number>;
  matchedPairs: number;
  totalPairs: number;
  totalPoints: number;
  turnCount: number;
  isResolvingMismatch: boolean;
  revealUntilAt: number | null;
  lastTurn: MemoryDuelLastTurn | null;
  winnerId: string | null;
}
