/**
 * A Model Context Protocol server for the story library, so that an AI
 * assistant can use the hybrid search and the knowledge graph as tools:
 *
 *   npm run mcp                          from the project directory
 *   node /path/to/mcp/launch.mjs         from anywhere, for an MCP client
 *
 * It speaks MCP over stdin and stdout.
 *
 * Read-only, and limited to the reviewed content: stories, scenes, skills,
 * words, themes and offline activities. It has no tool that reaches accounts,
 * child profiles or session events, on purpose.
 */
import "../scripts/load-env";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { closeDb, getDb } from "../src/db/client";
import { findStory, getContent } from "../src/lib/content";
import { LANGS } from "../src/lib/content/schema";
import { getEmbedder } from "../src/lib/embeddings";
import { nodeId, NODE_TYPES } from "../src/lib/graph/build";
import { activitiesForSkills, getNeighbours, getNodes } from "../src/server/graph";
import { hybridSearch } from "../src/server/search";

const lang = z.enum(LANGS).default("en").describe("Language of the returned labels and descriptions.");
const READ_ONLY = { readOnlyHint: true, openWorldHint: false } as const;

function text(value: unknown) {
  return { content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] };
}

function failure(message: string) {
  return { ...text(message), isError: true };
}

const server = new McpServer({ name: "storyturn-library", version: "0.1.0" });

server.registerTool(
  "search_library",
  {
    title: "Search the story library",
    description:
      "Hybrid search over stories, scenes, skills, words, themes and offline activities. Combines vector similarity " +
      "(works across English and German), full-text search and knowledge-graph expansion. Every hit has a `why` that " +
      "explains it. Use the returned `id` with get_node.",
    inputSchema: {
      query: z.string().min(1).max(200).describe("A question or a few words, in English or German."),
      lang,
      types: z.array(z.enum(NODE_TYPES)).optional().describe("Only return these kinds of nodes."),
      limit: z.number().int().min(1).max(30).default(8),
    },
    annotations: READ_ONLY,
  },
  async ({ query, lang, types, limit }) => {
    const result = await hybridSearch(getDb(), await getEmbedder(), { query, lang, types, limit });
    return text({
      query: result.query,
      semantic: result.semantic,
      hits: result.hits.map((hit) => ({
        id: hit.node.id,
        type: hit.node.type,
        label: hit.node.label,
        description: hit.node.description,
        score: Number(hit.score.toFixed(3)),
        via: hit.via,
        why: hit.why,
      })),
    });
  },
);

server.registerTool(
  "get_node",
  {
    title: "Look up a node and its connections",
    description:
      "Returns one node of the knowledge graph with everything it is directly connected to, each connection phrased as " +
      "a relation (for example: practises, is practised in, builds on). Ids look like `skill:turn-taking` or " +
      "`scene:moon-kite/forest-crossroads`.",
    inputSchema: { id: z.string().min(3).max(120), lang },
    annotations: READ_ONLY,
  },
  async ({ id, lang }) => {
    const db = getDb();
    const node = (await getNodes(db, [id], lang)).get(id);
    if (!node) return failure(`There is no node with the id "${id}". Use search_library to find ids.`);
    const neighbours = await getNeighbours(db, id, lang);
    return text({
      ...node,
      connections: neighbours.map((neighbour) => ({
        relation: neighbour.phrase,
        id: neighbour.node.id,
        type: neighbour.node.type,
        label: neighbour.node.label,
      })),
    });
  },
);

server.registerTool(
  "suggest_offline_activities",
  {
    title: "Suggest offline activities for skills",
    description:
      "Given skill ids (such as `turn-taking`, `kind-greetings`, `cooperation`), walks the knowledge graph to offline " +
      "activities that practise them, or that practise a skill building on them, and returns each with the path that " +
      "explains it. Use search_library with types [\"skill\"] to find skill ids.",
    inputSchema: {
      skills: z.array(z.string().min(1).max(60)).min(1).max(8).describe("Skill ids, with or without the `skill:` prefix."),
      lang,
      limit: z.number().int().min(1).max(8).default(3),
    },
    annotations: READ_ONLY,
  },
  async ({ skills, lang, limit }) => {
    const db = getDb();
    const ids = skills.map((skill) => (skill.startsWith("skill:") ? skill : nodeId("skill", skill)));
    const known = await getNodes(db, ids, lang);
    const unknown = ids.filter((id) => !known.has(id));
    if (unknown.length === ids.length) return failure(`None of these are skills in the library: ${unknown.join(", ")}.`);
    const suggestions = await activitiesForSkills(db, ids.filter((id) => known.has(id)).map((id) => ({ nodeId: id, score: 1 })), lang, limit);
    return text({ suggestions, unknownSkills: unknown });
  },
);

server.registerTool(
  "get_story_map",
  {
    title: "Show how a story branches",
    description:
      "Returns the scenes of a story in order, with the choices of each question and the scene each choice leads to. " +
      "Story ids come from search_library with types [\"story\"], without the `story:` prefix (for example `moon-kite`).",
    inputSchema: { storyId: z.string().min(1).max(60), lang },
    annotations: READ_ONLY,
  },
  async ({ storyId, lang }) => {
    const story = findStory(storyId.replace(/^story:/, ""), getContent());
    if (!story) return failure(`There is no story with the id "${storyId}".`);
    return text({
      id: story.id,
      title: story.title[lang],
      summary: story.summary[lang],
      minutes: story.estMinutes,
      start: story.start,
      scenes: story.scenes.map((scene) => ({
        key: scene.key,
        title: scene.title[lang],
        kind: scene.kind,
        skills: scene.skills,
        ...(scene.kind === "narration" ? { next: scene.next } : {}),
        ...(scene.kind === "question"
          ? {
              prompt: scene.prompt[lang],
              choices: scene.choices.map((choice) => ({ key: choice.key, label: choice.label[lang], leadsTo: choice.next })),
            }
          : {}),
      })),
    });
  },
);

async function main() {
  await server.connect(new StdioServerTransport());
  // stdout carries the protocol, so anything for a human goes to stderr.
  console.error("storyturn-library MCP server is running on stdio.");
}

const shutdown = () => void closeDb().finally(() => process.exit(0));
// The client closing its end of the pipe is the normal way to be told to stop.
process.stdin.on("end", shutdown);
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
