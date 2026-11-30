export type MarkedTextPart = { text: string; marked: boolean };

/** Only complete, non-nested [text] markers are interpreted; all content stays plain text. */
export function markedTextParts(value: string): MarkedTextPart[] {
  return value
    .split(/(\[[^\[\]]+\])/u)
    .filter(Boolean)
    .map((part) => ({
      text:
        part.startsWith("[") && part.endsWith("]") ? part.slice(1, -1) : part,
      marked: part.startsWith("[") && part.endsWith("]"),
    }));
}
