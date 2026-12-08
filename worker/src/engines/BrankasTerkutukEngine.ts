import {
  BRANKAS_TOTAL_ROUNDS,
  BRANKAS_TRAPS,
  createBrankasDeck,
  type BrankasAction,
  type BrankasCard,
  type BrankasDecision,
  type BrankasPhase,
  type BrankasPlayerStatus,
  type BrankasRoundSummary,
  type BrankasStepLog,
  type BrankasTerkutukView,
  type BrankasTrapType,
  type GameEvent,
} from "@arcade-hub/shared";
import { EngineError, type EngineResult, type IGameEngine } from "./IGameEngine.ts";

export interface BrankasTerkutukState {
  playerIds: [string, string];
  phase: BrankasPhase;
  roundNumber: number;
  isSuddenDeath: boolean;
  stepNumber: number;
  bankedGold: Record<string, number>;
  bagGold: Record<string, number>;
  goldEarnedThisRound: Record<string, number>;
  playerStatus: Record<string, BrankasPlayerStatus>;
  deck: BrankasCard[];
  revealedCards: BrankasCard[];
  floorGold: number;
  floorArtifacts: { id: string; name: string; value: number }[];
  artifactsLostOnCollision: number;
  activeTraps: BrankasTrapType[];
  pendingChoices: Record<string, BrankasDecision | null>;
  peekAvailable: Record<string, boolean>;
  peekedCardByPlayer: Record<string, BrankasCard | null>;
  peekedThisStepBy: string[];
  recentLog: BrankasStepLog | null;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: BrankasRoundSummary | null;
  winnerId: string | null;
}

function getOpponentId(playerIds: [string, string], playerId: string): string {
  if (playerIds[0] === playerId) return playerIds[1];
  if (playerIds[1] === playerId) return playerIds[0];
  throw new EngineError("INVALID_ACTION", "Pemain tidak terdaftar di match ini.");
}

function createRoundState(
  playerIds: [string, string],
  roundNumber: number,
  isSuddenDeath: boolean,
  bankedGold: Record<string, number>,
  peekAvailable: Record<string, boolean>,
  customDeck?: BrankasCard[]
): BrankasTerkutukState {
  const [p1, p2] = playerIds;
  const deck = customDeck ? [...customDeck] : createBrankasDeck(roundNumber);
  const firstCard = deck.shift()!;

  const bagGold: Record<string, number> = { [p1]: 0, [p2]: 0 };
  let floorGold = 0;
  const floorArtifacts: { id: string; name: string; value: number }[] = [];
  const activeTraps: BrankasTrapType[] = [];
  let recentLog: BrankasStepLog;

  if (firstCard.kind === "GOLD") {
    const share = Math.floor(firstCard.value / 2);
    const rem = firstCard.value % 2;
    bagGold[p1] = share;
    bagGold[p2] = share;
    floorGold = rem;
    recentLog = {
      stepNumber: 1,
      text:
        rem > 0
          ? `Pintu terbuka! Emas ${firstCard.value} dibagi rata (+${share} masing-masing, +${rem} di lantai).`
          : `Pintu terbuka! Emas ${firstCard.value} dibagi rata (+${share} masing-masing).`,
      tone: "gold",
    };
  } else if (firstCard.kind === "ARTIFACT") {
    floorArtifacts.push({
      id: firstCard.id,
      name: firstCard.name,
      value: firstCard.value,
    });
    recentLog = {
      stepNumber: 1,
      text: `Langsung muncul ${firstCard.name} (+${firstCard.value} emas) di lantai! Hanya bisa diambil jika kabur sendirian.`,
      tone: "artifact",
    };
  } else {
    activeTraps.push(firstCard.trapType);
    const meta = BRANKAS_TRAPS[firstCard.trapType];
    recentLog = {
      stepNumber: 1,
      text: `Peringatan awal! ${meta.label} (1/2) terdeteksi di ruang brankas.`,
      tone: "warn",
    };
  }

  return {
    playerIds,
    phase: "PLAYING",
    roundNumber,
    isSuddenDeath,
    stepNumber: 1,
    bankedGold: { ...bankedGold },
    bagGold,
    goldEarnedThisRound: { [p1]: 0, [p2]: 0 },
    playerStatus: { [p1]: "INSIDE", [p2]: "INSIDE" },
    deck,
    revealedCards: [firstCard],
    floorGold,
    floorArtifacts,
    artifactsLostOnCollision: 0,
    activeTraps,
    pendingChoices: { [p1]: null, [p2]: null },
    peekAvailable: { ...peekAvailable },
    peekedCardByPlayer: { [p1]: null, [p2]: null },
    peekedThisStepBy: [],
    recentLog,
    readyForNextRound: { [p1]: false, [p2]: false },
    lastRoundSummary: null,
    winnerId: null,
  };
}

export class BrankasTerkutukEngine
  implements IGameEngine<BrankasTerkutukState, BrankasAction, BrankasTerkutukView>
{
  readonly id = "brankas-terkutuk";
  readonly name = "Brankas Terkutuk";
  readonly tagline =
    "Adu nyali bobol 3 brankas: pilih Lanjut atau Kabur sebelum jebakan kembar meledak, plus 1x Intip Dek!";
  readonly minPlayers = 2;
  readonly maxPlayers = 2;

  initState(playerIds: [string, string]): BrankasTerkutukState {
    const [p1, p2] = playerIds;
    return createRoundState(
      playerIds,
      1,
      false,
      { [p1]: 0, [p2]: 0 },
      { [p1]: true, [p2]: true }
    );
  }

  /** Helper for deterministic unit testing with a fixed deck */
  initStateWithDeck(
    playerIds: [string, string],
    deck: BrankasCard[]
  ): BrankasTerkutukState {
    const [p1, p2] = playerIds;
    return createRoundState(
      playerIds,
      1,
      false,
      { [p1]: 0, [p2]: 0 },
      { [p1]: true, [p2]: true },
      deck
    );
  }

  handleAction(
    state: BrankasTerkutukState,
    playerId: string,
    action: BrankasAction
  ): EngineResult<BrankasTerkutukState> {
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
      case "PEEK_DECK":
        return this.handlePeekDeck(state, playerId);
      case "CHOOSE":
        return this.handleChoose(state, playerId, action.decision);
      case "NEXT_ROUND":
        return this.handleNextRound(state, playerId);
      default:
        throw new EngineError("INVALID_ACTION", "Aksi tidak dikenali.");
    }
  }

  private handlePeekDeck(
    state: BrankasTerkutukState,
    playerId: string
  ): EngineResult<BrankasTerkutukState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Ronde tidak sedang berlangsung.");
    }
    if (state.playerStatus[playerId] !== "INSIDE") {
      throw new EngineError("INVALID_ACTION", "Kamu sudah keluar dari brankas.");
    }
    if (!state.peekAvailable[playerId]) {
      throw new EngineError("INVALID_ACTION", "Skill Intip Dek sudah terpakai.");
    }
    if (state.pendingChoices[playerId] !== null) {
      throw new EngineError(
        "INVALID_ACTION",
        "Kamu sudah mengunci keputusan di langkah ini."
      );
    }
    if (state.deck.length === 0) {
      throw new EngineError("INVALID_ACTION", "Tidak ada kartu tersisa di dek.");
    }

    const nextCard = state.deck[0]!;
    const nextPeekedBy = state.peekedThisStepBy.includes(playerId)
      ? state.peekedThisStepBy
      : [...state.peekedThisStepBy, playerId];

    return {
      newState: {
        ...state,
        peekAvailable: {
          ...state.peekAvailable,
          [playerId]: false,
        },
        peekedCardByPlayer: {
          ...state.peekedCardByPlayer,
          [playerId]: nextCard,
        },
        peekedThisStepBy: nextPeekedBy,
      },
      events: [{ type: "DECK_PEEKED", payload: { playerId } }],
    };
  }

  private handleChoose(
    state: BrankasTerkutukState,
    playerId: string,
    decision: BrankasDecision
  ): EngineResult<BrankasTerkutukState> {
    if (state.phase !== "PLAYING") {
      throw new EngineError("INVALID_ACTION", "Ronde tidak sedang berlangsung.");
    }
    if (decision !== "CONTINUE" && decision !== "FLEE") {
      throw new EngineError("INVALID_ACTION", "Pilihan tidak valid.");
    }
    if (state.playerStatus[playerId] !== "INSIDE") {
      throw new EngineError("INVALID_ACTION", "Kamu sudah keluar dari brankas.");
    }
    if (state.pendingChoices[playerId] !== null) {
      throw new EngineError(
        "INVALID_ACTION",
        "Keputusanmu di langkah ini sudah terkunci."
      );
    }

    const nextPending: Record<string, BrankasDecision | null> = {
      ...state.pendingChoices,
      [playerId]: decision,
    };

    const insideIds = state.playerIds.filter(
      (id) => state.playerStatus[id] === "INSIDE"
    );
    const allInsideDecided = insideIds.every((id) => nextPending[id] !== null);

    if (!allInsideDecided) {
      return {
        newState: {
          ...state,
          pendingChoices: nextPending,
        },
        events: [{ type: "DECISION_LOCKED", payload: { playerId } }],
      };
    }

    return this.resolveStep(state, insideIds, nextPending);
  }

  private resolveStep(
    state: BrankasTerkutukState,
    insideIds: string[],
    choices: Record<string, BrankasDecision | null>
  ): EngineResult<BrankasTerkutukState> {
    const [p1, p2] = state.playerIds;
    const events: GameEvent[] = [];

    const bankedGold = { ...state.bankedGold };
    const bagGold = { ...state.bagGold };
    const goldEarnedThisRound = { ...state.goldEarnedThisRound };
    const playerStatus = { ...state.playerStatus };
    let floorGold = state.floorGold;
    let floorArtifacts = [...state.floorArtifacts];
    let artifactsLostOnCollision = state.artifactsLostOnCollision;

    const fleeingIds = insideIds.filter((id) => choices[id] === "FLEE");
    const continuingIds = insideIds.filter((id) => choices[id] === "CONTINUE");

    const stepNum = state.stepNumber + 1;
    let escapeLogText = "";

    // 1. Resolve fleeing players
    if (fleeingIds.length === 1) {
      const escaperId = fleeingIds[0]!;
      const artifactSum = floorArtifacts.reduce((acc, a) => acc + a.value, 0);
      const totalGain = (bagGold[escaperId] ?? 0) + floorGold + artifactSum;

      bankedGold[escaperId] = (bankedGold[escaperId] ?? 0) + totalGain;
      goldEarnedThisRound[escaperId] = totalGain;
      bagGold[escaperId] = 0;
      playerStatus[escaperId] = "ESCAPED";

      const bonusParts: string[] = [];
      if (floorGold > 0) bonusParts.push(`${floorGold} emas lantai`);
      if (artifactSum > 0) bonusParts.push(`artefak +${artifactSum}`);

      escapeLogText =
        bonusParts.length > 0
          ? `Kabur sendirian! Menyapu ${bonusParts.join(" & ")} (total +${totalGain} emas aman).`
          : `Kabur aman membawa +${totalGain} emas ke brankas pribadi.`;

      floorGold = 0;
      floorArtifacts = [];
      events.push({
        type: "PLAYER_ESCAPED",
        payload: { playerId: escaperId, gold: totalGain, solo: true },
      });
    } else if (fleeingIds.length === 2) {
      const floorShare = Math.floor(floorGold / 2);
      const lostCount = floorArtifacts.length;
      artifactsLostOnCollision += lostCount;
      floorGold = 0;
      floorArtifacts = [];

      for (const id of fleeingIds) {
        const totalGain = (bagGold[id] ?? 0) + floorShare;
        bankedGold[id] = (bankedGold[id] ?? 0) + totalGain;
        goldEarnedThisRound[id] = totalGain;
        bagGold[id] = 0;
        playerStatus[id] = "ESCAPED";
      }

      escapeLogText =
        lostCount > 0
          ? `Keduanya kabur bersamaan! ${lostCount} artefak jatuh & hangus karena rebutan.`
          : `Keduanya kabur bersamaan dan mengamankan emas masing-masing.`;

      events.push({
        type: "BOTH_ESCAPED",
        payload: { artifactsLost: lostCount },
      });
    }

    // 2. If nobody remains inside -> round ends cleanly
    if (continuingIds.length === 0) {
      return this.finalizeRound(
        {
          ...state,
          stepNumber: stepNum,
          bankedGold,
          bagGold,
          goldEarnedThisRound,
          playerStatus,
          floorGold,
          floorArtifacts,
          artifactsLostOnCollision,
          pendingChoices: { [p1]: null, [p2]: null },
          peekedCardByPlayer: { [p1]: null, [p2]: null },
          peekedThisStepBy: [],
          recentLog: {
            stepNumber: stepNum,
            text: escapeLogText,
            tone: "escape",
          },
        },
        "ALL_ESCAPED",
        null,
        events
      );
    }

    // 3. Draw next card for continuing player(s)
    const nextDeck = [...state.deck];
    const drawn = nextDeck.shift();

    if (!drawn) {
      // Deck exhausted safely -> remaining player(s) escape with everything
      const artifactSum =
        continuingIds.length === 1
          ? floorArtifacts.reduce((acc, a) => acc + a.value, 0)
          : 0;
      const floorShare = Math.floor(floorGold / continuingIds.length);
      for (const id of continuingIds) {
        const totalGain = (bagGold[id] ?? 0) + floorShare + artifactSum;
        bankedGold[id] = (bankedGold[id] ?? 0) + totalGain;
        goldEarnedThisRound[id] = totalGain;
        bagGold[id] = 0;
        playerStatus[id] = "ESCAPED";
      }
      return this.finalizeRound(
        {
          ...state,
          stepNumber: stepNum,
          bankedGold,
          bagGold,
          goldEarnedThisRound,
          playerStatus,
          deck: [],
          floorGold: 0,
          floorArtifacts: [],
          artifactsLostOnCollision,
          pendingChoices: { [p1]: null, [p2]: null },
          peekedCardByPlayer: { [p1]: null, [p2]: null },
          peekedThisStepBy: [],
          recentLog: {
            stepNumber: stepNum,
            text: "Seluruh ruang brankas berhasil dikuras habis!",
            tone: "gold",
          },
        },
        "DECK_EMPTY",
        null,
        events
      );
    }

    const revealedCards = [...state.revealedCards, drawn];
    const activeTraps = [...state.activeTraps];

    if (drawn.kind === "GOLD") {
      const share = Math.floor(drawn.value / continuingIds.length);
      const rem = drawn.value % continuingIds.length;
      for (const id of continuingIds) {
        bagGold[id] = (bagGold[id] ?? 0) + share;
      }
      floorGold += rem;

      const text =
        continuingIds.length === 1
          ? `Emas ${drawn.value} terbuka — 100% masuk kantongmu!`
          : rem > 0
            ? `Emas ${drawn.value} dibagi rata (+${share} masing-masing, +${rem} ke lantai).`
            : `Emas ${drawn.value} dibagi rata (+${share} masing-masing).`;

      events.push({ type: "CARD_REVEALED", payload: { kind: "GOLD", value: drawn.value } });

      return {
        newState: {
          ...state,
          stepNumber: stepNum,
          bankedGold,
          bagGold,
          goldEarnedThisRound,
          playerStatus,
          deck: nextDeck,
          revealedCards,
          floorGold,
          floorArtifacts,
          artifactsLostOnCollision,
          activeTraps,
          pendingChoices: { [p1]: null, [p2]: null },
          peekedCardByPlayer: { [p1]: null, [p2]: null },
          peekedThisStepBy: [],
          recentLog: { stepNumber: stepNum, text, tone: "gold" },
        },
        events,
      };
    }

    if (drawn.kind === "ARTIFACT") {
      floorArtifacts.push({
        id: drawn.id,
        name: drawn.name,
        value: drawn.value,
      });
      events.push({
        type: "CARD_REVEALED",
        payload: { kind: "ARTIFACT", value: drawn.value },
      });

      return {
        newState: {
          ...state,
          stepNumber: stepNum,
          bankedGold,
          bagGold,
          goldEarnedThisRound,
          playerStatus,
          deck: nextDeck,
          revealedCards,
          floorGold,
          floorArtifacts,
          artifactsLostOnCollision,
          activeTraps,
          pendingChoices: { [p1]: null, [p2]: null },
          peekedCardByPlayer: { [p1]: null, [p2]: null },
          peekedThisStepBy: [],
          recentLog: {
            stepNumber: stepNum,
            text: `${drawn.name} (+${drawn.value} emas) muncul di lantai! Kabur sendirian untuk membawanya.`,
            tone: "artifact",
          },
        },
        events,
      };
    }

    // TRAP card
    const trapMeta = BRANKAS_TRAPS[drawn.trapType];
    if (activeTraps.includes(drawn.trapType)) {
      // BUST! Second copy of the same trap
      for (const id of continuingIds) {
        bagGold[id] = 0;
        goldEarnedThisRound[id] = 0;
        playerStatus[id] = "TRAPPED";
      }
      events.push({
        type: "TRAP_TRIGGERED",
        payload: { trapType: drawn.trapType, trappedIds: continuingIds },
      });

      return this.finalizeRound(
        {
          ...state,
          stepNumber: stepNum,
          bankedGold,
          bagGold,
          goldEarnedThisRound,
          playerStatus,
          deck: nextDeck,
          revealedCards,
          floorGold,
          floorArtifacts,
          artifactsLostOnCollision,
          activeTraps,
          pendingChoices: { [p1]: null, [p2]: null },
          peekedCardByPlayer: { [p1]: null, [p2]: null },
          peekedThisStepBy: [],
          recentLog: {
            stepNumber: stepNum,
            text: `BOOM! ${trapMeta.label} muncul ke-2 kalinya — semua yang masih di dalam tertangkap & emas kantong hangus!`,
            tone: "danger",
          },
        },
        "TRAPPED",
        drawn.trapType,
        events
      );
    }

    // First copy of this trap -> Warning!
    activeTraps.push(drawn.trapType);
    events.push({
      type: "CARD_REVEALED",
      payload: { kind: "TRAP_WARNING", trapType: drawn.trapType },
    });

    return {
      newState: {
        ...state,
        stepNumber: stepNum,
        bankedGold,
        bagGold,
        goldEarnedThisRound,
        playerStatus,
        deck: nextDeck,
        revealedCards,
        floorGold,
        floorArtifacts,
        artifactsLostOnCollision,
        activeTraps,
        pendingChoices: { [p1]: null, [p2]: null },
        peekedCardByPlayer: { [p1]: null, [p2]: null },
        peekedThisStepBy: [],
        recentLog: {
          stepNumber: stepNum,
          text: `Peringatan! ${trapMeta.label} (1/2) muncul — jika muncul lagi, brankas meledak!`,
          tone: "warn",
        },
      },
      events,
    };
  }

  private finalizeRound(
    state: BrankasTerkutukState,
    endedBy: "TRAPPED" | "ALL_ESCAPED" | "DECK_EMPTY",
    triggeredTrapType: BrankasTrapType | null,
    events: GameEvent[]
  ): EngineResult<BrankasTerkutukState> {
    const [p1, p2] = state.playerIds;
    const g1 = state.bankedGold[p1] ?? 0;
    const g2 = state.bankedGold[p2] ?? 0;

    const reachedFinalRound = state.roundNumber >= BRANKAS_TOTAL_ROUNDS;
    const isTied = g1 === g2;
    const matchOver = reachedFinalRound && !isTied;
    const nextIsSuddenDeath = reachedFinalRound && isTied;

    const roundSummary: BrankasRoundSummary = {
      roundNumber: state.roundNumber,
      isSuddenDeath: state.isSuddenDeath,
      endedBy,
      triggeredTrapType,
      goldEarnedThisRound: { ...state.goldEarnedThisRound },
      playerStatus: { ...state.playerStatus },
      artifactsLostOnCollision: state.artifactsLostOnCollision,
      nextIsSuddenDeath,
    };

    const r1 = state.goldEarnedThisRound[p1] ?? 0;
    const r2 = state.goldEarnedThisRound[p2] ?? 0;
    const roundWinnerId = r1 > r2 ? p1 : r2 > r1 ? p2 : undefined;

    if (matchOver) {
      const winnerId = g1 > g2 ? p1 : p2;
      events.push({
        type: "MATCH_WON",
        payload: { winnerId, scores: { [p1]: g1, [p2]: g2 } },
      });

      return {
        newState: {
          ...state,
          phase: "MATCH_END",
          lastRoundSummary: roundSummary,
          winnerId,
          readyForNextRound: { [p1]: false, [p2]: false },
        },
        events,
        roundWinnerId,
        matchWinnerId: winnerId,
      };
    }

    events.push({
      type: "ROUND_ENDED",
      payload: {
        roundNumber: state.roundNumber,
        endedBy,
        nextIsSuddenDeath,
      },
    });

    return {
      newState: {
        ...state,
        phase: "ROUND_END",
        lastRoundSummary: roundSummary,
        readyForNextRound: { [p1]: false, [p2]: false },
      },
      events,
      roundWinnerId,
    };
  }

  private handleNextRound(
    state: BrankasTerkutukState,
    playerId: string
  ): EngineResult<BrankasTerkutukState> {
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

    const nextRoundNum = state.roundNumber + 1;
    const nextIsSuddenDeath = nextRoundNum > BRANKAS_TOTAL_ROUNDS;

    return {
      newState: createRoundState(
        state.playerIds,
        nextRoundNum,
        nextIsSuddenDeath,
        state.bankedGold,
        state.peekAvailable
      ),
      events: [
        {
          type: "ROUND_STARTED",
          payload: {
            roundNumber: nextRoundNum,
            isSuddenDeath: nextIsSuddenDeath,
          },
        },
      ],
    };
  }

  getViewForPlayer(
    state: BrankasTerkutukState,
    playerId: string
  ): BrankasTerkutukView {
    const opponentId = getOpponentId(state.playerIds, playerId);

    return {
      phase: state.phase,
      roundNumber: state.roundNumber,
      totalRounds: BRANKAS_TOTAL_ROUNDS,
      isSuddenDeath: state.isSuddenDeath,
      stepNumber: state.stepNumber,
      bankedGold: state.bankedGold,
      bagGold: state.bagGold,
      playerStatus: state.playerStatus,
      floorGold: state.floorGold,
      floorArtifacts: state.floorArtifacts,
      revealedCards: state.revealedCards,
      activeTraps: state.activeTraps,
      deckRemaining: state.deck.length,
      myDecision: state.pendingChoices[playerId] ?? null,
      opponentDecisionLocked: state.pendingChoices[opponentId] !== null,
      peekAvailable: state.peekAvailable,
      myPeekedCard: state.peekedCardByPlayer[playerId] ?? null,
      peekedThisStepBy: state.peekedThisStepBy,
      recentLog: state.recentLog,
      readyForNextRound: state.readyForNextRound,
      lastRoundSummary: state.lastRoundSummary,
      winnerId: state.winnerId,
    };
  }
}

export const brankasTerkutukEngine = new BrankasTerkutukEngine();
