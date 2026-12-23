/**
 * Lines the app itself says to a child, outside any story. They are reviewed
 * like story text. None of them asks the child to come back.
 */
import type { Localized } from "@/lib/content/schema";

export const systemLines = {
  sessionTimeUp: {
    en: "Story time is over for now. Time for something else!",
    de: "Die Geschichtenzeit ist jetzt vorbei. Zeit für etwas anderes!",
  },
  dailyTimeUp: {
    en: "That was enough story time for today. Time to play something else!",
    de: "Das war genug Geschichtenzeit für heute. Zeit, etwas anderes zu spielen!",
  },
} satisfies Record<string, Localized>;
