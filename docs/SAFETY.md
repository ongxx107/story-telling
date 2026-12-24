# Safety and privacy by design

The rules this prototype follows, where each one is enforced in the code, and what the prototype does not cover.

The rules come from the idea this project implements ([Interactive AI Childhood](https://github.com/MSaldias03/open-ideas-lab/tree/main/ideas/interactive-ai-childhood), Open Ideas Lab, CC BY 4.0). The way they are turned into mechanisms is this project's own.

**Status.** A portfolio prototype with synthetic data. It has not been tested with children, reviewed by child-development or safeguarding experts, or assessed against any law. The rules below describe what the software does. They are not evidence that it is safe or good for a child.

## Rules and where they live

A rule only counts here if something enforces it: a type, a database constraint, a validation step or a test. A convention that depends on everyone remembering it is listed under "not covered".

### 1. No generated speech towards a child

| | |
| --- | --- |
| Rule | Every line a character says was written and reviewed in advance. No language model is in the path between a child's answer and the reply |
| Mechanism | The story engine is a state machine over a story file. Its only source of reply text is that file ([src/lib/engine/engine.ts](../src/lib/engine/engine.ts)). The play service has no dependency that could generate text: it takes a database, an embedder and the content ([src/server/play.ts](../src/server/play.ts)) |
| Checked by | Engine unit tests; `plays a whole story by taps and logs one minimal event per answer` |

The embedding model turns a sentence into numbers for comparison. It does not produce language.

### 2. Bounded understanding that fails closed

| | |
| --- | --- |
| Rule | An answer becomes one of the scene's choices, one of five global intents, or nothing. When in doubt, nothing |
| Mechanism | [src/lib/intent/decide.ts](../src/lib/intent/decide.ts): thresholds per class and a required lead over the runner-up. Candidates that are not a choice of the current scene are dropped before deciding. If the stored vectors came from another model than the one running, similarity is not used at all and only keywords count ([src/lib/intent/resolve.ts](../src/lib/intent/resolve.ts)) |
| Checked by | 15 unit tests; the eval in CI, which fails the build above 1.5% wrong routes ([INTENT-MATCHING.md](INTENT-MATCHING.md)) |

"Nothing" is never a dead end. The character asks again, the picture buttons stand out, and after two tries the character picks together with the child. No answer is treated as wrong.

### 3. Stop and "I want my grown-up" always work

| | |
| --- | --- |
| Rule | A child can end the story or ask for a grown-up at any moment, by button or by voice |
| Mechanism | Both buttons are on screen in every scene. Said aloud, the two intents are checked before anything else and win at a clear match. "Grown-up" pauses the story and shows a line that points to a real person |
| Checked by | `pauses for a grown-up and can be continued`; `stops on request and closes a session that was left open` |

Known gap: two phrasings of "stop" in the eval set are not recognised and lead to "ask again". The buttons are the reliable way. See "What still fails" in [INTENT-MATCHING.md](INTENT-MATCHING.md).

### 4. A minimal event log, without words or audio

| | |
| --- | --- |
| Rule | Store what a caregiver needs to see what happened, and nothing a child said |
| Mechanism | One row per answer: session, scene, skill tag, response category, input mode, how it was matched, timestamp ([src/db/schema.ts](../src/db/schema.ts)). The table has no column for text. A `CHECK (raw_audio_stored = false)` constraint makes the database reject a row that claims otherwise. A typed or recognised answer exists in memory for the length of one request and is not written to a log |
| Checked by | `maps a typed answer to a category and stores none of its words`, which searches the stored rows for the words that were sent |

Audio never reaches this server in any mode. See rule 8 for where it does go.

### 5. Counts, not assessments

| | |
| --- | --- |
| Rule | No scores, levels, diagnoses or comparisons with other children |
| Mechanism | The activity page shows counts of story moments and says on the page that they are not a test. Only an answer that reached a story choice counts as a moment for a skill. Unmatched answers, "I don't know" and the other global intents are left out, so nothing can count against a child ([src/server/insights.ts](../src/server/insights.ts)) |
| Checked by | `counts own answers by skill and explains its offline suggestions through the graph`; an engine test that "I don't know" is logged without a skill |

### 6. The caregiver decides

| | |
| --- | --- |
| Rule | A caregiver sets up every profile, switches features on, sees the data, exports it and deletes it |
| Mechanism | Per profile: story language, session length (5 to 20 minutes), daily limit (5 to 60), read-aloud, voice input and story memory. Voice input and story memory are off until switched on. Export as JSON, deletion of a profile's activity, of a profile, and of the whole account with everything in it ([src/server/privacy.ts](../src/server/privacy.ts)). Deletion is a real `DELETE` with cascading foreign keys |
| Checked by | `exports everything of one account and nothing of another`; `deletes a child's activity but keeps the profile, and only for the owner`; `deletes an account with everything that belongs to it`; `hides sessions and profiles from other accounts` |

Leaving the story for the caregiver area asks for the answer to a sum. This keeps a small child from wandering into settings. It is not a security control.

### 7. Sessions end

| | |
| --- | --- |
| Rule | A story has an end, a session has a time limit, and a day has a limit |
| Mechanism | The limit is checked between scenes, so a sentence is never cut off. When time is up, the app says a fixed line and suggests something away from the screen. A new session is refused once the daily limit is reached ([src/server/play.ts](../src/server/play.ts)) |
| Checked by | `ends the session between scenes once the session time is used up`; `does not start another story when today's time is used up` |

Every story ending offers one offline activity, chosen from the skills that came up in that session.

### 8. Voice is opt-in and disclosed

| | |
| --- | --- |
| Rule | Voice input is off by default, and the caregiver is told what switching it on means |
| Mechanism | The browser turns speech into text and only the text is sent. The server refuses an answer marked as spoken when the profile has voice input off. The setting explains that Chrome and Edge send audio to the browser vendor for recognition |
| Checked by | `refuses voice input unless the caregiver enabled it` |

This is the weakest point of the prototype: with voice on, a third party processes a child's voice. It is disclosed and optional, and on-device recognition is the planned replacement. Typing and tapping work without it.

### 9. Characters are made up and say so

| | |
| --- | --- |
| Rule | A character never passes as a person or a friend who is waiting, and never asks the child to come back, stay longer or keep a secret |
| Mechanism | A label "Story characters are made up" is on screen during a story. "Are you real?" is a global intent with a written answer. The lines the app says outside a story are in one reviewed file ([content/system-lines.ts](../content/system-lines.ts)) |
| Checked by | Review only. See "not covered" |

### 10. Memory is small, fictional and opt-in

| | |
| --- | --- |
| Rule | The only thing remembered between sessions is a choice inside the fiction, such as the colour of a ribbon |
| Mechanism | A story declares which flags may persist and which values they can take. The validator rejects a recall line for an undeclared flag and a choice that sets an undeclared value. Nothing is saved unless the profile has story memory switched on, and it is deleted with the profile's activity |
| Checked by | Content validation tests; `recalls a story choice next time, only when continuity is switched on` |

### 11. Content goes through review

| | |
| --- | --- |
| Rule | Nothing reaches a child that was not reviewed |
| Mechanism | Stories are files in the repository. `npm run db:seed` refuses to index content that fails validation: unknown references, scenes that cannot be reached or cannot reach an ending, loops, an example sentence or keyword claimed by two choices, a question without a skill, a skill without an offline activity ([src/lib/content/validate.ts](../src/lib/content/validate.ts)) |
| Checked by | Content validation unit tests; the seed runs in CI |

### 12. Accounts

Passwords are hashed with scrypt (N = 2^15) with a per-password salt and compared in constant time. A session is a random token in an `HttpOnly`, `SameSite=Lax` cookie, stored as a SHA-256 hash, valid for 30 days. Every query for a profile, session or event is scoped to the signed-in account. Pages, Server Actions and API routes check the session and the owner themselves and do not rely on the proxy. API routes refuse state-changing requests from another origin.

### 13. The tool server sees content only

The MCP server offers four read-only tools over stories, skills, words and activities. It has no tool for accounts, profiles or events, so an assistant connected to it cannot be talked into reading them.

## Not covered

- **No testing with children or experts.** Whether the story, the pacing, the voice or the interaction is appropriate for a three-year-old is unknown.
- **No legal assessment.** Not GDPR and its rules on children's data, not COPPA, not accessibility law. The consent tick box at sign-up records nothing verifiable. There is no age or identity check for the caregiver.
- **Tone is enforced by review, not by code.** That a character never asks a child to come back is an authoring rule with one author. A real content pipeline needs a second reviewer and probably automated checks.
- **Third-party speech recognition** when voice is on, as described under rule 8.
- **Operational security.** No rate limiting, no email verification, no password reset, no audit log, no backups, no encryption at rest beyond what the host provides.
- **Supervision.** The app is meant to be used together. Nothing checks that a caregiver is present.
- **Bias and coverage of the matching.** Measured only on sentences written by the author, in two languages.
