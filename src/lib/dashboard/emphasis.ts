/**
 * A sentence with its key words marked: "Hiring fell {20%} in 2026".
 *
 * The braces say which words a reader should see first. Each place draws them
 * its own way: a page headline in orange, small print in bold.
 * `plain` drops the braces, for a browser tab, a share text or a test.
 */

/** Marks the words: key("20%") is "{20%}". */
export const key = (words: string | number): string => `{${words}}`;

/** The sentence without its marks. */
export const plain = (sentence: string): string => sentence.replace(/[{}]/g, "");

export interface Part {
  text: string;
  key: boolean;
}

/** The sentence cut into its marked and unmarked pieces, in order. */
export function parts(sentence: string): Part[] {
  return sentence
    .split(/(\{[^{}]*\})/)
    .filter((piece) => piece !== "")
    .map((piece) => (piece.startsWith("{") && piece.endsWith("}") ? { text: piece.slice(1, -1), key: true } : { text: piece, key: false }));
}

/** One run of letters in one colour. A word is one run, or more when a mark starts or ends inside it: "{20%}," is "20%" marked and "," not. */
export type Word = Part[];

/**
 * The sentence as words, for a place that cannot flow text with a coloured
 * word in it (the link preview picture). A space ends a word. Punctuation
 * stays on the word it touches, so a line never starts with a comma.
 */
export function wordsOf(sentence: string): Word[] {
  const words: Word[] = [[]];
  for (const part of parts(sentence)) {
    part.text.split(" ").forEach((piece, position) => {
      if (position > 0) words.push([]);
      if (piece !== "") words[words.length - 1].push({ text: piece, key: part.key });
    });
  }
  return words.filter((word) => word.length > 0);
}
