/**
 * The few words of interface a child sees or hears around a story, in the
 * language of the story.
 */
import type { Lang } from "@/lib/content/schema";

export type PlayerLabels = {
  next: string;
  finish: string;
  speak: string;
  listening: string;
  typeInstead: string;
  typePlaceholder: string;
  send: string;
  stop: string;
  grownUp: string;
  hearAgain: string;
  soundOn: string;
  soundOff: string;
  madeUp: string;
  theEnd: string;
  offlineIdea: string;
  minutes: (count: number) => string;
  forGrownUps: string;
  gateTitle: string;
  gateQuestion: (a: number, b: number) => string;
  gateWrong: string;
  gateCheck: string;
  cancel: string;
  continueStory: string;
  backToCaregiver: string;
  sceneProgress: string;
  somethingWrong: string;
  micBlocked: string;
  speechLocale: string;
};

export const PLAYER_LABELS: Record<Lang, PlayerLabels> = {
  en: {
    next: "Next",
    finish: "Finish",
    speak: "Tap and talk",
    listening: "I'm listening…",
    typeInstead: "Type an answer",
    typePlaceholder: "Type what you would say",
    send: "Send",
    stop: "Stop",
    grownUp: "Grown-up",
    hearAgain: "Hear it again",
    soundOn: "Turn the voice off",
    soundOff: "Turn the voice on",
    madeUp: "Story characters are made up",
    theEnd: "The end",
    offlineIdea: "An idea for afterwards",
    minutes: (count) => `about ${count} min`,
    forGrownUps: "For grown-ups",
    gateTitle: "A question for grown-ups",
    gateQuestion: (a, b) => `What is ${a} + ${b}?`,
    gateWrong: "That is not it. Try again.",
    gateCheck: "Check",
    cancel: "Cancel",
    continueStory: "Continue the story",
    backToCaregiver: "Back to the caregiver area",
    sceneProgress: "How far the story is",
    somethingWrong: "Something went wrong. Please try again.",
    micBlocked: "The microphone is blocked. You can tap a picture instead.",
    speechLocale: "en-US",
  },
  de: {
    next: "Weiter",
    finish: "Fertig",
    speak: "Tippen und sprechen",
    listening: "Ich höre zu …",
    typeInstead: "Antwort tippen",
    typePlaceholder: "Schreib, was du sagen würdest",
    send: "Senden",
    stop: "Stopp",
    grownUp: "Erwachsene",
    hearAgain: "Nochmal hören",
    soundOn: "Stimme ausschalten",
    soundOff: "Stimme einschalten",
    madeUp: "Die Figuren sind ausgedacht",
    theEnd: "Ende",
    offlineIdea: "Eine Idee für danach",
    minutes: (count) => `etwa ${count} Min.`,
    forGrownUps: "Für Erwachsene",
    gateTitle: "Eine Frage für Erwachsene",
    gateQuestion: (a, b) => `Wie viel ist ${a} + ${b}?`,
    gateWrong: "Das stimmt nicht. Versuch es noch einmal.",
    gateCheck: "Prüfen",
    cancel: "Abbrechen",
    continueStory: "Geschichte fortsetzen",
    backToCaregiver: "Zurück zum Bereich für Erwachsene",
    sceneProgress: "Wie weit die Geschichte ist",
    somethingWrong: "Etwas ist schiefgegangen. Bitte versuch es noch einmal.",
    micBlocked: "Das Mikrofon ist gesperrt. Du kannst auch auf ein Bild tippen.",
    speechLocale: "de-DE",
  },
};
