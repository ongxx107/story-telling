/**
 * Positions for drawing the knowledge graph, computed with a force simulation
 * that is run to rest once. The result is plain numbers, so the picture can be
 * rendered on the server and needs no animation in the browser.
 */
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, type SimulationNodeDatum } from "d3-force";

export type LayoutInput = {
  nodes: { id: string }[];
  edges: { source: string; target: string; weight: number }[];
};

export type Positions = Map<string, { x: number; y: number }>;

export function layoutGraph(graph: LayoutInput, width: number, height: number, padding = 40): Positions {
  type Datum = SimulationNodeDatum & { id: string };
  const nodes: Datum[] = graph.nodes.map((node) => ({ id: node.id }));
  const known = new Set(nodes.map((node) => node.id));
  const links = graph.edges
    .filter((edge) => known.has(edge.source) && known.has(edge.target))
    .map((edge) => ({ source: edge.source, target: edge.target, weight: edge.weight }));

  // d3-force starts from a fixed spiral and uses its own seeded generator, so
  // the same graph always gets the same picture.
  forceSimulation(nodes)
    .force(
      "link",
      forceLink<Datum, (typeof links)[number]>(links)
        .id((node) => node.id)
        .distance((link) => 130 - 60 * link.weight)
        .strength((link) => 0.15 + 0.5 * link.weight),
    )
    .force("charge", forceManyBody().strength(-420))
    .force("collide", forceCollide(26))
    .force("center", forceCenter(0, 0))
    .stop()
    .tick(320);

  const xs = nodes.map((node) => node.x ?? 0);
  const ys = nodes.map((node) => node.y ?? 0);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  // Each axis is stretched on its own, so the picture fills a wide drawing area
  // instead of sitting in the middle of it as a circle.
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const scaleX = spanX > 0 ? (width - 2 * padding) / spanX : 0;
  const scaleY = spanY > 0 ? (height - 2 * padding) / spanY : 0;
  const offsetX = spanX > 0 ? padding : width / 2;
  const offsetY = spanY > 0 ? padding : height / 2;

  return new Map(
    nodes.map((node) => [
      node.id,
      {
        x: Math.round((offsetX + ((node.x ?? 0) - minX) * scaleX) * 10) / 10,
        y: Math.round((offsetY + ((node.y ?? 0) - minY) * scaleY) * 10) / 10,
      },
    ]),
  );
}
