/** Graph walks and hybrid search against the seeded knowledge graph. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeDb, getDb, type Db } from "@/db/client";
import { getEmbedder, type Embedder } from "@/lib/embeddings";
import { activitiesForSkills, getNeighbours, spreadActivation } from "@/server/graph";
import { hybridSearch } from "@/server/search";

// The hashing embedder only knows spelling, so tests about meaning need the real model.
const realModel = process.env.EMBEDDINGS_PROVIDER !== "hash";

let db: Db;
let embedder: Embedder;

beforeAll(async () => {
  db = getDb();
  embedder = await getEmbedder();
});

afterAll(async () => {
  await closeDb();
});

describe("spreading activation", () => {
  it("returns nothing without seeds", async () => {
    expect(await spreadActivation(db, [])).toEqual([]);
  });

  it("follows only the allowed edges, in the allowed direction", async () => {
    const reached = await spreadActivation(db, [{ nodeId: "skill:listening", score: 1 }], {
      maxHops: 1,
      forward: ["REINFORCED_BY"],
      backward: [],
    });
    expect(reached.map((activation) => activation.nodeId).sort()).toEqual([
      "activity:sound-walk",
      "activity:talking-spoon",
      "skill:listening",
    ]);
    const seed = reached.find((activation) => activation.nodeId === "skill:listening");
    expect(seed).toMatchObject({ hops: 0, score: 1, steps: [] });
    const walk = reached.find((activation) => activation.nodeId === "activity:sound-walk");
    expect(walk).toMatchObject({
      hops: 1,
      seedId: "skill:listening",
      steps: [{ nodeId: "activity:sound-walk", edge: "REINFORCED_BY", forward: true }],
    });
  });

  it("fades with every hop and adds up the paths that reach the same node", async () => {
    const seeds = [{ nodeId: "skill:listening", score: 1 }];
    const direct = await spreadActivation(db, seeds, { maxHops: 1, decay: 0.5, forward: ["REINFORCED_BY"], backward: [] });
    const wider = await spreadActivation(db, seeds, { maxHops: 2, decay: 0.5, forward: ["REINFORCED_BY"], backward: ["BUILDS_ON"] });
    const score = (list: typeof direct, id: string) => list.find((activation) => activation.nodeId === id)?.score ?? 0;

    // One hop away is worth less than the seed.
    expect(score(direct, "activity:sound-walk")).toBeLessThan(1);
    // "Taking turns" builds on listening and is practised with the talking spoon too:
    // the spoon is now reached twice, the sound walk still once.
    expect(score(wider, "activity:talking-spoon")).toBeGreaterThan(score(direct, "activity:talking-spoon"));
    expect(score(wider, "activity:sound-walk")).toBeCloseTo(score(direct, "activity:sound-walk"));
    // The strongest path stays the short one.
    expect(wider.find((activation) => activation.nodeId === "activity:talking-spoon")?.hops).toBe(1);

    // Two hops: listening <- asking questions -> the question game.
    const game = wider.find((activation) => activation.nodeId === "activity:question-game");
    expect(game?.steps).toEqual([
      { nodeId: "skill:asking-questions", edge: "BUILDS_ON", forward: false },
      { nodeId: "activity:question-game", edge: "REINFORCED_BY", forward: true },
    ]);
    expect(game!.score).toBeLessThan(score(wider, "activity:sound-walk"));
  });

  it("never walks back to where it has been", async () => {
    const reached = await spreadActivation(db, [{ nodeId: "story:moon-kite", score: 1 }], { maxHops: 3 });
    const ids = reached.map((activation) => activation.nodeId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(reached.find((activation) => activation.nodeId === "story:moon-kite")).toMatchObject({ hops: 0, score: 1 });
    for (const activation of reached) {
      const path = [activation.seedId, ...activation.steps.map((step) => step.nodeId)];
      expect(new Set(path).size).toBe(path.length);
      expect(activation.steps).toHaveLength(activation.hops);
    }
  });
});

describe("graph queries", () => {
  it("lists the neighbours of a node from that node's point of view", async () => {
    const neighbours = await getNeighbours(db, "scene:moon-kite/disagreement", "en");
    expect(neighbours).toContainEqual(
      expect.objectContaining({ edge: "PRACTISES", forward: true, phrase: "practises", node: expect.objectContaining({ id: "skill:turn-taking" }) }),
    );
    expect(neighbours).toContainEqual(
      expect.objectContaining({ edge: "HAS_SCENE", forward: false, phrase: "is a scene of", node: expect.objectContaining({ id: "story:moon-kite" }) }),
    );
    expect(await getNeighbours(db, "skill:does-not-exist", "en")).toEqual([]);
  });

  it("suggests offline activities and says which path led to each", async () => {
    const suggestions = await activitiesForSkills(db, [{ nodeId: "skill:listening", score: 1 }], "en", 5);
    const ids = suggestions.map((suggestion) => suggestion.id);
    expect(ids.slice(0, 2).sort()).toEqual(["activity:sound-walk", "activity:talking-spoon"]);
    expect(ids).toContain("activity:question-game");
    expect(ids.every((id) => id.startsWith("activity:"))).toBe(true);
    expect(suggestions[0].why).toContain("“Listening");
    expect(suggestions[0].why).toContain("can be practised offline with");
    expect(suggestions.find((suggestion) => suggestion.id === "activity:question-game")?.why).toContain("is a base for");
    expect(suggestions.every((suggestion) => suggestion.minutes > 0)).toBe(true);

    const german = await activitiesForSkills(db, [{ nodeId: "skill:listening", score: 1 }], "de", 1);
    expect(german).toHaveLength(1);
    expect(german[0].title).not.toBe(suggestions.find((suggestion) => suggestion.id === german[0].id)?.title);
  });
});

describe("hybrid search", () => {
  it("finds a node by its words and says so", async () => {
    const result = await hybridSearch(db, embedder, { query: "kite", lang: "en" });
    const kite = result.hits.find((hit) => hit.node.id === "word:kite");
    expect(kite).toMatchObject({ via: "direct", matchedWords: true });
    expect(kite!.why).toContain("Contains your words");
  });

  it("ranks from 1 downwards and respects the limit", async () => {
    const result = await hybridSearch(db, embedder, { query: "talking spoon", lang: "en", limit: 4 });
    expect(result.hits.length).toBeGreaterThan(0);
    expect(result.hits.length).toBeLessThanOrEqual(4);
    expect(result.hits[0].node.id).toBe("activity:talking-spoon");
    expect(result.hits[0].score).toBe(1);
    const scores = result.hits.map((hit) => hit.score);
    expect([...scores].sort((a, b) => b - a)).toEqual(scores);
  });

  it("adds related nodes through the graph, with the path as the reason", async () => {
    const expanded = await hybridSearch(db, embedder, { query: "talking spoon", lang: "en", limit: 30 });
    const related = expanded.hits.filter((hit) => hit.via === "graph");
    expect(related.length).toBeGreaterThan(0);
    for (const hit of related) {
      expect(hit.why.startsWith("Related: “")).toBe(true);
      expect(hit.similarity).toBeNull();
      expect(hit.score).toBeLessThanOrEqual(0.5);
    }

    const plain = await hybridSearch(db, embedder, { query: "talking spoon", lang: "en", limit: 30, expand: false });
    expect(plain.hits.every((hit) => hit.via === "direct")).toBe(true);
    expect(plain.hits.length).toBeLessThan(expanded.hits.length);
  });

  it("filters by node type and answers in the requested language", async () => {
    const result = await hybridSearch(db, embedder, { query: "talking spoon", lang: "de", types: ["activity"] });
    expect(result.hits.length).toBeGreaterThan(0);
    expect(result.hits.every((hit) => hit.node.type === "activity")).toBe(true);
    const english = await hybridSearch(db, embedder, { query: "talking spoon", lang: "en", types: ["activity"] });
    expect(result.hits[0].node.id).toBe(english.hits[0].node.id);
    expect(result.hits[0].node.label).not.toBe(english.hits[0].node.label);
  });

  it("returns nothing for an empty query and trims a long one", async () => {
    expect((await hybridSearch(db, embedder, { query: "   ", lang: "en" })).hits).toEqual([]);
    const long = await hybridSearch(db, embedder, { query: "kite ".repeat(200), lang: "en" });
    expect(long.query.length).toBeLessThanOrEqual(200);
  });

  it("falls back to words when the index was built with another model", async () => {
    const other: Embedder = {
      id: "some-other-model",
      embed: async () => {
        throw new Error("must not be called");
      },
    };
    const result = await hybridSearch(db, other, { query: "kite", lang: "en", expand: false });
    expect(result.semantic).toBe(false);
    expect(result.hits.map((hit) => hit.node.id)).toContain("word:kite");
    expect(result.hits.every((hit) => hit.similarity === null && hit.matchedWords)).toBe(true);
  });

  it.runIf(realModel)("finds English content for a German question, by meaning alone", async () => {
    const result = await hybridSearch(db, embedder, { query: "Streit zwischen Freunden lösen", lang: "en", expand: false });
    expect(result.semantic).toBe(true);
    const ids = result.hits.slice(0, 5).map((hit) => hit.node.id);
    expect(ids).toContain("skill:resolving-disagreements");
    const skill = result.hits.find((hit) => hit.node.id === "skill:resolving-disagreements");
    expect(skill!.similarity).toBeGreaterThan(0.3);
  });

  it.runIf(realModel)("finds a paraphrase that shares no words with the content", async () => {
    const result = await hybridSearch(db, embedder, { query: "what helps a timid kid greet people", lang: "en", expand: false, limit: 5 });
    const ids = result.hits.map((hit) => hit.node.id);
    expect(ids.some((id) => id === "activity:quiet-hello" || id === "skill:kind-greetings")).toBe(true);
  });
});
