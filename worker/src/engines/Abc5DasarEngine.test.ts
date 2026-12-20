import { describe, expect, it } from "vitest";
import {
  ABC_BASE_TURN_MS,
  ABC_DICTIONARY,
  ABC_MAX_LIVES,
  ABC_PROMPTS,
  ABC_PROMPT_BY_ID,
  getAbcTurnDurationMs,
  getDisplayWordForPrompt,
  getValidEntriesForPrompt,
  matchAbcAnswer,
  matchesPromptRule,
  normalizeAbcWord,
} from "@arcade-hub/shared";
import { Abc5DasarEngine, type Abc5DasarState } from "./Abc5DasarEngine.ts";
import { EngineError } from "./IGameEngine.ts";

describe("ABC 5 Dasar dictionary & multi-rule matching", () => {
  it("ensures every curated prompt (starts_with, ends_with, contains, two_words) has at least 8 valid answers", () => {
    expect(ABC_PROMPTS.length).toBeGreaterThanOrEqual(140);
    const seenPromptIds = new Set<string>();
    for (const prompt of ABC_PROMPTS) {
      expect(seenPromptIds.has(prompt.id), `Duplicate prompt id "${prompt.id}"`).toBe(false);
      seenPromptIds.add(prompt.id);
    }

    const collisions: string[] = [];
    for (const [categoryId, entries] of Object.entries(ABC_DICTIONARY)) {
      const seenCanonical = new Set<string>();
      const seenAllKeys = new Map<string, string>();
      for (const entry of entries) {
        const key = normalizeAbcWord(entry.canonical);
        expect(seenCanonical.has(key), `Duplicate canonical "${entry.canonical}" in ${categoryId}`).toBe(false);
        seenCanonical.add(key);

        const localKeys = new Set<string>();
        const forms = [entry.canonical, ...(entry.aliases ?? [])];
        for (const form of forms) {
          const formKey = normalizeAbcWord(form);
          if (localKeys.has(formKey)) continue;
          localKeys.add(formKey);
          const prev = seenAllKeys.get(formKey);
          if (prev) {
            collisions.push(`${categoryId}: "${form}" (${prev} vs ${entry.canonical})`);
          } else {
            seenAllKeys.set(formKey, entry.canonical);
          }
        }
      }
    }
    expect(collisions, `Found key collisions:\n${collisions.join("\n")}`).toEqual([]);

    const sparsePrompts: string[] = [];
    for (const prompt of ABC_PROMPTS) {
      const valid = getValidEntriesForPrompt(prompt);
      if (valid.length < 8) {
        sparsePrompts.push(`${prompt.id} (${prompt.title}): ${valid.length}`);
      }
    }
    expect(sparsePrompts, `Sparse prompts:\n${sparsePrompts.join("\n")}`).toEqual([]);
  });

  it("deduplicates spelling variants as aliases and recognizes newly expanded everyday words", () => {
    const hewanP = ABC_PROMPT_BY_ID.get("hewan-starts-P")!;
    const p1 = matchAbcAnswer(hewanP, "Penguin");
    const p2 = matchAbcAnswer(hewanP, "Pinguin");
    expect(p1.ok && p2.ok && p1.canonicalKey === p2.canonicalKey).toBe(true);

    const bendaK = ABC_PROMPT_BY_ID.get("benda-starts-K")!;
    expect(matchAbcAnswer(bendaK, "Kaos")).toMatchObject({ ok: true, canonical: "Kaos" });
    expect(matchAbcAnswer(bendaK, "Kemeja")).toMatchObject({ ok: true, canonical: "Kemeja" });

    const makananA = ABC_PROMPT_BY_ID.get("makanan-starts-A")!;
    expect(matchAbcAnswer(makananA, "Air Putih")).toMatchObject({ ok: true, canonical: "Air Putih" });
    expect(matchAbcAnswer(makananA, "Ayam Geprek")).toMatchObject({ ok: true, canonical: "Ayam Geprek" });

    const profesiS = ABC_PROMPT_BY_ID.get("profesi-starts-S")!;
    expect(matchAbcAnswer(profesiS, "Software Engineer")).toMatchObject({ ok: true, canonical: "Software Engineer" });
  });

  it("uses 20s base turn duration and scales down smoothly during long rallies", () => {
    expect(ABC_BASE_TURN_MS).toBe(20_000);
    expect(getAbcTurnDurationMs(0)).toBe(20_000);
    const engine = new Abc5DasarEngine();
    const state = engine.initState(["p1", "p2"], 1_000_000);
    expect(state.turnDurationMs).toBe(20_000);
    expect(state.turnDeadlineAt).toBe(1_020_000);
  });

  it("supports starts_with, ends_with (-ia), contains (NG), two_words, aliases, and mild typos", () => {
    const negaraA = ABC_PROMPT_BY_ID.get("negara-starts-A")!;
    expect(matchAbcAnswer(negaraA, "Argentina")).toMatchObject({
      ok: true,
      canonical: "Argentina",
      typoCorrected: false,
    });
    expect(matchAbcAnswer(negaraA, "amerika")).toMatchObject({
      ok: true,
      canonical: "Amerika Serikat",
      typoCorrected: false,
    });
    expect(matchAbcAnswer(negaraA, "Argntina")).toMatchObject({
      ok: true,
      canonical: "Argentina",
      typoCorrected: true,
    });
    expect(matchAbcAnswer(negaraA, "Brasil")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });

    // ends_with "-ia"
    const negaraIa = ABC_PROMPT_BY_ID.get("negara-ends-IA")!;
    expect(matchAbcAnswer(negaraIa, "Indonesia")).toMatchObject({
      ok: true,
      canonical: "Indonesia",
    });
    expect(matchAbcAnswer(negaraIa, "Malaysia")).toMatchObject({
      ok: true,
      canonical: "Malaysia",
    });
    expect(matchAbcAnswer(negaraIa, "Jepang")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });

    // contains "NG"
    const kotaNg = ABC_PROMPT_BY_ID.get("kota-contains-NG")!;
    expect(matchAbcAnswer(kotaNg, "Bandung")).toMatchObject({
      ok: true,
      canonical: "Bandung",
    });
    expect(matchAbcAnswer(kotaNg, "Jakarta")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });

    // two_words & transposition / multi-char typo auto-correction
    const makanan2 = ABC_PROMPT_BY_ID.get("makanan-two-words")!;
    expect(matchAbcAnswer(makanan2, "Nasi Goreng")).toMatchObject({
      ok: true,
      canonical: "Nasi Goreng",
      typoCorrected: false,
    });
    expect(matchAbcAnswer(makanan2, "nasi groeng")).toMatchObject({
      ok: true,
      canonical: "Nasi Goreng",
      typoCorrected: true,
    });
    expect(matchAbcAnswer(makanan2, "nasi groeg")).toMatchObject({
      ok: true,
      canonical: "Nasi Goreng",
      typoCorrected: true,
    });
    expect(matchAbcAnswer(makanan2, "nasigoreng")).toMatchObject({
      ok: true,
      canonical: "Nasi Goreng",
      typoCorrected: true,
    });
    expect(matchAbcAnswer(makanan2, "Bakso")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });

    // Transposition recovery on ends_with and 5-char words
    expect(matchAbcAnswer(negaraIa, "Indonesai")).toMatchObject({
      ok: true,
      canonical: "Indonesia",
      typoCorrected: true,
    });
    const makananB = ABC_PROMPT_BY_ID.get("makanan-starts-B")!;
    expect(matchAbcAnswer(makananB, "bkaso")).toMatchObject({
      ok: true,
      canonical: "Bakso",
      typoCorrected: true,
    });
  });

  it("displays the rule-matching alias form instead of a non-matching canonical word", () => {
    const buahD = ABC_PROMPT_BY_ID.get("buah_sayur-starts-D")!;
    expect(matchAbcAnswer(buahD, "Buah Naga")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });
    expect(matchAbcAnswer(buahD, "Dragon Fruit")).toMatchObject({
      ok: true,
      canonical: "Dragon Fruit",
      canonicalKey: "buah naga",
      typoCorrected: false,
    });
    expect(matchAbcAnswer(buahD, "dragon frui")).toMatchObject({
      ok: true,
      canonical: "Dragon Fruit",
      canonicalKey: "buah naga",
      typoCorrected: true,
    });

    const hewanB = ABC_PROMPT_BY_ID.get("hewan-starts-B")!;
    expect(matchAbcAnswer(hewanB, "Kelelawar")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });
    expect(matchAbcAnswer(hewanB, "Bat")).toMatchObject({
      ok: true,
      canonical: "Bat",
      canonicalKey: "kelelawar",
      typoCorrected: false,
    });

    const bendaL = ABC_PROMPT_BY_ID.get("benda-starts-L")!;
    expect(matchAbcAnswer(bendaL, "Tangga")).toEqual({
      ok: false,
      reason: "RULE_MISMATCH",
    });
    expect(matchAbcAnswer(bendaL, "Ladder")).toMatchObject({
      ok: true,
      canonical: "Ladder",
      canonicalKey: "tangga",
      typoCorrected: false,
    });
    expect(matchAbcAnswer(bendaL, "lader")).toMatchObject({
      ok: true,
      canonical: "Ladder",
      canonicalKey: "tangga",
      typoCorrected: true,
    });

    // Every valid entry across every prompt must resolve to a display word that obeys the prompt rule
    for (const prompt of ABC_PROMPTS) {
      for (const entry of getValidEntriesForPrompt(prompt)) {
        const display = getDisplayWordForPrompt(entry, prompt);
        expect(display, `${prompt.id}: missing display word for ${entry.canonical}`).not.toBeNull();
        expect(
          matchesPromptRule(normalizeAbcWord(display!), prompt),
          `${prompt.id}: "${display}" (from ${entry.canonical}) violates prompt rule`
        ).toBe(true);
      }
    }
  });
});

describe("Abc5DasarEngine", () => {
  function createFixedPromptState(
    promptId = "negara-ends-IA",
    now = 1_000_000
  ): {
    engine: Abc5DasarEngine;
    state: Abc5DasarState;
  } {
    const engine = new Abc5DasarEngine();
    const base = engine.initState(["p1", "p2"], now);
    const state: Abc5DasarState = {
      ...base,
      promptId,
      usedPromptIds: [promptId],
    };
    return { engine, state };
  }

  it("alternates turns on valid words and rejects duplicates (including aliases)", () => {
    const now = 1_000_000;
    const { engine, state: init } = createFixedPromptState("negara-starts-A", now);
    let state = init;

    // p2 cannot act on p1's turn
    expect(() =>
      engine.handleAction(
        state,
        "p2",
        { type: "SUBMIT_WORD", word: "Argentina" },
        now + 1000
      )
    ).toThrow(EngineError);

    // p1 plays "Amerika" -> canonical "Amerika Serikat", switches turn to p2
    const r1 = engine.handleAction(
      state,
      "p1",
      { type: "SUBMIT_WORD", word: "Amerika" },
      now + 1000
    );
    state = r1.newState;
    expect(state.activePlayerId).toBe("p2");
    expect(state.usedWords).toHaveLength(1);
    expect(state.usedWords[0]?.word).toBe("Amerika Serikat");

    // p2 tries "Amerika Serikat" -> rejected as duplicate!
    expect(() =>
      engine.handleAction(
        state,
        "p2",
        { type: "SUBMIT_WORD", word: "Amerika Serikat" },
        now + 2000
      )
    ).toThrow(EngineError);

    // p2 plays "Australia" -> accepted, switches back to p1
    const r2 = engine.handleAction(
      state,
      "p2",
      { type: "SUBMIT_WORD", word: "Australia" },
      now + 2500
    );
    state = r2.newState;
    expect(state.activePlayerId).toBe("p1");
    expect(state.usedWords).toHaveLength(2);
    expect(state.longestRally).toBe(2);
  });

  it("deducts a life on timeout, provides unused sample words, and ends match at 0 lives", () => {
    let now = 2_000_000;
    const { engine, state: init } = createFixedPromptState("negara-ends-IA", now);
    let state = init;

    const deadline = engine.getNextTimeoutAt(state)!;
    expect(deadline).toBeGreaterThan(now);

    const t1 = engine.handleTimeout(state, deadline + 50);
    expect(t1).not.toBeNull();
    state = t1!.newState;
    expect(state.phase).toBe("ROUND_END");
    expect(state.lives["p1"]).toBe(ABC_MAX_LIVES - 1);
    expect(state.lives["p2"]).toBe(ABC_MAX_LIVES);
    expect(state.lastRoundSummary?.reason).toBe("TIMEOUT");
    expect(state.lastRoundSummary?.promptTitle).toBe('Negara berakhiran "-ia"');
    expect(state.lastRoundSummary?.sampleUnusedWords.length).toBeGreaterThan(0);

    // Both ready -> Round 2 (loser p1 starts)
    now += 20_000;
    state = engine.handleAction(state, "p1", { type: "NEXT_ROUND" }, now).newState;
    expect(state.phase).toBe("ROUND_END");
    state = engine.handleAction(state, "p2", { type: "NEXT_ROUND" }, now).newState;
    expect(state.phase).toBe("PLAYING");
    expect(state.roundNumber).toBe(2);
    expect(state.activePlayerId).toBe("p1");

    // Round 2: p1 surrenders -> 1 life left
    state = engine.handleAction(state, "p1", { type: "SURRENDER_ROUND" }, now + 1000).newState;
    expect(state.phase).toBe("ROUND_END");
    expect(state.lives["p1"]).toBe(1);

    // Round 3: both ready, then p1 surrenders -> 0 lives -> MATCH_END, p2 wins!
    now += 10_000;
    state = engine.handleAction(state, "p1", { type: "NEXT_ROUND" }, now).newState;
    state = engine.handleAction(state, "p2", { type: "NEXT_ROUND" }, now).newState;
    const finalRes = engine.handleAction(
      state,
      "p1",
      { type: "SURRENDER_ROUND" },
      now + 1000
    );
    state = finalRes.newState;
    expect(state.phase).toBe("MATCH_END");
    expect(state.lives["p1"]).toBe(0);
    expect(state.winnerId).toBe("p2");
    expect(finalRes.matchWinnerId).toBe("p2");
  });

  it("never shows non-matching canonical words in sampleUnusedWords across prompts", () => {
    const engine = new Abc5DasarEngine();
    for (const prompt of ABC_PROMPTS) {
      const now = 3_000_000;
      const base = engine.initState(["p1", "p2"], now);
      const state: Abc5DasarState = {
        ...base,
        promptId: prompt.id,
        usedPromptIds: [prompt.id],
      };
      const res = engine.handleAction(
        state,
        "p1",
        { type: "SURRENDER_ROUND" },
        now + 1000
      );
      const samples = res.newState.lastRoundSummary?.sampleUnusedWords ?? [];
      expect(samples.length).toBeGreaterThan(0);
      for (const word of samples) {
        expect(
          matchesPromptRule(normalizeAbcWord(word), prompt),
          `${prompt.id}: sampleUnusedWords included "${word}" which breaks ${prompt.title}`
        ).toBe(true);
      }
    }
  });
});
