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
