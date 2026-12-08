import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {transcribe} from './lib/openrouter.mjs';
import {transcribeLocal} from './lib/localWhisper.mjs';
import {transcribeGroq} from './lib/groq.mjs';
import {cutAudio, detectSilences, ensureDir, extractSttAudio, planChunks, probeDuration} from './lib/audio.mjs';

export const DEFAULT_STT_MODEL = process.env.STT_MODEL || 'openai/whisper-large-v3';
// Groq first (better Arabic, free tier); local whisper when no key is configured.
export const DEFAULT_STT_PROVIDER =
  process.env.STT_PROVIDER || (process.env.GROQ_API_KEY || process.env.GROQ_KEY_FILE || fs.existsSync('/home/sandbox/.vault') ? 'groq' : 'local');

const clean = (w) => String(w || '').replace(/\s+/g, ' ').trim();

export const transcribeFile = async ({
  audioFile,
  provider = DEFAULT_STT_PROVIDER,
  model = DEFAULT_STT_MODEL,
  language = 'ar',
  log = () => {},
}) => {
  if (provider === 'groq') {
    const {duration} = await probeDuration(audioFile);
    const tmp = ensureDir(path.join(os.tmpdir(), `groq-${Date.now()}`));
    const sttAudio = await extractSttAudio(audioFile, path.join(tmp, 'stt.mp3'));
    const res = await transcribeGroq({
      audioBuffer: fs.readFileSync(sttAudio),
      filename: 'stt.mp3',
      model: process.env.GROQ_STT_MODEL || 'whisper-large-v3',
      language,
      prompt: process.env.STT_PROMPT || undefined,
    });
    const words = (res.words || [])
      .map((w) => ({w: clean(w.word), s: +Number(w.start).toFixed(3), e: +Number(w.end).toFixed(3)}))
      .filter((w) => w.w);
    const segments = (res.segments || []).map((x) => ({
      start: +Number(x.start).toFixed(3),
      end: +Number(x.end).toFixed(3),
      text: clean(x.text),
    }));
    return {
      model: `groq:${process.env.GROQ_STT_MODEL || 'whisper-large-v3'}`,
      provider: 'groq',
      language,
      duration: res.duration ? Number(res.duration) : duration,
      text: clean(res.text),
      words,
      segments,
      usage: {cost: 0, seconds: Number(res.duration || duration)},
    };
  }
  if (provider === 'local') {
    const local = await transcribeLocal({audioFile, model: process.env.WHISPER_MODEL || 'medium', language, log});
    return {...local, provider: 'local'};
  }
  const {duration} = await probeDuration(audioFile);
  const tmp = ensureDir(path.join(os.tmpdir(), `stt-${Date.now()}`));
  const sttAudio = await extractSttAudio(audioFile, path.join(tmp, 'stt.mp3'));
  const silences = await detectSilences(sttAudio);
  const chunks = planChunks(duration, silences);
  log(`audio ${duration.toFixed(2)}s -> ${chunks.length} chunk(s), model ${model}`);

  const words = [];
  const segments = [];
  let fullText = '';
  const usage = {cost: 0, seconds: 0};

  for (let i = 0; i < chunks.length; i++) {
    const c = chunks[i];
    const piece = await cutAudio(sttAudio, c.start, c.end, path.join(tmp, `chunk-${i}.mp3`));
    const res = await transcribe({
      audioBuffer: fs.readFileSync(piece),
      format: 'mp3',
      model,
      language,
      prompt: fullText ? fullText.slice(-400) : undefined,
    });
    const offset = c.start;
    for (const w of res.words || []) {
      const text = clean(w.word);
      if (!text) continue;
      words.push({w: text, s: +(offset + w.start).toFixed(3), e: +(offset + w.end).toFixed(3)});
    }
    for (const s of res.segments || []) {
      segments.push({start: +(offset + s.start).toFixed(3), end: +(offset + s.end).toFixed(3), text: clean(s.text)});
    }
    fullText = [fullText, clean(res.text)].filter(Boolean).join(' ');
    usage.cost += Number(res?.usage?.cost || 0);
    usage.seconds += Number(res?.usage?.seconds || 0);
    log(`  chunk ${i + 1}/${chunks.length}: ${(res.words || []).length} words`);
  }

  // monotonic, no overlaps
  words.sort((a, b) => a.s - b.s);
  for (let i = 1; i < words.length; i++) {
    if (words[i].s < words[i - 1].e) words[i].s = words[i - 1].e;
    if (words[i].e <= words[i].s) words[i].e = words[i].s + 0.08;
  }

  return {model, provider, language, duration, text: fullText, words, segments, usage, chunks: chunks.length};
};

if (process.argv[1] && process.argv[1].endsWith('transcribe.mjs')) {
  const [, , audioFile, outFile, model] = process.argv;
  if (!audioFile) {
    console.error('usage: node scripts/transcribe.mjs <audio-or-video> [out.json] [model]');
    process.exit(1);
  }
  const res = await transcribeFile({audioFile, model: model || DEFAULT_STT_MODEL, log: (m) => console.error(m)});
  const out = outFile || path.join(process.cwd(), 'transcript.json');
  fs.writeFileSync(out, JSON.stringify(res, null, 2));
  console.log(`words: ${res.words.length} -> ${out}`);
  console.log(res.words.slice(0, 12).map((w) => `${w.s.toFixed(2)}-${w.e.toFixed(2)} ${w.w}`).join('\n'));
}
