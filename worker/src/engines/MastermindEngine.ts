import {
  MASTERMIND_CODE_LENGTH,
  MASTERMIND_COLOR_IDS,
  MASTERMIND_MAX_TURNS,
  type GameEvent,
  type MastermindAction,
  type MastermindColorId,
  type MastermindGuessEntry,
  type MastermindPhase,
  type MastermindView,
  type MastermindWinReason,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

const VALID_COLORS = new Set<string>(MASTERMIND_COLOR_IDS);

export interface MastermindState {
  playerIds: [string, string];
  phase: MastermindPhase;
  secretCode: MastermindColorId[];
  startingPlayerId: string;
  currentTurnPlayerId: string;
  guesses: MastermindGuessEntry[];
  bestExactByPlayer: Record<string, number>;
  bestExactReachedTurn: Record<string, number>;
  winnerId: string | null;
  winReason: MastermindWinReason | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function generateSecretCode(rng: () => number): MastermindColorId[] {
  const code: MastermindColorId[] = [];
  for (let i = 0; i < MASTERMIND_CODE_LENGTH; i++) {
    const idx = Math.floor(rng() * MASTERMIND_COLOR_IDS.length) % MASTERMIND_COLOR_IDS.length;
    code.push(MASTERMIND_COLOR_IDS[idx]!);
  }
  return code;
}

export function countExactMatches(
  secret: readonly MastermindColorId[],
  guess: readonly MastermindColorId[]
): number {
  let matches = 0;
  for (let i = 0; i < secret.length; i++) {
    if (secret[i] === guess[i]) {
      matches += 1;
    }
  }
  return matches;
}

function resolveMaxTurnsWinner(state: MastermindState): string {
  const [p1, p2] = state.playerIds;
  const best1 = state.bestExactByPlayer[p1] ?? 0;
  const best2 = state.bestExactByPlayer[p2] ?? 0;

  if (best1 > best2) return p1;
  if (best2 > best1) return p2;

  // Tie-breaker 1: whoever reached the best exact match earlier
  const turn1 = state.bestExactReachedTurn[p1] ?? Number.MAX_SAFE_INTEGER;
  const turn2 = state.bestExactReachedTurn[p2] ?? Number.MAX_SAFE_INTEGER;
  if (turn1 < turn2) return p1;
  if (turn2 < turn1) return p2;

  // Tie-breaker 2: player who went second (compensates first-mover advantage)
  return state.startingPlayerId === p1 ? p2 : p1;
}

export class MastermindEngine
  implements IGameEngine<MastermindState, MastermindAction, MastermindView>
{
  readonly id = "mastermind";
  readonly name = "Mastermind 5 Warna";
  readonly tagline =
    "Adu cepat pecahkan 5 warna rahasia (6 pilihan, boleh dobel) bergantian — petunjuk hanya jumlah warna yang tepat posisi!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  private readonly rng: () => number;

  constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  initState(playerIds: [string, string]): MastermindState {
    const startingPlayerId = this.rng() < 0.5 ? playerIds[0] : playerIds[1];
    return {
      playerIds: [playerIds[0], playerIds[1]],
      phase: "PLAYING",
      secretCode: generateSecretCode(this.rng),
      startingPlayerId,
      currentTurnPlayerId: startingPlayerId,
      guesses: [],
      bestExactByPlayer: { [playerIds[0]]: 0, [playerIds[1]]: 0 },
      bestExactReachedTurn: {
        [playerIds[0]]: Number.MAX_SAFE_INTEGER,
        [playerIds[1]]: Number.MAX_SAFE_INTEGER,
      },
      winnerId: null,
      winReason: null,
    };
  }

  handleAction(
    state: MastermindState,
    playerId: string,
    action: MastermindAction
  ): EngineResult<MastermindState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Permainan sudah selesai.");
    }

    if (!state.playerIds.includes(playerId)) {
      throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
    }

    if (state.currentTurnPlayerId !== playerId) {
      throw new EngineError("NOT_YOUR_TURN", "Tunggu giliran lawan menebak.");
    }

    if (!action || action.type !== "SUBMIT_GUESS") {
      throw new EngineError("INVALID_ACTION", "Aksi tidak valid.");
    }

    if (!Array.isArray(action.guess) || action.guess.length !== MASTERMIND_CODE_LENGTH) {
      throw new EngineError(
        "INVALID_ACTION",
        `Tebakan harus terdiri dari tepat ${MASTERMIND_CODE_LENGTH} warna.`
      );
    }

    for (const color of action.guess) {
      if (typeof color !== "string" || !VALID_COLORS.has(color)) {
        throw new EngineError("INVALID_ACTION", "Pilihan warna tidak valid.");
      }
    }

    const normalizedGuess = [...action.guess] as MastermindColorId[];
    const guessKey = normalizedGuess.join(",");
    const alreadyTried = state.guesses.some(
      (entry) => entry.guess.join(",") === guessKey
    );
    if (alreadyTried) {
      throw new EngineError(
        "INVALID_ACTION",
        "Kombinasi 5 warna ini sudah pernah ditebak sebelumnya."
      );
    }

    const turnNumber = state.guesses.length + 1;
    const exactMatches = countExactMatches(state.secretCode, normalizedGuess);

    const entry: MastermindGuessEntry = {
      turnNumber,
      playerId,
      guess: normalizedGuess,
      exactMatches,
    };

    const nextGuesses = [...state.guesses, entry];
    const prevBest = state.bestExactByPlayer[playerId] ?? 0;
    const nextBestByPlayer = { ...state.bestExactByPlayer };
    const nextBestReachedTurn = { ...state.bestExactReachedTurn };

    if (exactMatches > prevBest) {
      nextBestByPlayer[playerId] = exactMatches;
      nextBestReachedTurn[playerId] = turnNumber;
    }

    const events: GameEvent[] = [
      {
        type: "MASTERMIND_GUESS",
        payload: {
          turnNumber,
          playerId,
          exactMatches,
        },
      },
    ];

    if (exactMatches === MASTERMIND_CODE_LENGTH) {
      const nextState: MastermindState = {
        ...state,
        phase: "MATCH_END",
        guesses: nextGuesses,
        bestExactByPlayer: nextBestByPlayer,
        bestExactReachedTurn: nextBestReachedTurn,
        winnerId: playerId,
        winReason: "CRACKED",
      };
      events.push({
        type: "MASTERMIND_CRACKED",
        payload: { winnerId: playerId, turnNumber },
      });
      return {
        newState: nextState,
        events,
        matchWinnerId: playerId,
      };
    }

    if (turnNumber >= MASTERMIND_MAX_TURNS) {
      const tempState: MastermindState = {
        ...state,
        guesses: nextGuesses,
        bestExactByPlayer: nextBestByPlayer,
        bestExactReachedTurn: nextBestReachedTurn,
      };
      const winnerId = resolveMaxTurnsWinner(tempState);
      const nextState: MastermindState = {
        ...tempState,
        phase: "MATCH_END",
        winnerId,
        winReason: "MAX_TURNS_BEST_MATCH",
      };
      events.push({
        type: "MASTERMIND_MAX_TURNS",
        payload: { winnerId, turnNumber },
      });
      return {
        newState: nextState,
        events,
        matchWinnerId: winnerId,
      };
    }

    const nextTurnPlayerId = getOpponentId(state.playerIds, playerId);
    const nextState: MastermindState = {
      ...state,
      currentTurnPlayerId: nextTurnPlayerId,
      guesses: nextGuesses,
      bestExactByPlayer: nextBestByPlayer,
      bestExactReachedTurn: nextBestReachedTurn,
    };

    return {
      newState: nextState,
      events,
    };
  }

  getViewForPlayer(state: MastermindState, _playerId: string): MastermindView {
    return {
      phase: state.phase,
      codeLength: MASTERMIND_CODE_LENGTH,
      maxTurns: MASTERMIND_MAX_TURNS,
      currentTurnPlayerId: state.currentTurnPlayerId,
      startingPlayerId: state.startingPlayerId,
      guesses: state.guesses.map((g) => ({
        ...g,
        guess: [...g.guess],
      })),
      bestExactByPlayer: { ...state.bestExactByPlayer },
      revealedCode: state.phase === "MATCH_END" ? [...state.secretCode] : null,
      winnerId: state.winnerId,
      winReason: state.winReason,
    };
  }
}

export const mastermindEngine = new MastermindEngine();
