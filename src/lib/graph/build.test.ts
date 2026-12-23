import { describe, expect, it } from "vitest";
import { tinyContent } from "../../../tests/fixtures/content";
import { getContent, loadContent } from "../content";
import { LANGS } from "../content/schema";
import { buildKnowledgeGraph, EDGE_WEIGHTS, nodeId } from "./build";

const tiny = buildKnowledgeGraph(loadContent(tinyContent()));
const edge = (type: string, source: string, target: string) =>
  tiny.edges.find((e) => e.type === type && e.sourceId === source && e.targetId === target);

describe("buildKnowledgeGraph", () => {
  it("creates one node per story, scene and ontology entry", () => {
    const ids = tiny.nodes.map((node) => node.id);
    expect(ids).toContain("story:tiny");
    expect(ids).toContain("scene:tiny/pick");
    expect(ids).toContain("skill:sharing");
    expect(ids).toContain("activity:walk");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("links scenes to what they practise and skills to their offline activities", () => {
    expect(edge("HAS_SCENE", "story:tiny", "scene:tiny/pick")).toBeDefined();
    expect(edge("PRACTISES", "scene:tiny/pick", "skill:sharing")).toMatchObject({ weight: EDGE_WEIGHTS.PRACTISES });
    expect(edge("BUILDS_ON", "skill:sharing", "skill:choosing")).toBeDefined();
    expect(edge("REINFORCED_BY", "skill:sharing", "activity:walk")).toBeDefined();
  });

  it("follows the branches of the story", () => {
    expect(edge("LEADS_TO", "scene:tiny/pick", "scene:tiny/apple-path")).toBeDefined();
    expect(edge("LEADS_TO", "scene:tiny/pick", "scene:tiny/pear-path")).toBeDefined();
  });

  it("writes a searchable text for every node in every language", () => {
    for (const node of tiny.nodes) {
      for (const lang of LANGS) {
        const doc = tiny.docs.find((d) => d.nodeId === node.id && d.lang === lang);
        expect(doc?.text.trim().length, `${node.id} ${lang}`).toBeGreaterThan(0);
      }
    }
    expect(tiny.docs).toHaveLength(tiny.nodes.length * LANGS.length);
  });

  it("has no dangling or duplicate edges for the shipped content", () => {
    const graph = buildKnowledgeGraph(getContent());
    const ids = new Set(graph.nodes.map((node) => node.id));
    const seen = new Set<string>();
    for (const e of graph.edges) {
      expect(ids.has(e.sourceId), `${e.type} from ${e.sourceId}`).toBe(true);
      expect(ids.has(e.targetId), `${e.type} to ${e.targetId}`).toBe(true);
      const key = `${e.sourceId}|${e.type}|${e.targetId}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
    }
    expect(ids.has(nodeId("story", "moon-kite"))).toBe(true);
  });
});
