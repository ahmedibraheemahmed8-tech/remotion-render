import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_KEY_FILE = '/home/sandbox/.vault/openrouter-api-key-89616b/password';

export const getKey = () => {
  const env = process.env.PLAN_API_KEY || process.env.OPENROUTER_API_KEY;
  if (env && env.trim()) return env.trim();
  const file = process.env.OPENROUTER_KEY_FILE || DEFAULT_KEY_FILE;
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  throw new Error(
    'OpenRouter key not found. Set OPENROUTER_API_KEY or save it in the vault (name: "OpenRouter API key").',
  );
};

const BASE = process.env.PLAN_BASE_URL || 'https://openrouter.ai/api/v1';

const headers = (key) => ({
  Authorization: `Bearer ${key}`,
  'Content-Type': 'application/json',
  'HTTP-Referer': 'https://instinct.local/montage',
  'X-Title': 'Instinct Montage',
});

export const post = async (endpoint, body, {key, timeoutMs = 180000} = {}) => {
  const k = key || getKey();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE}${endpoint}`, {
      method: 'POST',
      headers: headers(k),
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      json = {raw: text};
    }
    if (!res.ok) {
      const msg = json?.error?.message || json?.message || text.slice(0, 400);
      const err = new Error(`${endpoint} ${res.status}: ${msg}`);
      err.status = res.status;
      err.body = json;
      throw err;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
};

/** Speech-to-text with word-level timestamps. */
export const transcribe = async ({audioBuffer, format = 'mp3', model, language = 'ar', prompt}) => {
  const body = {
    model,
    input_audio: {data: audioBuffer.toString('base64'), format},
    language,
    response_format: 'verbose_json',
    timestamp_granularities: ['word', 'segment'],
    temperature: 0,
  };
  if (prompt) body.prompt = prompt;
  return post('/audio/transcriptions', body);
};

/** Chat completion that asks for JSON; degrades gracefully across providers. */
export const chatJSON = async ({model, system, user, schema, maxTokens = 6000}) => {
  const messages = [
    {role: 'system', content: system},
    {role: 'user', content: user},
  ];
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
      const res = await post('/chat/completions', {
        model,
        messages,
        temperature: 0.2,
        max_tokens: maxTokens,
        ...extra,
      });
      const content = res?.choices?.[0]?.message?.content;
      const text = Array.isArray(content)
        ? content.map((c) => (typeof c === 'string' ? c : c?.text || '')).join('')
        : String(content ?? '');
      const json = extractJSON(text);
      return {json, text, usage: res?.usage, mode: extra.response_format?.type || 'plain'};
    } catch (e) {
      lastErr = e;
      // auth / credit / rate-limit errors are not fixed by changing the response format
      if ([401, 402, 403, 429].includes(e.status)) throw e;
    }
  }
  throw lastErr;
};

export const extractJSON = (text) => {
  const trimmed = String(text).trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  try {
    return JSON.parse(trimmed);
  } catch {}
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {}
  }
  throw new Error(`Model did not return JSON: ${trimmed.slice(0, 300)}`);
};
