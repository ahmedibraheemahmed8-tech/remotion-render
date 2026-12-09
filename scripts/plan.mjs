import {chatJSON} from './lib/openrouter.mjs';
import fsx from 'node:fs';
import pathx from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = pathx.dirname(fileURLToPath(import.meta.url));
const LIB = JSON.parse(fsx.readFileSync(pathx.join(HERE, '..', 'src', 'library', 'icons.json'), 'utf8'));
const CONCEPT_MAP = JSON.parse(fsx.readFileSync(pathx.join(HERE, '..', 'src', 'library', 'concepts.json'), 'utf8'));
const CONCEPT_KEYS = Object.keys(CONCEPT_MAP).sort((a, b) => b.length - a.length);
const conceptIcon = (text, exclude = []) => {
  const t = normAr(text);
  const hits = CONCEPT_KEYS.filter((l) => t.includes(normAr(l)));
  if (!hits.length) return null;
  const primary = hits[0];
  const ok = (id) => !!id && !HUMAN_BLOCK.has(id) && !exclude.includes(id);
  const primaryId = CONCEPT_MAP[primary];
  if (ok(primaryId)) return primaryId;
  for (const label of hits.slice(1)) {
    if (normAr(label).length < normAr(primary).length) continue;
    const id = CONCEPT_MAP[label];
    if (ok(id)) return id;
  }
  return ok(primaryId) ? primaryId : null;
};
/** keep plan.mjs in step with src/library/index.ts: no human figures, heads, faces,
 *  skulls, hands or non-Islamic marks may ever be picked here either. */
const HUMAN_BLOCK = new Set([
  'gi-human-pyramid', 'gi-person-in-bed', 'gi-kneeling', 'gi-meditation', 'gi-mountain-climbing',
  'gi-praying-mantis', 'gi-fire-silhouette', 'gi-raise-skeleton', 'gi-skeleton', 'gi-leaf-skeleton',
  'gi-skull', 'gi-goo-skull', 'gi-star-skull', 'gi-skull-crack', 'gi-death-skull', 'gi-desert-skull',
  'gi-horned-skull', 'gi-skull-staff', 'gi-tree-face', 'gi-human-ear', 'gi-elf-ear',
  'gi-hand', 'gi-metal-hand', 'gi-glowing-hands', 'gi-shaking-hands', 'gi-hand-wing',
  'lu-persons-holding-hands', 'lu-hands-folded', 'lu-hand-coins', 'lu-hand-heart', 'lu-handshake',
  'tb-home-hand', 'tb-wash-hand', 'tb-heart-handshake', 'lu-heart-handshake',
  'gi-prayer', 'gi-dark-square', 'gi-palm', 'gi-tarot-15-death', 'gi-tarot-11-justice',
  'gi-body-balance', 'gi-death-zone', 'gi-tarot-15-the-devil', 'gi-imp', 'gi-imp-laugh',
  'gi-spiked-halo', 'gi-pelvis-bone', 'lu-ear', 'gi-throne-king', 'gi-jumping-rope',
  'gi-angel-wings', 'gi-soul-vessel',
  'gi-healing', 'gi-soul', 'gi-ghost', 'gi-spark-spirit', 'gi-footprint', 'lu-footprints',
  'gi-sleeping-bag', 'gi-blindfold', 'tb-cliff-jumping', 'gi-sea-cliff',
  'tb-mood-tongue', 'tb-mood-sick', 'tb-mood-empty', 'tb-mood-silence', 'tb-mood-happy',
  'tb-mood-crazy-happy', 'tb-mood-smile', 'tb-mood-sad', 'tb-mood-sad-2', 'gi-happy', 'gi-sad',
  'lu-ghost', 'gi-floating-ghost', 'tb-ghost-2', 'tb-ghost-3',
  'tb-grave-2', 'gi-pope-crown', 'gi-pilgrim-hat', 'gi-hospital', 'tb-building-hospital',
  'gi-healing-shield', 'gi-mute', 'gi-wax-seal', 'gi-grave-flowers',
]);
const BAD_TOKENS = new Set('speech lion camel paw gavel city tongue lips lip mouth snake crab bat plane airplane bomb bombing squad carpet cube cubes scan meter eye eyes ear tooth teeth skull gun sword bullet tank missile rocket jet spider scorpion shark wolf pig dog worm blood knife axe zombie vampire devil demon alien robot clown mask beard face head kiss beer wine cigar pill syringe dice poker biceps muscle fist'.split(' '));
const isBadArt = (id) => String(id).split('-').some((t) => BAD_TOKENS.has(t));
const LIB_OK = LIB.filter((i) => !HUMAN_BLOCK.has(i.id) && !isBadArt(i.id));
const CONCEPTS = [...new Set(LIB_OK.map((i) => i.ar))];

const normAr = (s) =>
  String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

/** concept label from the planner -> concrete icon id (exact, then partial) */
const iconForConcept = (label, exclude = []) => {
  const l = normAr(label).trim();
  if (!l) return null;
  const exact = LIB_OK.find((i) => normAr(i.ar) === l && !exclude.includes(i.id));
  if (exact) return exact.id;
  const part = LIB_OK.find((i) => !exclude.includes(i.id) && (normAr(i.ar).includes(l) || l.includes(normAr(i.ar))));
  return part ? part.id : null;
};

/** deterministic fallback: longest Arabic keyword found in the scene's own words */
const pickIconFromText = (text, exclude) => {
  const concept = conceptIcon(text, exclude);
  if (concept) return concept;
  const t = normAr(text);
  let best = null;
  for (const i of LIB_OK) {
    if (exclude.includes(i.id)) continue;
    for (const k of [i.ar, ...i.kw]) {
      const kk = normAr(k);
      if (kk.length < 2 || !t.includes(kk)) continue;
      const score = kk.length * 10 - i.id.length * 0.01;
      if (!best || score > best.score) best = {id: i.id, score};
    }
  }
  return best ? best.id : null;
};

/** another drawing for the same meaning, when the first one is already on screen */
const SHAPE_FAMILY = {
  mushaf: ['gi-open-book', 'gi-book-cover', 'lu-book-open', 'gi-black-book'],
  memorial: ['gi-hourglass', 'lu-hourglass', 'gi-empty-hourglass'],
  clock: ['lu-clock', 'gi-hourglass', 'lu-hourglass'],
  drop: ['gi-water', 'lu-glass-water', 'gi-holy-water'],
  mosquito: ['gi-bat-wing', 'gi-curly-wing', 'gi-plane-wing'],
  chain: ['gi-breaking-chain', 'gi-rope-coil'],
  lantern: ['gi-lantern', 'gi-old-lantern', 'gi-candle-light'],
  wing: ['gi-curly-wing', 'gi-plane-wing', 'gi-bat-wing'],
};
const FALLBACK_ICONS = ['gi-moon', 'gi-sun', 'gi-mountain', 'gi-drop', 'gi-fire', 'tb-planet', 'lu-flower', 'gi-diamond', 'tb-moon', 'lu-moon', 'lu-sun', 'lu-star', 'lu-book-open', 'lu-mountain', 'lu-hourglass', 'lu-lamp-desk'];
const alternateIcon = (id, exclude = []) => {
  const family = SHAPE_FAMILY[id];
  if (family) {
    const free = family.find((f) => LIB_OK.some((i) => i.id === f) && !exclude.includes(f));
    if (free) return free;
  }
  const primary = LIB.find((i) => i.id === id);
  const label = primary ? normAr(primary.ar) : '';
  if (label) {
    const same = LIB_OK.find((i) => !exclude.includes(i.id) && normAr(i.ar) === label);
    if (same) return same.id;
  }
  const any = LIB_OK.find((i) => !exclude.includes(i.id));
  return any ? any.id : null;
};

/** every scene leaves the planner with a drawing attached */
export const assignIcons = (plan, transcriptText, strict = false) => {
  const used = [];
  const NEUTRAL = ['gi-moon', 'gi-star', 'lu-book', 'gi-open-book', 'gi-lantern', 'lu-lamp', 'gi-scroll-unfurled', 'gi-compass', 'gi-hourglass', 'gi-sun', 'lu-flower', 'gi-feather', 'gi-key', 'gi-ink-swirl', 'gi-oak-leaf', 'lu-sprout', 'gi-mountain', 'gi-drop', 'tb-planet', 'gi-diamond', 'tb-moon', 'lu-moon', 'lu-sun', 'lu-star', 'lu-book-open', 'lu-mountain', 'lu-hourglass', 'lu-lamp-desk'];
  let skipped = 0;
  for (const sc of plan?.scenes || []) {
    // a weak model sometimes returns bare strings (e.g. the schema's own field names)
    // instead of scene objects; assigning .data to those used to crash the whole plan.
    if (!sc || typeof sc !== 'object' || Array.isArray(sc)) {
      skipped++;
      continue;
    }
    if (!sc.data || typeof sc.data !== 'object' || Array.isArray(sc.data)) sc.data = {};
    const d = sc.data;
    const sceneText = [d.text, d.title, d.highlight, d.cta, ...(d.items || [])].filter(Boolean).join(' ') || transcriptText;
    const byConcept = d.icon ? iconForConcept(d.icon, used) : null;
    // a diacritised line is Quran: a mushaf reads better than whatever word matched
    const qmarks = (sceneText.match(/[\u064B-\u0652]/g) || []).length;
    const qletters = (sceneText.match(/[\u0621-\u064A]/g) || []).length || 1;
    const quranic = qmarks >= 6 && qmarks / qletters >= 0.2;
    let chosen = byConcept;
    if (!chosen && quranic) chosen = used.includes('mushaf') ? alternateIcon('mushaf', used) : 'mushaf';
    if (!chosen) chosen = pickIconFromText(sceneText, used);
    if (!chosen) {
      // the sentence's own drawing is already used: change the drawing, and prefer a
      // different label (star / star-in-circle / star outline look identical)
      const usedLabels = used.map((id) => normAr((LIB.find((i) => i.id === id) || {}).ar || ''));
      const base = pickIconFromText(sceneText, []);
      chosen =
        (base ? alternateIcon(base, used) : null) ||
        FALLBACK_ICONS.find((f) => !used.includes(f) && !usedLabels.includes(normAr((LIB.find((i) => i.id === f) || {}).ar || ''))) ||
        FALLBACK_ICONS.find((f) => !used.includes(f)) ||
        'gi-star';
    }
    if (strict) {
      // user-supplied text: only a drawing that really matches the words, else a neutral one
      const direct = byConcept || (quranic ? chosen : pickIconFromText(sceneText, used));
      chosen = direct && !isBadArt(direct) ? direct : NEUTRAL.find((f) => !used.includes(f)) || 'gi-star';
      d.illustrationLocked = true;
    }
    if (chosen) {
      d.illustration = chosen;
      used.push(chosen);
    }
  }
  if (skipped) console.error(`[plan] skipped ${skipped} malformed scene entries`);
  return used.length;
};

// Free default while the account has no credit; paid upgrade: google/gemini-3.8-flash, google/gemini-4-neon
export const DEFAULT_PLAN_MODEL = process.env.PLAN_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';

const SCHEMA = {
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      minItems: 3,
      maxItems: 9,
      items: {
        type: 'object',
        properties: {
          type: {
            type: 'string',
            enum: ['hook', 'quote', 'bullets', 'isnad', 'grading', 'timeline', 'counter', 'comparison', 'checklist', 'network', 'cta'],
          },
          start: {type: 'number'},
          end: {type: 'number'},
          data: {
            type: 'object',
            additionalProperties: true,
            properties: {
              icon: {type: 'string'},
              illustration: {type: 'string'},
              text: {type: 'string'},
              title: {type: 'string'},
              source: {type: 'string'},
              highlight: {type: 'string'},
              cta: {type: 'string'},
              grade: {type: 'string'},
              size: {type: 'string'},
              value: {type: 'number'},
              items: {type: 'array', items: {type: 'string'}},
              narrators: {type: 'array', items: {type: 'string'}},
              avatars: {type: 'array', items: {type: 'string'}},
            },
          },
        },
        required: ['type', 'start', 'end', 'data'],
      },
    },
  },
  required: ['scenes'],
};

const LIBRARY = `Scene primitives (the only fixed thing is the visual style: dark emerald background, amber glow, Arabic geometric font, word-by-word caption pill, spring physics). You choose WHICH primitives to use and WHEN, based on what the speaker actually says.
1. hook      data: {text, highlight, sub?}                      — opening title. highlight must be an exact substring of text.
2. quote     data: {text, source?, size?}                        — a spoken sentence or a hadith/ayah verbatim on a glass card with a gold edge.
3. bullets   data: {title?, highlight?, items: string[]}         — 2-5 short takeaways.
4. isnad     data: {title?, narrators: string[], verdict?}       — chain of narrators / رواته, top to bottom.
5. grading   data: {text?, grade, source?}                       — grading stamp: صحيح، حسن، ضعيف، لا يصح، باطل، موضوع.
6. timeline  data: {title?, events: [{year, text}]}              — seerah / historical order.
7. counter   data: {value: number, label, suffix?}               — one number that matters (عدد، سنة، رقم حديث).
8. comparison data: {title?, highlight?, left:{label,value,note?}, right:{label,value,note?}, loser:'left'|'right', stamp} — two things being compared, the wrong one gets a red stamp.
9. checklist data: {title?, cardTitle?, rows:[{name,done}], pending} — a list of items/conditions, one still pending.
10. network  data: {title?, avatars: string[]}                   — a group of people/رواة around a centre (3-6 names).
11. cta      data: {title?, highlight?, cta, sub?}               — closing call to action.

Every scene carries one drawing chosen from this library of concepts (set data.icon to the label exactly as written, Arabic). Pick what a viewer connects to the sentence instantly, and do not repeat the same concept twice in one video:
CONCEPT_LIST_PLACEHOLDER

Rules:
- 4 to 8 scenes, in order, covering 0 to the audio duration with no gaps. Cut on real pauses in the transcript.
- The transcript is automatic speech recognition: it breaks words, drops letters and mangles poetry. Write every on-screen string (data.text, data.items, data.title, data.highlight) in clean, correct Arabic, repairing the ASR errors from context. Never change what the speaker meant, never add a word he did not say, and keep his dialect. The transcript is only a timing guide.
- All on-screen copy is Arabic taken from what is actually said. Never invent a hadith, a grade, a narrator, a year, a number or a source. If the speaker does not give the source or the grade, leave that field empty ("" or []).
- Religious content: hadith → quote + isnad + grading; seerah/history → timeline; recitation → quote with source; explanation → bullets/counter; ending → cta. Do not force scenes that the content does not support.
- Keep strings phone-screen short: hook <= 8 words, quote <= 30 words, bullets <= 9 words each, labels <= 5 words.
Return JSON only.`;

export const buildPlanPrompt = ({words, duration, knownText = ''}) => {
  const lines = [];
  let line = [];
  for (const w of words) {
    line.push(`${w.s.toFixed(2)}-${w.e.toFixed(2)}:${w.w}`);
    if (line.length === 8) {
      lines.push(line.join(' '));
      line = [];
    }
  }
  if (line.length) lines.push(line.join(' '));
  const known = knownText
    ? `\n\nThe speaker's own text, authoritative (use it verbatim for the on-screen copy, split it across the scenes in order):\n${knownText}\n`
    : '';
  return `Audio duration: ${duration.toFixed(2)} seconds.
Word-level transcript (start-end:word):
${lines.join('\n')}${known}

Return the JSON scene plan now.`;
};


const stripAr = (s) =>
  String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FF\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const SOURCE_STOP = new Set(['سوره', 'ايه', 'حديث', 'رقم', 'الجزء', 'جزء', 'تلاوه', 'الخ']);

/** A plan may not print a source the speaker never said. If none of the source's
 *  distinctive words appear in the transcript, the citation is invented: drop it. */
export const guardSources = (plan, transcript) => {
  const spoken = new Set(stripAr(transcript).split(' '));
  const notes = [];
  for (const s of plan.scenes || []) {
    const d = s.data || {};
    if (typeof d.source !== 'string' || !d.source.trim()) continue;
    const keys = stripAr(d.source).split(' ').filter((w) => w.length > 1 && !SOURCE_STOP.has(w));
    if (keys.length && !keys.some((w) => spoken.has(w))) {
      notes.push(`dropped unspoken source "${d.source}" (${s.type})`);
      d.source = '';
    }
  }
  return notes;
};

/** The same three-scene fallback the app builds when there is no LLM plan, but with
 *  library drawings assigned here too, so props.json never ships without illustrations. */
export const heuristicPlan = (words = [], duration = 30) => {
  const sentences = [];
  let cur = [];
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
  const plan = {
    scenes: [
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
    ],
  };
  const text = (words || []).map((w) => w.w).join(' ');
  const icons = assignIcons(plan, text);
  plan.iconsAssigned = icons;
  return plan;
};


/** Deterministic planner, no model at all. It runs when every model is down (429, no key,
 *  no credit) so the build never dies and the cut is never random:
 *  - when the user sent a script with timings, one beat per segment, in his order;
 *  - a sentence is never cut in half and a short segment is grouped with its neighbour
 *    until a card can hold it (a card under 2.5s never finishes its entrance);
 *  - the first card is the title only, the closing card is the cta;
 *  - the card carries that beat's own words, nothing added.
 */
export const rulePlan = ({segments = [], words = [], duration = 0, knownText = '', title = '', strict = false} = {}) => {
  const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const wordsOf = (s) => clean(s).split(' ').filter(Boolean);
  let beats = [];
  if (Array.isArray(segments) && segments.length) {
    beats = segments
      .map((s) => ({start: Number(s.start) || 0, end: Number(s.end) || 0, text: clean(s.text)}))
      .filter((b) => b.text && b.end > b.start);
  } else {
    const source = clean(knownText) || (Array.isArray(words) ? words.map((w) => w.w).join(' ') : '');
    if (!source) return null;
    const parts = source.split(/(?<=[.!؟])\s+/).map((t) => t.trim()).filter(Boolean);
    const total = parts.reduce((n, p) => n + wordsOf(p).length, 0) || 1;
    const span = Number(duration) > 0 ? Number(duration) : total * 0.45;
    let cursor = 0;
    beats = parts.map((text, i) => {
      const start = cursor;
      cursor += (span * wordsOf(text).length) / total;
      return {start: +start.toFixed(2), end: +(i === parts.length - 1 ? span : cursor).toFixed(2), text};
    });
  }
  if (!beats.length) return null;
  // strict (user-supplied SRT): one cue = one scene, never grouped, split or clamped
  const tail = !strict && beats.length > 1 ? beats[beats.length - 1] : null;
  const head = tail ? beats.slice(0, -1) : beats;
  const grouped = [];
  let cur = null;
  for (const b of head) {
    if (strict) {
      grouped.push({...b});
      continue;
    }
    if (!cur) cur = {...b};
    else {
      cur.end = b.end;
      cur.text = `${cur.text} ${b.text}`.trim();
    }
    if (cur.end - cur.start >= 2.5) {
      grouped.push(cur);
      cur = null;
    }
  }
  if (cur) {
    if (grouped.length) grouped[grouped.length - 1].end = cur.end;
    else grouped.push(cur);
  }
  if (tail) grouped.push(tail);
  const list = grouped;
  const CYCLE = ['quote', 'bullets'];
  const scenes = list.map((b, i) => {
    const ws = wordsOf(b.text);
    if (i === 0) {
      return {type: 'hook', start: b.start, end: b.end, data: {text: strict ? b.text : clean(title) || ws.slice(0, 8).join(' '), highlight: ''}};
    }
    if (list.length > 2 && i === list.length - 1) {
      return {type: 'cta', start: b.start, end: b.end, data: {title: strict ? b.text : '', cta: 'تابع للمزيد'}};
    }
    let type = CYCLE[(i - 1) % CYCLE.length];
    if (type === 'bullets' && (strict || ws.length < 6)) type = 'quote';
    if (type === 'bullets') {
      const size = Math.ceil(ws.length / 3);
      const items = [];
      for (let k = 0; k < ws.length; k += size) items.push(ws.slice(k, k + size).join(' '));
      return {type: 'bullets', start: b.start, end: b.end, data: {title: '', items: items.slice(0, 3)}};
    }
    return {type: 'quote', start: b.start, end: b.end, data: {text: b.text, source: ''}};
  });
  // the opening card is the title only, never a twelve-second title card
  if (!strict && scenes.length && scenes[0].end - scenes[0].start > 4) {
    const h = scenes[0];
    const cut = +(h.start + 3.5).toFixed(2);
    const rest = {type: 'quote', start: cut, end: h.end, data: {text: list[0].text, source: ''}};
    h.end = cut;
    scenes.splice(1, 0, rest);
  }
  // the closing card needs room to read
  const last = scenes[scenes.length - 1];
  if (!strict && scenes.length > 1 && last.type === 'cta' && last.end - last.start < 3) {
    const start = +(last.end - 3).toFixed(2);
    if (start > scenes[scenes.length - 2].start + 1) {
      scenes[scenes.length - 2].end = start;
      last.start = start;
    }
  }
  // the cta clamp can leave the scene before it too short to read: fold it backwards
  if (!strict && scenes.length > 2) {
    const prev = scenes[scenes.length - 2];
    if (prev.end - prev.start < 2.5) {
      const pp = scenes[scenes.length - 3];
      pp.end = prev.end;
      scenes.splice(scenes.length - 2, 1);
    }
  }
  const text = (Array.isArray(words) && words.length ? words.map((w) => w.w).join(' ') : list.map((b) => b.text).join(' '));
  if (strict) {
    scenes[0].start = 0;
    if (Number(duration) > scenes[scenes.length - 1].end) scenes[scenes.length - 1].end = Number(duration);
    for (const sc of scenes) {
      sc.locked = true;
      const d = sc.data || {};
      d.cue = String(d.text || d.title || '').trim();
    }
  }
  const iconsAssigned = assignIcons({scenes}, text, strict);
  return {scenes, iconsAssigned};
};

const LIBRARY_WITH_CONCEPTS = () => LIBRARY.replace('CONCEPT_LIST_PLACEHOLDER', CONCEPTS.join('، '));

const FREE_FALLBACKS = (process.env.PLAN_FALLBACKS ?? 'nvidia/nemotron-3-ultra-550b-a55b:free,google/gemma-4-31b-it:free')
  .split(',')
  .map((m) => m.trim())
  .filter(Boolean);

/** A weak model can answer with the schema's own field names as array items instead of
 *  scene objects ("icon", "illustration"). Drop those before anything writes to them. */
export const sanitizeScenes = (json) => {
  if (!json || !Array.isArray(json.scenes)) return json;
  const kept = json.scenes.filter((s) => s && typeof s === 'object' && !Array.isArray(s));
  if (kept.length !== json.scenes.length) {
    console.error(`[plan] dropped ${json.scenes.length - kept.length} malformed scene entries`);
  }
  json.scenes = kept;
  return json;
};

/** Whisper writes what it hears, not what was said: poetry comes out mangled. A second
 *  pass rewrites every scene's on-screen copy into clean Arabic, from context, without
 *  changing the meaning. Timing still comes from the raw transcript. */
const POLISH_SCHEMA = {
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          i: {type: 'number'},
          text: {type: 'string'},
          title: {type: 'string'},
          items: {type: 'array', items: {type: 'string'}},
        },
        required: ['i'],
      },
    },
  },
  required: ['scenes'],
};

export const polishPlan = async ({plan, words = [], model = DEFAULT_PLAN_MODEL, knownText = ''}) => {
  const scenes = plan?.scenes || [];
  if (!scenes.length) return 0;
  const windows = scenes.map((s, i) => ({
    i,
    type: s.type,
    seconds: `${Number(s.start).toFixed(1)}-${Number(s.end).toFixed(1)}`,
    transcript: (words || [])
      .filter((w) => w.e > s.start - 0.2 && w.s < s.end + 0.2)
      .map((w) => w.w)
      .join(' '),
    current: String(s.data?.text || ''),
  }));
  const system = [
    'أنت محرر عربي خبير في نصوص الفيديو الدينية والشعرية.',
    'هتاخد تفريغ آلي (ASR) لمشاهد فيديو، ومطلوب منك تكتب النص اللي هيظهر على الشاشة لكل مشهد بعربي سليم.',
    'قواعد صارمة:',
    '1) صلّح أخطاء التفريغ من السياق (كلمات مكسورة، حروف ناقصة، كلمات متلخبطة) من غير ما تغيّر المعنى ولا تضيف كلام المتكلم ما قالوش.',
    '2) حافظ على لهجته وعلى أي آية أو حديث أو بيت شعر زي ما هو بالضبط.',
    '3) لكل مشهد رجّع i بتاعه ونص قصير يقرأ في ثانيتين (أقل من 12 كلمة).',
    '4) لو المشهد نوعه bullets رجّع items (٢-٣ نقاط قصيرة)، وغير كده رجّع text.',
    '5) متكتبش أي تعليق ولا شرح، JSON بس.',
  ].join('\n');
  const known = knownText
    ? `\n\nالنص الأصلي المعتمد من صاحب المحتوى (التزم بيه حرفيًا ووزّعه على المشاهد بالترتيب):\n${knownText}\n`
    : '';
  const user = `المشاهد (transcript = التفريغ الخام، current = اللي اتكتب حاليًا):\n${JSON.stringify(windows, null, 1)}${known}\nرجّع JSON بالشكل: {"scenes":[{"i":0,"text":"..."}]}`;
  const {json} = await chatJSON({model, system, user, schema: POLISH_SCHEMA});
  return applyPolish(plan, json?.scenes);
};

/** merge the corrected copy back into the plan (pure, so it can be tested) */
export const applyPolish = (plan, rows) => {
  const scenes = plan?.scenes || [];
  const out = Array.isArray(rows) ? rows : [];
  let fixed = 0;
  for (const row of out) {
    const i = Number(row?.i);
    if (!Number.isInteger(i) || i < 0 || i >= scenes.length) continue;
    const d = (scenes[i].data = scenes[i].data && typeof scenes[i].data === 'object' ? scenes[i].data : {});
    const text = typeof row.text === 'string' ? row.text.trim() : '';
    const items = Array.isArray(row.items) ? row.items.map((x) => String(x).trim()).filter(Boolean) : [];
    const title = typeof row.title === 'string' ? row.title.trim() : '';
    let touched = false;
    if (items.length) {
      d.items = items;
      touched = true;
    } else if (text) {
      d.text = text;
      touched = true;
    }
    if (title) {
      d.title = title;
      touched = true;
    }
    if (touched) fixed++;
  }
  return fixed;
};

export const makePlan = async ({words, duration, model = DEFAULT_PLAN_MODEL, knownText = '', polish = true}) => {
  const chain = [model, ...FREE_FALLBACKS.filter((m) => m !== model)];
  let lastErr;
  for (const m of chain) {
    try {
      const {json, usage, mode} = await chatJSON({
        model: m,
        system: LIBRARY_WITH_CONCEPTS(),
        user: buildPlanPrompt({words, duration, knownText}),
        schema: SCHEMA,
      });
      if (!json || !json.scenes) throw new Error('plan missing scenes');
      sanitizeScenes(json);
      if (!json.scenes.length) throw new Error('plan scenes malformed: no scene objects in the response');
      const text = (words || []).map((w) => w.w).join(' ');
      const notes = guardSources(json, text);
      let polished = 0;
      if (polish) {
        try {
          polished = await polishPlan({plan: json, words, model: m, knownText});
          console.error(`[plan] text corrected: ${polished}/${json.scenes.length} scenes`);
        } catch (e) {
          console.error(`[plan] text correction failed (keeping the raw transcript): ${String(e.message).slice(0, 140)}`);
        }
      }
      const withIcons = assignIcons(json, text);
      console.error(`[plan] icons assigned: ${withIcons}`);
      for (const n of notes) console.error(`[plan] guard: ${n}`);
      return {plan: json, usage, mode, model: m, guard: notes, polished};
    } catch (e) {
      lastErr = e;
      console.error(`[plan] ${m} failed: ${e.message.slice(0, 200)}`);
    }
  }
  throw lastErr;
};

if (process.argv[1] && process.argv[1].endsWith('plan.mjs')) {
  const fs = await import('node:fs');
  const [, , transcriptFile, outFile] = process.argv;
  const t = JSON.parse(fs.readFileSync(transcriptFile, 'utf8'));
  const res = await makePlan({words: t.words, duration: t.duration});
  fs.writeFileSync(outFile || 'plan.json', JSON.stringify(res, null, 2));
  console.log(JSON.stringify(res.plan, null, 2).slice(0, 2000));
}
