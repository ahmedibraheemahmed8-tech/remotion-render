// One place that talks to the chat model. Groq's OpenAI-compatible endpoint, free tier,
// with a fallback chain: the first model that answers wins, and the caller learns which one.
import {getGroqKey} from './groq.mjs';

const BASE = (process.env.CHAT_BASE_URL || 'https://api.groq.com/openai/v1').replace(/\/$/, '');

/** The strongest free model on the account, then the fallbacks in order. */
export const CHAT_MODEL = process.env.CHAT_MODEL || 'openai/gpt-oss-120b';
export const CHAT_FALLBACKS = (process.env.CHAT_FALLBACKS || 'qwen/qwen3.8-27b')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const once = async ({model, messages, json, maxTokens, temperature, timeoutMs}) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const body = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
      ...(json ? {response_format: {type: 'json_object'}} : {}),
    };
    const res = await fetch(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${getGroqKey()}`,
        'Content-Type': 'application/json',
        'User-Agent': 'instinct-montage-chat/1.0',
      },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const text = await res.text();
    let payload;
    try {
      payload = JSON.parse(text);
    } catch {
      payload = {raw: text};
    }
    if (!res.ok) {
      const msg = payload?.error?.message || text.slice(0, 300);
      const err = new Error(`${model} ${res.status}: ${msg}`);
      err.status = res.status;
      throw err;
    }
    const choice = payload?.choices?.[0]?.message || {};
    // a reasoning model can spend the whole budget thinking: keep whatever text came back
    const content = (choice.content || '').trim();
    if (!content) throw new Error(`${model}: empty answer (${payload?.choices?.[0]?.finish_reason || 'no reason'})`);
    return {content, model, usage: payload.usage || null};
  } finally {
    clearTimeout(timer);
  }
};

/** Ask the chat model. Tries the primary model, then each fallback, and reports which answered. */
export const chatComplete = async ({
  messages,
  json = true,
  maxTokens = 4000,
  temperature = 0.6,
  timeoutMs = 90000,
  models = [CHAT_MODEL, ...CHAT_FALLBACKS],
}) => {
  const errors = [];
  for (const model of models) {
    try {
      const out = await once({model, messages, json, maxTokens, temperature, timeoutMs});
      return {...out, tried: errors};
    } catch (e) {
      errors.push(e.message.slice(0, 200));
      // a bad request (400) is the model refusing the shape, not the account: try the next one
    }
  }
  const err = new Error(`كل الموديلات رجعت خطأ: ${errors.join(' | ')}`);
  err.errors = errors;
  throw err;
};
