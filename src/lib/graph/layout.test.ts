import { describe, expect, it } from "vitest";
import { getContent } from "../content";
import { buildKnowledgeGraph } from "./build";
import { layoutGraph } from "./layout";

const graph = buildKnowledgeGraph(getContent());
const input = {
  nodes: graph.nodes,
  edges: graph.edges.map((edge) => ({ source: edge.sourceId, target: edge.targetId, weight: edge.weight })),
};

describe("layoutGraph", () => {
  it("places every node inside the drawing area", () => {
    const positions = layoutGraph(input, 900, 600);
    expect(positions.size).toBe(graph.nodes.length);
    for (const { x, y } of positions.values()) {
      expect(x).toBeGreaterThanOrEqual(40);
      expect(x).toBeLessThanOrEqual(860);
      expect(y).toBeGreaterThanOrEqual(40);
      expect(y).toBeLessThanOrEqual(560);
    }
  });

  it("gives the same picture every time", () => {
    expect([...layoutGraph(input, 900, 600)]).toEqual([...layoutGraph(input, 900, 600)]);
  });

  it("copes with an empty graph and with edges to unknown nodes", () => {
    expect(layoutGraph({ nodes: [], edges: [] }, 100, 100).size).toBe(0);
    const positions = layoutGraph({ nodes: [{ id: "a" }], edges: [{ source: "a", target: "missing", weight: 1 }] }, 100, 100);
    expect(positions.get("a")).toEqual({ x: 50, y: 50 });
  });
});
