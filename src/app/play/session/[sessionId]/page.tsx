import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireCaregiver } from "@/server/auth/session";
import { getPlayDeps } from "@/server/deps";
import { getTurn, PlayError, type PlayTurn } from "@/server/play";
import { Player } from "./player";

export const metadata: Metadata = { title: "Story" };

async function Session({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = await params;
  const caregiver = await requireCaregiver();
  let turn: PlayTurn;
  try {
    turn = await getTurn(await getPlayDeps(), { caregiverId: caregiver.id, sessionId });
  } catch (error) {
    if (error instanceof PlayError && error.code === "not-found") notFound();
    throw error;
  }
  return <Player initialTurn={turn} />;
}

export default function SessionPage({ params }: PageProps<"/play/session/[sessionId]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-ink" role="status" aria-label="Loading the story" />}>
      <Session params={params} />
    </Suspense>
  );
}
