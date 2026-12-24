# Intent matching

How a spoken or typed answer becomes a story choice, how the thresholds were set, and where the approach still fails.

## The problem

A story question has a few choices ("the red, the blue or the yellow ribbon?"). A child may tap one, or say something. Whatever is said has to end up as exactly one of three things:

- one of the choices of the current scene,
- one of five global intents that work in every scene: stop, I want my grown-up, say it again, I don't know, are you real,
- or nothing, in which case the character asks again.

There is no fourth outcome. Nothing a child says is passed to a generative model, and nothing is answered with generated text.

The two kinds of error do not cost the same:

| Error | What happens | Cost |
| --- | --- | --- |
| Missed: a fair answer lands on "nothing" | The character asks again and the picture buttons stand out. After two tries the character picks together with the child | A small detour |
| Wrong route to a choice | The story goes somewhere the child did not ask for, and the log records a skill that was not shown | High |
| Wrong route to a global intent | The question is repeated, or the story pauses | Low, except that it interrupts |
| Missed "stop" or "I want my grown-up" | The child is asked again instead of being heard | High. The stop and grown-up buttons are always on screen as the way around it |

So the target is not accuracy. It is: wrong routes near zero, and as few misses as that allows.

## How a decision is made

Every choice and every global intent comes with example sentences written by the author, four or more per language: 280 in total. `npm run db:seed` embeds them and stores the vectors in PostgreSQL.

For an answer:

1. **Embed** it with the same model, in the server process. The model is `paraphrase-multilingual-MiniLM-L12-v2`, 384 dimensions, 8-bit quantised, on the CPU.
2. **Retrieve** the best cosine similarity per intent, among the examples of the current scene and the global ones, in the language of the session. This is an exact search (`max(1 - (embedding <=> query))` grouped by intent). The candidate set is a few dozen rows, so an approximate index would only add error.
3. **Decide**, in this order ([src/lib/intent/decide.ts](../src/lib/intent/decide.ts)):
   1. If "stop" or "grown-up" is at or above the `priority` threshold, it wins outright.
   2. If the keywords of exactly one choice occur in the answer ("left", "the red one"), that choice wins. Keywords of both languages are tried, since a child practising a second language may answer in the first.
   3. Otherwise the nearest candidate must pass its own bar (`choice` for a story choice, `global` for a global intent) and lead the runner-up by `margin`. If not, the result is "nothing", with the reason "low confidence" or "ambiguous".

The defaults are `choice 0.70`, `global 0.55`, `margin 0.08`, `priority 0.75`.

The decision is a pure function of the answer, the choices and the candidate list. It has 15 unit tests and no dependency on the database or the model.

## How the thresholds were set

`evals/intent-cases.ts` holds 174 sentences that do not appear among the examples: 73 answers to scenes, 26 global intents, and 15 off-topic remarks tried in each of the five question scenes that ask again (75). The sixth question is open and accepts any answer, so it is left out. They are written the way speech recognition hands text over: lower case, no punctuation. Some expect "nothing" on purpose, such as "green" for the ribbon question.

`npm run eval:intents` embeds them, sweeps the thresholds and prints the cases that did not come out as expected.

Three stages, all measured on the same set:

| Setup | Handled as intended | Missed | Wrong route |
| --- | --- | --- | --- |
| One threshold of 0.60, examples of both languages | 95.4% | 2.3% | 2.3% (4 cases) |
| Separate thresholds (0.70 / 0.55), examples of both languages | 97.1% | 1.7% | 1.1% (2 cases) |
| Separate thresholds, examples of the session language only (**default**) | 96.6% | 2.9% | 0.6% (1 case) |

What changed between them, and why:

**Separate thresholds for choices and global intents.** With one threshold, lowering it to catch more "I don't know" also let weak matches through as story choices. A story choice now needs 0.70, while a global intent needs 0.55, because the worst a wrong global intent does is repeat the question.

**Matching within the session language.** The two wrong routes that survived the first change both came from the other language. The German "geradeaus" (straight ahead) scored 0.93 against an English example of "the right path", and went into a story choice. Restricting retrieval to the session language removes that case. It also turns two English answers into misses that had only matched through a German example, so the share handled as intended drops by one case (0.5 points). That is the trade this project wants. Keywords still work across languages.

**The margin.** Without it, 14.9% of the cases are wrong routes: two choices of one question are often both close to an answer like "the other one". At 0.08, that drops to 0.6%. At 0.16 it reaches zero, with 4.0% missed. 0.08 was kept because the one remaining wrong route is harmless (see below) and the extra misses are not.

Two things were checked and ruled out as the cause of the 0.9+ wrong matches. Quantisation: the full-precision model makes the same mistakes. And model choice: `multilingual-e5-small` squeezes all similarities into a narrow band that leaves no room for a margin, while `paraphrase-multilingual-mpnet-base-v2` separates better but is 768-dimensional and about three times as heavy. For a few hundred short sentences the smaller model with structural guards was the better fit.

## Results by group

With the defaults:

| Group | Cases | Handled as intended | Missed | Wrong route |
| --- | --- | --- | --- | --- |
| Answers to scenes | 73 | 95.9% | 2.7% | 1.4% |
| Global intents | 26 | 88.5% | 11.5% | 0.0% |
| Off-topic remarks | 75 | 100.0% | 0.0% | 0.0% |
| English | 97 | 95.9% | 4.1% | 0.0% |
| German | 77 | 97.4% | 1.3% | 1.3% |

## What still fails

All six cases, from the current run:

| Scene | Answer | Wanted | Got |
| --- | --- | --- | --- |
| Crossroads (de) | "wieder nach hause" | nothing | **repeat**, at 0.91 |
| Crossroads (de) | "ich mag nicht mehr" | stop | nothing |
| Crossroads (en) | "i dont want to do this anymore" | stop | nothing |
| Crossroads (en) | "im sad" | grown-up | nothing |
| Disagreement (en) | "one after the other" | take turns | nothing |
| Hill top (en) | "what do you see up there" | ask about the view | nothing |

The wrong route is "back home" read as "again", because "wieder" is in both. The effect is that the question is said once more.

The misses that matter are the two for "stop" and the one for "I'm sad". A child who says they do not want to go on should be heard on the first try. The examples for these intents need more variety, and the `global` threshold deserves a separate look for the two priority intents. These cases are left in the set and not added to the examples, since copying test sentences into the examples would make the number better and the classifier no better.

## What these numbers do not show

- **The set is a development set.** The author wrote the examples and the test sentences, and the thresholds were tuned on the test sentences. The numbers are optimistic and are useful as a regression baseline, not as an estimate for new input.
- **No real speech.** Nothing here was recorded from a child. Recognition errors, half sentences, made-up words and background noise are not in the set.
- **One story, two languages, 174 sentences.** One case is 0.6 points.

A fair next step is a second, untouched set written by someone else, and thresholds per intent instead of per class.

## As a gate in CI

The eval fails the build when the defaults do worse than a limit:

```bash
npm run eval:intents -- --max-wrong-route=1.5 --min-correct=94
```

This runs in the `semantic` job with the real model. A change to the examples, the thresholds, the decision rules or the model version cannot make the classifier worse without the build turning red.

## Reproduce

```bash
npm run db:up && npm run db:migrate && npm run db:seed
npm run eval:intents                    # sweep and failures
npm run eval:intents -- --explain       # plus the nearest stored examples of each failure
npm run eval:intents -- --all-languages # compare with examples of both languages
```
