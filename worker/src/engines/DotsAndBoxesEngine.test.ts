import { describe, expect, it } from "vitest";
import {
  DOTS_BOXES_GRID,
  DOTS_GRID_POINTS,
  DOTS_TOTAL_BOXES,
  DOTS_TOTAL_EDGES,
  getBoxesCompletedByEdge,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import { DotsAndBoxesEngine } from "./DotsAndBoxesEngine.ts";

function makeDeterministicEngine(rngValue = 0.1): DotsAndBoxesEngine {
  return new DotsAndBoxesEngine(() => rngValue);
}

describe("DotsAndBoxesEngine", () => {
  it("initializes an empty 5x5 boxes (6x6 dots) board with 25 total boxes and 60 edges", () => {
    const engine = makeDeterministicEngine(0.1);
    const state = engine.initState(["p1", "p2"]);

    expect(state.phase).toBe("PLAYING");
    expect(state.currentTurnPlayerId).toBe("p1");
    expect(state.hEdges).toHaveLength(DOTS_GRID_POINTS);
    expect(state.hEdges[0]).toHaveLength(DOTS_BOXES_GRID);
    expect(state.vEdges).toHaveLength(DOTS_BOXES_GRID);
    expect(state.vEdges[0]).toHaveLength(DOTS_GRID_POINTS);
    expect(state.boxes).toHaveLength(DOTS_BOXES_GRID);
    expect(state.boxes[0]).toHaveLength(DOTS_BOXES_GRID);
    expect(state.scores).toEqual({ p1: 0, p2: 0 });
    expect(DOTS_TOTAL_BOXES).toBe(25);
    expect(DOTS_TOTAL_EDGES).toBe(60);
  });

  it("switches turn when placing an edge does not complete a box and rejects invalid moves", () => {
    const engine = makeDeterministicEngine(0.1);
    let state = engine.initState(["p1", "p2"]);

    // Wrong player cannot move
    expect(() =>
      engine.handleAction(state, "p2", {
        type: "PLACE_EDGE",
        orientation: "H",
        row: 0,
        col: 0,
      })
    ).toThrowError(EngineError);

    // Out-of-bounds rejected
    expect(() =>
      engine.handleAction(state, "p1", {
        type: "PLACE_EDGE",
        orientation: "H",
        row: 0,
        col: 5,
      })
    ).toThrowError(EngineError);

    // Valid edge by p1 -> turn passes to p2
    const res1 = engine.handleAction(state, "p1", {
      type: "PLACE_EDGE",
      orientation: "H",
      row: 0,
      col: 0,
    });
    state = res1.newState;
    expect(state.hEdges[0]![0]).toBe("p1");
    expect(state.currentTurnPlayerId).toBe("p2");
    expect(state.placedEdges).toBe(1);
    expect(res1.events.map((e) => e.type)).toEqual(["EDGE_PLACED"]);

    // Duplicate edge rejected
    expect(() =>
      engine.handleAction(state, "p2", {
        type: "PLACE_EDGE",
        orientation: "H",
        row: 0,
        col: 0,
      })
    ).toThrowError(EngineError);
  });

  it("awards score, chain streak, and an extra turn when completing 1 box", () => {
    const engine = makeDeterministicEngine(0.1);
    let state = engine.initState(["p1", "p2"]);

    // Build 3 sides of box (0, 0) alternating p1 -> p2 -> p1
    state = engine.handleAction(state, "p1", {
      type: "PLACE_EDGE",
      orientation: "H",
      row: 0,
      col: 0,
    }).newState;
    state = engine.handleAction(state, "p2", {
      type: "PLACE_EDGE",
      orientation: "V",
      row: 0,
      col: 0,
    }).newState;
    state = engine.handleAction(state, "p1", {
      type: "PLACE_EDGE",
      orientation: "V",
      row: 0,
      col: 1,
    }).newState;

    // Preview helper sees box (0,0) ready to be completed by H(1,0)
    expect(getBoxesCompletedByEdge(state.hEdges, state.vEdges, "H", 1, 0)).toEqual([
      { row: 0, col: 0 },
    ]);

    // p2 completes box (0,0) and keeps the turn!
    const capture = engine.handleAction(state, "p2", {
      type: "PLACE_EDGE",
      orientation: "H",
      row: 1,
      col: 0,
    });
    state = capture.newState;
    expect(state.boxes[0]![0]).toBe("p2");
    expect(state.scores["p2"]).toBe(1);
    expect(state.chainStreaks["p2"]).toBe(1);
    expect(state.bestChains["p2"]).toBe(1);
    expect(state.currentTurnPlayerId).toBe("p2");
    expect(capture.events.map((e) => e.type)).toEqual([
      "EDGE_PLACED",
      "BOXES_CLAIMED",
    ]);

    // p2 places a non-scoring edge -> chain streak resets, turn passes to p1
    state = engine.handleAction(state, "p2", {
      type: "PLACE_EDGE",
      orientation: "H",
      row: 5,
      col: 4,
    }).newState;
    expect(state.chainStreaks["p2"]).toBe(0);
    expect(state.bestChains["p2"]).toBe(1);
    expect(state.currentTurnPlayerId).toBe("p1");
  });

  it("claims 2 boxes at once (Double!) with a single shared edge", () => {
    const engine = makeDeterministicEngine(0.1);
    let state = engine.initState(["p1", "p2"]);

    // Surround boxes (0,0) and (0,1) on all outer edges, leaving shared V(0,1) open.
    const setupEdges: Array<{ orientation: "H" | "V"; row: number; col: number }> = [
      { orientation: "H", row: 0, col: 0 },
      { orientation: "H", row: 1, col: 0 },
      { orientation: "V", row: 0, col: 0 },
      { orientation: "H", row: 0, col: 1 },
      { orientation: "H", row: 1, col: 1 },
      { orientation: "V", row: 0, col: 2 },
    ];
    for (const edge of setupEdges) {
      state = engine.handleAction(state, state.currentTurnPlayerId, {
        type: "PLACE_EDGE",
        ...edge,
      }).newState;
    }

    expect(state.currentTurnPlayerId).toBe("p1");
    expect(getBoxesCompletedByEdge(state.hEdges, state.vEdges, "V", 0, 1)).toEqual([
      { row: 0, col: 0 },
      { row: 0, col: 1 },
    ]);

    const doubleRes = engine.handleAction(state, "p1", {
      type: "PLACE_EDGE",
      orientation: "V",
      row: 0,
      col: 1,
    });
    state = doubleRes.newState;
    expect(state.boxes[0]![0]).toBe("p1");
    expect(state.boxes[0]![1]).toBe("p1");
    expect(state.scores["p1"]).toBe(2);
    expect(state.chainStreaks["p1"]).toBe(2);
    expect(state.bestChains["p1"]).toBe(2);
    expect(state.currentTurnPlayerId).toBe("p1");
    expect(state.lastMove?.completedBoxes).toHaveLength(2);
  });

  it("finishes cleanly when all 60 edges are placed and declares the unique winner", () => {
    const engine = makeDeterministicEngine(0.1);
    let state = engine.initState(["p1", "p2"]);
    let lastResult = null;

    // Place all horizontal edges first, then all vertical edges
    for (let r = 0; r < DOTS_GRID_POINTS; r++) {
      for (let c = 0; c < DOTS_BOXES_GRID; c++) {
        lastResult = engine.handleAction(state, state.currentTurnPlayerId, {
          type: "PLACE_EDGE",
          orientation: "H",
          row: r,
          col: c,
        });
        state = lastResult.newState;
      }
    }
    for (let r = 0; r < DOTS_BOXES_GRID; r++) {
      for (let c = 0; c < DOTS_GRID_POINTS; c++) {
        lastResult = engine.handleAction(state, state.currentTurnPlayerId, {
          type: "PLACE_EDGE",
          orientation: "V",
          row: r,
          col: c,
        });
        state = lastResult.newState;
      }
    }

    expect(state.phase).toBe("MATCH_END");
    expect(state.placedEdges).toBe(DOTS_TOTAL_EDGES);
    expect(state.claimedBoxes).toBe(DOTS_TOTAL_BOXES);
    expect((state.scores["p1"] ?? 0) + (state.scores["p2"] ?? 0)).toBe(
      DOTS_TOTAL_BOXES
    );
    expect(state.scores["p1"]).not.toBe(state.scores["p2"]);
    expect(state.winnerId).toBe(
      (state.scores["p1"] ?? 0) > (state.scores["p2"] ?? 0) ? "p1" : "p2"
    );
    expect(lastResult?.matchWinnerId).toBe(state.winnerId);
    expect(lastResult?.roundWinnerId).toBe(state.winnerId);
    expect(lastResult?.events.some((e) => e.type === "MATCH_WON")).toBe(true);
  });
});
