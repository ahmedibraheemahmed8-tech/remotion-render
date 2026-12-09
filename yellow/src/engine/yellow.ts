import {Word} from './timeline';

export type YType =
  | 'hook'
  | 'talk'
  | 'quote'
  | 'map'
  | 'cta'
  // second set: the same clip needs more than one layout or every scene looks alike
  | 'closeup'
  | 'split'
  | 'word'
  | 'list'
  | 'verse';
export const YELLOW_TYPES: YType[] = ['hook', 'talk', 'quote', 'map', 'cta', 'closeup', 'split', 'word', 'list', 'verse'];

export type YScene = {type: YType; start: number; end: number; data: any};

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

const textIn = (words: Word[], start: number, end: number) =>
  words
    .filter((w) => w.s >= start - 0.05 && w.e <= end + 0.05)
    .map((w) => w.w)
    .join(' ')
    .trim();

/** Split anything longer than the brief's ceiling into equal scenes. */
const splitLong = (s: YScene): YScene[] => {
  const span = s.end - s.start;
  if (span <= 12.5) return [s];
  const parts = Math.ceil(span / 11);
  const step = span / parts;
  return new Array(parts).fill(0).map((_, i) => ({
    ...s,
    start: s.start + i * step,
    end: s.start + (i + 1) * step,
    data: {...s.data, text: i === 0 ? s.data?.text : ''},
  }));
};

export const normalizeYellowScenes = (raw: any, words: Word[], duration: number): YScene[] => {
  const list = Array.isArray(raw) ? raw : [];
  const locked = list.length > 0 && list.every((r: any) => r && r.locked === true);
  const out: YScene[] = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const type = (YELLOW_TYPES.includes(r.type) ? r.type : 'talk') as YType;
    const start = clamp(Number(r.start) || 0, 0, duration);
    const end = clamp(Number(r.end) || start + 6, locked ? start + 0.2 : start + 1, duration);
    if (!locked && end - start < 0.8) continue;
    out.push({type, start, end, data: r.data && typeof r.data === 'object' ? r.data : {}});
  }
  out.sort((a, b) => a.start - b.start);
  if (!out.length) {
    out.push({type: 'hook', start: 0, end: Math.min(3, duration), data: {}});
    out.push({type: 'talk', start: Math.min(3, duration), end: duration, data: {}});
  }
  // a scene shorter than 2.5s never finishes its entrance: the card is still fading in
  // when the scene cuts, so it reads as a grey flash. Fold it into the scene beside it.
  const minSpan = (s: YScene) => (s.type === 'cta' || s.type === 'hook' ? 2 : 2.5);
  for (let i = 0; i < out.length; ) {
    if (!locked && out.length > 1 && out[i].end - out[i].start < minSpan(out[i])) {
      const prev = i > 0 ? out[i - 1] : null;
      const roomy = prev && prev.type !== 'hook' && prev.type !== 'cta' && prev.end - prev.start < 7;
      if (roomy) {
        prev.end = out[i].end;
        out.splice(i, 1);
        continue;
      }
      if (i + 1 < out.length) {
        out[i + 1].start = out[i].start;
        out.splice(i, 1);
        continue;
      }
      if (prev) {
        prev.end = out[i].end;
        out.splice(i, 1);
        continue;
      }
    }
    i++;
  }
  // no gaps and no overlaps: each scene ends where the next one starts
  for (let i = 0; i < out.length; i++) {
    if (i > 0) out[i].start = out[i - 1].end;
    if (out[i].end <= out[i].start) out[i].end = Math.min(duration, out[i].start + 1.5);
  }
  out[out.length - 1].end = duration;
  const split = locked ? out : out.flatMap(splitLong);
  for (const s of split) {
    if (!s.data?.text) s.data = {...s.data, text: textIn(words, s.start, s.end)};
  }
  return split;
};
