"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { SceneArt } from "@/components/scene-art";
import { PLAYER_LABELS, type PlayerLabels } from "@/lib/i18n/player";
import type { PlayInput, PlayTurn } from "@/server/play";

// --- Browser speech, both optional ---------------------------------------------

type RecognitionResultEvent = { results: ArrayLike<ArrayLike<{ transcript: string }>> };
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | undefined {
  const scope = window as unknown as { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
}

const noSubscription = () => () => {};
/** True in browsers that offer speech recognition. False on the server and before hydration. */
function useSpeechRecognitionSupport(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => recognitionConstructor() !== undefined,
    () => false,
  );
}

function sayAloud(lines: string[], locale: string) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  synth.cancel();
  const language = locale.slice(0, 2);
  const voices = synth.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(language));
  // A voice that runs on the device, when there is one, so the story text stays local too.
  const voice = voices.find((candidate) => candidate.localService) ?? voices[0];
  for (const line of lines) {
    const utterance = new SpeechSynthesisUtterance(line);
    utterance.lang = locale;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.92;
    synth.speak(utterance);
  }
}

// --- The speaker button ----------------------------------------------------------

/**
 * The speaker button starts from the profile's read-aloud setting. A change is
 * kept for this story session in the tab's sessionStorage, so reloading the
 * page does not switch the voice back on. It never leaves the browser, and the
 * next story starts from the profile setting again.
 */
const soundListeners = new Set<() => void>();
/** The choice also lives here, so the button works where sessionStorage is blocked. */
const soundChoices = new Map<string, boolean>();
const soundKey = (sessionId: string) => `storyturn:sound:${sessionId}`;

function subscribeToSound(listener: () => void) {
  soundListeners.add(listener);
  return () => {
    soundListeners.delete(listener);
  };
}

/** What was chosen with the button in this story session, or null if it was not touched. */
function chosenSound(sessionId: string): boolean | null {
  const chosen = soundChoices.get(sessionId);
  if (chosen !== undefined) return chosen;
  try {
    const stored = window.sessionStorage.getItem(soundKey(sessionId));
    return stored === "on" ? true : stored === "off" ? false : null;
  } catch {
    return null;
  }
}

function chooseSound(sessionId: string, on: boolean) {
  soundChoices.set(sessionId, on);
  try {
    window.sessionStorage.setItem(soundKey(sessionId), on ? "on" : "off");
  } catch {
    // Storage is blocked: the choice still holds until the page is reloaded.
  }
  for (const listener of soundListeners) listener();
}

function useSound(sessionId: string, profileSetting: boolean): [boolean, (on: boolean) => void] {
  const chosen = useSyncExternalStore(
    subscribeToSound,
    () => chosenSound(sessionId),
    // The server cannot know: it renders the profile setting, and so does hydration.
    () => null,
  );
  return [chosen ?? profileSetting, (on) => chooseSound(sessionId, on)];
}

// --- What a turn shows -----------------------------------------------------------

type Shown = { reply: string | null; body: string[]; prompt: string | null };

function shownFor(turn: PlayTurn): Shown {
  const { view, wrapUp } = turn;
  if (turn.status === "completed") return { reply: turn.reply, body: [view.narration], prompt: null };
  if (wrapUp) {
    // "Stop" and "grown-up" answer with the same line the wrap-up shows.
    return { reply: turn.reply === wrapUp.message ? null : turn.reply, body: [], prompt: null };
  }
  if (turn.outcome === "clarify") return { reply: turn.reply, body: [], prompt: view.prompt };
  return { reply: turn.reply, body: [view.recall, view.narration].filter((line) => line !== null), prompt: view.prompt };
}

function spokenLines(turn: PlayTurn, shown: Shown): string[] {
  const lines = [shown.reply, ...shown.body, shown.prompt, turn.wrapUp?.message ?? null];
  return lines.filter((line): line is string => Boolean(line));
}

// --- Grown-up gate -----------------------------------------------------------------

function GrownUpGate({
  labels,
  canContinue,
  onContinue,
  onLeave,
  onCancel,
}: {
  labels: PlayerLabels;
  canContinue: boolean;
  onContinue: () => void;
  onLeave: () => void;
  onCancel: () => void;
}) {
  // Chosen once per opening, in a lazy initialiser, so render stays pure.
  const [sum] = useState(() => ({ a: 6 + Math.floor(Math.random() * 7), b: 5 + Math.floor(Math.random() * 7) }));
  const [answer, setAnswer] = useState("");
  const [wrong, setWrong] = useState(false);
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed inset-0 z-20 grid place-items-center bg-ink/70 p-4" role="dialog" aria-modal="true" aria-labelledby="gate-title">
      <div className="w-full max-w-sm rounded-3xl bg-card p-6 text-ink shadow-xl">
        <h2 id="gate-title" className="text-lg font-bold">
          {labels.gateTitle}
        </h2>
        {open ? (
          <div className="mt-4 flex flex-col gap-3">
            {canContinue ? (
              <button className="rounded-full bg-moss px-5 py-3 font-semibold text-white" onClick={onContinue} autoFocus>
                {labels.continueStory}
              </button>
            ) : null}
            <button className="rounded-full border border-line bg-white px-5 py-3 font-semibold" onClick={onLeave} autoFocus={!canContinue}>
              {labels.backToCaregiver}
            </button>
          </div>
        ) : (
          <form
            className="mt-4 space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (Number(answer) === sum.a + sum.b) setOpen(true);
              else setWrong(true);
            }}
          >
            <label className="block">
              <span className="mb-1 block text-sm">{labels.gateQuestion(sum.a, sum.b)}</span>
              <input
                className="w-full rounded-xl border border-line bg-white px-3 py-2 text-lg"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                value={answer}
                onChange={(event) => {
                  setAnswer(event.target.value);
                  setWrong(false);
                }}
              />
            </label>
            {wrong ? (
              <p role="alert" className="text-sm font-semibold text-clay">
                {labels.gateWrong}
              </p>
            ) : null}
            <div className="flex gap-2">
              <button type="submit" className="flex-1 rounded-full bg-moss px-5 py-2.5 font-semibold text-white">
                {labels.gateCheck}
              </button>
              <button type="button" className="rounded-full border border-line px-5 py-2.5 font-semibold" onClick={onCancel}>
                {labels.cancel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

// --- The player ----------------------------------------------------------------------

const ROUND_BUTTON =
  "inline-flex h-12 items-center gap-2 rounded-full bg-white/15 px-4 text-sm font-semibold text-white hover:bg-white/25 disabled:opacity-50";

export function Player({ initialTurn }: { initialTurn: PlayTurn }) {
  const router = useRouter();
  const [turn, setTurn] = useState(initialTurn);
  const [turnNumber, setTurnNumber] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sound, setSound] = useSound(initialTurn.sessionId, initialTurn.settings.narration);
  const [listening, setListening] = useState(false);
  const [typing, setTyping] = useState(false);
  const [gate, setGate] = useState(false);
  const recognition = useRef<Recognition | null>(null);
  const speechSupported = useSpeechRecognitionSupport();

  const { view, wrapUp } = turn;
  const labels = PLAYER_LABELS[view.lang];
  const shown = shownFor(turn);
  const active = turn.status === "active";
  const asking = active && view.kind === "question";

  // Read the new lines aloud whenever a turn arrives. The text is always on screen as well.
  useEffect(() => {
    if (sound) sayAloud(spokenLines(turn, shownFor(turn)), PLAYER_LABELS[turn.view.lang].speechLocale);
    return () => window.speechSynthesis?.cancel();
  }, [turn, turnNumber, sound]);

  useEffect(() => () => recognition.current?.abort(), []);

  const post = useCallback(
    async (path: "respond" | "resume" | "end", body: unknown = {}): Promise<PlayTurn | null> => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/play/sessions/${turn.sessionId}/${path}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
        if (response.status === 401) {
          router.push("/login");
          return null;
        }
        const data = (await response.json()) as { turn?: PlayTurn; error?: { message: string } };
        if (!response.ok) {
          setError(labels.somethingWrong);
          return null;
        }
        if (data.turn) {
          setTurn(data.turn);
          setTurnNumber((count) => count + 1);
          setTyping(false);
        }
        return data.turn ?? null;
      } catch {
        setError(labels.somethingWrong);
        return null;
      } finally {
        setBusy(false);
      }
    },
    [turn.sessionId, labels.somethingWrong, router],
  );

  const answer = (input: PlayInput) => post("respond", { sceneKey: view.sceneKey, input });

  function listen() {
    const Constructor = recognitionConstructor();
    if (!Constructor || listening) return;
    window.speechSynthesis?.cancel();
    const instance = new Constructor();
    instance.lang = labels.speechLocale;
    instance.interimResults = false;
    instance.maxAlternatives = 1;
    instance.onresult = (event) => {
      // Passed straight on. The words are not kept in state and not shown.
      const text = event.results[0]?.[0]?.transcript ?? "";
      void answer({ type: "say", mode: "voice", text });
    };
    instance.onerror = (event) => {
      if (event.error === "not-allowed" || event.error === "service-not-allowed") setError(labels.micBlocked);
    };
    instance.onend = () => setListening(false);
    recognition.current = instance;
    setListening(true);
    instance.start();
  }

  async function leave() {
    window.speechSynthesis?.cancel();
    if (active) await post("end");
    router.push(`/dashboard/children/${turn.childId}`);
  }

  return (
    <div className="flex min-h-dvh flex-col bg-ink text-white">
      <header className="flex flex-wrap items-center gap-2 px-3 py-2">
        <div
          className="h-3 min-w-24 flex-1 overflow-hidden rounded-full bg-white/15"
          role="progressbar"
          aria-label={labels.sceneProgress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(view.progress * 100)}
        >
          <div className="h-full rounded-full bg-moon transition-[width] duration-500" style={{ width: `${Math.max(4, view.progress * 100)}%` }} />
        </div>
        <span className="hidden rounded-full bg-white/10 px-3 py-1 text-xs sm:inline">{labels.madeUp}</span>
        <button className={ROUND_BUTTON} onClick={() => setSound(!sound)} aria-pressed={sound} title={sound ? labels.soundOn : labels.soundOff}>
          <span aria-hidden="true">{sound ? "🔊" : "🔇"}</span>
          <span className="sr-only">{sound ? labels.soundOn : labels.soundOff}</span>
        </button>
        {active ? (
          <>
            <button className={ROUND_BUTTON} disabled={busy} onClick={() => void answer({ type: "grown-up" })}>
              <span aria-hidden="true">🙋</span> {labels.grownUp}
            </button>
            <button className={ROUND_BUTTON} disabled={busy} onClick={() => void answer({ type: "stop" })}>
              <span aria-hidden="true">✋</span> {labels.stop}
            </button>
          </>
        ) : null}
      </header>

      <div className="mx-auto w-full max-w-4xl px-3">
        <SceneArt
          art={view.art}
          flags={view.flags}
          label={view.narration}
          className="mx-auto aspect-video w-full max-w-[calc(44dvh*16/9)] rounded-3xl shadow-lg"
        />
      </div>

      <main className="mx-auto w-full max-w-4xl flex-1 px-3 pb-6 pt-3">
        <div key={turnNumber} className="animate-pop-in rounded-3xl bg-card p-5 text-ink shadow-lg" aria-live="polite">
          {shown.reply ? (
            <p className="mb-3 rounded-2xl bg-moon-soft px-4 py-3 text-lg font-semibold">{shown.reply}</p>
          ) : null}
          {shown.body.map((line) => (
            <p key={line} className="mb-2 text-lg leading-relaxed">
              {line}
            </p>
          ))}
          {shown.prompt ? <p className="mt-3 text-xl font-bold text-moss-dark">{shown.prompt}</p> : null}

          {wrapUp ? (
            <div className="mt-2">
              {turn.status === "completed" ? <p className="text-sm font-bold uppercase tracking-widest text-ink-soft">{labels.theEnd}</p> : null}
              <p className="mt-1 text-xl font-bold">{wrapUp.message}</p>
              {wrapUp.activity ? (
                <div className="mt-4 rounded-2xl bg-moss-soft p-4">
                  <p className="text-sm font-bold uppercase tracking-wide text-moss-dark">{labels.offlineIdea}</p>
                  <p className="mt-1 text-lg font-semibold">
                    {wrapUp.activity.title} <span className="text-sm font-normal text-ink-soft">· {labels.minutes(wrapUp.activity.minutes)}</span>
                  </p>
                  <p className="mt-1">{wrapUp.activity.description}</p>
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="mt-3 rounded-xl bg-clay-soft px-3 py-2 text-sm font-semibold text-clay">
              {error}
            </p>
          ) : null}

          {asking ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {view.choices.map((choice) => (
                <button
                  key={choice.key}
                  disabled={busy}
                  onClick={() => void answer({ type: "tap", choiceKey: choice.key })}
                  className={`flex min-h-20 items-center gap-3 rounded-2xl border-2 bg-white px-4 py-3 text-left text-lg font-semibold transition hover:border-moss hover:bg-moss-soft disabled:opacity-60 ${
                    turn.outcome === "clarify" ? "border-moon" : "border-line"
                  }`}
                >
                  <span className="text-4xl" aria-hidden="true">
                    {choice.icon}
                  </span>
                  {choice.label}
                </button>
              ))}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {active && view.kind === "narration" ? (
              <button
                disabled={busy}
                onClick={() => void answer({ type: "continue" })}
                className="min-h-14 rounded-full bg-moss px-8 text-lg font-bold text-white hover:bg-moss-dark disabled:opacity-60"
              >
                {labels.next} <span aria-hidden="true">▶</span>
              </button>
            ) : null}
            {asking && turn.settings.voiceInput && speechSupported ? (
              <button
                disabled={busy || listening}
                onClick={listen}
                className={`min-h-14 rounded-full px-6 text-lg font-bold text-white disabled:opacity-80 ${listening ? "animate-pulse bg-clay" : "bg-moss hover:bg-moss-dark"}`}
              >
                <span aria-hidden="true">🎤</span> {listening ? labels.listening : labels.speak}
              </button>
            ) : null}
            {asking ? (
              <button className="min-h-12 rounded-full border border-line px-4 text-sm font-semibold text-ink-soft hover:border-moss" onClick={() => setTyping((on) => !on)} aria-expanded={typing}>
                <span aria-hidden="true">⌨️</span> {labels.typeInstead}
              </button>
            ) : null}
            <button
              className="min-h-12 rounded-full border border-line px-4 text-sm font-semibold text-ink-soft hover:border-moss"
              onClick={() => sayAloud(spokenLines(turn, shown), labels.speechLocale)}
            >
              <span aria-hidden="true">🔁</span> {labels.hearAgain}
            </button>
            <button className="ml-auto min-h-12 rounded-full px-4 text-sm font-semibold text-ink-soft underline" onClick={() => setGate(true)}>
              {labels.forGrownUps}
            </button>
          </div>

          {asking && typing ? (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const field = event.currentTarget.elements.namedItem("said") as HTMLInputElement;
                const text = field.value.trim();
                // Cleared at once: the typed words live only in this one request.
                field.value = "";
                if (text) void answer({ type: "say", mode: "text", text });
              }}
            >
              <input
                name="said"
                maxLength={200}
                autoComplete="off"
                autoFocus
                aria-label={labels.typePlaceholder}
                placeholder={labels.typePlaceholder}
                className="min-h-12 flex-1 rounded-full border border-line bg-white px-4 text-lg"
              />
              <button disabled={busy} className="min-h-12 rounded-full bg-moss px-6 font-bold text-white disabled:opacity-60">
                {labels.send}
              </button>
            </form>
          ) : null}
        </div>
      </main>

      {gate ? (
        <GrownUpGate
          labels={labels}
          canContinue={active || turn.status === "needs-grown-up"}
          onCancel={() => setGate(false)}
          onLeave={() => void leave()}
          onContinue={() => {
            setGate(false);
            if (turn.status === "needs-grown-up") void post("resume");
          }}
        />
      ) : null}
    </div>
  );
}
