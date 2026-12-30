import { describe, expect, it } from "vitest";
import {
  MASTERMIND_CODE_LENGTH,
  MASTERMIND_COLOR_IDS,
  MASTERMIND_MAX_TURNS,
  type MastermindColorId,
} from "@arcade-hub/shared";
import { EngineError } from "./IGameEngine.ts";
import {
  countExactMatches,
  MastermindEngine,
  type MastermindState,
} from "./MastermindEngine.ts";

function makeControlledState(
  secretCode: MastermindColorId[],
  startingPlayerId = "p1"
): MastermindState {
  return {
    playerIds: ["p1", "p2"],
    phase: "PLAYING",
    secretCode,
    startingPlayerId,
    currentTurnPlayerId: startingPlayerId,
    guesses: [],
    bestExactByPlayer: { p1: 0, p2: 0 },
    bestExactReachedTurn: {
      p1: Number.MAX_SAFE_INTEGER,
      p2: Number.MAX_SAFE_INTEGER,
    },
    winnerId: null,
    winReason: null,
  };
}

describe("MastermindEngine", () => {
  it("initializes a 5-color secret code allowing duplicates and never leaks it in player view", () => {
    const engine = new MastermindEngine(() => 0.0); // always index 0 ("red") and p1 starts
    const state = engine.initState(["p1", "p2"]);

    expect(state.secretCode).toHaveLength(MASTERMIND_CODE_LENGTH);
    expect(state.secretCode).toEqual(["red", "red", "red", "red", "red"]);
    expect(state.phase).toBe("PLAYING");
    expect(state.currentTurnPlayerId).toBe("p1");

    const viewP1 = engine.getViewForPlayer(state, "p1");
    const viewP2 = engine.getViewForPlayer(state, "p2");
    expect(viewP1.revealedCode).toBeNull();
    expect(viewP2.revealedCode).toBeNull();
  });

  it("counts only exact position + color matches (ignoring misplaced colors)", () => {
    const secret: MastermindColorId[] = ["red", "blue", "yellow", "green", "red"];

    // All colors exist in secret, but none are in the right position
    expect(
      countExactMatches(secret, ["blue", "yellow", "green", "red", "purple"])
    ).toBe(0);

    // 2 exact matches (index 0 red, index 4 red)
    expect(
      countExactMatches(secret, ["red", "red", "red", "red", "red"])
    ).toBe(2);

    // Exact match all 5
    expect(countExactMatches(secret, secret)).toBe(5);
  });

  it("alternates turns with shared history and rejects out-of-turn or duplicate guesses", () => {
    const engine = new MastermindEngine();
    let state = makeControlledState(["red", "blue", "yellow", "green", "purple"]);

    // p2 cannot guess on p1's turn
    expect(() =>
      engine.handleAction(state, "p2", {
        type: "SUBMIT_GUESS",
        guess: ["red", "red", "red", "red", "red"],
      })
    ).toThrow(EngineError);

    // p1 guesses -> 1 exact match (index 0 red)
    const r1 = engine.handleAction(state, "p1", {
      type: "SUBMIT_GUESS",
      guess: ["red", "red", "red", "red", "red"],
    });
    state = r1.newState;
    expect(state.currentTurnPlayerId).toBe("p2");
    expect(state.guesses).toHaveLength(1);
    expect(state.guesses[0]!.exactMatches).toBe(1);
    expect(state.bestExactByPlayer["p1"]).toBe(1);

    // Both players see the shared guess history
    expect(engine.getViewForPlayer(state, "p2").guesses).toHaveLength(1);

    // p2 cannot submit the exact same combination already tried
    expect(() =>
      engine.handleAction(state, "p2", {
        type: "SUBMIT_GUESS",
        guess: ["red", "red", "red", "red", "red"],
      })
    ).toThrow(EngineError);

    // Invalid guess length is rejected
    expect(() =>
      engine.handleAction(state, "p2", {
        type: "SUBMIT_GUESS",
        guess: ["red", "blue", "yellow"],
      })
    ).toThrow(EngineError);
  });

  it("ends the match immediately and reveals the secret code when a player gets 5/5 exact matches", () => {
    const engine = new MastermindEngine();
    const secret: MastermindColorId[] = ["orange", "purple", "orange", "blue", "green"];
    let state = makeControlledState(secret);

    state = engine.handleAction(state, "p1", {
      type: "SUBMIT_GUESS",
      guess: ["red", "red", "red", "red", "red"],
    }).newState;

    const winRes = engine.handleAction(state, "p2", {
      type: "SUBMIT_GUESS",
      guess: secret,
    });
    state = winRes.newState;

    expect(state.phase).toBe("MATCH_END");
    expect(state.winnerId).toBe("p2");
    expect(state.winReason).toBe("CRACKED");
    expect(winRes.matchWinnerId).toBe("p2");

    const view = engine.getViewForPlayer(state, "p1");
    expect(view.revealedCode).toEqual(secret);
  });

  it("resolves a deterministic winner by highest exact match when max turns is reached", () => {
    const engine = new MastermindEngine();
    const secret: MastermindColorId[] = ["orange", "orange", "orange", "orange", "orange"];
    let state = makeControlledState(secret, "p1");

    // Generate 30 unique non-winning guesses; give p2 one guess with 4 exact matches
    const nonOrange = MASTERMIND_COLOR_IDS.filter((c) => c !== "orange");
    for (let turn = 0; turn < MASTERMIND_MAX_TURNS; turn++) {
      const playerId = state.currentTurnPlayerId;
      let guess: MastermindColorId[];
      if (turn === 1) {
        // p2 gets 4/5 exact matches
        guess = ["orange", "orange", "orange", "orange", "red"];
      } else {
        // Unique 0-match combinations using base-5 encoding over nonOrange
        let n = turn;
        guess = [];
        for (let slot = 0; slot < MASTERMIND_CODE_LENGTH; slot++) {
          guess.push(nonOrange[n % nonOrange.length]!);
          n = Math.floor(n / nonOrange.length);
        }
      }

      const res = engine.handleAction(state, playerId, {
        type: "SUBMIT_GUESS",
        guess,
      });
      state = res.newState;
      if (turn === MASTERMIND_MAX_TURNS - 1) {
        expect(state.phase).toBe("MATCH_END");
        expect(state.winReason).toBe("MAX_TURNS_BEST_MATCH");
        expect(state.winnerId).toBe("p2");
        expect(res.matchWinnerId).toBe("p2");
      }
    }
  });
});
