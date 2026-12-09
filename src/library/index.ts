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

/** Ahmed's rule: no human figure, head or face in any scene, even without features.
 *  Curated by name: full bodies, heads/faces, skulls and skeletons are out. */
export const HUMAN_BLOCK = new Set<string>([
  // full figures
  'gi-human-pyramid', 'gi-person-in-bed', 'gi-kneeling', 'gi-meditation', 'gi-mountain-climbing',
  'gi-praying-mantis', 'gi-fire-silhouette', 'gi-raise-skeleton', 'gi-skeleton', 'gi-leaf-skeleton',
  // heads, faces, skulls
  'gi-skull', 'gi-goo-skull', 'gi-star-skull', 'gi-skull-crack', 'gi-death-skull', 'gi-desert-skull',
  'gi-horned-skull', 'gi-skull-staff', 'gi-tree-face', 'gi-human-ear', 'gi-elf-ear',
  // hands as a body part
  'gi-hand', 'gi-metal-hand', 'gi-glowing-hands', 'gi-shaking-hands', 'gi-hand-wing',
  'lu-persons-holding-hands', 'lu-hands-folded', 'lu-hand-coins', 'lu-hand-heart', 'lu-handshake',
  'tb-home-hand', 'tb-wash-hand', 'tb-heart-handshake', 'lu-heart-handshake',
  // found in the full visual sweep of all 737 (contact sheets, 12 pages)
  'gi-prayer', 'gi-dark-square', 'gi-palm', 'gi-tarot-15-death', 'gi-tarot-11-justice',
  'gi-body-balance', 'gi-death-zone', 'gi-tarot-15-the-devil', 'gi-imp', 'gi-imp-laugh',
  'gi-spiked-halo', 'gi-pelvis-bone', 'lu-ear', 'gi-throne-king', 'gi-jumping-rope',
  // a head between two wings / a jar with eyes: both read as a face on screen
  'gi-angel-wings', 'gi-soul-vessel',
  'gi-healing', 'gi-soul', 'gi-ghost', 'gi-spark-spirit', 'gi-footprint', 'lu-footprints',
  'gi-sleeping-bag', 'gi-blindfold', 'tb-cliff-jumping', 'gi-sea-cliff',
  // faces
  'tb-mood-tongue', 'tb-mood-sick', 'tb-mood-empty', 'tb-mood-silence', 'tb-mood-happy',
  'tb-mood-crazy-happy', 'tb-mood-smile', 'tb-mood-sad', 'tb-mood-sad-2',
  'gi-happy', 'gi-sad',
  // ghosts read as a human outline
  'lu-ghost', 'gi-floating-ghost', 'tb-ghost-2', 'tb-ghost-3',
  // crosses and other non-Islamic religious marks (standing rule)
  'tb-grave-2', 'gi-pope-crown', 'gi-pilgrim-hat', 'gi-hospital', 'tb-building-hospital',
  'gi-healing-shield', 'gi-mute', 'gi-wax-seal', 'gi-grave-flowers',
  // drawn shapes that read as a body
  'hand', 'wing', 'hypocrisy',
]);

export const ICONS = iconsJson as LibIcon[];

export const BY_ID: Record<string, LibIcon> = Object.fromEntries(
  ICONS.filter((i) => !HUMAN_BLOCK.has(i.id)).map((i) => [i.id, i]),
);

/** Arabic concept labels, one per icon family. Handed to the planner. */
export const CONCEPTS: string[] = Array.from(new Set(ICONS.filter((i) => !HUMAN_BLOCK.has(i.id)).map((i) => i.ar)));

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

const BAD_TOKENS = new Set('speech lion camel paw gavel city tongue lips lip mouth snake crab bat plane airplane bomb bombing squad carpet cube cubes scan meter eye eyes ear tooth teeth skull gun sword bullet tank missile rocket jet spider scorpion shark wolf pig dog worm blood knife axe zombie vampire devil demon alien robot clown mask beard face head kiss beer wine cigar pill syringe dice poker biceps muscle fist'.split(' '));
const isBadArt = (id) => String(id).split('-').some((t) => BAD_TOKENS.has(t));
const INDEX = ICONS.filter((i) => !HUMAN_BLOCK.has(i.id) && !isBadArt(i.id)).map((i) => ({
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
  const usable = (id: string) => !!id && !HUMAN_BLOCK.has(id) && !exclude.includes(id);
  if (usable(primaryId)) return primaryId;
  // the strongest concept is already used: only swap for an equally specific one,
  // never for a weaker word that happens to sit in the same sentence
  for (const label of hits.slice(1)) {
    if (norm(label).length < norm(primary).length) continue;
    const id = CONCEPT_MAP[label];
    if (usable(id)) return id;
  }
  return usable(primaryId) ? primaryId : null;
};

/** Deterministic: the longest Arabic keyword found in the sentence wins. */
export const pickIcon = (text: string, exclude: string[] = []): string | null => {
  const t = norm(text);
  if (!t.trim()) return null;
  // the same concept must not land on two scenes: the hand-written map respects `exclude`
  const concept = conceptIcon(text, exclude);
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

/** Neutral, clearly different drawings used when a sentence matches nothing that is
 *  still free. Same-label variants (star / star-in-circle / star-outline) look identical
 *  on screen, so the rotation across different labels is what keeps scenes distinct. */
export const FALLBACK_ICONS = [
  'gi-moon',
  'gi-sun',
  'gi-mountain',
  'gi-drop',
  'gi-fire',
  'tb-planet',
  'lu-flower',
  'gi-diamond',
];

/** Another drawing for the same meaning. Used when the sentence's best icon is already
 *  on screen: first another icon with the same Arabic label, then any unused icon. */
/** drawn shapes are not in the library index, so they carry a small family of
 *  library icons that mean the same thing. */
const SHAPE_FAMILY: Record<string, string[]> = {
  mushaf: ['gi-open-book', 'gi-book-cover', 'lu-book-open', 'gi-black-book'],
  memorial: ['gi-hourglass', 'lu-hourglass', 'gi-empty-hourglass'],
  clock: ['lu-clock', 'gi-hourglass', 'lu-hourglass'],
  drop: ['gi-water', 'lu-glass-water', 'gi-holy-water'],
  mosquito: ['gi-bat-wing', 'gi-curly-wing', 'gi-plane-wing'],
  chain: ['gi-breaking-chain', 'gi-rope-coil'],
  lantern: ['gi-lantern', 'gi-old-lantern', 'gi-candle-light'],
  wing: ['gi-curly-wing', 'gi-plane-wing', 'gi-bat-wing'],
};

export const alternateIcon = (
  id: string,
  exclude: string[] = [],
  usedLabels: string[] = [],
): string | null => {
  const family = SHAPE_FAMILY[id];
  if (family) {
    const free = family.find((f) => BY_ID[f] && !exclude.includes(f));
    if (free) return free;
  }
  const primary = BY_ID[id];
  const label = primary ? norm(primary.ar) : '';
  if (label) {
    const same = INDEX.find((i) => !exclude.includes(i.id) && i.ar === label);
    if (same) return same.id;
  }
  // a different label beats a same-looking sibling (star, star-in-circle, star outline)
  const freshLabel = INDEX.find((i) => !exclude.includes(i.id) && !usedLabels.includes(i.ar));
  if (freshLabel) return freshLabel.id;
  const any = INDEX.find((i) => !exclude.includes(i.id));
  return any ? any.id : null;
};

/** Concept label from the planner -> a concrete icon id. */
export const iconForConcept = (label: string, exclude: string[] = []): string | null => {
  const l = norm(label).trim();
  if (!l) return null;
  const pool = ICONS.filter((i) => !HUMAN_BLOCK.has(i.id));
  const hit = pool.find((i) => norm(i.ar) === l && !exclude.includes(i.id));
  if (hit) return hit.id;
  const partial = pool.find((i) => !exclude.includes(i.id) && (norm(i.ar).includes(l) || l.includes(norm(i.ar))));
  return partial ? partial.id : null;
};
