export type BrankasTrapType = "laser" | "gas" | "alarm" | "guard";

export interface BrankasTrapMeta {
  type: BrankasTrapType;
  label: string;
  shortLabel: string;
  accentHex: string;
}

export const BRANKAS_TRAPS: Record<BrankasTrapType, BrankasTrapMeta> = {
  laser: {
    type: "laser",
    label: "Laser Keamanan",
    shortLabel: "Laser",
    accentHex: "#ef4444",
  },
  gas: {
    type: "gas",
    label: "Gas Beracun",
    shortLabel: "Gas",
    accentHex: "#22c55e",
  },
  alarm: {
    type: "alarm",
    label: "Alarm Darurat",
    shortLabel: "Alarm",
    accentHex: "#f59e0b",
  },
  guard: {
    type: "guard",
    label: "Anjing Penjaga",
    shortLabel: "Penjaga",
    accentHex: "#a855f7",
  },
};

export const BRANKAS_TRAP_TYPES: readonly BrankasTrapType[] = [
  "laser",
  "gas",
  "alarm",
  "guard",
];

export type BrankasCard =
  | { id: string; kind: "GOLD"; value: number }
  | { id: string; kind: "ARTIFACT"; name: string; value: number }
  | { id: string; kind: "TRAP"; trapType: BrankasTrapType };

export const BRANKAS_TOTAL_ROUNDS = 3;

const GOLD_VALUES = [3, 4, 5, 5, 6, 7, 7, 8, 9, 11, 13] as const;

const ARTIFACT_TEMPLATES: readonly { name: string; value: number }[] = [
  { name: "Berlian Biru", value: 8 },
  { name: "Mahkota Emas", value: 10 },
];

export function createBrankasDeck(
  roundNumber: number,
  rng: () => number = Math.random
): BrankasCard[] {
  const cards: BrankasCard[] = [];

  GOLD_VALUES.forEach((value, idx) => {
    cards.push({ id: `r${roundNumber}-gold-${idx}`, kind: "GOLD", value });
  });

  ARTIFACT_TEMPLATES.forEach((art, idx) => {
    cards.push({
      id: `r${roundNumber}-art-${idx}`,
      kind: "ARTIFACT",
      name: art.name,
      value: art.value,
    });
  });

  // 2 copies of each trap type (8 traps total) — 1st copy is warning, 2nd copy triggers bust!
  for (const trapType of BRANKAS_TRAP_TYPES) {
    cards.push({ id: `r${roundNumber}-trap-${trapType}-1`, kind: "TRAP", trapType });
    cards.push({ id: `r${roundNumber}-trap-${trapType}-2`, kind: "TRAP", trapType });
  }

  // Fisher-Yates shuffle
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = cards[i]!;
    cards[i] = cards[j]!;
    cards[j] = tmp;
  }

  return cards;
}

/* -------------------------------------------------------------------------- */
/*  ENGINE / VIEW / ACTION TYPES                                              */
/* -------------------------------------------------------------------------- */

export type BrankasPhase = "PLAYING" | "ROUND_END" | "MATCH_END";

export type BrankasDecision = "CONTINUE" | "FLEE";

export type BrankasPlayerStatus = "INSIDE" | "ESCAPED" | "TRAPPED";

export type BrankasAction =
  | { type: "CHOOSE"; decision: BrankasDecision }
  | { type: "PEEK_DECK" }
  | { type: "NEXT_ROUND" };

export interface BrankasStepLog {
  stepNumber: number;
  text: string;
  tone: "gold" | "artifact" | "warn" | "danger" | "escape";
}

export interface BrankasRoundSummary {
  roundNumber: number;
  isSuddenDeath: boolean;
  endedBy: "TRAPPED" | "ALL_ESCAPED" | "DECK_EMPTY";
  triggeredTrapType: BrankasTrapType | null;
  goldEarnedThisRound: Record<string, number>;
  playerStatus: Record<string, BrankasPlayerStatus>;
  artifactsLostOnCollision: number;
  nextIsSuddenDeath: boolean;
}

export interface BrankasTerkutukView {
  phase: BrankasPhase;
  roundNumber: number;
  totalRounds: number;
  isSuddenDeath: boolean;
  stepNumber: number;
  bankedGold: Record<string, number>;
  bagGold: Record<string, number>;
  playerStatus: Record<string, BrankasPlayerStatus>;
  floorGold: number;
  floorArtifacts: { id: string; name: string; value: number }[];
  revealedCards: BrankasCard[];
  activeTraps: BrankasTrapType[];
  deckRemaining: number;
  myDecision: BrankasDecision | null;
  opponentDecisionLocked: boolean;
  peekAvailable: Record<string, boolean>;
  /** Visible ONLY to the player who peeked for the current step */
  myPeekedCard: BrankasCard | null;
  /** Visible to both players when someone peeked on the current step (triggers bluffing!) */
  peekedThisStepBy: string[];
  recentLog: BrankasStepLog | null;
  readyForNextRound: Record<string, boolean>;
  lastRoundSummary: BrankasRoundSummary | null;
  winnerId: string | null;
}
