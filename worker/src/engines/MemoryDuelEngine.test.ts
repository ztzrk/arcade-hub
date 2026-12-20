import { describe, expect, it } from "vitest";
import {
  MEMORY_DUEL_CARD_COUNT,
  MEMORY_DUEL_MISMATCH_REVEAL_MS,
  MEMORY_DUEL_PAIRS,
  MEMORY_DUEL_TOTAL_POINTS,
  MEMORY_SYMBOLS,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import { MemoryDuelEngine, type MemoryDuelState } from "./MemoryDuelEngine.ts";

function makeDeterministicEngine(seed = 0.1): MemoryDuelEngine {
  return new MemoryDuelEngine(() => seed);
}

function makeControlledState(): MemoryDuelState {
  // Ordered pairs: [0,1]=crown(+2), [2,3]=fox(+1), [4,5]=octopus(+1), ...
  const cards = MEMORY_SYMBOLS.flatMap((s) => [
    { symbolId: s.id, matchedByPlayerId: null },
    { symbolId: s.id, matchedByPlayerId: null },
  ]);

  return {
    playerIds: ["p1", "p2"],
    phase: "PLAYING",
    currentTurnPlayerId: "p1",
    cards,
    firstFlippedIndex: null,
    mismatchIndices: null,
    revealUntilAt: null,
    scores: { p1: 0, p2: 0 },
    streaks: { p1: 0, p2: 0 },
    bestStreaks: { p1: 0, p2: 0 },
    matchedPairs: 0,
    turnCount: 0,
    lastTurn: null,
    winnerId: null,
  };
}

describe("MemoryDuelEngine", () => {
  it("initializes 24 shuffled cards (12 pairs) and never leaks hidden symbols in player view", () => {
    const engine = makeDeterministicEngine(0.2);
    const state = engine.initState(["p1", "p2"]);

    expect(state.cards).toHaveLength(MEMORY_DUEL_CARD_COUNT);
    expect(MEMORY_DUEL_TOTAL_POINTS).toBe(13);

    const counts = new Map<string, number>();
    for (const c of state.cards) {
      counts.set(c.symbolId, (counts.get(c.symbolId) ?? 0) + 1);
    }
    expect(counts.size).toBe(MEMORY_DUEL_PAIRS);
    for (const count of counts.values()) {
      expect(count).toBe(2);
    }

    const view = engine.getViewForPlayer(state, "p1");
    expect(view.cards.every((c) => c.status === "HIDDEN" && c.symbolId === null)).toBe(true);
  });

  it("awards +2 points for Golden Crown, +1 for regular pairs, and keeps turn on match", () => {
    const engine = makeDeterministicEngine();
    let state = makeControlledState();

    // Flip Golden Crown pair (0 & 1)
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 0 }, 1000).newState;
    const midView = engine.getViewForPlayer(state, "p2");
    expect(midView.cards[0]!.symbolId).toBe("crown");
    expect(midView.cards[1]!.symbolId).toBeNull();

    const goldenRes = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 1 }, 1200);
    state = goldenRes.newState;
    expect(state.scores["p1"]).toBe(2);
    expect(state.streaks["p1"]).toBe(1);
    expect(state.currentTurnPlayerId).toBe("p1");
    expect(state.lastTurn?.outcome).toBe("GOLDEN_MATCH");

    // Flip regular Fox pair (2 & 3) -> streak 2, score 3
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 2 }, 1500).newState;
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 3 }, 1700).newState;
    expect(state.scores["p1"]).toBe(3);
    expect(state.streaks["p1"]).toBe(2);
    expect(state.bestStreaks["p1"]).toBe(2);
    expect(state.currentTurnPlayerId).toBe("p1");
  });

  it("reveals mismatch briefly, switches turn, blocks early flips, and clears on timeout", () => {
    const engine = makeDeterministicEngine();
    let state = makeControlledState();

    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 0 }, 1000).newState;
    const mismatchRes = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 2 }, 1200);
    state = mismatchRes.newState;

    expect(state.currentTurnPlayerId).toBe("p2");
    expect(state.mismatchIndices).toEqual([0, 2]);
    expect(engine.getNextTimeoutAt(state)).toBe(1200 + MEMORY_DUEL_MISMATCH_REVEAL_MS);

    // Early flip before reveal timeout is rejected
    expect(() =>
      engine.handleAction(state, "p2", { type: "FLIP_CARD", index: 4 }, 1500)
    ).toThrow(EngineError);

    // Timeout clears mismatch back to hidden
    const cleared = engine.handleTimeout(state, 1200 + MEMORY_DUEL_MISMATCH_REVEAL_MS);
    expect(cleared).not.toBeNull();
    state = cleared!.newState;
    expect(state.mismatchIndices).toBeNull();
    expect(engine.getNextTimeoutAt(state)).toBeNull();

    // p2 can now flip normally
    const p2Flip = engine.handleAction(state, "p2", { type: "FLIP_CARD", index: 4 }, 3000);
    expect(p2Flip.newState.firstFlippedIndex).toBe(4);
  });

  it("finishes match after all 12 pairs are matched with a guaranteed odd-point winner", () => {
    const engine = makeDeterministicEngine();
    let state = makeControlledState();

    // p1 matches first 6 pairs (including Golden Crown = 7 pts)
    for (let pair = 0; pair < 6; pair++) {
      state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: pair * 2 }, 1000 + pair * 100).newState;
      state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: pair * 2 + 1 }, 1050 + pair * 100).newState;
    }
    expect(state.scores["p1"]).toBe(7);

    // p1 misses once -> turn passes to p2
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 12 }, 3000).newState;
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD", index: 14 }, 3100).newState;
    state = engine.handleTimeout(state, 5000)!.newState;

    // p2 matches remaining 6 pairs (6 pts) -> final score 7-6, p1 wins!
    let finalRes;
    for (let pair = 6; pair < 12; pair++) {
      state = engine.handleAction(state, "p2", { type: "FLIP_CARD", index: pair * 2 }, 6000 + pair * 100).newState;
      finalRes = engine.handleAction(state, "p2", { type: "FLIP_CARD", index: pair * 2 + 1 }, 6050 + pair * 100);
      state = finalRes.newState;
    }

    expect(state.phase).toBe("MATCH_END");
    expect(state.scores).toEqual({ p1: 7, p2: 6 });
    expect(state.winnerId).toBe("p1");
    expect(finalRes!.matchWinnerId).toBe("p1");
  });
});
