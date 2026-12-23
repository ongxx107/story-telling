/**
 * Starts the MCP server as a child process and talks to it with the official
 * client, the way an AI assistant would. It is started from another directory
 * on purpose: a client does not have to run it from the project.
 */
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const fromRoot = (path: string) => fileURLToPath(new URL(`../../${path}`, import.meta.url));

const client = new Client({ name: "storyturn-tests", version: "0.0.0" });

async function call(name: string, args: Record<string, unknown>) {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as { type: string; text: string }[];
  return { isError: result.isError === true, text: content[0].text };
}

beforeAll(async () => {
  const env = Object.fromEntries(Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined));
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [fromRoot("mcp/launch.mjs")],
      cwd: tmpdir(),
      env,
      stderr: "ignore",
    }),
  );
});

afterAll(async () => {
  await client.close();
});

describe("MCP server", () => {
  it("offers read-only tools about the library and nothing about accounts", async () => {
    const { tools } = await client.listTools();
    expect(tools.map((tool) => tool.name).sort()).toEqual(["get_node", "get_story_map", "search_library", "suggest_offline_activities"]);
    expect(tools.every((tool) => tool.annotations?.readOnlyHint === true && (tool.description ?? "").length > 40)).toBe(true);
  });

  it("searches, with a reason for every hit", async () => {
    // Filtered to words so the assertion holds for any embedder: ranking quality is tested elsewhere.
    const result = await call("search_library", { query: "kite", types: ["word"], limit: 30 });
    expect(result.isError).toBe(false);
    const { hits } = JSON.parse(result.text) as { hits: { id: string; type: string; label: string; why: string }[] };
    expect(hits.map((hit) => hit.id)).toContain("word:kite");
    expect(hits.every((hit) => hit.type === "word" && hit.why.length > 0)).toBe(true);

    const few = await call("search_library", { query: "kite", limit: 2 });
    expect((JSON.parse(few.text) as { hits: unknown[] }).hits).toHaveLength(2);
  });

  it("describes a node with its connections", async () => {
    const result = await call("get_node", { id: "skill:turn-taking" });
    const node = JSON.parse(result.text) as { label: string; connections: { relation: string; id: string }[] };
    expect(node.label).toBe("Taking turns in conversation");
    expect(node.connections).toContainEqual(expect.objectContaining({ relation: "is practised in", id: "scene:moon-kite/disagreement" }));
    expect((await call("get_node", { id: "skill:does-not-exist" })).isError).toBe(true);
  });

  it("suggests offline activities with the path that explains them", async () => {
    const result = await call("suggest_offline_activities", { skills: ["turn-taking", "not-a-skill"], lang: "de" });
    const { suggestions, unknownSkills } = JSON.parse(result.text) as {
      suggestions: { id: string; why: string; minutes: number }[];
      unknownSkills: string[];
    };
    expect(unknownSkills).toEqual(["skill:not-a-skill"]);
    expect(suggestions[0].id.startsWith("activity:")).toBe(true);
    expect(suggestions[0].why).toContain("can be practised offline with");
    expect((await call("suggest_offline_activities", { skills: ["nope"] })).isError).toBe(true);
  });

  it("maps the branches of a story", async () => {
    const result = await call("get_story_map", { storyId: "moon-kite" });
    const story = JSON.parse(result.text) as { start: string; scenes: { key: string; choices?: { leadsTo: string }[] }[] };
    expect(story.start).toBe("hello-tavi");
    const crossroads = story.scenes.find((scene) => scene.key === "forest-crossroads");
    expect(crossroads?.choices?.map((choice) => choice.leadsTo)).toEqual(["river-bank", "hill-top"]);
  });

  it("rejects arguments that do not fit the schema", async () => {
    const result = await client.callTool({ name: "search_library", arguments: { query: "" } }).then(
      (value) => value.isError === true,
      () => true,
    );
    expect(result).toBe(true);
  });
});
