import Link from "next/link";
import { SceneArt } from "@/components/scene-art";
import { ButtonLink, Card, Logo } from "@/components/ui";

const PRINCIPLES = [
  {
    icon: "🧭",
    title: "Bounded, not open-ended",
    text: "There is no chatbot. A spoken or typed answer is matched to one of a few reviewed story choices, or to nothing. Every line a character says was written and checked in advance.",
  },
  {
    icon: "🗝️",
    title: "Minimal by construction",
    text: "One small event per answer: scene, skill tag, category, time. No audio and no transcripts, and the database schema has no place to put them.",
  },
  {
    icon: "🕸️",
    title: "Explainable search",
    text: "Stories, scenes, skills, words and offline activities form a knowledge graph in PostgreSQL. Search combines vectors, full text and graph paths, and shows why a result came up.",
  },
  {
    icon: "🌙",
    title: "Made to end",
    text: "Sessions stop between scenes when the time is up and hand over to an offline activity. Nothing asks a child to come back, and nothing rewards streaks.",
  },
];

export default function HomePage() {
  return (
    <>
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-4">
        <Logo className="text-lg" />
        <nav className="flex items-center gap-2 text-sm">
          <Link href="/library" className="px-3 py-2 font-semibold text-ink-soft hover:text-ink">
            Library
          </Link>
          <ButtonLink href="/login" variant="secondary">
            Log in
          </ButtonLink>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16">
        <section className="grid items-center gap-8 py-8 md:grid-cols-2">
          <div>
            <p className="mb-3 inline-block rounded-full bg-moon-soft px-3 py-1 text-xs font-bold uppercase tracking-wide">
              Research prototype · synthetic data only
            </p>
            <h1 className="text-4xl font-bold leading-tight md:text-5xl">Stories that take turns.</h1>
            <p className="mt-4 text-lg text-ink-soft">
              Storyturn is a caregiver-supervised, voice-interactive picture story. A child answers a character by
              tapping or talking, the story branches, and the &ldquo;AI&rdquo; in between is deliberately small: a
              bounded intent matcher instead of a model that talks freely.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/signup">Create a caregiver account</ButtonLink>
              <ButtonLink href="/library" variant="secondary">
                Explore the story graph
              </ButtonLink>
            </div>
            <p className="mt-4 text-sm text-ink-soft">
              With the demo data loaded (<code>npm run db:seed:demo</code>) you can log in as{" "}
              <code>demo@storyturn.test</code> with the password <code>storyturn-demo</code>.
            </p>
          </div>
          <SceneArt
            art={{ backdrop: "night", characters: ["tavi", "pim", "ula"], kite: "flying" }}
            flags={{ ribbon: "red" }}
            label="A tapir, an otter and an owl watch a moon-shaped kite fly in the night sky."
            className="aspect-video w-full rounded-3xl shadow-lg"
          />
        </section>

        <section aria-labelledby="principles" className="py-8">
          <h2 id="principles" className="mb-4 text-2xl font-bold">
            How it is built
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {PRINCIPLES.map((principle) => (
              <li key={principle.title}>
                <Card className="h-full">
                  <p className="text-3xl" aria-hidden="true">
                    {principle.icon}
                  </p>
                  <h3 className="mt-2 text-lg font-bold">{principle.title}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{principle.text}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>

        <section className="py-8">
          <Card className="bg-moon-soft">
            <h2 className="text-lg font-bold">Please read before trying it</h2>
            <p className="mt-2 text-sm">
              This is a portfolio prototype of an idea, not a product. It has not been tested with children, reviewed
              by child-development experts or assessed for legal compliance. Try it as an adult, with made-up profiles.
            </p>
          </Card>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto w-full max-w-5xl px-4 py-6 text-sm text-ink-soft">
          Based on the idea{" "}
          <a className="underline" href="https://github.com/MSaldias03/open-ideas-lab/tree/main/ideas/interactive-ai-childhood">
            Interactive AI Childhood
          </a>{" "}
          from Open Ideas Lab, licensed{" "}
          <a className="underline" href="https://creativecommons.org/licenses/by/4.0/">
            CC BY 4.0
          </a>
          . The story, characters, illustrations and code here are original.
        </div>
      </footer>
    </>
  );
}
