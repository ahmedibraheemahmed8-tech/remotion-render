import {chatJSON} from './openrouter.mjs';
import {chatJSONGroq} from './groq.mjs';

export const DEFAULT_PLAN_MODEL = process.env.PLAN_MODEL || 'nvidia/nemotron-3-ultra-550b-a55b:free';
const FALLBACKS = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free'];

const SCHEMA = {
  type: 'object',
  properties: {
    scenes: {
      type: 'array',
      minItems: 3,
      maxItems: 40,
      items: {
        type: 'object',
        properties: {
          type: {type: 'string', enum: ['hook', 'talk', 'quote', 'map', 'cta', 'closeup', 'split', 'word', 'list', 'verse']},
          start: {type: 'number'},
          end: {type: 'number'},
          data: {
            type: 'object',
            additionalProperties: true,
            properties: {
              text: {type: 'string'},
              title: {type: 'string'},
              keyword: {type: 'string'},
              source: {type: 'string'},
              kicker: {type: 'string'},
              cta: {type: 'string'},
              expression: {type: 'string', enum: ['neutral', 'warm', 'serious', 'surprised']},
              pose: {type: 'string', enum: ['front', 'point', 'open']},
            },
          },
        },
        required: ['type', 'start', 'end', 'data'],
      },
    },
  },
  required: ['scenes'],
};

const SYSTEM = `You cut a spoken Arabic clip into scenes for a vertical 9:16 animated documentary:
paper-cutout characters on aged paper, charcoal background, gold accents. A narrator character
stands in the frame while the words appear on a paper card, and the words are also captioned
word by word at the bottom.

Scene types you may use:
- hook: the opening title card. Must end by 3 seconds. Short and strong (max 8 words).
- talk: the normal scene. The character speaks, the sentence is on the card. 5 to 12 seconds.
- quote: a verbatim hadith, ayah or line of poetry, centred on the card in a Quranic face.
  Only when the speaker actually says a quotable line verbatim; add source only if he names it.
- map: a paper map with a dotted route. Only when he talks about travel, a journey or places.
- cta: the closing card, the last 3 to 5 seconds.
- closeup: the character fills the frame and the sentence arrives as 2-3 chips. Use it for a
  personal or emotional sentence, and never twice in a row.
- split: two cards side by side (left / right in data.left and data.right), for a contrast or
  two things being compared. Use only when the sentence really carries two sides.
- word: one short phrase filling the frame, no character. Use it once or twice on the single
  strongest beat of the clip.
- list: two or three short points as numbered chips (data.items). Use when he enumerates.
- verse: an ayah or a hadith on the whole frame in an ornament border. Use for a quotation
  the speaker gives verbatim, with data.source only if he names the source.
- Vary the type scene by scene: the same type four times in a row makes the video look
  repeated. Between any two talk scenes put one of closeup, split, word, list or verse.

Rules:
- Cover 0 to the audio duration with no gaps and no overlaps, and keep every scene between
  5 and 12 seconds (except the hook, max 3s, and the cta, 3 to 5s).
- The transcript is automatic speech recognition: it breaks words, drops letters and mangles
  poetry. Write the on-screen text in clean, correct Arabic, repairing the ASR errors from
  context. Never change what the speaker meant, never add a word he did not say, and keep his
  dialect.
- text must be the words actually spoken in that scene, at most 80 characters. Cut at a natural
  break, never mid-phrase.
- keyword: ONE exact substring of text, the word that carries the meaning of the scene. It is
  printed in gold. Never repeat the same keyword twice in a row.
- expression: neutral, warm, serious or surprised, matching the mood of that sentence.
  pose: front (default), point (he is making a point) or open (he is addressing the viewer).
- Never invent a hadith, a grade, a narrator, a year, a number or a source.
- Do not describe the character, the paper or the colours: the app draws all of that.
Return JSON only.`;

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

const longestWord = (text) => {
  const words = clean(text)
    .split(' ')
    .map((w) => w.replace(/[^\u0621-\u064A\u064B-\u0652]/g, ''))
    .filter((w) => w.length >= 4);
  if (!words.length) return '';
  return words.sort((a, b) => b.length - a.length)[0];
};

const TYPES = ['hook', 'talk', 'quote', 'map', 'cta'];

/** Repair whatever the model returned so the renderer can never crash on it. */
export const sanitizePlan = (json, duration) => {
  const scenes = Array.isArray(json?.scenes) ? json.scenes : [];
  const out = [];
  for (const s of scenes) {
    if (!s || typeof s !== 'object') continue;
    const type = TYPES.includes(s.type) ? s.type : 'talk';
    const start = Math.max(0, Math.min(duration, Number(s.start) || 0));
    const end = Math.max(start + 1, Math.min(duration, Number(s.end) || start + 6));
    if (end - start < 0.8) continue;
    const data = s.data && typeof s.data === 'object' ? {...s.data} : {};
    data.text = clean(data.text);
    if (!data.text) continue;
    if (!data.keyword || !data.text.includes(clean(data.keyword))) data.keyword = longestWord(data.text);
    out.push({type, start, end, data});
  }
  out.sort((a, b) => a.start - b.start);
  if (!out.length) throw new Error('plan has no usable scenes');
  return {scenes: out};
};

/** Local plan: works with no key, no credit and no network. */
export const heuristicPlan = (words, duration) => {
  const list = Array.isArray(words) ? words : [];
  const sentences = [];
  let cur = [];
  for (let i = 0; i < list.length; i++) {
    cur.push(list[i]);
    const next = list[i + 1];
    if (!next || next.s - list[i].e > 0.5 || cur.length >= 14) {
      sentences.push(cur);
      cur = [];
    }
  }
  if (cur.length) sentences.push(cur);
  const textOf = (arr) => clean(arr.map((w) => w.w).join(' '));

  const scenes = [];
  const hookEnd = Math.min(3.2, Math.max(2, duration * 0.22));
  const hookWords = list.filter((w) => w.s < hookEnd);
  const hookText = textOf(hookWords) || textOf(sentences[0] || []).slice(0, 90);
  scenes.push({
    type: 'hook',
    start: 0,
    end: Math.min(hookEnd, duration),
    data: {text: hookText.slice(0, 90), keyword: longestWord(hookText), kicker: 'وثائقي', expression: 'serious', pose: 'front'},
  });

  const body = sentences.filter((s) => s[s.length - 1].e > hookEnd + 0.4);
  let idx = 0;
  let group = [];
  const flush = () => {
    if (!group.length) return;
    const flat = group.flat();
    const start = Math.max(scenes[scenes.length - 1].end, flat[0].s);
    const end = Math.min(duration, flat[flat.length - 1].e + 0.2);
    if (end - start < 1) {
      group = [];
      return;
    }
    const text = textOf(flat).slice(0, 80);
    const diacritics = (text.match(/[\u064B-\u0652]/g) || []).length;
    const type = diacritics >= 6 && text.length < 90 ? 'quote' : 'talk';
    scenes.push({
      type,
      start,
      end,
      data: {
        text,
        keyword: longestWord(text),
        expression: ['neutral', 'warm', 'serious'][idx % 3],
        pose: idx % 4 === 2 ? 'point' : 'front',
      },
    });
    idx += 1;
    group = [];
  };
  for (const s of body) {
    group.push(s);
    const span = s[s.length - 1].e - group[0][0].s;
    if (span >= 7) flush();
  }
  flush();

  if (duration >= 8 && scenes.length >= 2) {
    const ctaLen = Math.min(4, Math.max(3, duration * 0.08));
    let ctaStart = duration - ctaLen;
    const last = scenes[scenes.length - 1];
    if (last.end > ctaStart) last.end = ctaStart;
    // a body scene squeezed under 1.2s is worse than no scene: drop it and give its time to the card
    if (last.end - last.start < 1.2) {
      scenes.pop();
      ctaStart = last.start;
    }
    const tail = textOf(list.filter((w) => w.s >= ctaStart));
    scenes.push({
      type: 'cta',
      start: ctaStart,
      end: duration,
      data: {
        text: (tail || last.data.text || 'تابع للمزيد').slice(0, 80),
        keyword: longestWord(tail || ''),
        cta: 'تابع للمزيد',
        expression: 'warm',
        pose: 'point',
      },
    });
  }
  return {scenes};
};

export const makePlan = async ({words, duration, model = DEFAULT_PLAN_MODEL, knownText = ''}) => {
  const chain = [model, ...FALLBACKS.filter((m) => m !== model)];
  const lines = [];
  let line = [];
  for (const w of words || []) {
    line.push(`${w.s.toFixed(2)}-${w.e.toFixed(2)}:${w.w}`);
    if (line.length === 8) {
      lines.push(line.join(' '));
      line = [];
    }
  }
  if (line.length) lines.push(line.join(' '));
  const known = knownText ? `\n\nThe speaker's own text, authoritative for the on-screen copy:\n${knownText}\n` : '';
  const user = `Audio duration: ${duration.toFixed(2)} seconds.
Word-level transcript (start-end:word):
${lines.join('\n')}${known}

Return the JSON scene plan now.`;

  // OpenRouter first, then Groq: the server has a working Groq key even when the
  // OpenRouter one is missing, and either one is better than the local plan.
  const groqModel = process.env.GROQ_PLAN_MODEL || 'openai/gpt-oss-120b';
  const attempts = [
    ...chain.map((m) => ({provider: 'openrouter', model: m})),
    {provider: 'groq', model: groqModel},
  ];

  let lastErr;
  for (const a of attempts) {
    try {
      const call = a.provider === 'groq' ? chatJSONGroq : chatJSON;
      const {json, usage, mode} = await call({model: a.model, system: SYSTEM, user, schema: SCHEMA, maxTokens: 8000});
      const plan = sanitizePlan(json, duration);
      console.error(`[plan] ${a.provider}:${a.model}: ${plan.scenes.length} scenes`);
      return {plan, usage, mode, model: `${a.provider}:${a.model}`};
    } catch (e) {
      lastErr = e;
      console.error(`[plan] ${a.provider}:${a.model} failed: ${String(e.message).slice(0, 180)}`);
    }
  }
  throw lastErr;
};

/** The deterministic planner: no model, no key, no network.
 *
 *  Rules it must never break (they are what made a video look broken):
 *  - the timing comes from the transcript segments, so each segment is one scene and a
 *    sentence is never cut in the middle;
 *  - the card carries that segment's own words, exactly, nothing added;
 *  - the first card is the title only;
 *  - the bottom caption is the segment text itself.
 */
const RULE_CYCLE = ['talk', 'closeup', 'list', 'word', 'split', 'verse', 'talk', 'closeup'];
const wordList = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
const hasTashkeel = (s) => {
  const marks = (String(s).match(/[\u064B-\u0652\u0670]/g) || []).length;
  const letters = (String(s).match(/[\u0621-\u064A]/g) || []).length;
  return marks >= 6 && marks / Math.max(1, letters) > 0.2;
};
/** split into n chips, never leaving a one-word chip behind */
const chips = (ws, n) => {
  if (ws.length < n * 2) return null;
  const size = Math.ceil(ws.length / n);
  const out = [];
  for (let i = 0; i < ws.length; i += size) out.push(ws.slice(i, i + size).join(' '));
  return out.every((c) => wordList(c).length >= 2) ? out : null;
};

export const rulePlan = ({segments = [], words = [], duration = 0, knownText = '', title = '', strict = false} = {}) => {
  let beats = [];
  if (Array.isArray(segments) && segments.length) {
    beats = segments
      .map((s) => ({start: Number(s.start) || 0, end: Number(s.end) || 0, text: String(s.text || '').trim()}))
      .filter((b) => b.text && b.end > b.start);
  } else {
    const source = String(knownText || '').trim() ||
      (Array.isArray(words) && words.length ? words.map((w) => w.w).join(' ') : '');
    if (!source) return null;
    const parts = source.split(/(?<=[.!؟])\s+/).map((t) => t.trim()).filter(Boolean);
    const total = parts.reduce((n, p) => n + wordList(p).length, 0) || 1;
    const span = Number(duration) > 0 ? Number(duration) : total * 0.45;
    let cursor = 0;
    beats = parts.map((text, i) => {
      const start = cursor;
      cursor += (span * wordList(text).length) / total;
      return {start: +start.toFixed(2), end: +(i === parts.length - 1 ? span : cursor).toFixed(2), text};
    });
  }
  if (!beats.length) return null;
  // the parent's timings come as short segments (2s, 1.5s). A card that short never
  // finishes its entrance, so consecutive segments are grouped until the beat can hold one.
  // The closing segment stays on its own: the cta card is the last thing on screen.
  // strict (user-supplied SRT): one cue = one scene, text verbatim, nothing grouped or split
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
  if (tail) {
    const prev = grouped[grouped.length - 1];
    if (tail.end - tail.start > 6 && prev) {
      const start = +(tail.end - 5.5).toFixed(2);
      prev.end = start;
      grouped.push({start, end: tail.end, text: tail.text});
    } else {
      grouped.push(tail);
    }
  }
  beats = grouped;

  const scenes = [];
  beats.forEach((b, i) => {
    const ws = wordList(b.text);
    let type;
    if (i === 0) type = 'hook';
    else if (i === beats.length - 1) type = 'cta';
    else type = RULE_CYCLE[(i - 1) % RULE_CYCLE.length];
    if (type === 'verse' && !hasTashkeel(b.text)) type = 'talk';
    if (i > 0 && i < beats.length - 1 && hasTashkeel(b.text)) type = 'verse';
    if (type === 'list' && !chips(ws, 3)) type = 'talk';
    if (type === 'split' && !chips(ws, 2)) type = 'talk';
    if (type === 'word' && ws.length > 5) type = 'talk';
    const prev = scenes[scenes.length - 1];
    if (prev && prev.type === type) type = type === 'talk' ? 'closeup' : 'talk';

    const data = {text: b.text, expression: i === 0 ? 'serious' : 'neutral', pose: i % 2 ? 'open' : 'point'};
    const kw = longestWord(b.text);
    if (kw) data.keyword = kw;
    if (!strict && type === 'hook' && String(title).trim()) data.text = String(title).trim();
    if (type === 'word') data.word = ws.slice(0, 3).join(' ');
    if (type === 'list') data.items = chips(ws, 3) || [];
    if (type === 'split') {
      const two = chips(ws, 2) || [];
      data.left = two[0] || '';
      data.right = two[1] || '';
    }
    if (type === 'cta') data.cta = 'تابع للمزيد';
    scenes.push({type, start: b.start, end: b.end, data});
  });
  // the opening card is the title only, never a twelve-second title card
  if (strict) {
    scenes[0].start = 0;
    if (Number(duration) > scenes[scenes.length - 1].end) scenes[scenes.length - 1].end = Number(duration);
    for (const sc of scenes) {
      sc.locked = true;
      sc.data.cue = String(sc.data.text || '').trim();
    }
    return {scenes};
  }
  if (scenes.length && scenes[0].end - scenes[0].start > 4) {
    const h = scenes[0];
    const cut = +(h.start + 3.5).toFixed(2);
    const rest = {type: 'talk', start: cut, end: h.end, data: {text: beats[0].text, expression: 'neutral', pose: 'open'}};
    h.end = cut;
    scenes.splice(1, 0, rest);
  }
  // the closing card needs room to read, and the scene before it must not shrink to nothing
  const last = scenes[scenes.length - 1];
  if (scenes.length > 1 && last.type === 'cta' && last.end - last.start < 3) {
    const start = +(last.end - 3).toFixed(2);
    if (start > scenes[scenes.length - 2].start + 1) {
      scenes[scenes.length - 2].end = start;
      last.start = start;
    }
  }
  if (scenes.length > 2) {
    const prev = scenes[scenes.length - 2];
    if (prev.end - prev.start < 2.5) {
      const pp = scenes[scenes.length - 3];
      pp.end = prev.end;
      scenes.splice(scenes.length - 2, 1);
    }
  }
  return {scenes};
};
