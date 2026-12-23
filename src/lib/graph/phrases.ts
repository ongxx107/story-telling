import type { EdgeType, NodeType } from "./build";

/** How an edge reads in a sentence, along its direction and against it. */
export const EDGE_PHRASES: Record<EdgeType, [forward: string, backward: string]> = {
  HAS_SCENE: ["has the scene", "is a scene of"],
  LEADS_TO: ["leads to", "follows"],
  FEATURES: ["features", "appears in"],
  PRACTISES: ["practises", "is practised in"],
  TEACHES: ["introduces the word", "is introduced in"],
  ABOUT: ["is about", "is a theme of"],
  BUILDS_ON: ["builds on", "is a base for"],
  REINFORCED_BY: ["can be practised offline with", "is an offline way to practise"],
};

export function edgePhrase(edge: EdgeType, forward: boolean): string {
  return EDGE_PHRASES[edge]?.[forward ? 0 : 1] ?? "is linked to";
}

export const NODE_TYPE_LABELS: Record<NodeType, { one: string; many: string; color: string }> = {
  story: { one: "Story", many: "Stories", color: "#26233a" },
  scene: { one: "Scene", many: "Scenes", color: "#3f8fd0" },
  character: { one: "Character", many: "Characters", color: "#8f7dbd" },
  skill: { one: "Skill", many: "Skills", color: "#2f7362" },
  word: { one: "Word", many: "Words", color: "#c98a12" },
  theme: { one: "Theme", many: "Themes", color: "#c4553b" },
  activity: { one: "Offline activity", many: "Offline activities", color: "#cf5b93" },
};
