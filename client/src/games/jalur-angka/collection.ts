import {
  getPreviousDateKey,
  type JalurGridSize,
} from "@arcade-hub/shared";

const COLLECTION_KEY = "arcade-hub:jalur-angka-collection";
const DAILY_PROGRESS_PREFIX = "arcade-hub:jalur-angka-daily:";

export interface JalurBadgeMeta {
  id: string;
  name: string;
  description: string;
}

export const JALUR_BADGES: readonly JalurBadgeMeta[] = [
  {
    id: "first-solve",
    name: "Jalur Pertama",
    description: "Berhasil menyelesaikan 1 papan Jalur Angka.",
  },
  {
    id: "no-hint",
    name: "Murni Logika",
    description: "Selesaikan papan tanpa menggunakan Hint sama sekali.",
  },
  {
    id: "speed-45",
    name: "Kilat < 45 Detik",
    description: "Selesaikan papan 6×6 atau 7×7 di bawah 45 detik.",
  },
  {
    id: "daily-victor",
    name: "Penakluk Daily",
    description: "Selesaikan Daily Challenge Jalur Angka.",
  },
  {
    id: "streak-3",
    name: "Konsisten 3 Hari",
    description: "Raih 3 Daily Challenge berturut-turut.",
  },
  {
    id: "streak-7",
    name: "Master Mingguan",
    description: "Raih 7 Daily Challenge berturut-turut.",
  },
  {
    id: "master-7x7",
    name: "Ahli Labirin 7×7",
    description: "Selesaikan papan ukuran 7×7 (Sulit).",
  },
  {
    id: "archive-10",
    name: "Penjelajah 10 Papan",
    description: "Selesaikan total 10 papan Jalur Angka.",
  },
] as const;

export interface JalurDailyRecord {
  dateKey: string;
  size: JalurGridSize;
  elapsedMs: number;
  hintsUsed: number;
  completedAtMs: number;
}

export interface JalurCollection {
  gamesPlayed: number;
  wins: number;
  noHintWins: number;
  bestTimesMs: Partial<Record<JalurGridSize, number>>;
  currentDailyStreak: number;
  maxDailyStreak: number;
  lastDailyWinDate: string | null;
  unlockedBadgeIds: string[];
  dailyRecord: JalurDailyRecord | null;
}

const EMPTY_COLLECTION: JalurCollection = {
  gamesPlayed: 0,
  wins: 0,
  noHintWins: 0,
  bestTimesMs: {},
  currentDailyStreak: 0,
  maxDailyStreak: 0,
  lastDailyWinDate: null,
  unlockedBadgeIds: [],
  dailyRecord: null,
};

export function loadJalurCollection(): JalurCollection {
  try {
    const raw = localStorage.getItem(COLLECTION_KEY);
    if (!raw) return EMPTY_COLLECTION;
    const parsed = JSON.parse(raw) as Partial<JalurCollection>;
    return {
      gamesPlayed:
        typeof parsed.gamesPlayed === "number" ? parsed.gamesPlayed : 0,
      wins: typeof parsed.wins === "number" ? parsed.wins : 0,
      noHintWins:
        typeof parsed.noHintWins === "number" ? parsed.noHintWins : 0,
      bestTimesMs:
        parsed.bestTimesMs && typeof parsed.bestTimesMs === "object"
          ? parsed.bestTimesMs
          : {},
      currentDailyStreak:
        typeof parsed.currentDailyStreak === "number"
          ? parsed.currentDailyStreak
          : 0,
      maxDailyStreak:
        typeof parsed.maxDailyStreak === "number" ? parsed.maxDailyStreak : 0,
      lastDailyWinDate:
        typeof parsed.lastDailyWinDate === "string"
          ? parsed.lastDailyWinDate
          : null,
      unlockedBadgeIds: Array.isArray(parsed.unlockedBadgeIds)
        ? parsed.unlockedBadgeIds.filter(
            (x): x is string => typeof x === "string"
          )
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

export function saveJalurCollection(collection: JalurCollection): void {
  try {
    localStorage.setItem(COLLECTION_KEY, JSON.stringify(collection));
  } catch {
    // ignore storage errors
  }
}

export interface JalurDailyProgress {
  dateKey: string;
  path: number[];
  elapsedMs: number;
  hintsUsed: number;
  status: "PLAYING" | "WON";
  completedAtMs?: number;
}

export function loadJalurDailyProgress(
  dateKey: string
): JalurDailyProgress | null {
  try {
    const raw = localStorage.getItem(`${DAILY_PROGRESS_PREFIX}${dateKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<JalurDailyProgress>;
    if (
      parsed.dateKey !== dateKey ||
      !Array.isArray(parsed.path) ||
      typeof parsed.elapsedMs !== "number" ||
      typeof parsed.hintsUsed !== "number" ||
      (parsed.status !== "PLAYING" && parsed.status !== "WON")
    ) {
      return null;
    }
    return parsed as JalurDailyProgress;
  } catch {
    return null;
  }
}

export function saveJalurDailyProgress(snapshot: JalurDailyProgress): void {
  try {
    localStorage.setItem(
      `${DAILY_PROGRESS_PREFIX}${snapshot.dateKey}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // ignore storage errors
  }
}

export function getActiveJalurStreak(
  collection: JalurCollection,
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

export interface RecordJalurWinInput {
  size: JalurGridSize;
  elapsedMs: number;
  hintsUsed: number;
  dailyKey: string | null;
  completedAtMs: number;
}

export interface RecordJalurWinResult {
  collection: JalurCollection;
  newlyUnlockedBadges: JalurBadgeMeta[];
  isNewBestTime: boolean;
}

export function recordJalurWin(
  current: JalurCollection,
  input: RecordJalurWinInput
): RecordJalurWinResult {
  const prevBest = current.bestTimesMs[input.size];
  const isNewBestTime =
    prevBest === undefined || input.elapsedMs < prevBest;
  const nextBestTimesMs: Partial<Record<JalurGridSize, number>> = {
    ...current.bestTimesMs,
    [input.size]: isNewBestTime ? input.elapsedMs : prevBest,
  };

  let nextDailyStreak = current.currentDailyStreak;
  let nextMaxStreak = current.maxDailyStreak;
  let nextLastDailyWinDate = current.lastDailyWinDate;
  let nextDailyRecord = current.dailyRecord;

  if (input.dailyKey) {
    const prevSameDay =
      current.dailyRecord?.dateKey === input.dailyKey
        ? current.dailyRecord
        : null;

    if (!prevSameDay) {
      nextDailyRecord = {
        dateKey: input.dailyKey,
        size: input.size,
        elapsedMs: input.elapsedMs,
        hintsUsed: input.hintsUsed,
        completedAtMs: input.completedAtMs,
      };
    }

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
  }

  const nextWins = current.wins + 1;
  const badgeSet = new Set(current.unlockedBadgeIds);
  const newlyUnlockedIds: string[] = [];
  const tryUnlock = (id: string, condition: boolean) => {
    if (condition && !badgeSet.has(id)) {
      badgeSet.add(id);
      newlyUnlockedIds.push(id);
    }
  };

  tryUnlock("first-solve", true);
  tryUnlock("no-hint", input.hintsUsed === 0);
  tryUnlock("speed-45", input.size >= 6 && input.elapsedMs <= 45_000);
  tryUnlock("daily-victor", Boolean(input.dailyKey));
  tryUnlock("streak-3", nextDailyStreak >= 3);
  tryUnlock("streak-7", nextDailyStreak >= 7);
  tryUnlock("master-7x7", input.size === 7);
  tryUnlock("archive-10", nextWins >= 10);

  const nextCollection: JalurCollection = {
    gamesPlayed: current.gamesPlayed + 1,
    wins: nextWins,
    noHintWins: current.noHintWins + (input.hintsUsed === 0 ? 1 : 0),
    bestTimesMs: nextBestTimesMs,
    currentDailyStreak: nextDailyStreak,
    maxDailyStreak: nextMaxStreak,
    lastDailyWinDate: nextLastDailyWinDate,
    unlockedBadgeIds: Array.from(badgeSet),
    dailyRecord: nextDailyRecord,
  };

  saveJalurCollection(nextCollection);

  const newlyUnlockedBadges = newlyUnlockedIds
    .map((id) => JALUR_BADGES.find((b) => b.id === id))
    .filter((b): b is JalurBadgeMeta => Boolean(b));

  return {
    collection: nextCollection,
    newlyUnlockedBadges,
    isNewBestTime,
  };
}
