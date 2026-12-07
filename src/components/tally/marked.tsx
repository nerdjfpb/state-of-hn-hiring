/**
 * Draws a sentence whose key words are marked with braces (see
 * lib/dashboard/emphasis.ts).
 *
 * `as="headline"` is for the headline of a page: the key figure is orange
 * (the .key rule in tally.css). There is one per page, so it is the first
 * thing the eye meets. `as="strong"` is for small print: the key words are
 * darker and a little heavier than the words around them.
 */
import { parts } from "@/lib/dashboard/emphasis";

export function Marked({ text, as = "strong" }: { text: string; as?: "headline" | "strong" }) {
  return (
    <>
      {parts(text).map((part, position) =>
        !part.key ? (
          part.text
        ) : as === "headline" ? (
          <mark key={position} className="key">
            {part.text}
          </mark>
        ) : (
          <strong key={position} className="font-medium text-ink">
            {part.text}
          </strong>
        ),
      )}
    </>
  );
}
