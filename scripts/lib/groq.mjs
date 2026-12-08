import fs from 'node:fs';

const DEFAULT_KEY_FILE = '/home/sandbox/.vault/groq-api-key-ahmedibraheemahmed8-bc38bb/password';

export const getGroqKey = () => {
  const env = process.env.GROQ_API_KEY;
  if (env && env.trim()) return env.trim();
  const file = process.env.GROQ_KEY_FILE || DEFAULT_KEY_FILE;
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  throw new Error('Groq key not found. Set GROQ_API_KEY or save it in the vault as "Groq API key — ahmedibraheemahmed8".');
};

const BASE = 'https://api.groq.com/openai/v1';

/** Groq speech-to-text with word timestamps (OpenAI-compatible endpoint). */
export const transcribeGroq = async ({
  audioBuffer,
  filename = 'audio.mp3',
  model = process.env.GROQ_STT_MODEL || 'whisper-large-v3',
  language = 'ar',
  prompt,
}) => {
  const form = new FormData();
  form.append('file', new Blob([audioBuffer], {type: 'audio/mpeg'}), filename);
  form.append('model', model);
  form.append('language', language);
  form.append('response_format', 'verbose_json');
  form.append('temperature', '0');
  form.append('timestamp_granularities[]', 'word');
  form.append('timestamp_granularities[]', 'segment');
  if (prompt) form.append('prompt', prompt);

  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: {Authorization: `Bearer ${getGroqKey()}`},
    body: form,
  });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = {raw: text};
  }
  if (!res.ok) {
    const err = new Error(`groq ${res.status}: ${json?.error?.message || text.slice(0, 300)}`);
    err.status = res.status;
    throw err;
  }
  return json;
};
