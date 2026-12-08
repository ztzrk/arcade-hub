import { describe, expect, it } from "vitest";
import type { BrankasCard } from "@arcade-hub/shared";
import { BrankasTerkutukEngine } from "./BrankasTerkutukEngine.ts";
import { EngineError } from "./IGameEngine.ts";

describe("BrankasTerkutukEngine", () => {
  it("handles solo escape sweeping floor gold + artifact, and solo continuation until trap bust", () => {
    const engine = new BrankasTerkutukEngine();
    const deck: BrankasCard[] = [
      { id: "c1", kind: "GOLD", value: 7 }, // p1 +3, p2 +3, floor +1
      { id: "c2", kind: "ARTIFACT", name: "Berlian Biru", value: 8 },
      { id: "c3", kind: "TRAP", trapType: "laser" }, // warning 1/2
      { id: "c4", kind: "GOLD", value: 9 }, // solo p2 gets +9
      { id: "c5", kind: "TRAP", trapType: "laser" }, // bust 2/2!
    ];

    let state = engine.initStateWithDeck(["p1", "p2"], deck);
    expect(state.bagGold).toEqual({ p1: 3, p2: 3 });
    expect(state.floorGold).toBe(1);

    // Step 1 -> both continue -> reveals Artifact (+8)
    state = engine.handleAction(state, "p1", {
      type: "CHOOSE",
      decision: "CONTINUE",
    }).newState;
    expect(engine.getViewForPlayer(state, "p2").opponentDecisionLocked).toBe(true);
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "CONTINUE",
    }).newState;
    expect(state.floorArtifacts).toHaveLength(1);

    // Step 2 -> p1 flees alone, p2 continues -> p1 sweeps floorGold (1) + artifact (8) + bag (3) = 12!
    // p2 continues and hits Trap laser 1/2 (still alive)
    state = engine.handleAction(state, "p1", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "CONTINUE",
    }).newState;

    expect(state.playerStatus["p1"]).toBe("ESCAPED");
    expect(state.bankedGold["p1"]).toBe(12);
    expect(state.floorGold).toBe(0);
    expect(state.floorArtifacts).toHaveLength(0);
    expect(state.activeTraps).toEqual(["laser"]);
    expect(state.phase).toBe("PLAYING");

    // Step 3 -> p2 is alone so choosing CONTINUE resolves immediately -> gets 100% of Gold 9
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "CONTINUE",
    }).newState;
    expect(state.bagGold["p2"]).toBe(12); // 3 + 9

    // Step 4 -> p2 gets greedy and continues -> hits 2nd laser -> BUST!
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "CONTINUE",
    }).newState;
    expect(state.phase).toBe("ROUND_END");
    expect(state.playerStatus["p2"]).toBe("TRAPPED");
    expect(state.bankedGold["p2"]).toBe(0);
    expect(state.lastRoundSummary?.endedBy).toBe("TRAPPED");
    expect(state.lastRoundSummary?.triggeredTrapType).toBe("laser");
  });

  it("destroys floor artifacts when both players flee simultaneously", () => {
    const engine = new BrankasTerkutukEngine();
    const deck: BrankasCard[] = [
      { id: "c1", kind: "ARTIFACT", name: "Mahkota Emas", value: 10 },
      { id: "c2", kind: "GOLD", value: 5 },
    ];

    let state = engine.initStateWithDeck(["p1", "p2"], deck);
    state = engine.handleAction(state, "p1", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;

    expect(state.phase).toBe("ROUND_END");
    expect(state.bankedGold).toEqual({ p1: 0, p2: 0 });
    expect(state.lastRoundSummary?.artifactsLostOnCollision).toBe(1);
    expect(state.lastRoundSummary?.endedBy).toBe("ALL_ESCAPED");
  });

  it("supports 1x private PEEK_DECK per match while notifying opponent without leaking the card", () => {
    const engine = new BrankasTerkutukEngine();
    const deck: BrankasCard[] = [
      { id: "c1", kind: "GOLD", value: 4 },
      { id: "c2", kind: "TRAP", trapType: "gas" },
      { id: "c3", kind: "GOLD", value: 6 },
    ];

    let state = engine.initStateWithDeck(["p1", "p2"], deck);

    const peekRes = engine.handleAction(state, "p1", { type: "PEEK_DECK" });
    state = peekRes.newState;
    expect(peekRes.events).toEqual([
      { type: "DECK_PEEKED", payload: { playerId: "p1" } },
    ]);

    const p1View = engine.getViewForPlayer(state, "p1");
    const p2View = engine.getViewForPlayer(state, "p2");

    expect(p1View.myPeekedCard).toEqual({ id: "c2", kind: "TRAP", trapType: "gas" });
    expect(p2View.myPeekedCard).toBeNull();
    expect(p2View.peekedThisStepBy).toEqual(["p1"]);
    expect(JSON.stringify(p2View)).not.toContain("gas");

    // Cannot peek a second time
    expect(() =>
      engine.handleAction(state, "p1", { type: "PEEK_DECK" })
    ).toThrow(EngineError);
  });

  it("triggers Sudden Death when tied after Round 3 and declares winner once lead is taken", () => {
    const engine = new BrankasTerkutukEngine();
    const tieDeck: BrankasCard[] = [
      { id: "c1", kind: "GOLD", value: 6 }, // p1 +3, p2 +3
    ];

    let state = engine.initStateWithDeck(["p1", "p2"], tieDeck);
    // Simulate Round 3 end with tied bankedGold (10 vs 10)
    state = {
      ...state,
      roundNumber: 3,
      bankedGold: { p1: 7, p2: 7 },
    };

    state = engine.handleAction(state, "p1", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;
    state = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;

    // Still tied 10-10 after Round 3 -> ROUND_END with nextIsSuddenDeath = true
    expect(state.phase).toBe("ROUND_END");
    expect(state.bankedGold).toEqual({ p1: 10, p2: 10 });
    expect(state.lastRoundSummary?.nextIsSuddenDeath).toBe(true);

    // Advance to Round 4 (Sudden Death)
    state = engine.handleAction(state, "p1", { type: "NEXT_ROUND" }).newState;
    state = engine.handleAction(state, "p2", { type: "NEXT_ROUND" }).newState;
    expect(state.phase).toBe("PLAYING");
    expect(state.roundNumber).toBe(4);
    expect(state.isSuddenDeath).toBe(true);

    // Give p1 a clear edge in Sudden Death and flee both -> MATCH_END!
    state = {
      ...state,
      bagGold: { p1: 5, p2: 0 },
      floorGold: 0,
      floorArtifacts: [],
    };
    state = engine.handleAction(state, "p1", {
      type: "CHOOSE",
      decision: "FLEE",
    }).newState;
    const endRes = engine.handleAction(state, "p2", {
      type: "CHOOSE",
      decision: "FLEE",
    });
    expect(endRes.newState.phase).toBe("MATCH_END");
    expect(endRes.newState.winnerId).toBe("p1");
    expect(endRes.matchWinnerId).toBe("p1");
  });
});
