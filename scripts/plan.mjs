import {chatJSON} from './lib/openrouter.mjs';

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
          data: {type: 'object'},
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

Rules:
- 4 to 8 scenes, in order, covering 0 to the audio duration with no gaps. Cut on real pauses in the transcript.
- All on-screen copy is Arabic taken from what is actually said. Never invent a hadith, a grade, a narrator, a year, a number or a source. If the speaker does not give the source or the grade, leave that field empty ("" or []).
- Religious content: hadith → quote + isnad + grading; seerah/history → timeline; recitation → quote with source; explanation → bullets/counter; ending → cta. Do not force scenes that the content does not support.
- Keep strings phone-screen short: hook <= 8 words, quote <= 30 words, bullets <= 9 words each, labels <= 5 words.
Return JSON only.`;

export const buildPlanPrompt = ({words, duration}) => {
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
  return `Audio duration: ${duration.toFixed(2)} seconds.
Word-level transcript (start-end:word):
${lines.join('\n')}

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

const FREE_FALLBACKS = ['nvidia/nemotron-3-ultra-550b-a55b:free', 'google/gemma-4-31b-it:free'];

export const makePlan = async ({words, duration, model = DEFAULT_PLAN_MODEL}) => {
  const chain = [model, ...FREE_FALLBACKS.filter((m) => m !== model)];
  let lastErr;
  for (const m of chain) {
    try {
      const {json, usage, mode} = await chatJSON({
        model: m,
        system: LIBRARY,
        user: buildPlanPrompt({words, duration}),
        schema: SCHEMA,
      });
      if (!json || !json.scenes) throw new Error('plan missing scenes');
      const text = (words || []).map((w) => w.w).join(' ');
      const notes = guardSources(json, text);
      for (const n of notes) console.error(`[plan] guard: ${n}`);
      return {plan: json, usage, mode, model: m, guard: notes};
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
