import {pickIcon, iconForConcept, alternateIcon} from '../library';
import {Word} from './timeline';

export type SceneType =
  | 'hook'
  | 'quote'
  | 'bullets'
  | 'isnad'
  | 'grading'
  | 'timeline'
  | 'counter'
  | 'comparison'
  | 'checklist'
  | 'network'
  | 'cta';

export const SCENE_TYPES: SceneType[] = [
  'hook',
  'quote',
  'bullets',
  'isnad',
  'grading',
  'timeline',
  'counter',
  'comparison',
  'checklist',
  'network',
  'cta',
];

export type Scene = {type: SceneType; start: number; end: number; data: any};

/** Fallback plan: title card, the strongest spoken sentence as a quote, closing CTA. */
export const defaultScenes = (words: Word[], duration: number): Scene[] => {
  const sentences: {start: number; end: number; text: string}[] = [];
  let cur: Word[] = [];
  const flush = () => {
    if (cur.length >= 3) {
      sentences.push({start: cur[0].s, end: cur[cur.length - 1].e, text: cur.map((w) => w.w).join(' ')});
    }
    cur = [];
  };
  for (const w of words) {
    cur.push(w);
    if (/[.!?،؛:]$/.test(w.w) || cur.length >= 14) flush();
  }
  flush();
  const best = sentences.slice().sort((a, b) => b.text.length - a.text.length)[0];
  const third = duration / 3;
  return [
    {
      type: 'hook',
      start: 0,
      end: Math.min(third, duration),
      data: {text: (sentences[0]?.text || '').split(' ').slice(0, 8).join(' '), highlight: ''},
    },
    {
      type: 'quote',
      start: Math.min(third, duration),
      end: Math.min(third * 2, duration),
      data: {text: best?.text || '', source: ''},
    },
    {
      type: 'cta',
      start: Math.min(third * 2, duration),
      end: duration,
      data: {title: '', cta: 'تابع للمزيد'},
    },
  ];
};

export const normalizeSceneList = (raw: any, words: Word[], duration: number): Scene[] => {
  const list: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.scenes) ? raw.scenes : [];
  const parsed: Scene[] = list
    .filter((s) => s && SCENE_TYPES.includes(s.type) && typeof s.start === 'number' && typeof s.end === 'number')
    .map((s) => ({
      type: s.type,
      start: Math.max(0, Math.min(s.start, duration)),
      end: Math.max(0, Math.min(s.end, duration)),
      data: s.data && typeof s.data === 'object' && !Array.isArray(s.data) ? s.data : {},
    }))
    .filter((s) => s.end - s.start > 0.05)
    .sort((a, b) => a.start - b.start || b.end - a.end);

  if (!parsed.length) return defaultScenes(words, duration);

  // one scene at a time: drop a scene that starts where the previous one does,
  // and trim any partial overlap so two scenes never render on top of each other.
  const cleaned: Scene[] = [];
  for (const s of parsed) {
    const prev = cleaned[cleaned.length - 1];
    if (prev) {
      if (s.start <= prev.start + 0.25) continue;
      if (s.start < prev.end) prev.end = s.start;
    }
    cleaned.push(s);
  }

  // a closing scene squeezed into the last fraction of a second still needs room to land
  const lastIdx = cleaned.length - 1;
  if (lastIdx > 0 && cleaned[lastIdx].end - cleaned[lastIdx].start < 1.2) {
    const prev = cleaned[lastIdx - 1];
    const give = Math.min(2.6, Math.max(0, prev.end - prev.start - 1.2));
    if (give > 0) {
      cleaned[lastIdx].start = cleaned[lastIdx].end - (give + (cleaned[lastIdx].end - cleaned[lastIdx].start));
      prev.end = cleaned[lastIdx].start;
    }
  }

  // merge scenes that are too short to read into their neighbour
  const MIN = 1.0;
  for (let i = 0; i < cleaned.length; i++) {
    if (cleaned[i].end - cleaned[i].start >= MIN) continue;
    if (i > 0) {
      cleaned[i - 1].end = Math.max(cleaned[i - 1].end, cleaned[i].end);
      cleaned.splice(i, 1);
      i--;
    } else if (cleaned.length > 1) {
      cleaned[1].start = cleaned[0].start;
      cleaned.splice(0, 1);
      i--;
    }
  }

  // no dead air: every gap belongs to the scene before it
  cleaned[0].start = 0;
  for (let i = 1; i < cleaned.length; i++) {
    if (cleaned[i].start > cleaned[i - 1].end) cleaned[i - 1].end = cleaned[i].start;
  }
  cleaned[cleaned.length - 1].end = Math.max(cleaned[cleaned.length - 1].end, duration);

  // every scene gets a drawing, chosen inside the app from the library by meaning.
  // a plan can pin one drawing by setting data.illustrationLocked = true.
  const used: string[] = [];
  for (const sc of cleaned) {
    const text = [
      sc.data?.text,
      sc.data?.title,
      sc.data?.highlight,
      sc.data?.cta,
      sc.data?.subtext,
      ...(sc.data?.items || []),
      ...(sc.data?.rows?.map((r: any) => r.name || r.label || '') || []),
    ]
      .filter(Boolean)
      .join(' ');
    const locked = Boolean(sc.data?.illustrationLocked);
    let chosen = locked && sc.data?.illustration ? String(sc.data.illustration) : '';
    // the planner may pin a concept label; honour it, but never twice in one video
    if (!chosen && typeof sc.data?.icon === 'string' && sc.data.icon.trim()) {
      chosen = iconForConcept(sc.data.icon, used) || '';
    }
    // a diacritised line is Quran: a mushaf reads better than whatever word matched
    const quranic = (text.match(/[\u064B-\u0652]/g) || []).length >= 3;
    if (!chosen && quranic) chosen = used.includes('mushaf') ? alternateIcon('mushaf', used) || '' : 'mushaf';
    if (!chosen) chosen = pickIcon(text, used) || '';
    if (!chosen) {
      // everything this sentence points at is already on screen: keep the meaning,
      // change the drawing (same label first, then any unused icon)
      const base = pickIcon(text, []) || 'gi-star';
      chosen = alternateIcon(base, used) || alternateIcon('gi-star', used) || 'gi-star';
    }
    // a closing card about death/condolence reads as "ذكرى" with two headstones
    if (sc.type === 'cta' && /قبر|ميت|احتساب|عزاء|مقابر|جنازة/.test(text)) chosen = 'memorial';
    sc.data = {...sc.data, illustration: chosen};
    used.push(chosen);
  }

  return cleaned;
};
