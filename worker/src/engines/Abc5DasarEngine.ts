import {
  ABC_CATEGORIES,
  ABC_MAX_LIVES,
  ABC_PROMPTS,
  ABC_PROMPT_BY_ID,
  getAbcTurnDurationMs,
  getDisplayWordForPrompt,
  getValidEntriesForPrompt,
  matchAbcAnswer,
  matchesPromptRule,
  normalizeAbcWord,
  type Abc5DasarAction,
  type Abc5DasarPhase,
  type Abc5DasarView,
  type AbcCategoryId,
  type AbcPlayedWord,
  type AbcPrompt,
  type AbcRoundSummary,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface Abc5DasarState {
  playerIds: [string, string];
  phase: Abc5DasarPhase;
  roundNumber: number;
  lives: Record<string, number>;
  promptId: string;
  usedPromptIds: string[];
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

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function getPrompt(promptId: string): AbcPrompt {
  return ABC_PROMPT_BY_ID.get(promptId) ?? ABC_PROMPTS[0]!;
}

function pickNextPrompt(
  usedPromptIds: readonly string[],
  previousCategoryId?: AbcCategoryId
): AbcPrompt {
  const usedSet = new Set(usedPromptIds);
  let available = ABC_PROMPTS.filter((p) => !usedSet.has(p.id));
  if (available.length === 0) {
    available = [...ABC_PROMPTS];
  }

  // Prefer a different category from the previous round
  if (previousCategoryId) {
    const diffCat = available.filter((p) => p.categoryId !== previousCategoryId);
    if (diffCat.length > 0) {
      available = diffCat;
    }
  }

  // Boost variety: ~45% chance to pick a creative rule (ends_with / contains / two_words) if available
  const creative = available.filter((p) => p.ruleType !== "starts_with");
  const classic = available.filter((p) => p.ruleType === "starts_with");
  const pool =
    creative.length > 0 && classic.length > 0
      ? Math.random() < 0.45
        ? creative
        : classic
      : available;

  const idx = Math.floor(Math.random() * pool.length);
  return pool[idx] ?? ABC_PROMPTS[0]!;
}

function shuffleInPlace<T>(arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i]!;
    arr[i] = arr[j]!;
    arr[j] = tmp;
  }
}

function pickSampleUnusedWords(
  prompt: AbcPrompt,
  usedWords: readonly AbcPlayedWord[],
  limit = 6
): string[] {
  const usedKeys = new Set(usedWords.map((w) => w.canonicalKey));
  const canonicalMatches: string[] = [];
  const aliasOnlyMatches: string[] = [];

  for (const entry of getValidEntriesForPrompt(prompt)) {
    const canonNorm = normalizeAbcWord(entry.canonical);
    if (usedKeys.has(canonNorm)) continue;

    if (matchesPromptRule(canonNorm, prompt)) {
      canonicalMatches.push(entry.canonical);
    } else {
      const displayWord = getDisplayWordForPrompt(entry, prompt);
      if (displayWord) {
        aliasOnlyMatches.push(displayWord);
      }
    }
  }

  shuffleInPlace(canonicalMatches);
  if (canonicalMatches.length >= limit) {
    return canonicalMatches.slice(0, limit);
  }

  shuffleInPlace(aliasOnlyMatches);
  return [...canonicalMatches, ...aliasOnlyMatches].slice(0, limit);
}

export class Abc5DasarEngine
  implements IGameEngine<Abc5DasarState, Abc5DasarAction, Abc5DasarView>
{
  readonly id = "abc-5-dasar";
  readonly name = "ABC 5 Dasar Rally";
  readonly tagline =
    "Sebutkan kata sesuai aturan kategori & pola huruf secara bergantian sebelum timer habis — 3 nyawa bertahan hidup!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  initState(playerIds: [string, string], now = Date.now()): Abc5DasarState {
    const [p1, p2] = playerIds;
    const prompt = pickNextPrompt([]);
    const duration = getAbcTurnDurationMs(0);

    return {
      playerIds,
      phase: "PLAYING",
      roundNumber: 1,
      lives: { [p1]: ABC_MAX_LIVES, [p2]: ABC_MAX_LIVES },
      promptId: prompt.id,
      usedPromptIds: [prompt.id],
      activePlayerId: p1,
      turnDeadlineAt: now + duration,
      turnDurationMs: duration,
      usedWords: [],
      longestRally: 0,
      totalWordsPlayed: { [p1]: 0, [p2]: 0 },
      readyForNextRound: { [p1]: false, [p2]: false },
      lastRoundSummary: null,
      winnerId: null,
    };
  }

  getNextTimeoutAt(state: Abc5DasarState): number | null {
    if (state.phase !== "PLAYING") return null;
    return state.turnDeadlineAt;
  }

  handleTimeout(
    state: Abc5DasarState,
    now: number
  ): EngineResult<Abc5DasarState> | null {
    if (state.phase !== "PLAYING" || state.turnDeadlineAt === null) {
      return null;
    }
    if (now < state.turnDeadlineAt) {
      return null;
    }

    return this.resolveRoundLoss(state, state.activePlayerId, "TIMEOUT");
  }

  handleAction(
    state: Abc5DasarState,
    playerId: string,
    action: Abc5DasarAction,
    now = Date.now()
  ): EngineResult<Abc5DasarState> {
    if (!state.playerIds.includes(playerId)) {
      throw new EngineError("INVALID_ACTION", "Pemain tidak berada di meja ini.");
    }

    if (state.phase === "MATCH_END") {
      throw new EngineError("INVALID_ACTION", "Match sudah selesai.");
    }

    if (!action || typeof action !== "object" || !("type" in action)) {
      throw new EngineError("INVALID_ACTION", "Format aksi tidak valid.");
    }

    switch (action.type) {
      case "SUBMIT_WORD":
        return this.handleSubmitWord(state, playerId, action.word, now);
      case "SURRENDER_ROUND":
        return this.handleSurrenderRound(state, playerId);
      case "NEXT_ROUND":
        return this.handleNextRound(state, playerId, now);
      default:
        throw new EngineError("INVALID_ACTION", "Aksi tidak dikenali.");
    }
  }

  private handleSubmitWord(
    state: Abc5DasarState,
    playerId: string,
    rawWord: string,
    now: number
  ): EngineResult<Abc5DasarState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Ronde tidak sedang berlangsung.");
    }

    if (state.turnDeadlineAt !== null && now >= state.turnDeadlineAt) {
      return this.resolveRoundLoss(state, state.activePlayerId, "TIMEOUT");
    }

    if (state.activePlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Tunggu giliran lawan selesai menebak.");
    }

    const prompt = getPrompt(state.promptId);
    const match = matchAbcAnswer(prompt, String(rawWord ?? ""));
    if (!match.ok) {
      if (match.reason === "EMPTY") {
        throw new EngineError("INVALID_ACTION", "Ketik minimal 2 huruf.");
      }
      if (match.reason === "RULE_MISMATCH") {
        throw new EngineError("INVALID_ACTION", prompt.ruleErrorText);
      }
      throw new EngineError(
        "INVALID_ACTION",
        `"${String(rawWord ?? "").trim()}" belum terdaftar di kamus ${ABC_CATEGORIES[prompt.categoryId].label}.`
      );
    }

    const alreadyUsed = state.usedWords.some(
      (w) => w.canonicalKey === match.canonicalKey
    );
    if (alreadyUsed) {
      throw new EngineError(
        "INVALID_ACTION",
        `"${match.canonical}" sudah pernah disebut di ronde ini!`
      );
    }

    const nextUsedWords: AbcPlayedWord[] = [
      ...state.usedWords,
      {
        word: match.canonical,
        canonicalKey: match.canonicalKey,
        playerId,
        typoCorrected: match.typoCorrected,
      },
    ];

    const nextTotalWordsPlayed: Record<string, number> = {
      ...state.totalWordsPlayed,
      [playerId]: (state.totalWordsPlayed[playerId] ?? 0) + 1,
    };

    const nextLongestRally = Math.max(state.longestRally, nextUsedWords.length);
    const opponentId = getOpponentId(state.playerIds, playerId);

    const remainingEntries = getValidEntriesForPrompt(prompt).filter(
      (entry) =>
        !nextUsedWords.some(
          (u) => u.canonicalKey === normalizeAbcWord(entry.canonical)
        )
    );

    if (remainingEntries.length === 0) {
      const exhaustedState: Abc5DasarState = {
        ...state,
        usedWords: nextUsedWords,
        longestRally: nextLongestRally,
        totalWordsPlayed: nextTotalWordsPlayed,
      };
      return this.resolveRoundLoss(exhaustedState, opponentId, "EXHAUSTED");
    }

    const nextDuration = getAbcTurnDurationMs(nextUsedWords.length);

    return {
      newState: {
        ...state,
        usedWords: nextUsedWords,
        longestRally: nextLongestRally,
        totalWordsPlayed: nextTotalWordsPlayed,
        activePlayerId: opponentId,
        turnDurationMs: nextDuration,
        turnDeadlineAt: now + nextDuration,
      },
      events: [
        {
          type: "WORD_ACCEPTED",
          payload: {
            playerId,
            word: match.canonical,
            rallyCount: nextUsedWords.length,
          },
        },
      ],
    };
  }

  private handleSurrenderRound(
    state: Abc5DasarState,
    playerId: string
  ): EngineResult<Abc5DasarState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Ronde tidak sedang berlangsung.");
    }
    if (state.activePlayerId !== playerId) {
      throw new EngineError(
        "NOT_YOUR_TURN",
        "Hanya pemain yang sedang mendapat giliran yang bisa menyerah."
      );
    }

    return this.resolveRoundLoss(state, playerId, "SURRENDER");
  }

  private resolveRoundLoss(
    state: Abc5DasarState,
    loserId: string,
    reason: "TIMEOUT" | "SURRENDER" | "EXHAUSTED"
  ): EngineResult<Abc5DasarState> {
    const prompt = getPrompt(state.promptId);
    const winnerId = getOpponentId(state.playerIds, loserId);
    const nextLives: Record<string, number> = {
      ...state.lives,
      [loserId]: Math.max(0, (state.lives[loserId] ?? ABC_MAX_LIVES) - 1),
    };

    const summary: AbcRoundSummary = {
      roundNumber: state.roundNumber,
      categoryId: prompt.categoryId,
      promptTitle: prompt.title,
      loserId,
      winnerId,
      reason,
      rallyCount: state.usedWords.length,
      sampleUnusedWords: pickSampleUnusedWords(prompt, state.usedWords, 6),
    };

    const [p1, p2] = state.playerIds;
    const matchOver = (nextLives[loserId] ?? 0) <= 0;

    if (matchOver) {
      return {
        newState: {
          ...state,
          phase: "MATCH_END",
          lives: nextLives,
          turnDeadlineAt: null,
          lastRoundSummary: summary,
          winnerId,
          readyForNextRound: { [p1]: false, [p2]: false },
        },
        events: [
          {
            type: "ROUND_LOST",
            payload: { loserId, winnerId, reason, roundNumber: state.roundNumber },
          },
          {
            type: "MATCH_WON",
            payload: { winnerId, roundNumber: state.roundNumber },
          },
        ],
        roundWinnerId: winnerId,
        matchWinnerId: winnerId,
      };
    }

    return {
      newState: {
        ...state,
        phase: "ROUND_END",
        lives: nextLives,
        turnDeadlineAt: null,
        lastRoundSummary: summary,
        readyForNextRound: { [p1]: false, [p2]: false },
      },
      events: [
        {
          type: "ROUND_LOST",
          payload: { loserId, winnerId, reason, roundNumber: state.roundNumber },
        },
      ],
      roundWinnerId: winnerId,
    };
  }

  private handleNextRound(
    state: Abc5DasarState,
    playerId: string,
    now: number
  ): EngineResult<Abc5DasarState> {
    if (state.phase !== "ROUND_END") {
      throw new EngineError("INVALID_ACTION", "Ronde belum berakhir.");
    }

    const nextReady: Record<string, boolean> = {
      ...state.readyForNextRound,
      [playerId]: true,
    };
    const [p1, p2] = state.playerIds;
    const bothReady = Boolean(nextReady[p1] && nextReady[p2]);

    if (!bothReady) {
      return {
        newState: {
          ...state,
          readyForNextRound: nextReady,
        },
        events: [{ type: "PLAYER_READY_NEXT_ROUND", payload: { playerId } }],
      };
    }

    const prevPrompt = getPrompt(state.promptId);
    const prompt = pickNextPrompt(state.usedPromptIds, prevPrompt.categoryId);
    const nextStarter = state.lastRoundSummary?.loserId ?? p1;
    const duration = getAbcTurnDurationMs(0);

    return {
      newState: {
        ...state,
        phase: "PLAYING",
        roundNumber: state.roundNumber + 1,
        promptId: prompt.id,
        usedPromptIds: [...state.usedPromptIds, prompt.id],
        activePlayerId: nextStarter,
        turnDurationMs: duration,
        turnDeadlineAt: now + duration,
        usedWords: [],
        readyForNextRound: { [p1]: false, [p2]: false },
      },
      events: [
        {
          type: "ROUND_STARTED",
          payload: {
            roundNumber: state.roundNumber + 1,
            promptId: prompt.id,
          },
        },
      ],
    };
  }

  getViewForPlayer(state: Abc5DasarState, _playerId: string): Abc5DasarView {
    const prompt = getPrompt(state.promptId);
    const cat = ABC_CATEGORIES[prompt.categoryId];
    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      maxLives: ABC_MAX_LIVES,
      lives: state.lives,
      promptId: prompt.id,
      categoryId: prompt.categoryId,
      categoryLabel: cat.label,
      categoryHint: cat.hint,
      ruleType: prompt.ruleType,
      pattern: prompt.pattern,
      promptBadge: prompt.badge,
      promptTitle: prompt.title,
      promptRuleError: prompt.ruleErrorText,
      promptPlaceholder: prompt.placeholder,
      activePlayerId: state.activePlayerId,
      turnDeadlineAt: state.turnDeadlineAt,
      turnDurationMs: state.turnDurationMs,
      usedWords: state.usedWords,
      longestRally: state.longestRally,
      totalWordsPlayed: state.totalWordsPlayed,
      readyForNextRound: state.readyForNextRound,
      lastRoundSummary: state.lastRoundSummary,
      winnerId: state.winnerId,
    };
  }
}

export const abc5DasarEngine = new Abc5DasarEngine();
