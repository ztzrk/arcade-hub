import { createSeededRng } from "./haikyuuHaruko.ts";

export type KoneksiLevel = 1 | 2 | 3 | 4;

export interface KoneksiGroup {
  level: KoneksiLevel;
  category: string;
  words: [string, string, string, string];
}

export interface KoneksiPuzzle {
  id: number;
  date: string;
  groups: [KoneksiGroup, KoneksiGroup, KoneksiGroup, KoneksiGroup];
}

export const KONEKSI_MAX_MISTAKES = 4;

export interface KoneksiLevelMeta {
  level: KoneksiLevel;
  label: string;
  englishLabel: string;
  emoji: string;
  bgHex: string;
  borderHex: string;
  textHex: string;
  pillHex: string;
}

export const KONEKSI_LEVEL_META: Record<KoneksiLevel, KoneksiLevelMeta> = {
  1: {
    level: 1,
    label: "Mudah",
    englishLabel: "Straightforward",
    emoji: "🟨",
    bgHex: "#facc15",
    borderHex: "#eab308",
    textHex: "#111210",
    pillHex: "#ca8a04",
  },
  2: {
    level: 2,
    label: "Menengah",
    englishLabel: "Tricky",
    emoji: "🟩",
    bgHex: "#4ade80",
    borderHex: "#22c55e",
    textHex: "#0f1712",
    pillHex: "#16a34a",
  },
  3: {
    level: 3,
    label: "Sulit",
    englishLabel: "Clever",
    emoji: "🟦",
    bgHex: "#60a5fa",
    borderHex: "#3b82f6",
    textHex: "#0d1522",
    pillHex: "#2563eb",
  },
  4: {
    level: 4,
    label: "Wordplay",
    englishLabel: "Deceptive",
    emoji: "🟪",
    bgHex: "#c084fc",
    borderHex: "#a855f7",
    textHex: "#170e24",
    pillHex: "#9333ea",
  },
};

export interface KoneksiGuessRecord {
  words: [string, string, string, string];
  levels: [KoneksiLevel, KoneksiLevel, KoneksiLevel, KoneksiLevel];
  matchedLevel: KoneksiLevel | null;
  oneAway: boolean;
}

export type KoneksiGuessEvaluation =
  | { kind: "INVALID"; reason: string }
  | { kind: "DUPLICATE"; selectionKey: string }
  | {
      kind: "CORRECT";
      selectionKey: string;
      matchedGroup: KoneksiGroup;
      record: KoneksiGuessRecord;
    }
  | {
      kind: "ONE_AWAY" | "WRONG";
      selectionKey: string;
      record: KoneksiGuessRecord;
    };

export function shuffleWithRng<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }
  return copy;
}

export function pickDailyKoneksiIndex(
  totalPuzzles: number,
  dateKey: string
): number {
  if (totalPuzzles <= 0) return 0;
  const rng = createSeededRng(`koneksi-daily-puzzle:${dateKey}`);
  return Math.floor(rng() * totalPuzzles) % totalPuzzles;
}

export function buildInitialBoardWords(
  puzzle: KoneksiPuzzle,
  rng: () => number = Math.random
): string[] {
  const allWords = puzzle.groups.flatMap((g) => g.words);
  return shuffleWithRng(allWords, rng);
}

export function normalizeSelectionKey(words: readonly string[]): string {
  return [...words]
    .map((w) => w.trim().toUpperCase())
    .sort()
    .join("|");
}

export function evaluateKoneksiGuess(
  puzzle: KoneksiPuzzle,
  selectedWords: readonly string[],
  previousGuessKeys: readonly string[]
): KoneksiGuessEvaluation {
  if (selectedWords.length !== 4) {
    return { kind: "INVALID", reason: "Pilih tepat 4 kata terlebih dahulu." };
  }

  const normalized = selectedWords.map((w) => w.trim().toUpperCase()) as [
    string,
    string,
    string,
    string,
  ];
  const uniqueSet = new Set(normalized);
  if (uniqueSet.size !== 4) {
    return { kind: "INVALID", reason: "Keempat kata harus berbeda." };
  }

  const wordLevelMap = new Map<string, KoneksiLevel>();
  for (const group of puzzle.groups) {
    for (const word of group.words) {
      wordLevelMap.set(word.trim().toUpperCase(), group.level);
    }
  }

  const levels: KoneksiLevel[] = [];
  for (const word of normalized) {
    const level = wordLevelMap.get(word);
    if (!level) {
      return { kind: "INVALID", reason: `Kata "${word}" tidak ada di papan.` };
    }
    levels.push(level);
  }

  const selectionKey = normalizeSelectionKey(normalized);
  if (previousGuessKeys.includes(selectionKey)) {
    return { kind: "DUPLICATE", selectionKey };
  }

  const counts = new Map<KoneksiLevel, number>();
  for (const lv of levels) {
    counts.set(lv, (counts.get(lv) ?? 0) + 1);
  }

  let topLevel: KoneksiLevel = 1;
  let topCount = 0;
  for (const [lv, count] of counts.entries()) {
    if (count > topCount) {
      topCount = count;
      topLevel = lv;
    }
  }

  const tupleLevels = levels as [
    KoneksiLevel,
    KoneksiLevel,
    KoneksiLevel,
    KoneksiLevel,
  ];

  if (topCount === 4) {
    const matchedGroup = puzzle.groups.find((g) => g.level === topLevel)!;
    return {
      kind: "CORRECT",
      selectionKey,
      matchedGroup,
      record: {
        words: normalized,
        levels: tupleLevels,
        matchedLevel: topLevel,
        oneAway: false,
      },
    };
  }

  const oneAway = topCount === 3;
  return {
    kind: oneAway ? "ONE_AWAY" : "WRONG",
    selectionKey,
    record: {
      words: normalized,
      levels: tupleLevels,
      matchedLevel: null,
      oneAway,
    },
  };
}

export function getPreviousDateKey(dateKey: string): string {
  const parts = dateKey.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return "";
  }
  const [y, m, d] = parts as [number, number, number];
  const prev = new Date(Date.UTC(y, m - 1, d - 1));
  const py = prev.getUTCFullYear();
  const pm = String(prev.getUTCMonth() + 1).padStart(2, "0");
  const pd = String(prev.getUTCDate()).padStart(2, "0");
  return `${py}-${pm}-${pd}`;
}
