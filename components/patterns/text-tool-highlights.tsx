import { cn } from "@/lib/utils";
import { uiCopy } from "@/lib/i18n/ui-copy";
import { analyzeText, wordTokens } from "@/lib/text";
import "@/components/patterns/text-tool-layout.css";

export function Highlights({ text, sv }: { text: string; sv: boolean }) {
  const normalized = text.normalize("NFC"),
    analysis = analyzeText(normalized, "sv");
  const lastSentence = analysis.sentenceList.at(-1);
  return (
    <div data-copy-exclude className="ui-text-highlights" lang="sv">
      {analysis.sentenceList.map((sentence, index) => {
        const previousSentence = analysis.sentenceList[index - 1];
        const gap = normalized.slice(
          previousSentence
            ? previousSentence.index + previousSentence.text.length
            : 0,
          sentence.index,
        );
        const tokens = wordTokens(sentence.text, "sv");
        const words = tokens.map((token, wordIndex) => {
          const before = sentence.text.slice(
            tokens[wordIndex - 1]?.end ?? 0,
            token.index,
          );
          const long = (token.text.match(/\p{L}/gu)?.length ?? 0) > 6;
          return (
            <span key={wordIndex}>
              {before}
              {long ? (
                <mark className="ui-text-long-word">{token.text}</mark>
              ) : (
                token.text
              )}
            </span>
          );
        });
        return (
          <span key={`${sentence.index}:${index}`}>
            {gap}
            <span
              className={cn(sentence.words > 30 && "ui-text-long-sentence")}
              title={
                sentence.words > 30
                  ? uiCopy("tools-texttool-over-30-words-review-in-context", sv)
                  : undefined
              }
            >
              {words}
              {sentence.text.slice(tokens.at(-1)?.end ?? 0)}
            </span>
          </span>
        );
      })}
      {normalized.slice(
        lastSentence ? lastSentence.index + lastSentence.text.length : 0,
      )}
    </div>
  );
}

export type TextMark = {
  start: number;
  end: number;
  label: string;
  display?: string;
};
export function MarkedText({
  text,
  marks,
  normalize = true,
}: {
  text: string;
  marks: TextMark[];
  normalize?: boolean;
}) {
  const source = normalize ? text.normalize("NFC") : text;
  const ranges: TextMark[] = [];
  for (const mark of [...marks].sort(
    (a, b) => a.start - b.start || b.end - a.end,
  )) {
    const start = Math.max(0, mark.start),
      end = Math.min(source.length, mark.end),
      previous = ranges.at(-1);
    if (end <= start) continue;
    if (previous && start < previous.end)
      previous.end = Math.max(previous.end, end);
    else ranges.push({ ...mark, start, end });
  }
  let cursor = 0;
  return (
    <div data-copy-exclude className="tool-text-marked">
      {ranges.map((range, index) => {
        const plain = source.slice(cursor, range.start);
        cursor = range.end;
        return (
          <span key={index}>
            {plain}
            <mark title={range.label}>
              {range.display ??
                (source.slice(range.start, range.end).trim()
                  ? source.slice(range.start, range.end)
                  : "·".repeat(Math.max(1, range.end - range.start)))}
            </mark>
          </span>
        );
      })}
      {source.slice(cursor)}
    </div>
  );
}
