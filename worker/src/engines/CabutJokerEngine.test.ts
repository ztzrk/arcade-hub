import { describe, expect, it } from "vitest";
import {
  CABUT_JOKER_TOTAL_PAIRS,
  type CabutCard,
  type TepokRank,
  type TepokSuit,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import {
  CabutJokerEngine,
  discardInitialPairs,
  type CabutJokerState,
} from "./CabutJokerEngine.ts";

function std(rank: TepokRank, suit: TepokSuit = "spades"): CabutCard {
  return { kind: "STANDARD", id: `${suit}-${rank}`, suit, rank };
}

const JOKER: CabutCard = { kind: "JOKER", id: "joker" };

function makeControlledState(
  p1Hand: CabutCard[],
  p2Hand: CabutCard[],
  startingPlayerId = "p1"
): CabutJokerState {
  const nonJokerCount =
    p1Hand.filter((c) => c.kind === "STANDARD").length +
    p2Hand.filter((c) => c.kind === "STANDARD").length;
  return {
    playerIds: ["p1", "p2"],
    phase: "PLAYING",
    hands: { p1: [...p1Hand], p2: [...p2Hand] },
    currentTurnPlayerId: startingPlayerId,
    initialPairsDiscarded: { p1: 0, p2: 0 },
    totalPairsDiscarded: CABUT_JOKER_TOTAL_PAIRS - nonJokerCount / 2,
    drawNonce: 0,
    lastDraw: null,
    shuffleNonceByPlayer: { p1: 0, p2: 0 },
    winnerId: null,
    loserId: null,
  };
}

describe("CabutJokerEngine", () => {
  it("auto-discards initial pairs and deals balanced remaining hands plus exactly 1 Joker", () => {
    const engine = new CabutJokerEngine(() => 0.42);
    const state = engine.initState(["p1", "p2"]);

    const h1 = state.hands["p1"]!;
    const h2 = state.hands["p2"]!;
    const allRemaining = [...h1, ...h2];

    // Exactly 1 Joker across both hands
    expect(allRemaining.filter((c) => c.kind === "JOKER")).toHaveLength(1);
    // Difference in hand size is always 1 (holder of Joker has +1 card)
    expect(Math.abs(h1.length - h2.length)).toBe(1);
    // Total discarded pairs + remaining pairs = 26
    const remainingPairs = (allRemaining.length - 1) / 2;
    expect(state.totalPairsDiscarded + remainingPairs).toBe(CABUT_JOKER_TOTAL_PAIRS);

    // View never exposes opponent's cards
    const viewP1 = engine.getViewForPlayer(state, "p1");
    expect(viewP1.myHand).toHaveLength(h1.length);
    expect(viewP1.opponentCardCount).toBe(h2.length);
  });

  it("correctly discards multiple pairs of the same rank in discardInitialPairs", () => {
    const { remaining, pairsDiscarded } = discardInitialPairs([
      std(7, "spades"),
      std(7, "hearts"),
      std(7, "diamonds"),
      std(10, "clubs"),
      std(10, "spades"),
      JOKER,
    ]);

    expect(pairsDiscarded).toBe(2);
    expect(remaining).toHaveLength(2);
    expect(remaining.some((c) => c.kind === "JOKER")).toBe(true);
    expect(remaining.some((c) => c.kind === "STANDARD" && c.rank === 7)).toBe(true);
  });

  it("handles drawing a Joker vs drawing a matching pair and allows shuffling hand anytime", () => {
    const engine = new CabutJokerEngine(() => 0.0);
    let state = makeControlledState(
      [std(5, "spades"), std(9, "hearts")],
      [JOKER, std(5, "clubs"), std(9, "diamonds")],
      "p1"
    );

    // p2 can shuffle their hand even while it is p1's turn
    const shufRes = engine.handleAction(state, "p2", { type: "SHUFFLE_HAND" });
    state = shufRes.newState;
    expect(state.shuffleNonceByPlayer["p2"]).toBe(1);

    // Reset to deterministic order for draw test
    state = makeControlledState(
      [std(5, "spades"), std(9, "hearts")],
      [JOKER, std(5, "clubs"), std(9, "diamonds")],
      "p1"
    );

    // Out-of-turn draw rejected
    expect(() =>
      engine.handleAction(state, "p2", { type: "DRAW_CARD", targetIndex: 0 })
    ).toThrow(EngineError);

    // p1 draws index 0 (JOKER) from p2 -> p1 now holds 3 cards (including Joker), turn -> p2
    const jokerRes = engine.handleAction(state, "p1", {
      type: "DRAW_CARD",
      targetIndex: 0,
    });
    state = jokerRes.newState;
    expect(state.hands["p1"]).toHaveLength(3);
    expect(state.hands["p2"]).toHaveLength(2);
    expect(state.lastDraw?.outcome).toBe("JOKER");
    expect(state.currentTurnPlayerId).toBe("p2");

    // p2 draws index 1 (5 spades) from p1 -> matches p2's 5 clubs and discards pair!
    const pairRes = engine.handleAction(state, "p2", {
      type: "DRAW_CARD",
      targetIndex: 1,
    });
    state = pairRes.newState;
    expect(state.hands["p1"]).toHaveLength(2);
    expect(state.hands["p2"]).toHaveLength(1);
    expect(state.lastDraw?.outcome).toBe("PAIR");
    expect(state.lastDraw?.pairedCards).toHaveLength(2);
  });

  it("ends the match when a player empties their hand, leaving the loser with the Joker", () => {
    const engine = new CabutJokerEngine();
    // Final 50/50 showdown: p1 has [K], p2 has [K, JOKER]
    const state = makeControlledState(
      [std(13, "hearts")],
      [std(13, "spades"), JOKER],
      "p1"
    );

    // p1 picks index 0 (K spades) -> pairs K, p1 hits 0 cards and WINS!
    const winRes = engine.handleAction(state, "p1", {
      type: "DRAW_CARD",
      targetIndex: 0,
    });
    expect(winRes.newState.phase).toBe("MATCH_END");
    expect(winRes.newState.winnerId).toBe("p1");
    expect(winRes.newState.loserId).toBe("p2");
    expect(winRes.matchWinnerId).toBe("p1");
    expect(winRes.newState.hands["p2"]).toEqual([JOKER]);
  });

  it("awards win to opponent if current player draws opponent's last remaining card", () => {
    const engine = new CabutJokerEngine();
    // p1 holds [K, JOKER], p2 holds [K] -> p1 MUST draw p2's only card (K), emptying p2!
    const state = makeControlledState(
      [std(13, "hearts"), JOKER],
      [std(13, "spades")],
      "p1"
    );

    const res = engine.handleAction(state, "p1", {
      type: "DRAW_CARD",
      targetIndex: 0,
    });
    expect(res.newState.phase).toBe("MATCH_END");
    expect(res.newState.winnerId).toBe("p2");
    expect(res.newState.loserId).toBe("p1");
    expect(res.matchWinnerId).toBe("p2");
    expect(res.newState.hands["p1"]).toEqual([JOKER]);
  });
});
