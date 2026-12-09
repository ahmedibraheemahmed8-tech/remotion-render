import {pickIcon, iconForConcept, alternateIcon, FALLBACK_ICONS, BY_ID} from '../library';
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
  // a plan built from the user's own SRT is locked: every cue stays one scene, as is
  const locked = list.length > 0 && list.every((s) => s && s.locked === true);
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
      if (!locked && s.start <= prev.start + 0.25) continue;
      if (s.start < prev.end) prev.end = s.start;
    }
    cleaned.push(s);
  }

  // a closing scene squeezed into the last fraction of a second still needs room to land
  const lastIdx = cleaned.length - 1;
  if (!locked && lastIdx > 0 && cleaned[lastIdx].end - cleaned[lastIdx].start < 1.2) {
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
    if (locked || cleaned[i].end - cleaned[i].start >= MIN) continue;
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

  // Nothing may sit frozen on screen. The closing card is a landing, not wallpaper: the
  // planner stretches it over a minute of a long clip (aqwal sat on one card from 40s to
  // 108s), so it is clamped to the final seconds and the body keeps the rest.
  // Body scenes longer than MAX_BEAT are cut into beats: each beat re-enters on its own,
  // and a long sentence is spread over its beats instead of repeating the whole card.
  const MAX_BEAT = 9;
  const lastIdx2 = cleaned.length - 1;
  if (!locked && lastIdx2 > 0 && cleaned[lastIdx2].type === 'cta') {
    const closing = Math.min(6, Math.max(3, duration * 0.1));
    const start = Math.max(cleaned[lastIdx2 - 1].start + 1.2, duration - closing);
    if (start < cleaned[lastIdx2].end) {
      cleaned[lastIdx2 - 1].end = Math.min(cleaned[lastIdx2 - 1].end, start);
      cleaned[lastIdx2].start = start;
      cleaned[lastIdx2].end = duration;
    }
  }
  const beated: Scene[] = [];
  for (const sc of cleaned) {
    const len = sc.end - sc.start;
    if (locked || sc.type === 'cta' || len <= MAX_BEAT) {
      beated.push(sc);
      continue;
    }
    const n = Math.ceil(len / MAX_BEAT);
    const txt = typeof sc.data?.text === 'string' ? sc.data.text.trim() : '';
    const chunks = txt ? txt.split(/\s+/) : [];
    for (let k = 0; k < n; k++) {
      const a = sc.start + (len * k) / n;
      const b = sc.start + (len * (k + 1)) / n;
      const data = {...sc.data};
      if (chunks.length >= n * 3) {
        const from = Math.floor((chunks.length * k) / n);
        const to = Math.floor((chunks.length * (k + 1)) / n);
        data.text = chunks.slice(from, to).join(' ');
      }
      beated.push({type: sc.type, start: a, end: b, data});
    }
  }
  cleaned.length = 0;
  for (const b of beated) cleaned.push(b);

  // A scene whose copy sits under a field its primitive does not read renders an empty
  // card. Fill the gaps from what is actually being said inside that window.
  const str = (v: any) => (typeof v === 'string' ? v.trim() : '');
  const spokenIn = (a: number, b: number, maxWords = 16) => {
    const seg = (words || []).filter((w) => w.e > a - 0.15 && w.s < b + 0.15).map((w) => w.w);
    return seg.slice(0, maxWords).join(' ').trim();
  };
  for (const sc of cleaned) {
    const d: any = sc.data && typeof sc.data === 'object' && !Array.isArray(sc.data) ? {...sc.data} : {};
    sc.data = d;
    // the planner may name the same thing differently
    if (!str(d.text)) d.text = str(d.quote) || str(d.body) || str(d.caption) || str(d.line) || str(d.sentence) || '';
    const speech = spokenIn(sc.start, sc.end);
    if (['hook', 'quote', 'grading', 'cta', 'counter'].includes(sc.type) && !str(d.text)) d.text = speech;
    if (sc.type === 'bullets') {
      const items = Array.isArray(d.items) ? d.items.filter((x: any) => str(x)) : [];
      if (!items.length) {
        const ws = speech.split(' ').filter(Boolean);
        const mid = Math.ceil(ws.length / 2);
        d.items = ws.length > 6 ? [ws.slice(0, mid).join(' '), ws.slice(mid).join(' ')] : [speech || '—'];
      } else d.items = items;
      if (!str(d.title) && !locked) d.title = 'القصة';
    }
    if (sc.type === 'isnad' && !(Array.isArray(d.narrators) && d.narrators.filter(Boolean).length)) {
      d.narrators = speech ? speech.split(' ').slice(0, 4) : [];
      if (!str(d.title)) d.title = 'السند';
    }
    if (sc.type === 'checklist' && !(Array.isArray(d.rows) && d.rows.filter(Boolean).length)) {
      d.rows = [{name: speech || '—', done: false}];
      if (!str(d.title)) d.title = 'الشروط';
    }
    if (sc.type === 'timeline' && !(Array.isArray(d.events) && d.events.filter(Boolean).length)) {
      d.events = [{year: '', text: speech || '—'}];
    }
    if (sc.type === 'comparison' && (!d.left || !d.right)) {
      d.left = d.left || {label: '', value: speech || '—'};
      d.right = d.right || {label: '', value: ''};
      d.loser = d.loser || 'right';
    }
    if (sc.type === 'cta' && !str(d.cta)) d.cta = 'تابع للمزيد';
    const anyCopy =
      ['text', 'title', 'cta', 'sub', 'grade', 'source'].some((k) => str(d[k])) ||
      (Array.isArray(d.items) && d.items.length > 0) ||
      (Array.isArray(d.narrators) && d.narrators.length > 0);
    if (!anyCopy && speech) d.text = speech;
  }

  // every scene gets a drawing, chosen inside the app from the library by meaning.
  // a plan can pin one drawing by setting data.illustrationLocked = true.
  const used: string[] = [];
  const usedLabels = new Set<string>();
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
    // a heavily diacritised line is Quran: a mushaf reads better than whatever word
    // matched. Ordinary poetry carries a few harakat and must not trip this.
    const marks = (text.match(/[\u064B-\u0652]/g) || []).length;
    const letters = (text.match(/[\u0621-\u064A]/g) || []).length || 1;
    const quranic = marks >= 6 && marks / letters >= 0.2;
    if (!chosen && quranic) chosen = used.includes('mushaf') ? alternateIcon('mushaf', used) || '' : 'mushaf';
    if (!chosen) chosen = pickIcon(text, used) || '';
    if (!chosen) {
      // everything this sentence points at is already on screen. Same-label siblings
      // (star / star-in-circle / star outline) look identical, so rotate through
      // neutral drawings that differ by label.
      const base = pickIcon(text, []);
      const labelUsed = base ? usedLabels.has(String(BY_ID[base]?.ar || '')) : true;
      chosen =
        (base && !labelUsed ? alternateIcon(base, used, [...usedLabels]) : null) ||
        FALLBACK_ICONS.find((f) => !used.includes(f) && !usedLabels.has(String(BY_ID[f]?.ar || ''))) ||
        (base ? alternateIcon(base, used, [...usedLabels]) : null) ||
        FALLBACK_ICONS.find((f) => !used.includes(f)) ||
        'gi-star';
    }
    // a closing card about death/condolence reads as "ذكرى" with two headstones
    if (sc.type === 'cta' && /قبر|ميت|احتساب|عزاء|مقابر|جنازة/.test(text)) chosen = 'memorial';
    sc.data = {...sc.data, illustration: chosen};
    used.push(chosen);
    if (BY_ID[chosen]?.ar) usedLabels.add(String(BY_ID[chosen].ar));
  }

  return cleaned;
};
