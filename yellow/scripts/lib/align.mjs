/** Map a script the speaker supplied onto the ASR timings.
 *  The words are the ones he actually wrote; the timing is spread across the same span
 *  weighted by word length, so the caption reads correctly even when whisper mangled it. */
export const alignWords = (words = [], text = '') => {
  const tokens = String(text || '')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
  if (!tokens.length || !Array.isArray(words) || !words.length) return words;
  const start = Number(words[0].s) || 0;
  const end = Number(words[words.length - 1].e) || start + tokens.length * 0.4;
  const span = Math.max(0.5, end - start);
  const weights = tokens.map((t) => Math.max(2, (t.replace(/[^\u0621-\u064A0-9٠-٩]/g, '') || '').length + 1));
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  let cursor = start;
  return tokens.map((w, i) => {
    const dur = (span * weights[i]) / sum;
    const item = {w, s: +cursor.toFixed(3), e: +(cursor + dur).toFixed(3)};
    cursor += dur;
    return item;
  });
};
