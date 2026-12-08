const TOKENS: Record<string, number> = {xs: 44, sm: 52, md: 62, lg: 74, xl: 86};

/** Plans sometimes send a size token ("md") or a string number instead of px.
 *  Turn either into a usable px value so CSS never receives an invalid font size. */
export const fitSize = (value: unknown, fallback: number, lo = 34, hi = 96): number => {
  let n = NaN;
  if (typeof value === 'number') n = value;
  else if (typeof value === 'string') {
    const k = value.trim().toLowerCase();
    n = TOKENS[k] ?? (/^\d+(\.\d+)?$/.test(k) ? Number(k) : NaN);
  }
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, n));
};

/** Long Arabic lines need a smaller size to stay inside the card. */
export const quoteSize = (value: unknown, text: unknown, fallback = 62): number => {
  const base = fitSize(value, fallback);
  const len = String(text ?? '').length;
  if (len > 90) return Math.min(base, 46);
  if (len > 70) return Math.min(base, 52);
  if (len > 50) return Math.min(base, 58);
  return base;
};
