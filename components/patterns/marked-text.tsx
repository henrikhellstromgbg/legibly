import { Fragment } from "react";
import { markedTextParts } from "@/lib/marked-text";

export function MarkedText({ children }: { children: string }) {
  return markedTextParts(children).map((part, index) =>
    part.marked ? (
      <mark key={index} className="lg-highlight">
        {part.text}
      </mark>
    ) : (
      <Fragment key={index}>{part.text}</Fragment>
    ),
  );
}
