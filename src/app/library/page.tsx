import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Skeleton } from "@/components/skeleton";
import { Button, Card, inputClass, Logo, Notice } from "@/components/ui";
import { getDb } from "@/db/client";
import { DEFAULT_LANG, isLang, type Lang } from "@/lib/content/schema";
import { getEmbedder } from "@/lib/embeddings";
import { layoutGraph } from "@/lib/graph/layout";
import { NODE_TYPE_LABELS } from "@/lib/graph/phrases";
import { getGraph } from "@/server/graph";
import { hybridSearch, MAX_QUERY_LENGTH, type SearchResult } from "@/server/search";
import { GraphExplorer } from "./graph-explorer";

export const metadata: Metadata = {
  title: "Library",
  description: "Search the stories, skills, words and offline activities, and see how they are connected.",
};

type Query = Promise<Record<string, string | string[] | undefined>>;

const EXAMPLES: Record<Lang, string[]> = {
  en: ["what helps a shy child say hello", "two friends want different things", "something to do outside afterwards", "kite"],
  de: ["Streit zwischen Freunden lösen", "leise Hallo sagen", "etwas gemeinsam tragen", "Drachen"],
};

function read(query: Awaited<Query>): { q: string; lang: Lang } {
  const q = typeof query.q === "string" ? query.q.trim().slice(0, MAX_QUERY_LENGTH) : "";
  const lang = typeof query.lang === "string" && isLang(query.lang) ? query.lang : DEFAULT_LANG;
  return { q, lang };
}

function Results({ result }: { result: SearchResult }) {
  if (result.hits.length === 0) return <Card className="text-ink-soft">Nothing in the library matches “{result.query}”.</Card>;
  return (
    <ol className="space-y-3">
      {result.hits.map((hit) => (
        <li key={hit.node.id}>
          <Card className="p-4">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span
                className="rounded-full px-2 py-0.5 text-xs font-bold text-white"
                style={{ background: NODE_TYPE_LABELS[hit.node.type].color }}
              >
                {NODE_TYPE_LABELS[hit.node.type].one}
              </span>
              <h3 className="text-base font-bold">{hit.node.label}</h3>
              {hit.via === "graph" ? <span className="text-xs font-semibold text-ink-soft">found through the graph</span> : null}
            </div>
            <p className="mt-1 text-sm text-ink-soft">{hit.node.description}</p>
            <p className="mt-2 text-xs text-moss-dark">{hit.why}</p>
          </Card>
        </li>
      ))}
    </ol>
  );
}

async function Library({ searchParams }: { searchParams: Query }) {
  const { q, lang } = read(await searchParams);
  // The library reads the database, so it is rendered per request, not at build time.
  await connection();
  const db = getDb();
  const [graph, result] = await Promise.all([
    getGraph(db, lang),
    q ? hybridSearch(db, await getEmbedder(), { query: q, lang, limit: 8 }) : null,
  ]);

  if (graph.nodes.length === 0) {
    return (
      <Notice tone="warn">
        The library is empty. Run <code>npm run db:seed</code> to index the stories.
      </Notice>
    );
  }

  const positions = layoutGraph(
    { nodes: graph.nodes, edges: graph.edges.map((edge) => ({ source: edge.source, target: edge.target, weight: edge.weight })) },
    900,
    600,
  );
  const nodes = graph.nodes.map((node) => ({
    id: node.id,
    type: node.type,
    label: node.label,
    description: node.description,
    ...positions.get(node.id)!,
  }));

  return (
    <>
      <form action="/library" className="flex flex-wrap gap-2" role="search">
        <label className="min-w-60 flex-1">
          <span className="sr-only">Search the library</span>
          <input
            className={inputClass}
            type="search"
            name="q"
            defaultValue={q}
            maxLength={MAX_QUERY_LENGTH}
            placeholder="Ask in your own words, in English or German"
          />
        </label>
        <label>
          <span className="sr-only">Language of the results</span>
          <select name="lang" defaultValue={lang} className={inputClass}>
            <option value="en">Results in English</option>
            <option value="de">Ergebnisse auf Deutsch</option>
          </select>
        </label>
        <Button type="submit">Search</Button>
      </form>
      <p className="mt-3 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        Try:
        {EXAMPLES[lang].map((example) => (
          <Link
            key={example}
            href={{ pathname: "/library", query: { q: example, lang } }}
            className="rounded-full border border-line bg-white px-3 py-1 hover:border-moss"
          >
            {example}
          </Link>
        ))}
      </p>

      {result ? (
        <section aria-labelledby="results" className="mt-8">
          <h2 id="results" className="mb-3 text-xl font-bold">
            Results for “{result.query}”
          </h2>
          {result.semantic ? null : (
            <div className="mb-3">
              <Notice tone="warn">
                The index was built with a different embedding model, so only words were compared. Run <code>npm run db:seed</code> again.
              </Notice>
            </div>
          )}
          <Results result={result} />
        </section>
      ) : null}

      <section aria-labelledby="graph" className="mt-10">
        <h2 id="graph" className="mb-1 text-xl font-bold">
          The knowledge graph
        </h2>
        <p className="mb-4 max-w-3xl text-sm text-ink-soft">
          Every story is indexed as a graph: scenes practise skills, introduce words and feature characters, skills
          build on each other and point to activities for away from the screen. Search results and the suggestions on
          the caregiver dashboard are explained by paths through this graph.
        </p>
        <GraphExplorer key={lang} nodes={nodes} edges={graph.edges} highlighted={result?.hits.map((hit) => hit.node.id) ?? []} />
      </section>
    </>
  );
}

export default function LibraryPage({ searchParams }: PageProps<"/library">) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg">
          <Logo />
        </Link>
        <nav className="flex gap-4 text-sm font-semibold text-ink-soft">
          <Link className="hover:text-ink" href="/dashboard">
            Caregiver area
          </Link>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16">
        <h1 className="text-3xl font-bold">Library</h1>
        <p className="mb-6 mt-1 max-w-3xl text-ink-soft">
          Search everything the stories contain. A query is compared by meaning (pgvector) and by its words
          (PostgreSQL full-text search), the two rankings are fused, and the graph adds what is related. Each result
          says why it is there.
        </p>
        <Suspense fallback={<Skeleton lines={4} />}>
          <Library searchParams={searchParams} />
        </Suspense>
      </main>
    </>
  );
}
