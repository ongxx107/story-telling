"use client";

/**
 * A date in the reader's own time zone. The server cannot know that zone, so
 * the text may differ between the server render and the browser: that one
 * difference is expected and silenced.
 */
export function LocalTime({ iso }: { iso: string }) {
  const text = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));
  return (
    <time dateTime={iso} suppressHydrationWarning>
      {text}
    </time>
  );
}
