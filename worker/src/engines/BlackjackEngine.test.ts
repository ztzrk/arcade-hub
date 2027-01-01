import { describe, expect, it } from "vitest";
import {
  BLACKJACK_STARTING_CHIPS,
  evaluateBlackjackHand,
  type TepokCard,
  type TepokRank,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import { BlackjackEngine, type BlackjackState } from "./BlackjackEngine.ts";

function card(rank: TepokRank, suit: TepokCard["suit"] = "spades"): TepokCard {
  return { id: `${suit}-${rank}`, suit, rank };
}

function makePlayingState(
  p1Hand: TepokCard[],
  p2Hand: TepokCard[],
  deck: TepokCard[],
  opts?: {
    roundNumber?: number;
    chips?: Record<string, number>;
    stake?: number;
  }
): BlackjackState {
  const stake = opts?.stake ?? 100;
  const chips = opts?.chips ?? { p1: 400, p2: 400 };
  const eval1 = evaluateBlackjackHand(p1Hand);
  const eval2 = evaluateBlackjackHand(p2Hand);

  return {
    playerIds: ["p1", "p2"],
    phase: "PLAYING",
    roundNumber: opts?.roundNumber ?? 1,
    chips: { ...chips },
    bets: { p1: stake, p2: stake },
    currentStake: stake,
    pot: stake * 2,
    deck: [...deck],
    hands: { p1: [...p1Hand], p2: [...p2Hand] },
    statuses: {
      p1: eval1.isBlackjack ? "BLACKJACK" : "ACTING",
      p2: eval2.isBlackjack ? "BLACKJACK" : "ACTING",
    },
    readyForNextRound: { p1: false, p2: false },
    lastRoundSummary: null,
    winnerId: null,
    matchEndReason: null,
  };
}

describe("BlackjackEngine", () => {
  it("evaluates Aces flexibly (11 or 1), Natural Blackjack, and Bust", () => {
    expect(evaluateBlackjackHand([card(1), card(13)])).toEqual({
      total: 21,
      isSoft: true,
      isBlackjack: true,
      isBust: false,
    });

    // A + 9 + 5 = 15 (Ace drops from 11 to 1)
    expect(evaluateBlackjackHand([card(1), card(9), card(5)])).toEqual({
      total: 15,
      isSoft: false,
      isBlackjack: false,
      isBust: false,
    });

    // 10 + 7 + 6 = 23 (Bust)
    expect(evaluateBlackjackHand([card(10), card(7), card(6)]).isBust).toBe(true);
  });

  it("matches simultaneous bets fairly, deals 2 cards each, and hides opponent hole card", () => {
    const engine = new BlackjackEngine(() => 0.25);
    let state = engine.initState(["p1", "p2"]);
    expect(state.chips).toEqual({
      p1: BLACKJACK_STARTING_CHIPS,
      p2: BLACKJACK_STARTING_CHIPS,
    });

    state = engine.handleAction(state, "p1", { type: "PLACE_BET", amount: 50 }).newState;
    expect(state.phase).toBe("BETTING");

    // p2 bets 150 -> avg 100 -> matched stake 100 each (pot 200)
    state = engine.handleAction(state, "p2", { type: "PLACE_BET", amount: 150 }).newState;
    expect(state.phase).toBe("PLAYING");
    expect(state.currentStake).toBe(100);
    expect(state.pot).toBe(200);
    expect(state.chips).toEqual({ p1: 400, p2: 400 });

    // Opponent hole card (index 0) is hidden during PLAYING
    const viewP1 = engine.getViewForPlayer(state, "p1");
    expect(viewP1.myHand).toHaveLength(2);
    expect(viewP1.opponentHand[0]).toBeNull();
    expect(viewP1.opponentHand[1]).not.toBeNull();
    expect(viewP1.opponentTotal).toBeNull();
  });

  it("allows simultaneous Hit/Stand, resolves showdown, and awards pot to higher total", () => {
    const engine = new BlackjackEngine();
    let state = makePlayingState(
      [card(10), card(8)], // 18
      [card(9), card(7)], // 16
      [card(5, "hearts"), card(2, "clubs")] // next draw: 5 -> p2 gets 21!
    );

    // p1 stands at 18
    state = engine.handleAction(state, "p1", { type: "STAND" }).newState;
    expect(state.phase).toBe("PLAYING");

    // p1 cannot hit after standing
    expect(() => engine.handleAction(state, "p1", { type: "HIT" })).toThrow(EngineError);

    // p2 hits and gets 5 -> total 21 (auto-stand) -> showdown triggers!
    const res = engine.handleAction(state, "p2", { type: "HIT" });
    state = res.newState;
    expect(state.phase).toBe("ROUND_END");
    expect(state.lastRoundSummary?.winnerId).toBe("p2");
    expect(state.lastRoundSummary?.outcome).toBe("WIN_HIGHER");
    expect(state.chips).toEqual({ p1: 400, p2: 600 });

    // Both players can see revealed opponent total on ROUND_END
    const viewP1 = engine.getViewForPlayer(state, "p1");
    expect(viewP1.opponentHand[0]).not.toBeNull();
    expect(viewP1.opponentTotal).toBe(21);
  });

  it("treats double bust as Push (refunding stakes) and ends match immediately on bankruptcy", () => {
    const engine = new BlackjackEngine();

    // Double bust -> Push
    let pushState = makePlayingState(
      [card(10), card(6)],
      [card(10), card(5)],
      [card(9, "hearts"), card(8, "clubs")]
    );
    pushState = engine.handleAction(pushState, "p1", { type: "HIT" }).newState; // 25 bust
    pushState = engine.handleAction(pushState, "p2", { type: "HIT" }).newState; // 23 bust
    expect(pushState.phase).toBe("ROUND_END");
    expect(pushState.lastRoundSummary?.outcome).toBe("PUSH_BOTH_BUST");
    expect(pushState.chips).toEqual({ p1: 500, p2: 500 });

    // All-In bankruptcy -> immediate MATCH_END
    let allInState = makePlayingState(
      [card(10), card(10)], // 20
      [card(10), card(9)], // 19
      [],
      { chips: { p1: 0, p2: 0 }, stake: 500 }
    );
    allInState = engine.handleAction(allInState, "p1", { type: "STAND" }).newState;
    const endRes = engine.handleAction(allInState, "p2", { type: "STAND" });
    expect(endRes.newState.phase).toBe("MATCH_END");
    expect(endRes.newState.winnerId).toBe("p1");
    expect(endRes.newState.matchEndReason).toBe("BANKRUPT");
    expect(endRes.matchWinnerId).toBe("p1");
  });

  it("triggers Sudden Death after round 7 if chips are tied, and ends when someone leads", () => {
    const engine = new BlackjackEngine();

    // Round 7 ends in Push with equal chips -> goes to ROUND_END (then Sudden Death Round 8)
    let tiedState = makePlayingState(
      [card(10), card(8)],
      [card(10), card(8)],
      [],
      { roundNumber: 7, chips: { p1: 400, p2: 400 }, stake: 100 }
    );
    tiedState = engine.handleAction(tiedState, "p1", { type: "STAND" }).newState;
    tiedState = engine.handleAction(tiedState, "p2", { type: "STAND" }).newState;
    expect(tiedState.phase).toBe("ROUND_END");
    expect(tiedState.winnerId).toBeNull();

    // Advance to Round 8 (Sudden Death)
    tiedState = engine.handleAction(tiedState, "p1", { type: "NEXT_ROUND" }).newState;
    tiedState = engine.handleAction(tiedState, "p2", { type: "NEXT_ROUND" }).newState;
    expect(tiedState.phase).toBe("BETTING");
    expect(tiedState.roundNumber).toBe(8);
    expect(engine.getViewForPlayer(tiedState, "p1").isSuddenDeath).toBe(true);
  });
});
