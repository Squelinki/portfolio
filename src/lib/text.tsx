import type { ReactNode } from 'react';

/** Turns "a *highlighted* word" into text with the word between asterisks wrapped in a span. */
export function withAccent(text: string, accentClass = 'text-gradient'): ReactNode[] {
  return text.split('*').map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className={accentClass}>
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export interface Word {
  word: string;
  accent: boolean;
  /** true when the word sticks to the previous one (punctuation right after a highlighted word). */
  glue: boolean;
}

/** Splits a text into words, keeping track of highlighted (*word*) parts. */
export function splitWords(text: string): Word[] {
  const words: Word[] = [];
  let previousEndsWithSpace = true;
  text.split('*').forEach((part, index) => {
    if (!part) return;
    const accent = index % 2 === 1;
    const startsWithSpace = /^[ \t\n\r]/.test(part);
    part
      .split(/[ \t\n\r]+/) // a non-breaking space stays inside the word
      .filter(Boolean)
      .forEach((word, i) =>
        words.push({
          word,
          accent,
          glue: i === 0 && words.length > 0 && !startsWithSpace && !previousEndsWithSpace,
        }),
      );
    previousEndsWithSpace = /[ \t\n\r]$/.test(part);
  });
  return words;
}
