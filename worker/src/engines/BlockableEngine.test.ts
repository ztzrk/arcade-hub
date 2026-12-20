import { describe, expect, it } from "vitest";
import {
  BLOCKABLE_SIZE,
  BLOCKABLE_WALL_LIMIT,
  getLegalPawnMoves,
  validateWallPlacement,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import { BlockableEngine, type BlockableState } from "./BlockableEngine.ts";

function makeDeterministicEngine(rngValue = 0.1): BlockableEngine {
  return new BlockableEngine(() => rngValue);
}

describe("BlockableEngine", () => {
  it("initializes 9x9 board with opposite center pawns and 10 walls each", () => {
    const engine = makeDeterministicEngine(0.1);
    const state = engine.initState(["p1", "p2"]);

    expect(state.phase).toBe("PLAYING");
    expect(state.currentTurnPlayerId).toBe("p1");
    expect(state.players["p1"]).toEqual({
      pos: { row: 8, col: 4 },
      goalRow: 0,
      wallsRemaining: BLOCKABLE_WALL_LIMIT,
    });
    expect(state.players["p2"]).toEqual({
      pos: { row: 0, col: 4 },
      goalRow: 8,
      wallsRemaining: BLOCKABLE_WALL_LIMIT,
    });
    expect(state.walls).toEqual([]);
  });

  it("allows legal orthogonal moves and blocks moving out of turn or through walls", () => {
    const engine = makeDeterministicEngine(0.1);
    let state = engine.initState(["p1", "p2"]);

    expect(() =>
      engine.handleAction(state, "p2", { type: "MOVE_PAWN", row: 1, col: 4 })
    ).toThrowError(EngineError);

    // p1 moves up
    state = engine.handleAction(state, "p1", {
      type: "MOVE_PAWN",
      row: 7,
      col: 4,
    }).newState;
    expect(state.players["p1"]!.pos).toEqual({ row: 7, col: 4 });
    expect(state.currentTurnPlayerId).toBe("p2");

    // p2 places horizontal wall directly in front of p1 at (row=6, col=4)
    state = engine.handleAction(state, "p2", {
      type: "PLACE_WALL",
      row: 6,
      col: 4,
      orientation: "H",
    }).newState;
    expect(state.players["p2"]!.wallsRemaining).toBe(9);
    expect(state.walls).toHaveLength(1);

    // p1 cannot step up to (6, 4) anymore
    expect(() =>
      engine.handleAction(state, "p1", { type: "MOVE_PAWN", row: 6, col: 4 })
    ).toThrowError(EngineError);

    // p1 can step sideways to (7, 3)
    state = engine.handleAction(state, "p1", {
      type: "MOVE_PAWN",
      row: 7,
      col: 3,
    }).newState;
    expect(state.players["p1"]!.pos).toEqual({ row: 7, col: 3 });
  });

  it("supports straight jump and diagonal side-step when jump is blocked", () => {
    const engine = makeDeterministicEngine(0.1);
    const base: BlockableState = {
      playerIds: ["p1", "p2"],
      phase: "PLAYING",
      currentTurnPlayerId: "p1",
      moveCount: 0,
      players: {
        p1: { pos: { row: 5, col: 4 }, goalRow: 0, wallsRemaining: 10 },
        p2: { pos: { row: 4, col: 4 }, goalRow: 8, wallsRemaining: 10 },
      },
      walls: [],
      lastMove: null,
      winnerId: null,
    };

    // Straight jump over p2 to (3, 4) is legal, diagonal (4, 3)/(4, 5) is NOT legal
    const straightMoves = getLegalPawnMoves(
      base.players["p1"]!.pos,
      base.players["p2"]!.pos,
      base.walls
    );
    expect(straightMoves).toContainEqual({ row: 3, col: 4 });
    expect(straightMoves).not.toContainEqual({ row: 4, col: 3 });
    expect(straightMoves).not.toContainEqual({ row: 4, col: 5 });

    // Place a horizontal wall behind p2 at (row=3, col=4) -> straight jump blocked, diagonals open
    const blockedJumpState: BlockableState = {
      ...base,
      walls: [{ row: 3, col: 4, orientation: "H", ownerId: "p2" }],
    };
    const diagMoves = getLegalPawnMoves(
      blockedJumpState.players["p1"]!.pos,
      blockedJumpState.players["p2"]!.pos,
      blockedJumpState.walls
    );
    expect(diagMoves).not.toContainEqual({ row: 3, col: 4 });
    expect(diagMoves).toContainEqual({ row: 4, col: 3 });
    expect(diagMoves).toContainEqual({ row: 4, col: 5 });

    const jumped = engine.handleAction(blockedJumpState, "p1", {
      type: "MOVE_PAWN",
      row: 4,
      col: 5,
    });
    expect(jumped.newState.players["p1"]!.pos).toEqual({ row: 4, col: 5 });
  });

  it("rejects overlapping walls, crossing walls, and walls that completely seal a player", () => {
    const engine = makeDeterministicEngine(0.1);
    const state: BlockableState = {
      playerIds: ["p1", "p2"],
      phase: "PLAYING",
      currentTurnPlayerId: "p1",
      moveCount: 0,
      players: {
        p1: { pos: { row: 8, col: 4 }, goalRow: 0, wallsRemaining: 10 },
        p2: { pos: { row: 0, col: 4 }, goalRow: 8, wallsRemaining: 10 },
      },
      walls: [
        { row: 1, col: 0, orientation: "H", ownerId: "p2" },
        { row: 1, col: 2, orientation: "H", ownerId: "p2" },
        { row: 1, col: 4, orientation: "H", ownerId: "p2" },
        { row: 1, col: 6, orientation: "H", ownerId: "p2" },
        // Only column 8 is still open across row 1->2!
        { row: 0, col: 7, orientation: "V", ownerId: "p2" },
      ],
      lastMove: null,
      winnerId: null,
    };

    // Crossing existing H at (1, 2) with V at (1, 2) fails
    const crossCheck = validateWallPlacement({
      row: 1,
      col: 2,
      orientation: "V",
      wallsRemaining: 10,
      existingWalls: state.walls,
      pawns: [
        { pos: state.players["p1"]!.pos, goalRow: 0 },
        { pos: state.players["p2"]!.pos, goalRow: 8 },
      ],
    });
    expect(crossCheck.valid).toBe(false);
    if (!crossCheck.valid) {
      expect(crossCheck.reason).toBe("OVERLAPS_WALL");
    }

    // Half-overlapping H at (1, 1) with existing H at (1, 0) & (1, 2) fails
    expect(() =>
      engine.handleAction(state, "p1", {
        type: "PLACE_WALL",
        row: 1,
        col: 1,
        orientation: "H",
      })
    ).toThrowError(EngineError);

    // Sealing the final gap for p2 at row=1, col=7 (H) blocks (1,8) and traps p2 at (0,4)!
    // Wait: V at (0,7) blocks cols 7-8 for rows 0 & 1, while H at (1,0..6) covers cols 0..7.
    // Wait: p2 at (0,4) can go to (1,7), then down to (2,7) is blocked by H(1,6), and right to (1,8) is blocked by V(0,7).
    // Let's seal the actual remaining exit: H at (1,7) overlaps H(1,6), so seal col 8 by V at (1,7) or check a box around p2!
    const boxedState: BlockableState = {
      ...state,
      walls: [
        { row: 0, col: 3, orientation: "V", ownerId: "p1" },
        { row: 0, col: 4, orientation: "V", ownerId: "p1" },
        { row: 1, col: 3, orientation: "H", ownerId: "p1" },
      ],
    };
    // p2 is at (0,4); left (0,3) blocked by V(0,3), right (0,5) blocked by V(0,4), down-left (1,3) blocked,
    // wait: p2 can step to (1,4), which is blocked from (2,4) by H(1,3), and blocked from (1,5) by V(0,4),
    // and blocked from (1,3) by V(0,3). So p2 is ALREADY boxed in with those 3 walls!
    // Check that adding the 3rd wall H(1,3) fails validation:
    const twoWalls = boxedState.walls.slice(0, 2);
    const sealCheck = validateWallPlacement({
      row: 1,
      col: 3,
      orientation: "H",
      wallsRemaining: 10,
      existingWalls: twoWalls,
      pawns: [
        { pos: boxedState.players["p1"]!.pos, goalRow: 0 },
        { pos: boxedState.players["p2"]!.pos, goalRow: 8 },
      ],
    });
    expect(sealCheck.valid).toBe(false);
    if (!sealCheck.valid) {
      expect(sealCheck.reason).toBe("BLOCKS_PATH");
    }
  });

  it("declares match winner immediately when a pawn reaches its goal row", () => {
    const engine = makeDeterministicEngine(0.1);
    const nearWin: BlockableState = {
      playerIds: ["p1", "p2"],
      phase: "PLAYING",
      currentTurnPlayerId: "p1",
      moveCount: 12,
      players: {
        p1: { pos: { row: 1, col: 2 }, goalRow: 0, wallsRemaining: 5 },
        p2: { pos: { row: 6, col: 6 }, goalRow: 8, wallsRemaining: 4 },
      },
      walls: [],
      lastMove: null,
      winnerId: null,
    };

    const result = engine.handleAction(nearWin, "p1", {
      type: "MOVE_PAWN",
      row: 0,
      col: 2,
    });

    expect(result.matchWinnerId).toBe("p1");
    expect(result.roundWinnerId).toBe("p1");
    expect(result.newState.phase).toBe("MATCH_END");
    expect(result.newState.winnerId).toBe("p1");
    expect(result.events.some((e) => e.type === "MATCH_WON")).toBe(true);
    expect(BLOCKABLE_SIZE).toBe(9);
  });
});
