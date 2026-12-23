"use client";

import { useMemo, useState } from "react";
import { NODE_TYPES, type EdgeType, type NodeType } from "@/lib/graph/build";
import { edgePhrase, NODE_TYPE_LABELS } from "@/lib/graph/phrases";

export type ExplorerNode = { id: string; type: NodeType; label: string; description: string; x: number; y: number };
export type ExplorerEdge = { source: string; target: string; type: EdgeType };

const WIDTH = 900;
const HEIGHT = 600;
const RADIUS: Record<NodeType, number> = { story: 15, scene: 9, character: 10, skill: 11, word: 6, theme: 9, activity: 8 };
/** Types whose names are always written out. The others show theirs when in focus. */
const ALWAYS_LABELLED = new Set<NodeType>(["story", "skill", "character"]);

export function GraphExplorer({
  nodes,
  edges,
  highlighted,
}: {
  nodes: ExplorerNode[];
  edges: ExplorerEdge[];
  /** Ids of search hits, drawn with a ring. */
  highlighted: string[];
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hidden, setHidden] = useState<ReadonlySet<NodeType>>(new Set());

  const byId = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);
  const hits = useMemo(() => new Set(highlighted), [highlighted]);
  const visible = (id: string) => {
    const node = byId.get(id);
    return node !== undefined && !hidden.has(node.type);
  };

  const focusId = hoveredId ?? selectedId;
  const neighbours = useMemo(() => {
    const ids = new Set<string>();
    if (!focusId) return ids;
    for (const edge of edges) {
      if (edge.source === focusId) ids.add(edge.target);
      if (edge.target === focusId) ids.add(edge.source);
    }
    return ids;
  }, [edges, focusId]);

  const selected = selectedId ? byId.get(selectedId) : undefined;
  const relations = selected
    ? edges
        .filter((edge) => edge.source === selected.id || edge.target === selected.id)
        .map((edge) => {
          const forward = edge.source === selected.id;
          return { other: byId.get(forward ? edge.target : edge.source), phrase: edgePhrase(edge.type, forward) };
        })
        .filter((relation) => relation.other !== undefined)
        .sort((a, b) => a.phrase.localeCompare(b.phrase) || a.other!.label.localeCompare(b.other!.label))
    : [];

  const toggle = (type: NodeType) =>
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(type)) next.delete(type);
      else next.add(type);
      return next;
    });

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div>
        <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Show or hide node types">
          {NODE_TYPES.map((type) => {
            const shown = !hidden.has(type);
            return (
              <button
                key={type}
                onClick={() => toggle(type)}
                aria-pressed={shown}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${shown ? "border-line bg-white" : "border-dashed border-line text-ink-soft line-through"}`}
              >
                <span className="h-3 w-3 rounded-full" style={{ background: NODE_TYPE_LABELS[type].color, opacity: shown ? 1 : 0.3 }} />
                {NODE_TYPE_LABELS[type].many}
              </button>
            );
          })}
        </div>

        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full rounded-3xl border border-line bg-white"
          role="group"
          aria-label="Knowledge graph of stories, scenes, skills, words, themes and offline activities"
        >
          <g>
            {edges.map((edge) => {
              const from = byId.get(edge.source);
              const to = byId.get(edge.target);
              if (!from || !to || !visible(edge.source) || !visible(edge.target)) return null;
              const inFocus = focusId !== null && (edge.source === focusId || edge.target === focusId);
              return (
                <line
                  key={`${edge.source}>${edge.type}>${edge.target}`}
                  x1={from.x}
                  y1={from.y}
                  x2={to.x}
                  y2={to.y}
                  stroke={inFocus ? "#26233a" : "#cfc6b4"}
                  strokeWidth={inFocus ? 1.8 : 1}
                  strokeDasharray={edge.type === "LEADS_TO" ? "4 3" : undefined}
                  opacity={focusId === null || inFocus ? 0.9 : 0.25}
                />
              );
            })}
          </g>
          <g>
            {nodes.map((node) => {
              if (hidden.has(node.type)) return null;
              const inFocus = node.id === focusId || neighbours.has(node.id);
              const dimmed = focusId !== null && !inFocus;
              const labelled = inFocus || hits.has(node.id) || (focusId === null && ALWAYS_LABELLED.has(node.type));
              const radius = RADIUS[node.type];
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x} ${node.y})`}
                  opacity={dimmed ? 0.3 : 1}
                  role="button"
                  tabIndex={0}
                  aria-label={`${NODE_TYPE_LABELS[node.type].one}: ${node.label}`}
                  aria-pressed={node.id === selectedId}
                  className="cursor-pointer outline-none"
                  onClick={() => setSelectedId(node.id === selectedId ? null : node.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedId(node.id === selectedId ? null : node.id);
                    }
                  }}
                  onMouseEnter={() => setHoveredId(node.id)}
                  onMouseLeave={() => setHoveredId(null)}
                  onFocus={() => setHoveredId(node.id)}
                  onBlur={() => setHoveredId(null)}
                >
                  {hits.has(node.id) ? <circle r={radius + 6} fill="none" stroke="#f6c453" strokeWidth="4" /> : null}
                  <circle
                    r={radius}
                    fill={NODE_TYPE_LABELS[node.type].color}
                    stroke={node.id === selectedId ? "#26233a" : "#ffffff"}
                    strokeWidth={node.id === selectedId ? 3 : 1.5}
                  />
                  {labelled ? (
                    <text
                      y={radius + 13}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight={inFocus ? 700 : 500}
                      fill="#26233a"
                      stroke="#ffffff"
                      strokeWidth="3"
                      paintOrder="stroke"
                    >
                      {node.label.length > 28 ? `${node.label.slice(0, 27)}…` : node.label}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>
        <p className="mt-2 text-xs text-ink-soft">
          Click a circle, or move to it with the Tab key, to see how it is connected. Dashed lines are the paths
          through a story. A yellow ring marks a search result.
        </p>
      </div>

      <aside className="rounded-3xl border border-line bg-card p-4 text-sm" aria-live="polite">
        {selected ? (
          <>
            <p className="text-xs font-bold uppercase tracking-wide" style={{ color: NODE_TYPE_LABELS[selected.type].color }}>
              {NODE_TYPE_LABELS[selected.type].one}
            </p>
            <h3 className="text-lg font-bold">{selected.label}</h3>
            <p className="mt-1 text-ink-soft">{selected.description}</p>
            <ul className="mt-3 space-y-1">
              {relations.map((relation) => (
                <li key={`${relation.phrase}/${relation.other!.id}`}>
                  <span className="text-ink-soft">{relation.phrase} </span>
                  <button className="font-semibold text-moss-dark underline" onClick={() => setSelectedId(relation.other!.id)}>
                    {relation.other!.label}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-ink-soft">
            {nodes.length} nodes and {edges.length} edges, stored in two PostgreSQL tables. Select a node to read what
            it is connected to.
          </p>
        )}
      </aside>
    </div>
  );
}
