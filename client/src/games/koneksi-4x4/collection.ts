import {
  getPreviousDateKey,
  type KoneksiGuessRecord,
  type KoneksiLevel,
} from "@arcade-hub/shared";

const COLLECTION_KEY = "arcade-hub:koneksi-4x4-collection";
const DAILY_PROGRESS_PREFIX = "arcade-hub:koneksi-4x4-daily:";

export interface KoneksiBadgeMeta {
  id: string;
  name: string;
  description: string;
}

export const KONEKSI_BADGES: readonly KoneksiBadgeMeta[] = [
  {
    id: "first-solve",
    name: "Pemecah Pertama",
    description: "Berhasil menyelesaikan 1 papan Koneksi 4x4.",
  },
  {
    id: "flawless",
    name: "Tanpa Celah",
    description: "Menangkan papan dengan 0 kesalahan (4/4 nyawa tersisa).",
  },
  {
    id: "purple-first",
    name: "Insting Ungu",
    description: "Tebak kategori Level 4 (Purple) sebagai grup pertama yang terpecahkan.",
  },
  {
    id: "clutch-save",
    name: "Nyawa Terakhir",
    description: "Menangkan papan saat hanya tersisa 1 nyawa terakhir.",
  },
  {
    id: "daily-victor",
    name: "Penakluk Daily",
    description: "Menangkan mode Daily Challenge Koneksi 4x4.",
  },
  {
    id: "streak-3",
    name: "Konsisten 3 Hari",
    description: "Raih 3 kemenangan Daily Challenge berturut-turut.",
  },
  {
    id: "streak-7",
    name: "Master Mingguan",
    description: "Raih 7 kemenangan Daily Challenge berturut-turut.",
  },
  {
    id: "archive-10",
    name: "Kolektor 10 Papan",
    description: "Pecahkan 10 puzzle Koneksi 4x4 berbeda.",
  },
] as const;

export interface KoneksiDailyRecord {
  dateKey: string;
  puzzleId: number;
  won: boolean;
  mistakesUsed: number;
  guessesCount: number;
  guesses: KoneksiGuessRecord[];
  completedAtMs: number;
}

export interface KoneksiCollection {
  gamesPlayed: number;
  wins: number;
  perfectWins: number;
  currentDailyStreak: number;
  maxDailyStreak: number;
  lastDailyWinDate: string | null;
  solvedPuzzleIds: number[];
  unlockedBadgeIds: string[];
  dailyRecord: KoneksiDailyRecord | null;
}

const EMPTY_COLLECTION: KoneksiCollection = {
  gamesPlayed: 0,
  wins: 0,
  perfectWins: 0,
  currentDailyStreak: 0,
  maxDailyStreak: 0,
  lastDailyWinDate: null,
  solvedPuzzleIds: [],
  unlockedBadgeIds: [],
  dailyRecord: null,
};

export function loadKoneksiCollection(): KoneksiCollection {
  try {
    const raw = localStorage.getItem(COLLECTION_KEY);
    if (!raw) return EMPTY_COLLECTION;
    const parsed = JSON.parse(raw) as Partial<KoneksiCollection>;
    return {
      gamesPlayed: typeof parsed.gamesPlayed === "number" ? parsed.gamesPlayed : 0,
      wins: typeof parsed.wins === "number" ? parsed.wins : 0,
      perfectWins: typeof parsed.perfectWins === "number" ? parsed.perfectWins : 0,
      currentDailyStreak:
        typeof parsed.currentDailyStreak === "number" ? parsed.currentDailyStreak : 0,
      maxDailyStreak:
        typeof parsed.maxDailyStreak === "number" ? parsed.maxDailyStreak : 0,
      lastDailyWinDate:
        typeof parsed.lastDailyWinDate === "string" ? parsed.lastDailyWinDate : null,
      solvedPuzzleIds: Array.isArray(parsed.solvedPuzzleIds)
        ? parsed.solvedPuzzleIds.filter((n): n is number => typeof n === "number")
        : [],
      unlockedBadgeIds: Array.isArray(parsed.unlockedBadgeIds)
        ? parsed.unlockedBadgeIds.filter((x): x is string => typeof x === "string")
        : [],
      dailyRecord:
        parsed.dailyRecord && typeof parsed.dailyRecord.dateKey === "string"
          ? parsed.dailyRecord
          : null,
    };
  } catch {
    return EMPTY_COLLECTION;
  }
}

export function saveKoneksiCollection(collection: KoneksiCollection): void {
  try {
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(collection));
  } catch {
    // ignore storage errors
  }
}

export interface DailyProgressSnapshot {
  dateKey: string;
  puzzleId: number;
  boardWords: string[];
  solvedLevels: KoneksiLevel[];
  guesses: KoneksiGuessRecord[];
  guessKeys: string[];
  mistakesUsed: number;
  status: "PLAYING" | "WON" | "LOST";
  completedAtMs?: number;
}

export function loadDailyProgress(dateKey: string): DailyProgressSnapshot | null {
  try {
    const raw = localStorage.getItem(`${DAILY_PROGRESS_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DailyProgressSnapshot>;
    if (
      parsed.dateKey !== dateKey ||
      typeof parsed.puzzleId !== "number" ||
      !Array.isArray(parsed.boardWords) ||
      !Array.isArray(parsed.solvedLevels) ||
      !Array.isArray(parsed.guesses) ||
      !Array.isArray(parsed.guessKeys) ||
      typeof parsed.mistakesUsed !== "number" ||
      (parsed.status !== "PLAYING" &&
        parsed.status !== "WON" &&
        parsed.status !== "LOST")
    ) {
      return null;
    }
    return parsed as DailyProgressSnapshot;
  } catch {
    return null;
  }
}

export function saveDailyProgress(snapshot: DailyProgressSnapshot): void {
  try {
    localStorage.setItem(
      `${DAILY_PROGRESS_PREFIX}${snapshot.dateKey}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // ignore storage errors
  }
}

export function getActiveDailyStreak(
  collection: KoneksiCollection,
  todayKey: string
): number {
  if (!collection.lastDailyWinDate) return 0;
  if (collection.lastDailyWinDate === todayKey) {
    return collection.currentDailyStreak;
  }
  const yesterdayKey = getPreviousDateKey(todayKey);
  if (collection.lastDailyWinDate === yesterdayKey) {
    return collection.currentDailyStreak;
  }
  return 0;
}

export interface RecordKoneksiOutcomeInput {
  puzzleId: number;
  won: boolean;
  mistakesUsed: number;
  maxMistakes: number;
  solvedOrder: KoneksiLevel[];
  guesses: KoneksiGuessRecord[];
  dailyKey: string | null;
  completedAtMs: number;
}

export interface RecordKoneksiOutcomeResult {
  collection: KoneksiCollection;
  newlyUnlockedBadges: KoneksiBadgeMeta[];
}

export function recordKoneksiOutcome(
  current: KoneksiCollection,
  input: RecordKoneksiOutcomeInput
): RecordKoneksiOutcomeResult {
  const solvedSet = new Set(current.solvedPuzzleIds);
  if (input.won) {
    solvedSet.add(input.puzzleId);
  }

  let nextDailyStreak = current.currentDailyStreak;
  let nextMaxStreak = current.maxDailyStreak;
  let nextLastDailyWinDate = current.lastDailyWinDate;
  let nextDailyRecord = current.dailyRecord;

  if (input.dailyKey) {
    const prevRecordSameDay =
      current.dailyRecord?.dateKey === input.dailyKey ? current.dailyRecord : null;

    if (!prevRecordSameDay) {
      nextDailyRecord = {
        dateKey: input.dailyKey,
        puzzleId: input.puzzleId,
        won: input.won,
        mistakesUsed: input.mistakesUsed,
        guessesCount: input.guesses.length,
        guesses: input.guesses,
        completedAtMs: input.completedAtMs,
      };
    }

    if (input.won) {
      if (current.lastDailyWinDate === input.dailyKey) {
        nextDailyStreak = Math.max(1, current.currentDailyStreak);
      } else if (
        current.lastDailyWinDate &&
        current.lastDailyWinDate === getPreviousDateKey(input.dailyKey)
      ) {
        nextDailyStreak = current.currentDailyStreak + 1;
      } else {
        nextDailyStreak = 1;
      }
      nextLastDailyWinDate = input.dailyKey;
      nextMaxStreak = Math.max(nextMaxStreak, nextDailyStreak);
    } else if (current.lastDailyWinDate !== input.dailyKey) {
      nextDailyStreak = 0;
    }
  }

  const badgeSet = new Set(current.unlockedBadgeIds);
  const newlyUnlockedIds: string[] = [];
  const tryUnlock = (id: string, condition: boolean) => {
    if (condition && !badgeSet.has(id)) {
      badgeSet.add(id);
      newlyUnlockedIds.push(id);
    }
  };

  tryUnlock("first-solve", input.won);
  tryUnlock("flawless", input.won && input.mistakesUsed === 0);
  tryUnlock("purple-first", input.won && input.solvedOrder[0] === 4);
  tryUnlock(
    "clutch-save",
    input.won && input.mistakesUsed === input.maxMistakes - 1
  );
  tryUnlock("daily-victor", Boolean(input.dailyKey) && input.won);
  tryUnlock("streak-3", nextDailyStreak >= 3);
  tryUnlock("streak-7", nextDailyStreak >= 7);
  tryUnlock("archive-10", solvedSet.size >= 10);

  const nextCollection: KoneksiCollection = {
    gamesPlayed: current.gamesPlayed + 1,
    wins: current.wins + (input.won ? 1 : 0),
    perfectWins:
      current.perfectWins + (input.won && input.mistakesUsed === 0 ? 1 : 0),
    currentDailyStreak: nextDailyStreak,
    maxDailyStreak: nextMaxStreak,
    lastDailyWinDate: nextLastDailyWinDate,
    solvedPuzzleIds: Array.from(solvedSet),
    unlockedBadgeIds: Array.from(badgeSet),
    dailyRecord: nextDailyRecord,
  };

  saveKoneksiCollection(nextCollection);

  const newlyUnlockedBadges = newlyUnlockedIds
    .map((id) => KONEKSI_BADGES.find((b) => b.id === id))
    .filter((b): b is KoneksiBadgeMeta => Boolean(b));

  return { collection: nextCollection, newlyUnlockedBadges };
}
