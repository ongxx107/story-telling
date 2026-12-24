import type { StoryInput } from "@/lib/content/schema";

/**
 * "Tavi and the Moon Kite": an original short story with two paths that meet
 * again, six questions (five on either path) and one ending.
 *
 * Authoring rules followed here (see docs/SAFETY.md):
 * - every reply is written out; nothing is generated at runtime
 * - no choice is wrong, and an unmatched answer never ends the story
 * - characters point towards real people ("tell someone at home"), and never
 *   ask the child to come back, keep a secret or stay longer
 * - the only thing a story may remember is a fictional choice (the ribbon)
 */
export const moonKite: StoryInput = {
  id: "moon-kite",
  version: 1,
  title: { en: "Tavi and the Moon Kite", de: "Tavi und der Monddrachen" },
  summary: {
    en: "A gust of wind carries Tavi's silver kite into the Old Oak. On the way there, Tavi meets a busy otter and a shy owl, and needs help choosing a path, saying hello and settling a disagreement.",
    de: "Ein Windstoß trägt Tavis silbernen Drachen in die Alte Eiche. Auf dem Weg dorthin trifft Tavi einen fleißigen Otter und eine schüchterne Eule und braucht Hilfe beim Aussuchen des Weges, beim Begrüßen und beim Schlichten eines Streits.",
  },
  ageBands: ["3-4", "5-6"],
  estMinutes: 7,
  start: "hello-tavi",
  cover: { backdrop: "meadow", characters: ["tavi"], kite: "flying" },
  persistentFlags: {
    ribbon: {
      red: { en: "the red ribbon", de: "das rote Band" },
      blue: { en: "the blue ribbon", de: "das blaue Band" },
      yellow: { en: "the yellow ribbon", de: "das gelbe Band" },
    },
  },
  scenes: [
    {
      key: "hello-tavi",
      title: { en: "A ribbon for the kite", de: "Ein Band für den Drachen" },
      kind: "question",
      art: { backdrop: "meadow", characters: ["tavi"], kite: "held" },
      speaker: "tavi",
      recall: {
        flag: "ribbon",
        text: {
          en: "Last time, we tied {value} to my kite. It looked wonderful!",
          de: "Letztes Mal haben wir {value} an meinen Drachen gebunden. Das sah wunderschön aus!",
        },
      },
      narration: {
        en: "This is Tavi, a little tapir with a big silver kite. The kite is shaped like the moon. “Hello!” says Tavi. “My kite still needs a ribbon on its tail.”",
        de: "Das ist Tavi, ein kleiner Tapir mit einem großen silbernen Drachen. Der Drachen sieht aus wie der Mond. „Hallo!“, sagt Tavi. „Mein Drachen braucht noch ein Band am Schwanz.“",
      },
      prompt: {
        en: "Which ribbon shall we tie on: the red one, the blue one or the yellow one?",
        de: "Welches Band binden wir an: das rote, das blaue oder das gelbe?",
      },
      skills: ["turn-taking"],
      vocabulary: ["kite", "ribbon"],
      themes: ["friendship"],
      choices: [
        {
          key: "ribbon-red",
          icon: "🔴",
          label: { en: "The red ribbon", de: "Das rote Band" },
          examples: {
            en: ["the red one", "red", "I want red", "the red ribbon please", "let's take the red one", "red is my favourite"],
            de: ["das rote", "rot", "ich möchte rot", "das rote Band bitte", "wir nehmen das rote", "rot ist meine Lieblingsfarbe"],
          },
          keywords: { en: ["red"], de: ["rot", "rote", "roten", "rotes"] },
          reply: {
            en: "A red ribbon! Now we will spot my kite from far away.",
            de: "Ein rotes Band! Jetzt sehen wir meinen Drachen schon von Weitem.",
          },
          next: "gust",
          sets: { ribbon: "red" },
        },
        {
          key: "ribbon-blue",
          icon: "🔵",
          label: { en: "The blue ribbon", de: "Das blaue Band" },
          examples: {
            en: ["the blue one", "blue", "I want blue", "the blue ribbon please", "let's take the blue one", "blue is my favourite"],
            de: ["das blaue", "blau", "ich möchte blau", "das blaue Band bitte", "wir nehmen das blaue", "blau ist meine Lieblingsfarbe"],
          },
          keywords: { en: ["blue"], de: ["blau", "blaue", "blauen", "blaues"] },
          reply: {
            en: "A blue ribbon! Blue like the sky my kite loves.",
            de: "Ein blaues Band! Blau wie der Himmel, den mein Drachen so mag.",
          },
          next: "gust",
          sets: { ribbon: "blue" },
        },
        {
          key: "ribbon-yellow",
          icon: "🟡",
          label: { en: "The yellow ribbon", de: "Das gelbe Band" },
          examples: {
            en: ["the yellow one", "yellow", "I want yellow", "the yellow ribbon please", "let's take the yellow one", "yellow is my favourite"],
            de: ["das gelbe", "gelb", "ich möchte gelb", "das gelbe Band bitte", "wir nehmen das gelbe", "gelb ist meine Lieblingsfarbe"],
          },
          keywords: { en: ["yellow"], de: ["gelb", "gelbe", "gelben", "gelbes"] },
          reply: {
            en: "A yellow ribbon! It shines like a little sun.",
            de: "Ein gelbes Band! Es leuchtet wie eine kleine Sonne.",
          },
          next: "gust",
          sets: { ribbon: "yellow" },
        },
      ],
      fallback: {
        mode: "clarify",
        clarify: {
          en: "I didn't quite catch that. Tap the ribbon you like best.",
          de: "Das habe ich nicht ganz verstanden. Tippe auf das Band, das dir am besten gefällt.",
        },
        reply: {
          en: "Let's take the red one together. Red like a ripe apple!",
          de: "Nehmen wir zusammen das rote. Rot wie ein reifer Apfel!",
        },
        choice: "ribbon-red",
      },
    },

    {
      key: "gust",
      title: { en: "The gust of wind", de: "Der Windstoß" },
      kind: "narration",
      art: { backdrop: "meadow", characters: ["tavi"], kite: "flying" },
      narration: {
        en: "Tavi runs across the meadow and the moon kite climbs into the sky. Then a gust of wind comes. Whoosh! The string slips away. The kite sails over the forest and lands in the top of the Old Oak.",
        de: "Tavi rennt über die Wiese, und der Monddrachen steigt hoch in den Himmel. Da kommt ein Windstoß. Hui! Die Schnur rutscht weg. Der Drachen segelt über den Wald und landet ganz oben in der Alten Eiche.",
      },
      vocabulary: ["gust"],
      themes: ["wind-weather"],
      next: "forest-crossroads",
    },

    {
      key: "forest-crossroads",
      title: { en: "The crossroads in the forest", de: "Die Weggabelung im Wald" },
      kind: "question",
      art: { backdrop: "crossroads", characters: ["tavi"] },
      speaker: "tavi",
      narration: {
        en: "Tavi walks into the forest and comes to a crossroads. The left path runs down to the river. The right path climbs up the hill. Both lead to the Old Oak.",
        de: "Tavi geht in den Wald und kommt an eine Weggabelung. Der linke Weg führt hinunter zum Fluss. Der rechte Weg führt hinauf auf den Hügel. Beide führen zur Alten Eiche.",
      },
      prompt: {
        en: "Which way should we go: left to the river, or right up the hill?",
        de: "Welchen Weg sollen wir nehmen: links zum Fluss oder rechts auf den Hügel?",
      },
      skills: ["explaining-choices"],
      vocabulary: ["crossroads", "river", "hill"],
      themes: ["nature"],
      choices: [
        {
          key: "chose-left-path",
          icon: "🏞️",
          label: { en: "Left, to the river", de: "Links, zum Fluss" },
          examples: {
            en: ["left", "let's go left", "to the river", "the river path", "I want to go to the river", "down to the water", "left because I like water"],
            de: ["links", "wir gehen nach links", "zum Fluss", "den Weg zum Fluss", "ich will zum Fluss", "runter zum Wasser", "links, weil ich Wasser mag"],
          },
          keywords: { en: ["left", "river", "water"], de: ["links", "linke", "linken", "fluss", "wasser"] },
          reply: {
            en: "Left it is, down to the river! I can already hear the water.",
            de: "Also links, hinunter zum Fluss! Ich höre schon das Wasser.",
          },
          next: "river-bank",
          sets: { path: "river" },
        },
        {
          key: "chose-right-path",
          icon: "⛰️",
          label: { en: "Right, up the hill", de: "Rechts, auf den Hügel" },
          examples: {
            en: ["right", "let's go right", "up the hill", "the hill path", "I want to climb the hill", "to the top", "right because we can see far"],
            de: ["rechts", "wir gehen nach rechts", "auf den Hügel", "den Weg zum Hügel", "ich will auf den Hügel klettern", "nach oben", "rechts, weil man weit sehen kann"],
          },
          keywords: { en: ["right", "hill"], de: ["rechts", "rechte", "rechten", "hügel", "berg"] },
          reply: {
            en: "Right it is, up the hill! From the top we can see the whole forest.",
            de: "Also rechts, hinauf auf den Hügel! Von oben sehen wir den ganzen Wald.",
          },
          next: "hill-top",
          sets: { path: "hill" },
        },
      ],
      fallback: {
        mode: "clarify",
        clarify: {
          en: "Hmm, I'm not sure which way you mean. Tap the river or the hill.",
          de: "Hm, ich weiß nicht genau, welchen Weg du meinst. Tippe auf den Fluss oder den Hügel.",
        },
        reply: {
          en: "Let's try the river path together. We can take the hill another day.",
          de: "Probieren wir zusammen den Weg zum Fluss. Den Hügel nehmen wir ein anderes Mal.",
        },
        choice: "chose-left-path",
      },
    },

    {
      key: "river-bank",
      title: { en: "Pim and the heavy log", de: "Pim und der schwere Baumstamm" },
      kind: "question",
      art: { backdrop: "river", characters: ["tavi", "pim"] },
      speaker: "tavi",
      narration: {
        en: "At the river, an otter is building a raft. “Hello, I'm Pim!” he calls. “My raft is almost ready, but this last log is too heavy for me alone.”",
        de: "Am Fluss baut ein Otter ein Floß. „Hallo, ich bin Pim!“, ruft er. „Mein Floß ist fast fertig, aber dieser letzte Baumstamm ist zu schwer für mich allein.“",
      },
      prompt: {
        en: "The log is too heavy for Pim alone. What could we do?",
        de: "Der Baumstamm ist zu schwer für Pim allein. Was könnten wir tun?",
      },
      skills: ["cooperation", "asking-questions"],
      vocabulary: ["raft", "heavy", "together"],
      themes: ["helping", "friendship"],
      choices: [
        {
          key: "help-carry",
          icon: "🤝",
          label: { en: "Carry it together", de: "Zusammen tragen" },
          examples: {
            en: ["carry it together", "we can help him", "let's lift it together", "we help carry the log", "all together", "I can help carry"],
            de: ["zusammen tragen", "wir können ihm helfen", "wir heben ihn zusammen", "wir helfen den Stamm tragen", "alle zusammen", "ich kann tragen helfen"],
          },
          keywords: { en: ["together", "carry", "lift"], de: ["zusammen", "gemeinsam", "tragen", "heben"] },
          reply: {
            en: "“One, two, three, lift!” Together the log feels light. “Thank you!” says Pim. “Hop on, I'll take you across.”",
            de: "„Eins, zwei, drei, hoch!“ Zusammen fühlt sich der Stamm ganz leicht an. „Danke!“, sagt Pim. „Steigt auf, ich bringe euch hinüber.“",
          },
          next: "old-oak-with-pim",
          skill: "cooperation",
        },
        {
          key: "ask-how-to-help",
          icon: "❓",
          label: { en: "Ask Pim how we can help", de: "Pim fragen, wie wir helfen können" },
          examples: {
            en: ["ask him what he needs", "ask Pim how we can help", "what can we do, Pim", "how can we help you", "let's ask him", "do you need help"],
            de: ["frag ihn, was er braucht", "Pim fragen, wie wir helfen können", "was können wir tun, Pim", "wie können wir dir helfen", "wir fragen ihn", "brauchst du Hilfe"],
          },
          keywords: { en: ["ask"], de: ["fragen", "frag", "frage"] },
          reply: {
            en: "“How can we help you, Pim?” asks Tavi. Pim smiles. “Could you hold that end? Asking first was kind.” Soon the raft is ready. “Hop on!”",
            de: "„Wie können wir dir helfen, Pim?“, fragt Tavi. Pim lächelt. „Könnt ihr das Ende dort halten? Schön, dass ihr erst gefragt habt.“ Bald ist das Floß fertig. „Steigt auf!“",
          },
          next: "old-oak-with-pim",
          skill: "asking-questions",
        },
      ],
      fallback: {
        mode: "clarify",
        clarify: {
          en: "I'm not sure I understood. Should we carry the log together, or ask Pim how we can help?",
          de: "Ich habe dich nicht ganz verstanden. Sollen wir den Stamm zusammen tragen oder Pim fragen, wie wir helfen können?",
        },
        reply: {
          en: "Let's carry it together. One, two, three, lift! “Thank you!” says Pim. “Hop on, I'll take you across.”",
          de: "Tragen wir ihn zusammen. Eins, zwei, drei, hoch! „Danke!“, sagt Pim. „Steigt auf, ich bringe euch hinüber.“",
        },
        choice: "help-carry",
      },
    },

    {
      key: "hill-top",
      title: { en: "Ula on the hill", de: "Ula auf dem Hügel" },
      kind: "question",
      art: { backdrop: "hill", characters: ["tavi", "ula"] },
      speaker: "tavi",
      narration: {
        en: "At the top of the hill sits an owl. She hides her face behind one wing. “That is Ula,” whispers Tavi. “She is shy. She needs a little time with new friends.”",
        de: "Oben auf dem Hügel sitzt eine Eule. Sie versteckt ihr Gesicht hinter einem Flügel. „Das ist Ula“, flüstert Tavi. „Sie ist schüchtern. Bei neuen Freunden braucht sie ein bisschen Zeit.“",
      },
      prompt: {
        en: "How could we say hello to Ula?",
        de: "Wie könnten wir Ula begrüßen?",
      },
      skills: ["kind-greetings", "asking-questions"],
      vocabulary: ["shy", "softly"],
      themes: ["feelings", "friendship"],
      choices: [
        {
          key: "soft-hello",
          icon: "👋",
          label: { en: "Say hello softly and wait", de: "Leise Hallo sagen und warten" },
          examples: {
            en: ["say hello softly", "hello Ula", "say hi quietly", "wave and wait", "be quiet and say hello", "whisper hello"],
            de: ["leise Hallo sagen", "hallo Ula", "ganz leise hallo", "winken und warten", "leise sein und Hallo sagen", "Hallo flüstern"],
          },
          keywords: { en: ["hello", "hi", "softly", "quietly", "wave", "whisper"], de: ["hallo", "leise", "winken", "flüstern"] },
          reply: {
            en: "“Hello, Ula,” says Tavi softly. Then Tavi waits. Slowly, Ula peeks over her wing. “Hello,” she says. “I saw a silver kite fly by. I can show you the way.”",
            de: "„Hallo, Ula“, sagt Tavi leise. Dann wartet Tavi. Langsam schaut Ula über ihren Flügel. „Hallo“, sagt sie. „Ich habe einen silbernen Drachen vorbeifliegen sehen. Ich zeige euch den Weg.“",
          },
          next: "old-oak-with-ula",
          skill: "kind-greetings",
        },
        {
          key: "ask-about-view",
          icon: "🔭",
          label: { en: "Ask what she can see", de: "Fragen, was sie sieht" },
          examples: {
            en: ["ask what she is looking at", "what can you see, Ula", "ask her a question", "did you see my kite", "ask if she saw the kite", "what are you watching"],
            de: ["fragen, was sie anschaut", "was siehst du, Ula", "ihr eine Frage stellen", "hast du meinen Drachen gesehen", "fragen, ob sie den Drachen gesehen hat", "was beobachtest du"],
          },
          keywords: { en: ["ask"], de: ["fragen", "frag", "frage"] },
          reply: {
            en: "“Ula, what can you see from up here?” asks Tavi. Ula lowers her wing. “I can see everything,” she says proudly. “Even a silver kite in the Old Oak. Come, I'll show you.”",
            de: "„Ula, was siehst du von hier oben?“, fragt Tavi. Ula lässt den Flügel sinken. „Ich sehe alles“, sagt sie stolz. „Sogar einen silbernen Drachen in der Alten Eiche. Kommt, ich zeige ihn euch.“",
          },
          next: "old-oak-with-ula",
          skill: "asking-questions",
        },
      ],
      fallback: {
        mode: "clarify",
        clarify: {
          en: "I'm not sure I understood. Should we say hello softly, or ask Ula what she can see?",
          de: "Ich habe dich nicht ganz verstanden. Sollen wir leise Hallo sagen oder Ula fragen, was sie sieht?",
        },
        reply: {
          en: "Let's say hello softly and wait. “Hello, Ula.” Slowly, Ula peeks over her wing. “Hello,” she says. “I saw a silver kite. I can show you the way.”",
          de: "Sagen wir leise Hallo und warten. „Hallo, Ula.“ Langsam schaut Ula über ihren Flügel. „Hallo“, sagt sie. „Ich habe einen silbernen Drachen gesehen. Ich zeige euch den Weg.“",
        },
        choice: "soft-hello",
      },
    },

    {
      key: "old-oak-with-pim",
      title: { en: "At the Old Oak", de: "An der Alten Eiche" },
      kind: "narration",
      art: { backdrop: "oak", characters: ["tavi", "pim", "ula"], kite: "stuck" },
      narration: {
        en: "The raft glides across the river and bumps the shore beside the Old Oak. There is the moon kite, high in the branches, its string all tangled. On a branch nearby sits an owl. “I am Ula,” she says softly. “I watched your kite land.”",
        de: "Das Floß gleitet über den Fluss und stößt neben der Alten Eiche ans Ufer. Da ist der Monddrachen, hoch oben in den Ästen, die Schnur ganz verheddert. Auf einem Ast in der Nähe sitzt eine Eule. „Ich bin Ula“, sagt sie leise. „Ich habe gesehen, wie dein Drachen gelandet ist.“",
      },
      vocabulary: ["oak", "tangled"],
      themes: ["nature"],
      next: "disagreement",
    },

    {
      key: "old-oak-with-ula",
      title: { en: "At the Old Oak", de: "An der Alten Eiche" },
      kind: "narration",
      art: { backdrop: "oak", characters: ["tavi", "pim", "ula"], kite: "stuck" },
      narration: {
        en: "Ula flies ahead and Tavi follows her down the hill to the Old Oak. There is the moon kite, high in the branches, its string all tangled. By the roots, an otter climbs out of the stream. “I'm Pim,” he says. “I can build anything. Need a hand?”",
        de: "Ula fliegt voraus, und Tavi folgt ihr den Hügel hinunter zur Alten Eiche. Da ist der Monddrachen, hoch oben in den Ästen, die Schnur ganz verheddert. Bei den Wurzeln klettert ein Otter aus dem Bach. „Ich bin Pim“, sagt er. „Ich kann alles bauen. Braucht ihr Hilfe?“",
      },
      vocabulary: ["oak", "tangled"],
      themes: ["nature"],
      next: "disagreement",
    },

    {
      key: "disagreement",
      title: { en: "Two ideas, one kite", de: "Zwei Ideen, ein Drachen" },
      kind: "question",
      art: { backdrop: "oak", characters: ["tavi", "pim", "ula"], kite: "stuck" },
      speaker: "tavi",
      narration: {
        en: "“Let's build a ladder and climb up right now!” says Pim. “No, let's wait for the evening wind to blow it free,” says Ula. They both talk at once, louder and louder. Now Pim looks grumpy, and Ula hides behind her wing again.",
        de: "„Wir bauen eine Leiter und klettern sofort hinauf!“, sagt Pim. „Nein, wir warten auf den Abendwind, der pustet ihn frei“, sagt Ula. Beide reden gleichzeitig, immer lauter. Jetzt schaut Pim grimmig, und Ula versteckt sich wieder hinter ihrem Flügel.",
      },
      prompt: {
        en: "Oh dear. They both want to help, but they disagree. What could we do?",
        de: "Oje. Beide wollen helfen, aber sie sind sich uneinig. Was könnten wir tun?",
      },
      skills: ["resolving-disagreements", "turn-taking"],
      vocabulary: ["disagree", "take-turns", "ladder"],
      themes: ["feelings", "patience"],
      choices: [
        {
          key: "take-turns",
          icon: "🔁",
          label: { en: "Let each one speak in turn", de: "Nacheinander sprechen lassen" },
          examples: {
            en: ["take turns", "one at a time", "let them talk one after the other", "first Pim, then Ula", "they should listen to each other", "everyone gets a turn"],
            de: ["abwechseln", "einer nach dem anderen", "nacheinander reden lassen", "erst Pim, dann Ula", "sie sollen einander zuhören", "jeder kommt einmal dran"],
          },
          keywords: { en: ["turns", "turn", "listen"], de: ["abwechseln", "nacheinander", "zuhören"] },
          reply: {
            en: "“One at a time, please,” says Tavi. “Pim first, then Ula.” Pim explains his ladder. Ula explains the wind. Now that they have listened, each idea sounds good.",
            de: "„Einer nach dem anderen, bitte“, sagt Tavi. „Erst Pim, dann Ula.“ Pim erklärt seine Leiter. Ula erklärt den Wind. Jetzt, wo sie einander zugehört haben, klingt jede Idee gut.",
          },
          next: "kite-rescue",
          skill: "turn-taking",
        },
        {
          key: "combine-ideas",
          icon: "🧩",
          label: { en: "Use both ideas together", de: "Beide Ideen zusammen nutzen" },
          examples: {
            en: ["do both", "use both ideas", "build the ladder and wait for the wind", "mix the two ideas", "both together", "why not both"],
            de: ["beides machen", "beide Ideen nehmen", "die Leiter bauen und auf den Wind warten", "die zwei Ideen mischen", "beides zusammen", "warum nicht beides"],
          },
          keywords: { en: ["both"], de: ["beide", "beides", "beiden"] },
          reply: {
            en: "“What if we use both ideas?” asks Tavi. Pim and Ula look at each other. “A ladder and the wind,” says Pim. “That could work,” says Ula, and she smiles.",
            de: "„Und wenn wir beide Ideen nehmen?“, fragt Tavi. Pim und Ula schauen sich an. „Eine Leiter und der Wind“, sagt Pim. „Das könnte klappen“, sagt Ula und lächelt.",
          },
          next: "kite-rescue",
          skill: "resolving-disagreements",
        },
      ],
      fallback: {
        mode: "clarify",
        clarify: {
          en: "That's a tricky one. Should they speak one at a time, or should we use both ideas together?",
          de: "Das ist knifflig. Sollen sie nacheinander sprechen, oder nehmen wir beide Ideen zusammen?",
        },
        reply: {
          en: "Let's ask them to speak one at a time. “Pim first, then Ula,” says Tavi. Now that they have listened, each idea sounds good.",
          de: "Bitten wir sie, nacheinander zu sprechen. „Erst Pim, dann Ula“, sagt Tavi. Jetzt, wo sie einander zugehört haben, klingt jede Idee gut.",
        },
        choice: "take-turns",
      },
    },

    {
      key: "kite-rescue",
      title: { en: "The rescue plan", de: "Der Rettungsplan" },
      kind: "narration",
      art: { backdrop: "oak", characters: ["tavi", "pim", "ula"], kite: "free" },
      narration: {
        en: "So they make a plan with a part for everyone. Pim builds a little ladder and holds it steady. Ula watches the leaves. “Now, the wind is coming!” she calls. Tavi climbs up and pulls the string gently. The moon kite slips free!",
        de: "Also machen sie einen Plan, bei dem jeder etwas tut. Pim baut eine kleine Leiter und hält sie fest. Ula beobachtet die Blätter. „Jetzt, der Wind kommt!“, ruft sie. Tavi klettert hinauf und zieht vorsichtig an der Schnur. Der Monddrachen ist frei!",
      },
      skills: ["cooperation"],
      vocabulary: ["ladder", "gently"],
      themes: ["helping", "patience"],
      next: "moon-rise",
    },

    {
      key: "moon-rise",
      title: { en: "Moonrise", de: "Der Mond geht auf" },
      kind: "question",
      art: { backdrop: "night", characters: ["tavi", "pim", "ula"], kite: "flying" },
      speaker: "tavi",
      narration: {
        en: "The sun goes down and the real moon rises. High above the meadow, the moon kite shines right beside it. Pim and Ula hold the string together.",
        de: "Die Sonne geht unter, und der echte Mond geht auf. Hoch über der Wiese leuchtet der Monddrachen gleich daneben. Pim und Ula halten die Schnur zusammen.",
      },
      prompt: {
        en: "What a day! Which part of our adventure did you like best?",
        de: "Was für ein Tag! Was hat dir an unserem Abenteuer am besten gefallen?",
      },
      skills: ["sharing-thoughts"],
      vocabulary: ["moon"],
      themes: ["friendship"],
      choices: [
        {
          key: "liked-friends",
          icon: "🫶",
          label: { en: "Meeting new friends", de: "Neue Freunde treffen" },
          examples: {
            en: ["meeting Pim", "the owl", "the otter", "making new friends", "I liked Ula", "the friends"],
            de: ["Pim treffen", "die Eule", "der Otter", "neue Freunde finden", "ich mochte Ula", "die Freunde"],
          },
          keywords: { en: ["friends", "friend", "pim", "ula", "owl", "otter"], de: ["freunde", "freund", "pim", "ula", "eule", "otter"] },
          reply: {
            en: "I liked that best too. This morning I did not know Pim and Ula, and now we are friends.",
            de: "Das hat mir auch am besten gefallen. Heute Morgen kannte ich Pim und Ula noch nicht, und jetzt sind wir Freunde.",
          },
          next: "goodnight",
        },
        {
          key: "liked-journey",
          icon: "🧭",
          label: { en: "The way through the forest", de: "Der Weg durch den Wald" },
          examples: {
            en: ["the river", "the raft", "the hill", "walking through the forest", "choosing the path", "the boat ride"],
            de: ["der Fluss", "das Floß", "der Hügel", "durch den Wald gehen", "den Weg aussuchen", "die Floßfahrt"],
          },
          keywords: { en: ["river", "raft", "hill", "forest", "path", "boat"], de: ["fluss", "floß", "hügel", "wald", "weg", "boot"] },
          reply: {
            en: "Yes, what a journey! You chose the way, and that helped a lot.",
            de: "Ja, was für eine Reise! Du hast den Weg ausgesucht, und das hat sehr geholfen.",
          },
          next: "goodnight",
        },
        {
          key: "liked-rescue",
          icon: "🪁",
          label: { en: "Getting the kite back", de: "Den Drachen zurückholen" },
          examples: {
            en: ["saving the kite", "when the kite came free", "the kite flying", "getting the kite down", "the ladder", "the kite"],
            de: ["den Drachen retten", "als der Drachen frei war", "wie der Drachen fliegt", "den Drachen runterholen", "die Leiter", "der Drachen"],
          },
          keywords: { en: ["kite", "ladder"], de: ["drachen", "leiter"] },
          reply: {
            en: "Me too! We only got the kite back because everyone helped.",
            de: "Mir auch! Wir haben den Drachen nur zurückbekommen, weil alle geholfen haben.",
          },
          next: "goodnight",
        },
      ],
      fallback: {
        mode: "accept",
        clarify: {
          en: "You can tell me, or tap a picture.",
          de: "Du kannst es mir sagen oder auf ein Bild tippen.",
        },
        reply: {
          en: "Thank you for telling me! I liked every part, because we did it together.",
          de: "Danke, dass du es mir erzählt hast! Mir hat alles gefallen, weil wir es zusammen gemacht haben.",
        },
        choice: "liked-friends",
      },
    },

    {
      key: "goodnight",
      title: { en: "Good night", de: "Gute Nacht" },
      kind: "ending",
      art: { backdrop: "night", characters: ["tavi", "pim", "ula"], kite: "flying" },
      speaker: "tavi",
      narration: {
        en: "“Thank you for helping me today,” says Tavi. “Now it is time to rest, and to tell someone at home about our adventure.” Pim waves. Ula hoots softly. Good night!",
        de: "„Danke, dass du mir heute geholfen hast“, sagt Tavi. „Jetzt ist es Zeit, sich auszuruhen und jemandem zu Hause von unserem Abenteuer zu erzählen.“ Pim winkt. Ula ruft leise „Huhu“. Gute Nacht!",
      },
      themes: ["friendship"],
      invitation: {
        en: "Something to try away from the screen:",
        de: "Etwas zum Ausprobieren ohne Bildschirm:",
      },
      activity: "two-path-walk",
    },
  ],
};
