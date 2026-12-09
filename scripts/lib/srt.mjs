// SRT / timed-text input. When the user supplies timings there is no ASR and no model:
// every cue is one scene, with its own start, end and words.
const toSec = (h, m, s, ms) => Number(h) * 3600 + Number(m) * 60 + Number(s) + Number(ms.padEnd(3, '0').slice(0, 3)) / 1000;
const TIME = /(\d+):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d+):(\d{2}):(\d{2})[,.](\d{1,3})/;

export const parseSrt = (raw) => {
  const blocks = String(raw || '').replace(/^\uFEFF/, '').replace(/\r/g, '').split(/\n\s*\n/);
  const out = [];
  for (const b of blocks) {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    const at = lines.findIndex((l) => TIME.test(l));
    if (at < 0) continue;
    const m = lines[at].match(TIME);
    const text = lines.slice(at + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    const start = toSec(m[1], m[2], m[3], m[4]);
    const end = toSec(m[5], m[6], m[7], m[8]);
    if (text && end > start) out.push({start, end, text});
  }
  out.sort((a, b) => a.start - b.start);
  return out;
};

/** words spread inside each cue by letter count: the caption follows the user's own text */
export const transcriptFromSegments = (segments, duration) => {
  const words = [];
  for (const s of segments) {
    const ws = s.text.split(' ').filter(Boolean);
    const total = ws.reduce((n, w) => n + Math.max(1, w.length), 0) || 1;
    let t = s.start;
    const span = s.end - s.start;
    for (const w of ws) {
      const share = (span * Math.max(1, w.length)) / total;
      words.push({w, s: +t.toFixed(3), e: +(t + share).toFixed(3)});
      t += share;
    }
  }
  return {
    duration,
    language: 'ar',
    model: 'srt',
    text: segments.map((s) => s.text).join(' '),
    segments,
    words,
    usage: {cost: 0},
  };
};
