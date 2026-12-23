import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
      <p className="text-5xl" aria-hidden="true">
        🪁
      </p>
      <h1 className="mt-4 text-2xl font-bold">This page drifted away</h1>
      <p className="mt-2 text-sm text-ink-soft">It does not exist, or it belongs to another account.</p>
      <ButtonLink href="/" className="mt-6">
        Back to the start
      </ButtonLink>
    </main>
  );
}
