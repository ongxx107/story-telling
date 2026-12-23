/**
 * Derives the knowledge graph from authored content. Pure and deterministic:
 * the graph is a view of content/, never a second place to edit.
 *
 *   story -HAS_SCENE-> scene -LEADS_TO-> scene
 *   scene -FEATURES-> character
 *   scene -PRACTISES-> skill -BUILDS_ON-> skill
 *   scene -TEACHES-> word          skill -REINFORCED_BY-> activity
 *   scene -ABOUT-> theme
 */
import { LANGS, sceneId, type Content, type Lang, type Localized } from "../content/schema";

export const NODE_TYPES = ["story", "scene", "character", "skill", "word", "theme", "activity"] as const;
export type NodeType = (typeof NODE_TYPES)[number];

export const EDGE_TYPES = [
  "HAS_SCENE",
  "LEADS_TO",
  "FEATURES",
  "PRACTISES",
  "TEACHES",
  "ABOUT",
  "BUILDS_ON",
  "REINFORCED_BY",
] as const;
export type EdgeType = (typeof EDGE_TYPES)[number];

/**
 * How much relevance passes along an edge during search, in either direction.
 * A scene that practises a skill is strong evidence for that skill; the order
 * of scenes says little about what a scene is about.
 */
export const EDGE_WEIGHTS: Record<EdgeType, number> = {
  PRACTISES: 0.9,
  REINFORCED_BY: 0.9,
  TEACHES: 0.7,
  HAS_SCENE: 0.6,
  ABOUT: 0.6,
  BUILDS_ON: 0.5,
  FEATURES: 0.4,
  LEADS_TO: 0.2,
};

export type GraphNode = {
  id: string;
  type: NodeType;
  label: Localized;
  description: Localized;
  props: Record<string, unknown>;
};

export type GraphEdge = {
  sourceId: string;
  targetId: string;
  type: EdgeType;
  weight: number;
  props: Record<string, unknown>;
};

/** The text of a node in one language: what gets embedded and indexed for search. */
export type GraphDoc = { nodeId: string; lang: Lang; text: string };

export type KnowledgeGraph = { nodes: GraphNode[]; edges: GraphEdge[]; docs: GraphDoc[] };

export function nodeId(type: NodeType, id: string): string {
  return `${type}:${id}`;
}

function perLang(build: (lang: Lang) => string): Localized {
  return Object.fromEntries(LANGS.map((lang) => [lang, build(lang)])) as Localized;
}

export function buildKnowledgeGraph(content: Content): KnowledgeGraph {
  const nodes: GraphNode[] = [];
  const docs: GraphDoc[] = [];
  const edges = new Map<string, GraphEdge>();

  const addNode = (node: GraphNode, text: Localized) => {
    nodes.push(node);
    for (const lang of LANGS) docs.push({ nodeId: node.id, lang, text: text[lang] });
  };

  const addEdge = (sourceId: string, targetId: string, type: EdgeType, props: Record<string, unknown> = {}) => {
    const key = `${sourceId}|${type}|${targetId}`;
    if (!edges.has(key)) {
      edges.set(key, { sourceId, targetId, type, weight: EDGE_WEIGHTS[type], props });
    }
    return edges.get(key)!;
  };

  const { ontology } = content;

  for (const character of ontology.characters) {
    const label = perLang(() => character.name);
    addNode(
      { id: nodeId("character", character.id), type: "character", label, description: character.description, props: { species: character.species } },
      perLang((lang) => `${character.name}, ${character.species[lang]}. ${character.description[lang]}`),
    );
  }

  for (const skill of ontology.skills) {
    addNode(
      { id: nodeId("skill", skill.id), type: "skill", label: skill.label, description: skill.description, props: {} },
      perLang((lang) => `${skill.label[lang]}. ${skill.description[lang]}`),
    );
  }

  for (const word of ontology.words) {
    addNode(
      { id: nodeId("word", word.id), type: "word", label: word.term, description: word.definition, props: {} },
      perLang((lang) => `${word.term[lang]}: ${word.definition[lang]}`),
    );
  }

  for (const theme of ontology.themes) {
    addNode(
      { id: nodeId("theme", theme.id), type: "theme", label: theme.label, description: theme.description, props: {} },
      perLang((lang) => `${theme.label[lang]}. ${theme.description[lang]}`),
    );
  }

  for (const activity of ontology.activities) {
    addNode(
      { id: nodeId("activity", activity.id), type: "activity", label: activity.title, description: activity.description, props: { minutes: activity.minutes } },
      perLang((lang) => `${activity.title[lang]}. ${activity.description[lang]}`),
    );
  }

  for (const skill of ontology.skills) {
    for (const prerequisite of skill.buildsOn) {
      addEdge(nodeId("skill", skill.id), nodeId("skill", prerequisite), "BUILDS_ON");
    }
    for (const activity of skill.activities) {
      addEdge(nodeId("skill", skill.id), nodeId("activity", activity), "REINFORCED_BY");
    }
  }

  for (const story of content.stories) {
    const storyNode = nodeId("story", story.id);
    addNode(
      { id: storyNode, type: "story", label: story.title, description: story.summary, props: { ageBands: story.ageBands, estMinutes: story.estMinutes } },
      perLang((lang) => `${story.title[lang]}. ${story.summary[lang]}`),
    );

    for (const scene of story.scenes) {
      const sceneNode = nodeId("scene", sceneId(story.id, scene.key));
      const description = perLang((lang) =>
        scene.kind === "question" ? `${scene.narration[lang]} ${scene.prompt[lang]}` : scene.narration[lang],
      );
      addNode(
        { id: sceneNode, type: "scene", label: scene.title, description, props: { storyId: story.id, sceneKey: scene.key, kind: scene.kind } },
        perLang((lang) => {
          const options = scene.kind === "question" ? ` ${scene.choices.map((choice) => choice.label[lang]).join(". ")}.` : "";
          return `${scene.title[lang]}. ${description[lang]}${options}`;
        }),
      );

      addEdge(storyNode, sceneNode, "HAS_SCENE");
      for (const id of scene.art.characters) addEdge(sceneNode, nodeId("character", id), "FEATURES");
      for (const id of scene.vocabulary) addEdge(sceneNode, nodeId("word", id), "TEACHES");
      for (const id of scene.themes) addEdge(sceneNode, nodeId("theme", id), "ABOUT");

      const skills = new Set(scene.skills);
      if (scene.kind === "question") {
        for (const choice of scene.choices) if (choice.skill) skills.add(choice.skill);
      }
      for (const id of skills) addEdge(sceneNode, nodeId("skill", id), "PRACTISES");

      if (scene.kind === "narration") {
        addEdge(sceneNode, nodeId("scene", sceneId(story.id, scene.next)), "LEADS_TO");
      } else if (scene.kind === "question") {
        for (const choice of scene.choices) {
          const edge = addEdge(sceneNode, nodeId("scene", sceneId(story.id, choice.next)), "LEADS_TO", { via: [] });
          (edge.props.via as string[]).push(choice.key);
        }
      }
    }
  }

  return { nodes, edges: [...edges.values()], docs };
}
