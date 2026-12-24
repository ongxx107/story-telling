# Architecture

How the code is laid out, how a request moves through it, and why the main decisions were made the way they were.

## Overview

```mermaid
flowchart LR
    subgraph Browser
        P["Story player"]
        C["Caregiver area"]
        LIB["Library and graph explorer"]
    end
    subgraph Next["Next.js server (Node.js)"]
        UI["Pages, Server Actions, API routes"]
        SVC["Services<br/>play, children, insights,<br/>privacy, search, graph"]
        CORE["Pure core<br/>story engine, intent decision,<br/>content validation, graph builder"]
        EMB["Embedder<br/>MiniLM on ONNX Runtime"]
    end
    DB[("PostgreSQL 17 + pgvector<br/>relational data, vectors,<br/>full text, graph")]
    CONTENT["content/<br/>stories as typed files"]
    MCP["MCP server (stdio)"]
    AI["AI assistant"]

    P --> UI
    C --> UI
    LIB --> UI
    UI --> SVC
    SVC --> CORE
    SVC --> EMB
    SVC --> DB
    CONTENT -->|"seed: validate, embed, index"| DB
    CONTENT --> CORE
    AI --> MCP
    MCP --> SVC
```

Three layers, with dependencies pointing inwards:

| Layer | Where | Knows about |
| --- | --- | --- |
| Pure core | `src/lib/engine`, `src/lib/intent/decide.ts`, `src/lib/content`, `src/lib/graph` | Nothing outside itself. No database, no framework, no clock |
| Services | `src/server` | The core, the database and an embedder, all passed in as arguments |
| Delivery | `src/app` (pages, Server Actions, API routes), `mcp/`, `scripts/` | Services. Sessions and cookies live only here |

The same services are called by the web app, the MCP server, the demo seed and the integration tests. That is the reason they take `{ db, embedder, content }` as an argument and never import request-bound things such as cookies.

## Layout

```
content/                 Stories, skills, words, activities, global intents (typed files)
drizzle/                 SQL migrations
evals/                   Held-out sentences for the intent eval
mcp/                     MCP server and its launcher
scripts/                 migrate, seed, seed-demo, eval-intents, search
src/app/                 Next.js routes: landing, auth, dashboard, play, library, api
src/components/          Shared UI, scene illustrations (SVG)
src/db/                  Drizzle schema and client
src/lib/content/         Content schema (Zod), validation, indexer
src/lib/embeddings/      Embedder interface, MiniLM and hashing implementations
src/lib/engine/          Story state machine
src/lib/graph/           Graph builder, edge phrases, layout
src/lib/intent/          Decision rules (pure) and candidate retrieval (SQL)
src/server/              Services and auth
tests/integration/       Tests against a real database
```

Unit tests sit next to the code they test (`*.test.ts`).

## Data model

Twelve tables in one database:

| Group | Tables | Notes |
| --- | --- | --- |
| Accounts | `caregivers`, `auth_sessions` | Password hashes (scrypt), hashed session tokens |
| Profiles | `child_profiles` | Nickname, avatar, age band and the caregiver's settings. No name, birthday or photo |
| Play | `play_sessions`, `session_events`, `story_memories` | Session state as JSON, one minimal row per answer, opt-in fictional memory |
| Content index | `stories`, `intent_examples` | Built from `content/` by the seed. Example sentences with a `vector(384)` |
| Knowledge graph | `kg_nodes`, `kg_edges`, `kg_docs` | Typed nodes and edges, and searchable texts with a vector and a `tsvector` |
| Meta | `app_meta` | Which embedder and content hash the index was built with |

Everything a caregiver owns hangs off `caregivers` with `ON DELETE CASCADE`, so deleting an account is one statement.

## One answer, end to end

1. The player posts `{ sceneKey, input }` to `/api/play/sessions/:id/respond`.
2. The route checks the origin and the session cookie, then calls `respond` in [src/server/play.ts](../src/server/play.ts) with the caregiver's id.
3. `respond` opens a transaction and locks the session row. Two requests for one session cannot interleave, and a second tap that arrives for a scene the session has already left returns the current scene and changes nothing.
4. For a spoken or typed answer, `resolveUtterance` embeds the text, asks PostgreSQL for the best similarity per intent, and hands the candidates to the pure `decideIntent`.
5. The engine's `step` takes the state and the resolved answer and returns the next state, the reply line and the event to log.
6. The service writes the event and the new state, checks the time limit if the scene changed, and returns the next view. The answer text is dropped at the end of the request.

## Decisions

**One database for everything.** Relational data, vectors (pgvector), full-text search and the graph all live in PostgreSQL. With 55 nodes, 108 edges and a few hundred vectors, a separate vector store and a graph database would add two systems to run and keep in sync, for no gain. It also lets one SQL statement fuse vector and text ranking, and lets the tests run against a single service. The trade-off: graph queries are recursive CTEs, which are harder to read than a graph query language and would not scale to deep walks over a large graph. The graph access is behind a handful of functions in [src/server/graph.ts](../src/server/graph.ts), which is the seam where a graph database would go.

**Content as code.** Stories are TypeScript files checked by a Zod schema and a validator, not rows edited through an admin screen. A change to what a child hears goes through a pull request and CI. The seed derives the database index from the files and records a content hash. The trade-off is that non-developers cannot author a story without a tool on top.

**Embeddings in the server process.** The model runs on the CPU through ONNX Runtime, behind a two-method `Embedder` interface. No text is sent to an API and there is no key to manage. A second implementation hashes word and character n-grams deterministically, which lets tests and CI run the whole pipeline without a download. The index remembers which embedder built it, and similarity is switched off when the running one differs, because vectors of two models cannot be compared.

**Exact search where the candidate set is small, an index where it is not.** Intent matching compares one vector with a few dozen examples of one scene, filtered by scope and language, so it scans them exactly: an approximate index would add recall error to a safety-relevant decision and save nothing. Library search goes over all texts and uses an HNSW index.

**Hybrid search with rank fusion.** Vector similarity finds paraphrases and works across languages, but a short query like "kite" is served better by the words. The two rankings are merged by reciprocal rank fusion, which needs no tuning of score scales. The best hits then seed spreading activation over the graph, so a search for a skill also surfaces the scenes that practise it, each with the path as the reason.

**A pure story engine.** The engine is a function from state and answer to state, reply and event. It can be tested exhaustively without a database, and the same function serves the web app and the demo seed. Time limits and persistence belong to the service around it.

**A state machine instead of free dialogue.** This is the central product decision, and it comes from the idea the project implements: predictable, reviewable behaviour towards a child matters more than open conversation. See [SAFETY.md](SAFETY.md).

**Next.js 16 with Cache Components.** Static shells are prerendered and everything that reads a cookie or the database streams in inside `Suspense`. Mutations in the caregiver area are Server Actions. The player talks to API routes instead, because it is a long-lived client component that needs explicit request and response shapes and its own error handling. `proxy.ts` redirects signed-out visitors early. It also answers 404 for a profile or play-session page whose id is unknown or belongs to another account, because a page that streams has already begun a 200 response by the time it can find that out. Every page, action and route still checks the session and the owner itself.

**An MCP server instead of a built-in chatbot.** The search and the graph are useful to an assistant that helps a caregiver or an author. Exposing them as tools keeps that assistant outside the application and far from the child-facing path, and the tools read content only.

## Testing

| Level | What | Count |
| --- | --- | --- |
| Unit | Decision rules, engine, content validation, graph builder and layout, hashing embedder, password hashing, the paths the proxy checks | 77 |
| Integration | Services against PostgreSQL: play sessions and limits, isolation between accounts, the ownership lookup of the proxy, insights, export and deletion, graph walks, search, the MCP server over stdio | 41 |
| Eval | The intent classifier on 174 held-out sentences, as a gate | 1 run |
| Smoke | The container image with the whole stack started by compose | CI |

Integration tests run twice in CI: with the hashing embedder for speed and determinism, and with the real model for the two tests that are about meaning.

## Deployment

The image is a multi-stage build on `node:24-bookworm-slim`. It needs glibc for ONNX Runtime, so Alpine is out. On start the container applies migrations, indexes the content and then runs `next start`. `/api/health` reports whether the database answers and the index exists.

The image does not use Next.js's `standalone` output. The container also runs the migrate and seed scripts, which need the source tree and the native runtime, so the simpler layout with production dependencies was chosen over the smaller one. The image is about 1.3 GB, most of it ONNX Runtime and Next.js.

For a hosted deployment the pieces are a container service, a managed PostgreSQL with the `vector` extension, a persistent volume or a baked-in copy of the model, HTTPS in front (which turns the secure cookie on), and a decision about running the seed as a release step instead of on every start.
