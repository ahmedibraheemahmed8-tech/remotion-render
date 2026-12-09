import fs from 'node:fs';
import {extractJSON} from './openrouter.mjs';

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

/** Chat completion on Groq (OpenAI-compatible). Used for the scene plan when the
 *  OpenRouter key is missing: the server already has a working Groq key. */
export const chatJSONGroq = async ({model, system, user, schema, maxTokens = 8000}) => {
  const attempts = [];
  if (schema) {
    attempts.push({
      response_format: {type: 'json_schema', json_schema: {name: 'scene_plan', strict: false, schema}},
    });
  }
  attempts.push({response_format: {type: 'json_object'}});
  attempts.push({});
  let lastErr;
  for (const extra of attempts) {
    try {
      const res = await fetch(`${BASE}/chat/completions`, {
        method: 'POST',
        headers: {Authorization: `Bearer ${getGroqKey()}`, 'Content-Type': 'application/json'},
        body: JSON.stringify({
          model,
          messages: [
            {role: 'system', content: system},
            {role: 'user', content: user},
          ],
          temperature: 0.2,
          max_tokens: maxTokens,
          ...extra,
        }),
      });
      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        json = {raw: text};
      }
      if (!res.ok) {
        const err = new Error(`groq chat ${res.status}: ${json?.error?.message || text.slice(0, 200)}`);
        err.status = res.status;
        throw err;
      }
      const content = json?.choices?.[0]?.message?.content ?? '';
      return {json: extractJSON(content), text: content, usage: json?.usage, mode: extra.response_format?.type || 'plain'};
    } catch (e) {
      lastErr = e;
      if ([401, 402, 403, 429].includes(e.status)) throw e;
    }
  }
  throw lastErr;
};
