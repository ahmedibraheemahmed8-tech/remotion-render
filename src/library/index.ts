import iconsJson from './icons.json';
import conceptsJson from './concepts.json';

export type LibIcon = {
  id: string;
  ar: string;
  en: string;
  kw: string[];
  src: 'gi' | 'lu' | 'tb';
  vb: string;
  mode: 'fill' | 'stroke';
  body: string;
};

export const ICONS = iconsJson as LibIcon[];

export const BY_ID: Record<string, LibIcon> = Object.fromEntries(ICONS.map((i) => [i.id, i]));

/** Arabic concept labels, one per icon family. Handed to the planner. */
export const CONCEPTS: string[] = Array.from(new Set(ICONS.map((i) => i.ar)));

export const SOURCES = {
  gi: {name: 'game-icons.net', license: 'CC BY 3.0', url: 'https://game-icons.net'},
  lu: {name: 'Lucide', license: 'ISC', url: 'https://lucide.dev'},
  tb: {name: 'Tabler Icons', license: 'MIT', url: 'https://tabler.io/icons'},
} as const;

const norm = (s: string) =>
  String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه');

const INDEX = ICONS.map((i) => ({
  id: i.id,
  ar: i.ar,
  kw: Array.from(new Set([i.ar, ...i.kw].map(norm))).filter((k) => k.length > 1),
}));

const CONCEPT_MAP = conceptsJson as Record<string, string>;

/** Hand-written religious concepts win over literal word matching.
 *  Longest label first so "ملك الموت" beats "ملك". */
const CONCEPT_KEYS = Object.keys(CONCEPT_MAP).sort((a, b) => b.length - a.length);

export const conceptIcon = (text: string, exclude: string[] = []): string | null => {
  const t = norm(text);
  const hits = CONCEPT_KEYS.filter((label) => t.includes(norm(label)));
  const primary = hits[0];
  if (!primary) return null;
  const primaryId = CONCEPT_MAP[primary];
  if (!exclude.includes(primaryId)) return primaryId;
  // the strongest concept is already used: only swap for an equally specific one,
  // never for a weaker word that happens to sit in the same sentence
  for (const label of hits.slice(1)) {
    if (norm(label).length < norm(primary).length) continue;
    const id = CONCEPT_MAP[label];
    if (!exclude.includes(id)) return id;
  }
  return primaryId;
};

/** Deterministic: the longest Arabic keyword found in the sentence wins. */
export const pickIcon = (text: string, exclude: string[] = []): string | null => {
  const t = norm(text);
  if (!t.trim()) return null;
  // a repeated concept beats a wrong one: repeats are allowed for the hand-written map
  const concept = conceptIcon(text);
  if (concept) return concept;
  let best: {id: string; score: number} | null = null;
  for (const icon of INDEX) {
    if (exclude.includes(icon.id)) continue;
    for (const k of icon.kw) {
      if (!t.includes(k)) continue;
      const score = k.length * 10 - icon.id.length * 0.01;
      if (!best || score > best.score) best = {id: icon.id, score};
    }
  }
  return best ? best.id : null;
};

/** Concept label from the planner -> a concrete icon id. */
export const iconForConcept = (label: string, exclude: string[] = []): string | null => {
  const l = norm(label).trim();
  if (!l) return null;
  const hit = ICONS.find((i) => norm(i.ar) === l && !exclude.includes(i.id));
  if (hit) return hit.id;
  const partial = ICONS.find((i) => !exclude.includes(i.id) && (norm(i.ar).includes(l) || l.includes(norm(i.ar))));
  return partial ? partial.id : null;
};
