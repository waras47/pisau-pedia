const MAX_LENGTH = 160;

/** Product text as one plain line for <meta name="description">, cut at a word. */
export function metaDescription(text: string): string {
  const plain = text
    .replace(/^\s*#{1,3}\s+/gm, "")
    .replace(/\*\*/g, "")
    // A heading line without punctuation would otherwise run into the next one.
    .replace(/([^\s.,:;!?])[^\S\n]*\n\s*/g, "$1. ")
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= MAX_LENGTH) return plain;
  const cut = plain.slice(0, MAX_LENGTH - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:–—-]+$/, "")}…`;
}
