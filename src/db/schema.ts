/**
 * One PostgreSQL database holds the relational data, the vectors (pgvector)
 * and the knowledge graph (node and edge tables traversed with recursive CTEs).
 *
 * Relative imports only: drizzle-kit loads this file without the `@/` alias.
 */
import { sql, type SQL } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
} from "drizzle-orm/pg-core";
import type { Localized } from "../lib/content/schema";
import { EMBEDDING_DIMENSIONS } from "../lib/embeddings/config";
import type { SessionState } from "../lib/engine/types";

const tsvector = customType<{ data: string }>({
  dataType() {
    return "tsvector";
  },
});

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

// --- Caregivers --------------------------------------------------------------

export const caregivers = pgTable("caregivers", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** Lower-cased. The only personal identifier the app asks a caregiver for. */
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: createdAt(),
});

export const authSessions = pgTable(
  "auth_sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** SHA-256 of the cookie token, so a database leak does not leak sessions. */
    tokenHash: text("token_hash").notNull().unique(),
    caregiverId: uuid("caregiver_id")
      .notNull()
      .references(() => caregivers.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("auth_sessions_caregiver_idx").on(t.caregiverId)],
);

export const childProfiles = pgTable(
  "child_profiles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    caregiverId: uuid("caregiver_id")
      .notNull()
      .references(() => caregivers.id, { onDelete: "cascade" }),
    /** A nickname, not a legal name. No birth date: an age band is enough. */
    nickname: text("nickname").notNull(),
    avatar: text("avatar").notNull().default("fox"),
    ageBand: text("age_band").notNull(),
    storyLanguage: text("story_language").notNull().default("en"),
    sessionMinutes: integer("session_minutes").notNull().default(10),
    dailyMinutes: integer("daily_minutes").notNull().default(20),
    narrationEnabled: boolean("narration_enabled").notNull().default(true),
    /** Off by default: the browser's speech service may process audio remotely. */
    voiceInputEnabled: boolean("voice_input_enabled").notNull().default(false),
    /** Off by default: lets a story remember a fictional choice between sessions. */
    continuityEnabled: boolean("continuity_enabled").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [index("child_profiles_caregiver_idx").on(t.caregiverId)],
);

// --- Story content -------------------------------------------------------------
//
// Stories are authored and reviewed as code in content/. The seed script indexes
// them here: one row per story, the example utterances with their vectors, and
// the knowledge graph.

export const stories = pgTable("stories", {
  id: text("id").primaryKey(),
  version: integer("version").notNull(),
  title: jsonb("title").$type<Localized>().notNull(),
  summary: jsonb("summary").$type<Localized>().notNull(),
  ageBands: text("age_bands").array().notNull(),
  estMinutes: integer("est_minutes").notNull(),
  /** Hash of the story as indexed, to notice when content/ and the index drift apart. */
  contentHash: text("content_hash").notNull(),
});

/**
 * The reviewed example utterances a spoken or typed answer is compared with.
 * `scope` is a scene id, or `global` for intents that apply everywhere.
 */
export const intentExamples = pgTable(
  "intent_examples",
  {
    id: serial("id").primaryKey(),
    scope: text("scope").notNull(),
    intentKey: text("intent_key").notNull(),
    lang: text("lang").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
  },
  // No vector index here on purpose: matching scans the few examples of one
  // scene exactly, so an approximate index would add nothing but missed rows.
  (t) => [index("intent_examples_scope_lang_idx").on(t.scope, t.lang)],
);

// --- Knowledge graph ---------------------------------------------------------

export const kgNodes = pgTable(
  "kg_nodes",
  {
    /** `<type>:<id>`, e.g. `skill:turn-taking` or `scene:moon-kite/forest-crossroads`. */
    id: text("id").primaryKey(),
    type: text("type").notNull(),
    label: jsonb("label").$type<Localized>().notNull(),
    description: jsonb("description").$type<Localized>().notNull(),
    props: jsonb("props").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [index("kg_nodes_type_idx").on(t.type)],
);

export const kgEdges = pgTable(
  "kg_edges",
  {
    id: serial("id").primaryKey(),
    sourceId: text("source_id")
      .notNull()
      .references(() => kgNodes.id, { onDelete: "cascade" }),
    targetId: text("target_id")
      .notNull()
      .references(() => kgNodes.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    /** 0..1, how strongly relevance should flow along this edge during search. */
    weight: real("weight").notNull().default(1),
    props: jsonb("props").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    uniqueIndex("kg_edges_unique_idx").on(t.sourceId, t.targetId, t.type),
    index("kg_edges_source_idx").on(t.sourceId),
    index("kg_edges_target_idx").on(t.targetId),
  ],
);

/** The searchable text of a node in one language, with its vector and its lexemes. */
export const kgDocs = pgTable(
  "kg_docs",
  {
    id: serial("id").primaryKey(),
    nodeId: text("node_id")
      .notNull()
      .references(() => kgNodes.id, { onDelete: "cascade" }),
    lang: text("lang").notNull(),
    text: text("text").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }).notNull(),
    tsv: tsvector("tsv").generatedAlwaysAs(
      (): SQL =>
        sql`CASE WHEN ${kgDocs.lang} = 'de' THEN to_tsvector('german', ${kgDocs.text}) ELSE to_tsvector('english', ${kgDocs.text}) END`,
    ),
  },
  (t) => [
    uniqueIndex("kg_docs_node_lang_idx").on(t.nodeId, t.lang),
    index("kg_docs_embedding_idx").using("hnsw", t.embedding.op("vector_cosine_ops")),
    index("kg_docs_tsv_idx").using("gin", t.tsv),
  ],
);

// --- Play sessions and the minimal event log ----------------------------------

export const playSessions = pgTable(
  "play_sessions",
  {
    /** Random and unrelated to any identifier of the child. */
    id: uuid("id").primaryKey().defaultRandom(),
    childId: uuid("child_id")
      .notNull()
      .references(() => childProfiles.id, { onDelete: "cascade" }),
    storyId: text("story_id")
      .notNull()
      .references(() => stories.id),
    storyVersion: integer("story_version").notNull(),
    lang: text("lang").notNull(),
    status: text("status").notNull().default("active"),
    state: jsonb("state").$type<SessionState>().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    lastActivityAt: timestamp("last_activity_at", { withTimezone: true }).notNull().defaultNow(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
  },
  (t) => [index("play_sessions_child_started_idx").on(t.childId, t.startedAt)],
);

export const sessionEvents = pgTable(
  "session_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => playSessions.id, { onDelete: "cascade" }),
    sceneKey: text("scene_key").notNull(),
    skillTag: text("skill_tag"),
    /** The category an answer was mapped to. There is no column for the answer itself. */
    responseCategory: text("response_category").notNull(),
    inputMode: text("input_mode").notNull(),
    matchedBy: text("matched_by").notNull(),
    rawAudioStored: boolean("raw_audio_stored").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [
    index("session_events_session_idx").on(t.sessionId),
    // The promise in the privacy notes, enforced by the database rather than by convention.
    check("session_events_no_raw_audio", sql`${t.rawAudioStored} = false`),
  ],
);

/** Opt-in narrative continuity: a fictional story choice remembered between sessions. */
export const storyMemories = pgTable(
  "story_memories",
  {
    childId: uuid("child_id")
      .notNull()
      .references(() => childProfiles.id, { onDelete: "cascade" }),
    storyId: text("story_id").notNull(),
    flag: text("flag").notNull(),
    value: text("value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.childId, t.storyId, t.flag] })],
);

/** Small key/value store, e.g. which embedding model the stored vectors came from. */
export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
});
