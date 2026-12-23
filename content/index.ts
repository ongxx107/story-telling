import type { ContentInput } from "@/lib/content/schema";
import { globalIntents } from "./global-intents";
import { ontology } from "./ontology";
import { moonKite } from "./stories/moon-kite";

/** Everything authored for the app. `loadContent()` validates it before use. */
export const rawContent: ContentInput = {
  ontology,
  stories: [moonKite],
  globalIntents,
};
