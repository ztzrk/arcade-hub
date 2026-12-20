import { ABC_DICTIONARY } from "./abc5DasarDictionary.ts";
export { ABC_DICTIONARY } from "./abc5DasarDictionary.ts";

export type AbcCategoryId =
  | "negara"
  | "kota"
  | "hewan"
  | "buah_sayur"
  | "makanan"
  | "benda"
  | "profesi"
  | "olahraga";

export type AbcRuleType = "starts_with" | "ends_with" | "contains" | "two_words";

export interface AbcCategoryMeta {
  id: AbcCategoryId;
  label: string;
  hint: string;
}

export interface AbcWordEntry {
  /** Display name shown in the rally feed and example answers */
  canonical: string;
  /** Alternative spellings / Indonesian-English equivalents */
  aliases?: readonly string[];
}

export interface AbcPrompt {
  id: string;
  categoryId: AbcCategoryId;
  ruleType: AbcRuleType;
  /** Uppercase pattern for starts_with / ends_with / contains, empty for two_words */
  pattern: string;
  /** Short display badge for the prompt tile (e.g. "A", "-IA", "*NG*", "2 KATA") */
  badge: string;
  /** Full readable Indonesian prompt title */
  title: string;
  /** Error message shown when input fails the prompt rule */
  ruleErrorText: string;
  /** Input placeholder */
  placeholder: string;
}

export const ABC_MAX_LIVES = 3;
export const ABC_BASE_TURN_MS = 20_000;
export const ABC_MID_TURN_MS = 15_000;
export const ABC_FAST_TURN_MS = 12_000;

export const ABC_CATEGORIES: Record<AbcCategoryId, AbcCategoryMeta> = {
  negara: {
    id: "negara",
    label: "Negara",
    hint: "Nama negara di dunia (Indonesia / Inggris)",
  },
  kota: {
    id: "kota",
    label: "Kota & Wilayah",
    hint: "Kota atau provinsi di Indonesia & dunia",
  },
  hewan: {
    id: "hewan",
    label: "Hewan",
    hint: "Nama binatang darat, laut, maupun udara",
  },
  buah_sayur: {
    id: "buah_sayur",
    label: "Buah & Sayur",
    hint: "Nama buah-buahan atau sayuran",
  },
  makanan: {
    id: "makanan",
    label: "Makanan & Minuman",
    hint: "Hidangan, jajanan, atau minuman populer",
  },
  benda: {
    id: "benda",
    label: "Benda",
    hint: "Barang atau alat di sekitar kita",
  },
  profesi: {
    id: "profesi",
    label: "Profesi",
    hint: "Pekerjaan atau bidang keahlian",
  },
  olahraga: {
    id: "olahraga",
    label: "Olahraga",
    hint: "Cabang olahraga atau aktivitas fisik",
  },
};

export function normalizeAbcWord(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function damerauLevenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    Array<number>(n + 1).fill(0)
  );
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(
        dp[i - 1]![j]! + 1,
        dp[i]![j - 1]! + 1,
        dp[i - 1]![j - 1]! + cost
      );
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        best = Math.min(best, dp[i - 2]![j - 2]! + 1);
      }
      dp[i]![j] = best;
    }
  }
  return dp[m]![n]!;
}

function getMaxTypoDistance(aLen: number, bLen: number): number {
  const minLen = Math.min(aLen, bLen);
  if (minLen < 5) return 0;
  if (minLen >= 9) return 2;
  return 1;
}

function commonPrefixLength(a: string, b: string): number {
  const limit = Math.min(a.length, b.length);
  let idx = 0;
  while (idx < limit && a[idx] === b[idx]) idx++;
  return idx;
}

function startsWithPrompt(categoryId: AbcCategoryId, letter: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const up = letter.toUpperCase();
  return {
    id: `${categoryId}-starts-${up}`,
    categoryId,
    ruleType: "starts_with",
    pattern: up,
    badge: up,
    title: `${cat.label} berawalan "${up}"`,
    ruleErrorText: `Jawaban harus berawalan huruf "${up}"!`,
    placeholder: `Ketik ${cat.label} berawalan "${up}"...`,
  };
}

function endsWithPrompt(categoryId: AbcCategoryId, suffix: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const low = suffix.toLowerCase();
  const up = suffix.toUpperCase();
  const display = low.length > 1 ? `-${low}` : up;
  return {
    id: `${categoryId}-ends-${up}`,
    categoryId,
    ruleType: "ends_with",
    pattern: up,
    badge: `-${up}`,
    title:
      low.length > 1
        ? `${cat.label} berakhiran "${display}"`
        : `${cat.label} berakhiran huruf "${up}"`,
    ruleErrorText: `Jawaban harus berakhiran "${display}"!`,
    placeholder: `Ketik ${cat.label} berakhiran "${display}"...`,
  };
}

function containsPrompt(categoryId: AbcCategoryId, chunk: string): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  const up = chunk.toUpperCase();
  return {
    id: `${categoryId}-contains-${up}`,
    categoryId,
    ruleType: "contains",
    pattern: up,
    badge: `*${up}*`,
    title:
      up.length > 1
        ? `${cat.label} mengandung "${up}"`
        : `${cat.label} mengandung huruf "${up}"`,
    ruleErrorText: `Jawaban harus mengandung "${up}"!`,
    placeholder: `Ketik ${cat.label} yang mengandung "${up}"...`,
  };
}

function twoWordsPrompt(categoryId: AbcCategoryId): AbcPrompt {
  const cat = ABC_CATEGORIES[categoryId];
  return {
    id: `${categoryId}-two-words`,
    categoryId,
    ruleType: "two_words",
    pattern: "",
    badge: "2 KATA",
    title: `${cat.label} terdiri dari 2 kata`,
    ruleErrorText: "Jawaban harus terdiri dari tepat 2 kata!",
    placeholder: `Ketik ${cat.label} (2 kata)...`,
  };
}

/**
 * Curated prompts mixing classic starts-with and clever ends-with / contains / 2-word rules.
 * Every prompt is verified by unit tests to have at least 8 distinct valid answers.
 */
export const ABC_PROMPTS: readonly AbcPrompt[] = [
  // Classic starts_with prompts
  startsWithPrompt("negara", "A"),
  startsWithPrompt("negara", "B"),
  startsWithPrompt("negara", "G"),
  startsWithPrompt("negara", "I"),
  startsWithPrompt("negara", "K"),
  startsWithPrompt("negara", "L"),
  startsWithPrompt("negara", "M"),
  startsWithPrompt("negara", "N"),
  startsWithPrompt("negara", "P"),
  startsWithPrompt("negara", "S"),
  startsWithPrompt("negara", "T"),

  startsWithPrompt("kota", "A"),
  startsWithPrompt("kota", "B"),
  startsWithPrompt("kota", "C"),
  startsWithPrompt("kota", "D"),
  startsWithPrompt("kota", "G"),
  startsWithPrompt("kota", "H"),
  startsWithPrompt("kota", "J"),
  startsWithPrompt("kota", "K"),
  startsWithPrompt("kota", "L"),
  startsWithPrompt("kota", "M"),
  startsWithPrompt("kota", "N"),
  startsWithPrompt("kota", "P"),
  startsWithPrompt("kota", "R"),
  startsWithPrompt("kota", "S"),
  startsWithPrompt("kota", "T"),
  startsWithPrompt("kota", "W"),

  startsWithPrompt("hewan", "A"),
  startsWithPrompt("hewan", "B"),
  startsWithPrompt("hewan", "C"),
  startsWithPrompt("hewan", "G"),
  startsWithPrompt("hewan", "H"),
  startsWithPrompt("hewan", "I"),
  startsWithPrompt("hewan", "K"),
  startsWithPrompt("hewan", "L"),
  startsWithPrompt("hewan", "M"),
  startsWithPrompt("hewan", "P"),
  startsWithPrompt("hewan", "R"),
  startsWithPrompt("hewan", "S"),
  startsWithPrompt("hewan", "T"),
  startsWithPrompt("hewan", "U"),

  startsWithPrompt("buah_sayur", "A"),
  startsWithPrompt("buah_sayur", "B"),
  startsWithPrompt("buah_sayur", "C"),
  startsWithPrompt("buah_sayur", "D"),
  startsWithPrompt("buah_sayur", "G"),
  startsWithPrompt("buah_sayur", "J"),
  startsWithPrompt("buah_sayur", "K"),
  startsWithPrompt("buah_sayur", "L"),
  startsWithPrompt("buah_sayur", "M"),
  startsWithPrompt("buah_sayur", "P"),
  startsWithPrompt("buah_sayur", "S"),
  startsWithPrompt("buah_sayur", "T"),

  startsWithPrompt("makanan", "A"),
  startsWithPrompt("makanan", "B"),
  startsWithPrompt("makanan", "C"),
  startsWithPrompt("makanan", "D"),
  startsWithPrompt("makanan", "E"),
  startsWithPrompt("makanan", "G"),
  startsWithPrompt("makanan", "J"),
  startsWithPrompt("makanan", "K"),
  startsWithPrompt("makanan", "L"),
  startsWithPrompt("makanan", "M"),
  startsWithPrompt("makanan", "N"),
  startsWithPrompt("makanan", "O"),
  startsWithPrompt("makanan", "P"),
  startsWithPrompt("makanan", "R"),
  startsWithPrompt("makanan", "S"),
  startsWithPrompt("makanan", "T"),

  startsWithPrompt("benda", "A"),
  startsWithPrompt("benda", "B"),
  startsWithPrompt("benda", "C"),
  startsWithPrompt("benda", "D"),
  startsWithPrompt("benda", "G"),
  startsWithPrompt("benda", "H"),
  startsWithPrompt("benda", "J"),
  startsWithPrompt("benda", "K"),
  startsWithPrompt("benda", "L"),
  startsWithPrompt("benda", "M"),
  startsWithPrompt("benda", "P"),
  startsWithPrompt("benda", "R"),
  startsWithPrompt("benda", "S"),
  startsWithPrompt("benda", "T"),

  startsWithPrompt("profesi", "A"),
  startsWithPrompt("profesi", "B"),
  startsWithPrompt("profesi", "C"),
  startsWithPrompt("profesi", "D"),
  startsWithPrompt("profesi", "F"),
  startsWithPrompt("profesi", "G"),
  startsWithPrompt("profesi", "H"),
  startsWithPrompt("profesi", "I"),
  startsWithPrompt("profesi", "J"),
  startsWithPrompt("profesi", "K"),
  startsWithPrompt("profesi", "M"),
  startsWithPrompt("profesi", "P"),
  startsWithPrompt("profesi", "R"),
  startsWithPrompt("profesi", "S"),
  startsWithPrompt("profesi", "T"),
  startsWithPrompt("profesi", "W"),

  startsWithPrompt("olahraga", "A"),
  startsWithPrompt("olahraga", "B"),
  startsWithPrompt("olahraga", "C"),
  startsWithPrompt("olahraga", "K"),
  startsWithPrompt("olahraga", "L"),
  startsWithPrompt("olahraga", "M"),
  startsWithPrompt("olahraga", "P"),
  startsWithPrompt("olahraga", "R"),
  startsWithPrompt("olahraga", "S"),
  startsWithPrompt("olahraga", "T"),

  // Creative ends_with prompts
  endsWithPrompt("negara", "ia"),
  endsWithPrompt("negara", "an"),
  endsWithPrompt("negara", "a"),
  endsWithPrompt("kota", "a"),
  endsWithPrompt("kota", "ng"),
  endsWithPrompt("kota", "n"),
  endsWithPrompt("hewan", "a"),
  endsWithPrompt("hewan", "g"),
  endsWithPrompt("hewan", "k"),
  endsWithPrompt("hewan", "n"),
  endsWithPrompt("buah_sayur", "a"),
  endsWithPrompt("buah_sayur", "g"),
  endsWithPrompt("buah_sayur", "i"),
  endsWithPrompt("makanan", "a"),
  endsWithPrompt("makanan", "n"),
  endsWithPrompt("makanan", "g"),
  endsWithPrompt("benda", "a"),
  endsWithPrompt("benda", "k"),
  endsWithPrompt("benda", "r"),
  endsWithPrompt("profesi", "an"),
  endsWithPrompt("profesi", "r"),
  endsWithPrompt("profesi", "s"),
  endsWithPrompt("olahraga", "g"),
  endsWithPrompt("olahraga", "i"),

  // Creative contains prompts
  containsPrompt("negara", "R"),
  containsPrompt("kota", "NG"),
  containsPrompt("hewan", "K"),
  containsPrompt("buah_sayur", "NG"),
  containsPrompt("makanan", "NG"),
  containsPrompt("benda", "K"),
  containsPrompt("profesi", "P"),
  containsPrompt("olahraga", "NG"),

  // Creative 2-word prompts
  twoWordsPrompt("negara"),
  twoWordsPrompt("kota"),
  twoWordsPrompt("hewan"),
  twoWordsPrompt("makanan"),
  twoWordsPrompt("olahraga"),
  twoWordsPrompt("buah_sayur"),
  twoWordsPrompt("benda"),
  twoWordsPrompt("profesi"),
];

export const ABC_PROMPT_BY_ID = new Map<string, AbcPrompt>(
  ABC_PROMPTS.map((p) => [p.id, p])
);

export function matchesPromptRule(
  normalizedWord: string,
  prompt: Pick<AbcPrompt, "ruleType" | "pattern">
): boolean {
  const pat = prompt.pattern.toLowerCase();
  switch (prompt.ruleType) {
    case "starts_with":
      return normalizedWord.startsWith(pat);
    case "ends_with":
      return normalizedWord.endsWith(pat);
    case "contains":
      return normalizedWord.includes(pat);
    case "two_words":
      return normalizedWord.split(" ").filter(Boolean).length === 2;
  }
}

export function getValidEntriesForPrompt(
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">
): AbcWordEntry[] {
  const entries = ABC_DICTIONARY[prompt.categoryId] ?? [];
  return entries.filter((entry) => {
    const canon = normalizeAbcWord(entry.canonical);
    if (matchesPromptRule(canon, prompt)) return true;
    return Boolean(
      entry.aliases?.some((a) => matchesPromptRule(normalizeAbcWord(a), prompt))
    );
  });
}

/**
 * Returns the display form of `entry` that satisfies `prompt`.
 * Prefers `entry.canonical` when it matches the prompt rule; otherwise falls
 * back to the first matching alias (e.g. "Dragon Fruit" for starts_with "D").
 */
export function getDisplayWordForPrompt(
  entry: AbcWordEntry,
  prompt: Pick<AbcPrompt, "ruleType" | "pattern">
): string | null {
  if (matchesPromptRule(normalizeAbcWord(entry.canonical), prompt)) {
    return entry.canonical;
  }
  const matchingAlias = entry.aliases?.find((alias) =>
    matchesPromptRule(normalizeAbcWord(alias), prompt)
  );
  return matchingAlias ?? null;
}

export type AbcMatchResult =
  | { ok: true; canonical: string; canonicalKey: string; typoCorrected: boolean }
  | { ok: false; reason: "EMPTY" | "RULE_MISMATCH" | "NOT_IN_DICTIONARY" };

function findBestTypoMatch(
  normalized: string,
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">,
  candidates: readonly AbcWordEntry[]
): AbcMatchResult | null {
  if (normalized.length < 5) return null;

  let bestMatch: {
    entry: AbcWordEntry;
    canonNorm: string;
    matchedForm: string;
    distance: number;
    isAlias: boolean;
    lenDiff: number;
    prefixLen: number;
  } | null = null;

  const consider = (
    entry: AbcWordEntry,
    canonNorm: string,
    matchedForm: string,
    targetNorm: string,
    isAlias: boolean
  ) => {
    if (!matchesPromptRule(targetNorm, prompt)) return;
    const maxDist = getMaxTypoDistance(normalized.length, targetNorm.length);
    if (maxDist === 0 || Math.abs(normalized.length - targetNorm.length) > maxDist) {
      return;
    }
    const distance = damerauLevenshtein(normalized, targetNorm);
    if (distance > maxDist) return;

    const lenDiff = Math.abs(normalized.length - targetNorm.length);
    const prefixLen = commonPrefixLength(normalized, targetNorm);

    if (
      !bestMatch ||
      distance < bestMatch.distance ||
      (distance === bestMatch.distance && !isAlias && bestMatch.isAlias) ||
      (distance === bestMatch.distance &&
        isAlias === bestMatch.isAlias &&
        (lenDiff < bestMatch.lenDiff ||
          (lenDiff === bestMatch.lenDiff && prefixLen > bestMatch.prefixLen)))
    ) {
      bestMatch = {
        entry,
        canonNorm,
        matchedForm,
        distance,
        isAlias,
        lenDiff,
        prefixLen,
      };
    }
  };

  for (const entry of candidates) {
    const canonNorm = normalizeAbcWord(entry.canonical);
    consider(entry, canonNorm, entry.canonical, canonNorm, false);
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        consider(entry, canonNorm, alias, normalizeAbcWord(alias), true);
      }
    }
  }

  if (!bestMatch) return null;
  const chosen: {
    entry: AbcWordEntry;
    canonNorm: string;
    matchedForm: string;
  } = bestMatch;
  const displayWord = matchesPromptRule(chosen.canonNorm, prompt)
    ? chosen.entry.canonical
    : chosen.matchedForm;
  return {
    ok: true,
    canonical: displayWord,
    canonicalKey: chosen.canonNorm,
    typoCorrected: true,
  };
}

function isExactInCategory(categoryId: AbcCategoryId, normalized: string): boolean {
  const entries = ABC_DICTIONARY[categoryId] ?? [];
  for (const entry of entries) {
    if (normalizeAbcWord(entry.canonical) === normalized) return true;
    if (entry.aliases?.some((a) => normalizeAbcWord(a) === normalized)) {
      return true;
    }
  }
  return false;
}

export function matchAbcAnswer(
  prompt: Pick<AbcPrompt, "categoryId" | "ruleType" | "pattern">,
  rawInput: string
): AbcMatchResult {
  const normalized = normalizeAbcWord(rawInput);
  if (!normalized || normalized.length < 2) {
    return { ok: false, reason: "EMPTY" };
  }

  const candidates = getValidEntriesForPrompt(prompt);

  if (!matchesPromptRule(normalized, prompt)) {
    // Allow typo recovery for non-starts_with rules (e.g. "Indonesai" for -ia, "nasigoreng" for 2-kata)
    // as long as the input isn't already an exact wrong-rule word in the category.
    if (
      prompt.ruleType !== "starts_with" &&
      !isExactInCategory(prompt.categoryId, normalized)
    ) {
      const recovered = findBestTypoMatch(normalized, prompt, candidates);
      if (recovered) return recovered;
    }
    return { ok: false, reason: "RULE_MISMATCH" };
  }

  // 1. Exact match on canonical or alias
  for (const entry of candidates) {
    const canonNorm = normalizeAbcWord(entry.canonical);
    if (canonNorm === normalized) {
      return {
        ok: true,
        canonical: entry.canonical,
        canonicalKey: canonNorm,
        typoCorrected: false,
      };
    }
    if (entry.aliases) {
      for (const alias of entry.aliases) {
        if (normalizeAbcWord(alias) === normalized) {
          const displayWord = matchesPromptRule(canonNorm, prompt)
            ? entry.canonical
            : alias;
          return {
            ok: true,
            canonical: displayWord,
            canonicalKey: canonNorm,
            typoCorrected: false,
          };
        }
      }
    }
  }

  // 2. Typo auto-correction (Damerau-Levenshtein: 1 edit for 5-8 chars, up to 2 edits for 9+ chars)
  const typoMatch = findBestTypoMatch(normalized, prompt, candidates);
  if (typoMatch) return typoMatch;

  return { ok: false, reason: "NOT_IN_DICTIONARY" };
}

export function getAbcTurnDurationMs(rallyCount: number): number {
  if (rallyCount >= 10) return ABC_FAST_TURN_MS;
  if (rallyCount >= 5) return ABC_MID_TURN_MS;
  return ABC_BASE_TURN_MS;
}

/* -------------------------------------------------------------------------- */
/*  ENGINE / VIEW / ACTION TYPES                                              */
/* -------------------------------------------------------------------------- */

export type Abc5DasarPhase = "PLAYING" | "ROUND_END" | "MATCH_END";

export type Abc5DasarAction =
  | { type: "SUBMIT_WORD"; word: string }
  | { type: "SURRENDER_ROUND" }
  | { type: "NEXT_ROUND" };

export interface AbcPlayedWord {
  word: string;
  canonicalKey: string;
  playerId: string;
  typoCorrected: boolean;
}

export interface AbcRoundSummary {
  roundNumber: number;
  categoryId: AbcCategoryId;
  promptTitle: string;
  loserId: string;
  winnerId: string;
  reason: "TIMEOUT" | "SURRENDER" | "EXHAUSTED";
  rallyCount: number;
  sampleUnusedWords: string[];
}

export interface Abc5DasarView {
  phase: Abc5DasarPhase;
  roundNumber: number;
  maxLives: number;
  lives: Record<string, number>;
  promptId: string;
  categoryId: AbcCategoryId;
  categoryLabel: string;
  categoryHint: string;
  ruleType: AbcRuleType;
  pattern: string;
  promptBadge: string;
  promptTitle: string;
  promptRuleError: string;
  promptPlaceholder: string;
  activePlayerId: string;
  turnDeadlineAt: number | null;
  turnDurationMs: number;
  usedWords: AbcPlayedWord[];
  longestRally: number;
  totalWordsPlayed: Record<string, number>;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: AbcRoundSummary | null;
  winnerId: string | null;
}
