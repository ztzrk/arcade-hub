import { describe, expect, it } from "vitest";
import type { TepokCard, TepokRank } from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import {
  TEPOK_SLAP_GRACE_MS,
  TepokNyamukEngine,
  type TepokNyamukState,
} from "./TepokNyamukEngine.ts";

function card(rank: TepokRank, suit: TepokCard["suit"] = "spades", suffix = ""): TepokCard {
  return { id: `${suit}-${rank}${suffix}`, suit, rank };
}

function makeControlledState(
  p1Cards: TepokCard[],
  p2Cards: TepokCard[],
  startingPlayerId = "p1"
): TepokNyamukState {
  return {
    playerIds: ["p1", "p2"],
    phase: "PLAYING",
    hands: { p1: [...p1Cards], p2: [...p2Cards] },
    pile: [],
    currentTurnPlayerId: startingPlayerId,
    currentCountRank: null,
    slapOpen: false,
    slapOpenedAt: null,
    slapGraceUntilAt: null,
    lastFlipPlayerId: null,
    flipNonce: 0,
    slapNonce: 0,
    lastSlap: null,
    winnerId: null,
  };
}

describe("TepokNyamukEngine", () => {
  it("deals 26 cards to each player and hides hand contents in player view", () => {
    const engine = new TepokNyamukEngine(() => 0.3);
    const state = engine.initState(["p1", "p2"]);

    expect(state.hands["p1"]).toHaveLength(26);
    expect(state.hands["p2"]).toHaveLength(26);
    expect(state.pile).toHaveLength(0);

    const view = engine.getViewForPlayer(state, "p1");
    expect(view.handCounts["p1"]).toBe(26);
    expect(view.handCounts["p2"]).toBe(26);
    expect(view.currentCountRank).toBeNull();
    expect(view.nextCountRank).toBe(1);
    expect(view.visiblePile).toEqual([]);
  });

  it("opens slap race when flipped card matches spoken count A..K and gives pile to slower player", () => {
    const engine = new TepokNyamukEngine();
    // Turn 1 (count A=1): p1 flips 5 (no match)
    // Turn 2 (count 2): p2 flips 2 (MATCH!)
    let state = makeControlledState(
      [card(5), card(9), card(10)],
      [card(2, "hearts"), card(8), card(11)]
    );

    state = engine.handleAction(state, "p1", { type: "FLIP_CARD" }, 1000).newState;
    expect(state.currentCountRank).toBe(1);
    expect(state.slapOpen).toBe(false);
    expect(state.currentTurnPlayerId).toBe("p2");

    state = engine.handleAction(state, "p2", { type: "FLIP_CARD" }, 1500).newState;
    expect(state.currentCountRank).toBe(2);
    expect(state.slapOpen).toBe(true);
    expect(state.pile).toHaveLength(2);

    // Flipping while slapOpen is blocked
    expect(() =>
      engine.handleAction(state, "p1", { type: "FLIP_CARD" }, 1600)
    ).toThrow(EngineError);

    // p1 slaps first -> p2 (slower) takes the 2-card pile, count resets to null
    const slapRes = engine.handleAction(state, "p1", { type: "SLAP" }, 1820);
    state = slapRes.newState;
    expect(state.slapOpen).toBe(false);
    expect(state.pile).toHaveLength(0);
    expect(state.currentCountRank).toBeNull();
    expect(state.hands["p1"]).toHaveLength(2);
    expect(state.hands["p2"]).toHaveLength(4);
    expect(state.lastSlap?.kind).toBe("VALID_SLAP");
    expect(state.lastSlap?.reactionMs).toBe(320);
    expect(state.currentTurnPlayerId).toBe("p2");

    // Late in-flight slap from p2 inside grace window is ignored without double penalty
    const lateRes = engine.handleAction(
      state,
      "p2",
      { type: "SLAP" },
      1820 + TEPOK_SLAP_GRACE_MS - 100
    );
    expect(lateRes.newState.hands["p2"]).toHaveLength(4);
    expect(lateRes.events).toHaveLength(0);
  });

  it("penalizes false slap by giving center pile (or 2 opponent cards when pile is empty)", () => {
    const engine = new TepokNyamukEngine();
    let state = makeControlledState(
      [card(7), card(8), card(9)],
      [card(3), card(4), card(5)]
    );

    // False slap on empty pile -> p1 takes 2 cards from p2
    const emptyFalse = engine.handleAction(state, "p1", { type: "SLAP" }, 1000);
    state = emptyFalse.newState;
    expect(state.hands["p1"]).toHaveLength(5);
    expect(state.hands["p2"]).toHaveLength(1);
    expect(state.lastSlap?.kind).toBe("FALSE_SLAP_EMPTY");
    expect(state.lastSlap?.cardsTaken).toBe(2);

    // Flip 1 non-matching card, wait past grace window, then false slap on non-empty pile
    state = engine.handleAction(state, "p1", { type: "FLIP_CARD" }, 2500).newState;
    expect(state.pile).toHaveLength(1);

    const pileFalse = engine.handleAction(state, "p2", { type: "SLAP" }, 3600);
    state = pileFalse.newState;
    expect(state.pile).toHaveLength(0);
    expect(state.hands["p2"]).toHaveLength(2);
    expect(state.lastSlap?.kind).toBe("FALSE_SLAP_PILE");
    expect(state.lastSlap?.cardsTaken).toBe(1);
  });

  it("wins immediately when flipping last non-matching card, or drags back if out-slapped on last matching card", () => {
    const engine = new TepokNyamukEngine();

    // Case A: Last card does NOT match count A(1) -> immediate win
    const nonMatchState = makeControlledState([card(9)], [card(3), card(4)]);
    const winRes = engine.handleAction(nonMatchState, "p1", { type: "FLIP_CARD" }, 1000);
    expect(winRes.newState.phase).toBe("MATCH_END");
    expect(winRes.newState.winnerId).toBe("p1");
    expect(winRes.matchWinnerId).toBe("p1");

    // Case B: Last card MATCHES count A(1) -> slap race! If p2 slaps first, p1 is dragged back
    let matchState = makeControlledState([card(1)], [card(3), card(4)]);
    matchState = engine.handleAction(matchState, "p1", { type: "FLIP_CARD" }, 1000).newState;
    expect(matchState.phase).toBe("PLAYING");
    expect(matchState.slapOpen).toBe(true);
    expect(matchState.hands["p1"]).toHaveLength(0);

    const draggedBack = engine.handleAction(matchState, "p2", { type: "SLAP" }, 1250);
    expect(draggedBack.newState.phase).toBe("PLAYING");
    expect(draggedBack.newState.hands["p1"]).toHaveLength(1);
    expect(draggedBack.newState.winnerId).toBeNull();

    // Case C: If p1 wins the slap on their last matching card -> p1 wins!
    let matchWinState = makeControlledState([card(1)], [card(3), card(4)]);
    matchWinState = engine.handleAction(matchWinState, "p1", { type: "FLIP_CARD" }, 1000).newState;
    const slapWin = engine.handleAction(matchWinState, "p1", { type: "SLAP" }, 1200);
    expect(slapWin.newState.phase).toBe("MATCH_END");
    expect(slapWin.newState.winnerId).toBe("p1");
    expect(slapWin.matchWinnerId).toBe("p1");
  });
});
