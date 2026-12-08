import {Plan, SceneTiming, Word} from './timeline';
import {textOf} from './cues';

export const DEFAULT_PLAN: Plan = {
  headline: {text: 'أغلب الناس بتوقف بعد أول أسبوع', highlight: 'بتوقف'},
  hook: {
    cardA: {label: 'لوحدك', count: '3'},
    cardB: {label: 'مع فريقك', count: '12'},
    loser: 'A',
    stamp: 'وقف',
  },
  network: {center: 'الفريق بيسند بعضه', avatars: ['أحمد', 'سارة', 'منى', 'خالد', 'يوسف']},
  stakes: {broken: 'خالد', banner: 'السلسلة اتكسرت'},
  urgency: {
    clockStart: '02:00:00',
    rows: [
      {name: 'سارة', done: true},
      {name: 'منى', done: true},
      {name: 'أحمد', done: true},
      {name: 'يوسف', done: true},
      {name: 'خالد', done: false},
    ],
    pending: 'خالد',
    push: ['فاضل ساعتين على قفل اليوم', 'عضو واحد لسه ما سجلش'],
  },
  climax: {counter: '30', winLabel: 'أيام على التوالي', cta: 'ابدأ سلسلتك النهاردة'},
};

const clampStr = (v: unknown, fallback: string, max = 90) => {
  if (typeof v !== 'string' || !v.trim()) return fallback;
  return v.trim().slice(0, max);
};

/** Merge a (possibly partial / malformed) LLM plan over the defaults. */
export const mergePlan = (raw: any): Plan => {
  const p = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_PLAN;
  const rows = Array.isArray(p?.urgency?.rows)
    ? p.urgency.rows
        .filter((r: any) => r && typeof r.name === 'string')
        .slice(0, 6)
        .map((r: any) => ({name: clampStr(r.name, 'عضو', 24), done: Boolean(r.done)}))
    : d.urgency.rows;
  return {
    headline: {
      text: clampStr(p?.headline?.text, d.headline.text, 120),
      highlight: clampStr(p?.headline?.highlight, d.headline.highlight || '', 40),
    },
    hook: {
      cardA: {
        label: clampStr(p?.hook?.cardA?.label, d.hook.cardA.label, 30),
        count: clampStr(p?.hook?.cardA?.count, d.hook.cardA.count, 6),
      },
      cardB: {
        label: clampStr(p?.hook?.cardB?.label, d.hook.cardB.label, 30),
        count: clampStr(p?.hook?.cardB?.count, d.hook.cardB.count, 6),
      },
      loser: p?.hook?.loser === 'B' ? 'B' : 'A',
      stamp: clampStr(p?.hook?.stamp, d.hook.stamp, 14),
    },
    network: {
      center: clampStr(p?.network?.center, d.network.center, 60),
      avatars:
        Array.isArray(p?.network?.avatars) && p.network.avatars.length >= 3
          ? p.network.avatars.slice(0, 6).map((n: any) => clampStr(n, 'عضو', 20))
          : d.network.avatars,
    },
    stakes: {
      broken: clampStr(p?.stakes?.broken, d.stakes.broken, 20),
      banner: clampStr(p?.stakes?.banner, d.stakes.banner, 40),
    },
    urgency: {
      clockStart: /^\d{1,2}:\d{2}(:\d{2})?$/.test(String(p?.urgency?.clockStart)) ? p.urgency.clockStart : d.urgency.clockStart,
      rows: rows.length >= 2 ? rows : d.urgency.rows,
      pending: clampStr(p?.urgency?.pending, d.urgency.pending, 20),
      push:
        Array.isArray(p?.urgency?.push) && p.urgency.push.length
          ? p.urgency.push.slice(0, 3).map((t: any) => clampStr(t, 'فاضل وقت قليل', 60))
          : d.urgency.push,
    },
    climax: {
      counter: clampStr(p?.climax?.counter, d.climax.counter, 6),
      winLabel: clampStr(p?.climax?.winLabel, d.climax.winLabel, 40),
      cta: clampStr(p?.climax?.cta, d.climax.cta, 40),
    },
  };
};

/** Split the spoken audio into 5 scenes at natural sentence breaks. */
export const fallbackScenes = (words: Word[], duration: number): SceneTiming[] => {
  const ids: SceneTiming['id'][] = ['hook', 'network', 'stakes', 'urgency', 'climax'];
  if (!words.length) {
    const step = duration / 5;
    return ids.map((id, i) => ({id, start: i * step, end: Math.min(duration, (i + 1) * step)}));
  }
  const total = words[words.length - 1].e;
  const targets = [0, 0.22, 0.44, 0.66, 0.86].map((f) => f * total);
  const cuts: number[] = [];
  for (let i = 1; i < 5; i++) {
    let best = targets[i];
    let bestGap = -1;
    for (let j = 0; j < words.length - 1; j++) {
      const gap = words[j + 1].s - words[j].e;
      const dist = Math.abs(words[j].e - targets[i]);
      if (gap > 0.18 && dist < total * 0.12 && gap > bestGap) {
        bestGap = gap;
        best = words[j].e;
      }
    }
    cuts.push(best);
  }
  const bounds = [0, ...cuts, Math.max(total, duration)];
  return ids.map((id, i) => ({id, start: bounds[i], end: bounds[i + 1]}));
};

export const normalizeScenes = (raw: any, words: Word[], duration: number): SceneTiming[] => {
  const fallback = fallbackScenes(words, duration);
  const order: SceneTiming['id'][] = ['hook', 'network', 'stakes', 'urgency', 'climax'];
  const fromModel = Array.isArray(raw?.scenes) ? raw.scenes : [];
  const out: SceneTiming[] = [];
  for (let i = 0; i < order.length; i++) {
    const id = order[i];
    const m = fromModel.find((s: any) => s && s.id === id);
    let start = typeof m?.start === 'number' ? m.start : fallback[i].start;
    let end = typeof m?.end === 'number' ? m.end : fallback[i].end;
    if (!(end > start)) {
      start = fallback[i].start;
      end = fallback[i].end;
    }
    out.push({id, start, end});
  }
  // force monotonic, contiguous coverage of the whole timeline
  out[0].start = 0;
  for (let i = 1; i < out.length; i++) {
    if (out[i].start < out[i - 1].end - 0.15) out[i].start = out[i - 1].end;
  }
  out[out.length - 1].end = Math.max(out[out.length - 1].end, duration);
  return out;
};

export const transcriptText = (words: Word[]) =>
  words.length ? textOf(words, 0, Infinity) : '';
