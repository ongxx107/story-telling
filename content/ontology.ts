import type { OntologyInput } from "@/lib/content/schema";

/**
 * The curated vocabulary the knowledge graph is built from: who appears in the
 * stories, which skills a scene practises, the target words, and the offline
 * activities that carry a skill away from the screen.
 *
 * Original characters and text. Written by hand, not generated.
 */
export const ontology: OntologyInput = {
  characters: [
    {
      id: "tavi",
      name: "Tavi",
      species: { en: "tapir", de: "Tapir" },
      description: {
        en: "A curious and kind young tapir who loves flying a silver kite shaped like the moon, and who asks friends for help when things go wrong.",
        de: "Ein neugieriger, freundlicher junger Tapir, der gern einen silbernen Drachen in Mondform steigen lässt und Freunde um Hilfe bittet, wenn etwas schiefgeht.",
      },
    },
    {
      id: "pim",
      name: "Pim",
      species: { en: "river otter", de: "Flussotter" },
      description: {
        en: "A cheerful otter who lives by the river and builds rafts and ladders. Pim likes to get started right away.",
        de: "Ein fröhlicher Otter, der am Fluss wohnt und Flöße und Leitern baut. Pim legt am liebsten sofort los.",
      },
    },
    {
      id: "ula",
      name: "Ula",
      species: { en: "owl", de: "Eule" },
      description: {
        en: "A quiet owl who lives on the hill. Ula is shy at first, watches carefully and likes to wait for the right moment.",
        de: "Eine stille Eule, die auf dem Hügel wohnt. Ula ist anfangs schüchtern, beobachtet genau und wartet gern auf den richtigen Moment.",
      },
    },
  ],

  skills: [
    {
      id: "listening",
      label: { en: "Listening", de: "Zuhören" },
      description: {
        en: "Paying attention to what someone says before answering.",
        de: "Aufmerksam hinhören, was jemand sagt, bevor man antwortet.",
      },
      activities: ["sound-walk", "talking-spoon"],
    },
    {
      id: "turn-taking",
      label: { en: "Taking turns in conversation", de: "Abwechseln im Gespräch" },
      description: {
        en: "Waiting while someone else speaks and then answering: one talks, the other listens, then they swap.",
        de: "Warten, während jemand anderes spricht, und dann antworten: Einer redet, der andere hört zu, dann wird getauscht.",
      },
      buildsOn: ["listening"],
      activities: ["talking-spoon"],
    },
    {
      id: "explaining-choices",
      label: { en: "Explaining a choice", de: "Eine Entscheidung begründen" },
      description: {
        en: "Saying which option you pick and giving a reason, for example with the word because.",
        de: "Sagen, wofür man sich entscheidet, und einen Grund nennen, zum Beispiel mit dem Wort weil.",
      },
      activities: ["two-path-walk"],
    },
    {
      id: "asking-questions",
      label: { en: "Asking questions", de: "Fragen stellen" },
      description: {
        en: "Asking someone a question to find out what they need, see or think.",
        de: "Jemandem eine Frage stellen, um herauszufinden, was er braucht, sieht oder denkt.",
      },
      buildsOn: ["listening"],
      activities: ["question-game"],
    },
    {
      id: "kind-greetings",
      label: { en: "Greeting kindly", de: "Freundlich begrüßen" },
      description: {
        en: "Saying hello in a gentle way and giving the other person time to answer, especially someone who is shy.",
        de: "Auf sanfte Art Hallo sagen und dem anderen Zeit zum Antworten lassen, besonders wenn jemand schüchtern ist.",
      },
      activities: ["quiet-hello"],
    },
    {
      id: "cooperation",
      label: { en: "Working together", de: "Zusammenarbeiten" },
      description: {
        en: "Doing something together that would be too hard alone, and offering or asking for help.",
        de: "Etwas gemeinsam schaffen, das allein zu schwer wäre, und Hilfe anbieten oder darum bitten.",
      },
      buildsOn: ["asking-questions"],
      activities: ["carry-together"],
    },
    {
      id: "resolving-disagreements",
      label: { en: "Solving a disagreement", de: "Einen Streit lösen" },
      description: {
        en: "When two friends want different things: letting each one speak, then looking for a plan that works for both.",
        de: "Wenn zwei Freunde Verschiedenes wollen: jeden ausreden lassen und dann einen Plan suchen, der für beide passt.",
      },
      buildsOn: ["turn-taking", "cooperation"],
      activities: ["both-ideas-plan", "talking-spoon"],
    },
    {
      id: "sharing-thoughts",
      label: { en: "Sharing what you liked", de: "Erzählen, was dir gefallen hat" },
      description: {
        en: "Telling someone what you enjoyed and saying thank you.",
        de: "Jemandem erzählen, was einem gefallen hat, und Danke sagen.",
      },
      activities: ["thank-you-round"],
    },
  ],

  words: [
    {
      id: "kite",
      term: { en: "kite", de: "Drachen" },
      definition: {
        en: "A light toy that flies on a long string when the wind blows.",
        de: "Ein leichtes Spielzeug, das an einer langen Schnur im Wind fliegt.",
      },
    },
    {
      id: "ribbon",
      term: { en: "ribbon", de: "Band" },
      definition: {
        en: "A long, thin strip of cloth that you can tie into a bow.",
        de: "Ein langer, schmaler Streifen Stoff, den man zu einer Schleife binden kann.",
      },
    },
    {
      id: "gust",
      term: { en: "gust", de: "Windstoß" },
      definition: {
        en: "A sudden, strong puff of wind.",
        de: "Ein plötzlicher, kräftiger Schwall Wind.",
      },
    },
    {
      id: "crossroads",
      term: { en: "crossroads", de: "Weggabelung" },
      definition: {
        en: "A place where a path splits and you choose which way to go.",
        de: "Eine Stelle, an der sich ein Weg teilt und man sich für eine Richtung entscheidet.",
      },
    },
    {
      id: "river",
      term: { en: "river", de: "Fluss" },
      definition: {
        en: "A wide stream of water that flows through the land.",
        de: "Ein breites Wasser, das durch das Land fließt.",
      },
    },
    {
      id: "raft",
      term: { en: "raft", de: "Floß" },
      definition: {
        en: "A flat boat made of logs tied together.",
        de: "Ein flaches Boot aus zusammengebundenen Baumstämmen.",
      },
    },
    {
      id: "heavy",
      term: { en: "heavy", de: "schwer" },
      definition: {
        en: "Hard to lift because it weighs a lot.",
        de: "Kaum hochzuheben, weil es viel wiegt.",
      },
    },
    {
      id: "together",
      term: { en: "together", de: "zusammen" },
      definition: {
        en: "With one another, not alone.",
        de: "Miteinander, nicht allein.",
      },
    },
    {
      id: "hill",
      term: { en: "hill", de: "Hügel" },
      definition: {
        en: "Land that rises higher than the land around it, but smaller than a mountain.",
        de: "Ein Stück Land, das höher ist als seine Umgebung, aber kleiner als ein Berg.",
      },
    },
    {
      id: "shy",
      term: { en: "shy", de: "schüchtern" },
      definition: {
        en: "Feeling a little nervous around others and needing time before talking.",
        de: "Bei anderen ein bisschen aufgeregt sein und Zeit brauchen, bevor man redet.",
      },
    },
    {
      id: "softly",
      term: { en: "softly", de: "leise" },
      definition: {
        en: "In a quiet and gentle way.",
        de: "Auf ruhige und sanfte Art.",
      },
    },
    {
      id: "oak",
      term: { en: "oak", de: "Eiche" },
      definition: {
        en: "A big, strong tree that grows acorns.",
        de: "Ein großer, kräftiger Baum, an dem Eicheln wachsen.",
      },
    },
    {
      id: "tangled",
      term: { en: "tangled", de: "verheddert" },
      definition: {
        en: "Twisted into knots and hard to pull apart.",
        de: "Zu Knoten verdreht und schwer wieder zu lösen.",
      },
    },
    {
      id: "disagree",
      term: { en: "disagree", de: "uneinig sein" },
      definition: {
        en: "To want or think something different from someone else.",
        de: "Etwas anderes wollen oder denken als jemand anderes.",
      },
    },
    {
      id: "take-turns",
      term: { en: "take turns", de: "sich abwechseln" },
      definition: {
        en: "First one, then the other, so that everyone gets a go.",
        de: "Erst der eine, dann der andere, damit jeder einmal drankommt.",
      },
    },
    {
      id: "ladder",
      term: { en: "ladder", de: "Leiter" },
      definition: {
        en: "Two long poles with steps between them for climbing up high.",
        de: "Zwei lange Stangen mit Sprossen dazwischen, auf denen man nach oben klettert.",
      },
    },
    {
      id: "gently",
      term: { en: "gently", de: "vorsichtig" },
      definition: {
        en: "Slowly and carefully, without pulling hard.",
        de: "Langsam und behutsam, ohne fest zu ziehen.",
      },
    },
    {
      id: "moon",
      term: { en: "moon", de: "Mond" },
      definition: {
        en: "The bright round light in the night sky.",
        de: "Das helle runde Licht am Nachthimmel.",
      },
    },
  ],

  themes: [
    {
      id: "friendship",
      label: { en: "Friendship", de: "Freundschaft" },
      description: {
        en: "Making new friends and being a good friend.",
        de: "Neue Freunde finden und ein guter Freund sein.",
      },
    },
    {
      id: "helping",
      label: { en: "Helping each other", de: "Einander helfen" },
      description: {
        en: "Noticing when someone needs a hand and doing something about it.",
        de: "Merken, wenn jemand Unterstützung braucht, und mit anpacken.",
      },
    },
    {
      id: "nature",
      label: { en: "Forest and river", de: "Wald und Fluss" },
      description: {
        en: "Trees, hills, a river and the animals who live there.",
        de: "Bäume, Hügel, ein Fluss und die Tiere, die dort leben.",
      },
    },
    {
      id: "wind-weather",
      label: { en: "Wind and weather", de: "Wind und Wetter" },
      description: {
        en: "What the wind can do: lift a kite, carry it away and bring it back.",
        de: "Was der Wind alles kann: einen Drachen heben, forttragen und zurückbringen.",
      },
    },
    {
      id: "patience",
      label: { en: "Patience", de: "Geduld" },
      description: {
        en: "Waiting calmly for the right moment.",
        de: "Ruhig auf den richtigen Moment warten.",
      },
    },
    {
      id: "feelings",
      label: { en: "Feelings", de: "Gefühle" },
      description: {
        en: "Noticing how you and others feel, such as shy, grumpy or glad.",
        de: "Wahrnehmen, wie man selbst und andere sich fühlen, zum Beispiel schüchtern, grimmig oder froh.",
      },
    },
  ],

  activities: [
    {
      id: "two-path-walk",
      title: { en: "Two-path walk", de: "Zwei-Wege-Spaziergang" },
      description: {
        en: "On your next walk, stop where the way splits. Let your child choose a way and tell you why. Then you choose the next one and give your reason.",
        de: "Bleibt beim nächsten Spaziergang dort stehen, wo sich der Weg teilt. Dein Kind sucht einen Weg aus und sagt, warum. Den nächsten Weg wählst du und nennst deinen Grund.",
      },
      minutes: 10,
    },
    {
      id: "carry-together",
      title: { en: "Carry it together", de: "Gemeinsam tragen" },
      description: {
        en: "Pick something big but light, like a laundry basket or a pile of cushions, and carry it together. Count one, two, three before you lift.",
        de: "Sucht etwas Großes, aber Leichtes aus, etwa einen Wäschekorb oder einen Kissenstapel, und tragt es zusammen. Zählt vor dem Anheben eins, zwei, drei.",
      },
      minutes: 5,
    },
    {
      id: "quiet-hello",
      title: { en: "The quiet hello", de: "Das leise Hallo" },
      description: {
        en: "Play with soft toys and decide that one of them is shy. Practise saying hello softly, waiting, and then asking a small question.",
        de: "Spielt mit Kuscheltieren und bestimmt, dass eines schüchtern ist. Übt, leise Hallo zu sagen, zu warten und dann eine kleine Frage zu stellen.",
      },
      minutes: 5,
    },
    {
      id: "talking-spoon",
      title: { en: "The talking spoon", de: "Der Erzähllöffel" },
      description: {
        en: "At the table, pass a wooden spoon around. Whoever holds the spoon talks, and everyone else listens until the spoon moves on.",
        de: "Gebt am Tisch einen Holzlöffel herum. Wer den Löffel hält, erzählt, und alle anderen hören zu, bis der Löffel weiterwandert.",
      },
      minutes: 10,
    },
    {
      id: "both-ideas-plan",
      title: { en: "A plan with both ideas", de: "Ein Plan mit beiden Ideen" },
      description: {
        en: "When two wishes clash, such as which game to play, draw both and look for a plan that has a part of each.",
        de: "Wenn zwei Wünsche nicht zusammenpassen, etwa welches Spiel gespielt wird, malt beide auf und sucht einen Plan, in dem von jedem etwas vorkommt.",
      },
      minutes: 10,
    },
    {
      id: "thank-you-round",
      title: { en: "Thank-you round", de: "Dankeschön-Runde" },
      description: {
        en: "At bedtime, each of you names one thing from the day you liked and one person you would like to thank.",
        de: "Vor dem Schlafengehen nennt jeder eine Sache, die ihm am Tag gefallen hat, und einen Menschen, dem er danken möchte.",
      },
      minutes: 5,
    },
    {
      id: "sound-walk",
      title: { en: "Listening walk", de: "Lausch-Spaziergang" },
      description: {
        en: "Stand still outside for one minute with your eyes closed. Then tell each other every sound you heard.",
        de: "Bleibt draußen eine Minute lang mit geschlossenen Augen stehen. Erzählt euch danach jedes Geräusch, das ihr gehört habt.",
      },
      minutes: 5,
    },
    {
      id: "question-game",
      title: { en: "The question game", de: "Das Fragespiel" },
      description: {
        en: "Hide a small object in your hands. Your child finds out what it is only by asking questions. Then swap roles.",
        de: "Versteck einen kleinen Gegenstand in deinen Händen. Dein Kind findet nur durch Fragen heraus, was es ist. Danach tauscht ihr die Rollen.",
      },
      minutes: 10,
    },
  ],
};
