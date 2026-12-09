import {FPS} from '../design/tokens';

export type Word = {w: string; s: number; e: number};
import type {Scene} from './scenes';
export type SceneTiming = {id: string; start: number; end: number};

export type Plan = {
  headline: {text: string; highlight?: string};
  hook: {
    cardA: {label: string; count: string};
    cardB: {label: string; count: string};
    loser: 'A' | 'B';
    stamp: string;
  };
  network: {center: string; avatars: string[]};
  stakes: {broken: string; banner: string};
  urgency: {
    clockStart: string;
    rows: {name: string; done: boolean}[];
    pending: string;
    push: string[];
  };
  climax: {counter: string; winLabel: string; cta: string};
};

export type VideoProps = {
  audio: string;
  duration: number;
  words: Word[];
  scenes: Scene[];
  cueCaptions?: boolean;
  meta?: {source?: string; sttModel?: string; planModel?: string};
};

export const s2f = (sec: number) => Math.round(sec * FPS);

export const activeWordIndex = (words: Word[], t: number) => {
  for (let i = 0; i < words.length; i++) {
    if (t >= words[i].s && t < words[i].e) return i;
  }
  return -1;
};

export type CaptionGroup = {words: Word[]; start: number; end: number};

/** Group words into short caption lines: max words, or a pause, or end punctuation. */
export const captionGroups = (words: Word[], maxWords = 4, maxGap = 0.55): CaptionGroup[] => {
  const groups: CaptionGroup[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length) {
      groups.push({words: cur, start: cur[0].s, end: cur[cur.length - 1].e});
      cur = [];
    }
  };
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (cur.length) {
      const prev = cur[cur.length - 1];
      const gap = w.s - prev.e;
      const punct = /[.!?،؛:…]$/.test(prev.w);
      if (gap > maxGap || punct || cur.length >= maxWords) flush();
    }
    cur.push(w);
    if (cur.length >= maxWords) flush();
  }
  flush();
  // keep groups readable: merge tiny trailing group into previous when very short
  for (let i = 0; i < groups.length - 1; i++) {
    if (groups[i].words.length === 1 && groups[i + 1].words.length <= maxWords) {
      groups[i + 1] = {
        words: [...groups[i].words, ...groups[i + 1].words],
        start: groups[i].start,
        end: groups[i + 1].end,
      };
      groups.splice(i, 1);
      i--;
    }
  }
  return groups;
};


