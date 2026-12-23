/**
 * Lower-cases, strips punctuation and collapses whitespace, keeping letters
 * (including umlauts) and digits. Used for keyword matching and for spotting
 * duplicate example utterances.
 */
export function normalizeText(input: string): string {
  return input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function tokenize(input: string): string[] {
  const normalized = normalizeText(input);
  return normalized === "" ? [] : normalized.split(" ");
}

/** True when `phrase` occurs in `tokens` as a run of whole words. */
export function containsPhrase(tokens: string[], phrase: string): boolean {
  const needle = tokenize(phrase);
  if (needle.length === 0 || needle.length > tokens.length) return false;
  for (let start = 0; start <= tokens.length - needle.length; start++) {
    if (needle.every((token, offset) => tokens[start + offset] === token)) return true;
  }
  return false;
}
