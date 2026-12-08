import {Word} from './timeline';

const norm = (s: string) =>
  s
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[^\u0621-\u064A\u0660-\u0669a-zA-Z]/g, '')
    .toLowerCase();

/** Absolute time of the first word inside [from,to] that matches any key, else a fraction fallback. */
export const cue = (words: Word[], from: number, to: number, keys: string[], frac = 0.55): number => {
  const inRange = words.filter((w) => w.e >= from && w.s <= to);
  const found = inRange.find((w) => keys.some((k) => norm(w.w).includes(norm(k))));
  if (found) return found.s;
  return from + (to - from) * frac;
};

export const textOf = (words: Word[], from: number, to: number) =>
  words
    .filter((w) => w.s >= from && w.e <= to)
    .map((w) => w.w)
    .join(' ');
