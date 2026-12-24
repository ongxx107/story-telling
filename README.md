# Storyturn

[![CI](https://github.com/ongxx107/story-telling/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ongxx107/story-telling/actions/workflows/ci.yml)

Interactive branching stories for young children, used together with a caregiver. A child answers a story character by voice, by typing or by tapping a picture, and the story takes a turn.

**No generative model talks to the child.** An answer is compared with example sentences that a person wrote and reviewed, using vector search in PostgreSQL. It either matches one of the choices of the current scene with enough confidence, or the character asks again. Every line a character says was written in advance.

> **Research prototype with synthetic data.** This is a portfolio project that implements an idea, not a product. It has not been tested with children, reviewed by child-development experts or assessed for legal compliance. Try it as an adult, with made-up profiles.

![The story player: a scene with a question, three picture choices and a talk button](docs/images/player.jpg)

## What is in it

| Part | What it does |
| --- | --- |
| Story player | Narration, questions with picture choices, push-to-talk and typed answers, read-aloud, a session time limit, a "grown-up" button and a stop button that always work |
| Bounded intent matching | An answer is embedded locally and matched against reviewed examples with pgvector. Thresholds are calibrated on a held-out set, and the check runs in CI |
| Caregiver area | Accounts, up to six child profiles, limits and switches per profile, an activity page, data export and deletion |
| Knowledge graph | Stories, scenes, characters, skills, words, themes and offline activities as nodes and typed edges in two PostgreSQL tables, queried with recursive SQL |
| Hybrid search | Vector search and full-text search fused by reciprocal rank, then expanded through the graph. Every result says why it is there |
| MCP server | The search and the graph as four read-only tools for AI assistants |

The story is "Tavi and the Moon Kite": 11 scenes, six questions (five on either path), two paths that meet again, in English and German.

## How an answer is handled

```mermaid
flowchart TD
    A["Child answers: tap, typed text or speech"] -->|tap| R
    A -->|text| B["Embed the sentence locally<br/>(multilingual MiniLM, on the CPU)"]
    B --> C["pgvector: nearest reviewed examples<br/>of this scene and of the global intents,<br/>in the session language"]
    C --> D{"Decision"}
    D -->|clear match for stop<br/>or for wanting a grown-up| S["Stop or pause the story"]
    D -->|one choice clearly ahead| R["Say the reply written for that choice,<br/>go to its next scene"]
    D -->|too far, or two choices too close| N["Ask again and highlight the pictures.<br/>After two tries the character<br/>picks together with the child"]
    R --> L[("Event log: scene, skill tag,<br/>category of the answer.<br/>Never the words or the audio")]
    N --> L
    S --> L
```

The classifier is small on purpose. A wrong match is worse than a missed one: it would move the story somewhere the child did not ask to go and record a skill that was not shown. So the thresholds are set to keep wrong matches near zero and accept a few more "please tap a picture" moments. [docs/INTENT-MATCHING.md](docs/INTENT-MATCHING.md) has the method, the numbers and the cases that still fail.

On 174 held-out sentences (answers to scenes, global intents such as "stop", and off-topic remarks):

| Result | Share |
| --- | --- |
| Handled as intended | 96.6% |
| Missed (the character asks again) | 2.9% |
| Wrong route | 0.6% (one case) |

The set is synthetic and written by the author, and the thresholds were tuned on it, so read these as a regression baseline and not as a claim about real children's speech.

## The caregiver side

![Activity page of a demo profile: counts of story moments by skill, and offline ideas with the reason for each](docs/images/dashboard.jpg)

The activity page counts what happened inside stories: which pictures were tapped, which answers were recognised, how answers were given. It does not score or assess a child, and says so on the page. The ideas for offline play are found by walking the knowledge graph from the skills that came up, and each one shows the path that led to it.

What is stored per answer is one row: session, scene, skill tag, the category the answer was mapped to, how it was given, and a timestamp. There is no column for what was said, and the database refuses a row that claims raw audio was stored. [docs/SAFETY.md](docs/SAFETY.md) lists each design rule with the place in the code that enforces it, and what the prototype does not cover.

## Search and the knowledge graph

![Library search results, each with the reason it was found](docs/images/library-search.jpg)

`/library` is public and only contains the reviewed content. A query is compared by meaning (pgvector, across English and German) and by its words (PostgreSQL full-text search). The two rankings are fused, and the best hits seed a walk over the graph that adds related nodes with the path as the reason, for example: *"Solving a disagreement" is practised in "Two ideas, one kite"*.

![The knowledge graph with the search hits ringed](docs/images/knowledge-graph.jpg)

The same queries are available three more ways:

```bash
npm run search -- "Streit zwischen Freunden lösen"        # command line
curl "http://localhost:3100/api/search?q=shy+hello"        # HTTP
npm run mcp                                                # MCP server on stdio
```

To use the MCP server from an assistant, register the launcher with an absolute path. It works from any working directory:

```bash
claude mcp add storyturn -- node /absolute/path/to/storyturn/mcp/launch.mjs
```

```json
{ "mcpServers": { "storyturn": { "command": "node", "args": ["/absolute/path/to/storyturn/mcp/launch.mjs"] } } }
```

Tools: `search_library`, `get_node`, `suggest_offline_activities`, `get_story_map`. They read the content only. No tool reaches accounts, child profiles or session events.

## Run it

Requirements: Docker, and Node.js 22 or newer for local development (24 is what CI uses).

**Everything in containers**

```bash
docker compose --profile app up --build
```

Open http://localhost:3100. The first start downloads the embedding model (about 120 MB) into a volume, applies the migrations, indexes the content and creates a demo account:

- email `demo@storyturn.test`, password `storyturn-demo`
- two made-up profiles with nine synthetic sessions, played through the real service by a seeded script

**Local development**

```bash
npm install
npm run db:up        # PostgreSQL 17 with pgvector, on port 5433
npm run db:setup     # migrations, content index, demo account
npm run dev          # http://localhost:3100
```

No `.env` file is needed: the defaults match `docker-compose.yml`. See [.env.example](.env.example) for what can be changed. To use other ports, set `APP_PORT` and `DB_PORT` for compose.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests (77): content validation, the decision rules, the story engine, the graph builder, password hashing, the paths the proxy checks |
| `npm run test:integration` | Integration tests (41) against the real database: play sessions, limits, page ownership, insights, export and deletion, graph walks, search, the MCP server over stdio |
| `npm run eval:intents` | Measures the intent classifier and sweeps the thresholds. `--explain` shows the nearest examples of each failure |
| `npm run lint`, `npm run typecheck`, `npm run build` | ESLint, TypeScript, production build |
| `npm run db:seed` | Validates `content/` and rebuilds the index and the graph |
| `npm run db:seed:demo` | Resets the demo account |

Set `EMBEDDINGS_PROVIDER=hash` to run without downloading a model. That embedder only compares spelling, which is enough for tests and CI but not for real use.

## How it is built

- **Next.js 16** (App Router, Cache Components, Server Actions) with **React 19**, **TypeScript** and **Tailwind CSS 4**
- **PostgreSQL 17** with **pgvector** through **Drizzle ORM**: relational data, vectors, full-text search and the graph in one database
- **Local embeddings**: `paraphrase-multilingual-MiniLM-L12-v2` (384 dimensions, 8-bit quantised) with transformers.js on ONNX Runtime, in the Node.js process. After the model download, no text leaves the machine
- **Content as code**: stories, skills and example sentences live in `content/` as typed files, validated with Zod and indexed by a seed script, so a story change goes through code review like any other change
- **Model Context Protocol** SDK for the tool server
- **Vitest** for unit and integration tests, **GitHub Actions** for CI, **Docker** for the image and the local stack

The story engine and the decision rules are pure functions with no database or framework in them. Services take their dependencies (database, embedder, content) as arguments, which is what lets the integration tests, the demo seed and the MCP server reuse them outside Next.js. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) goes through the layers and the decisions behind them.

CI runs four jobs: lint, types, unit tests and build; integration tests against a pgvector service with the offline embedder; the same tests plus the intent eval as a gate with the real model; and a container build that starts the whole stack and checks that it answers.

## Limits and next steps

- The eval set is synthetic. The numbers say nothing yet about real speech, accents or recognition errors.
- Spoken input uses the browser's speech recognition, which in Chrome and Edge sends audio to the browser vendor. It is therefore off by default and explained where it is switched on. On-device recognition is the next step.
- Two ways of saying "stop" in the eval set are missed and get an "ask again" instead. The stop button always works, but this needs more example sentences and a second look at the threshold.
- The interface for caregivers is in English only. Stories are in English and German.
- One story. The content pipeline, the validation and the graph are built for more.
- No email verification, password reset or rate limiting.
- A natural follow-up is an assistant for caregivers and authors that uses the MCP tools, kept strictly away from the child-facing path.

## Credit and licence

Based on: [Interactive AI Childhood](https://github.com/MSaldias03/open-ideas-lab/tree/main/ideas/interactive-ai-childhood), Open Ideas Lab, licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes made: this repository is an independent implementation of a first prototype of that idea. It does not include the idea's text. The story, its characters, the illustrations and the code are original.

The code and the story content in this repository are released under the [MIT License](LICENSE).
