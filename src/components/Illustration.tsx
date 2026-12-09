import React from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from '../design/tokens';
import {LibraryIcon} from './LibraryIcon';
import {BY_ID, HUMAN_BLOCK} from '../library';

export const ArtActiveContext = React.createContext(false);

export const ILLUSTRATIONS = [
  'wing',
  'mosquito',
  'scale',
  'hourglass',
  'flame',
  'grave',
  'mushaf',
  'heart',
  'road',
  'hand',
  'clock',
  'drop',
  'chain',
  'lantern',
  'moon',
] as const;

/** fill = translucent body, line = main contour, detail = interior engraving. */
type Layer = {fill?: string[]; line: string[]; detail?: string[]};

const q = (a: [number, number], b: [number, number], c: [number, number], t: number): [number, number] => {
  const u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
};

/** short perpendicular strokes along a curve: the scale texture that keeps a
 *  drawing from reading as a flat icon. */
const hatch = (a: [number, number], b: [number, number], c: [number, number], n: number, len: number) => {
  const out: string[] = [];
  for (let i = 1; i < n; i++) {
    const t = i / n;
    const [x, y] = q(a, b, c, t);
    const [x2, y2] = q(a, b, c, Math.min(1, t + 0.02));
    const dx = x2 - x;
    const dy = y2 - y;
    const m = Math.hypot(dx, dy) || 1;
    const nx = -dy / m;
    const ny = dx / m;
    const l = len * (0.35 + 0.65 * (1 - t));
    out.push(`M${x.toFixed(1)} ${y.toFixed(1)} l${(nx * l).toFixed(1)} ${(ny * l).toFixed(1)}`);
    out.push(`M${x.toFixed(1)} ${y.toFixed(1)} l${(-nx * l * 0.55).toFixed(1)} ${(-ny * l * 0.55).toFixed(1)}`);
  }
  return out;
};

const WING_A: [number, number] = [58, 168];
const WING_B: [number, number] = [92, 118];
const WING_C: [number, number] = [150, 28];

const SHAPES: Record<string, Layer> = {
  // جناح بعوضة: عرق وسطاني + فروع + ملمس حراشف + جسم وخرطوم
  // «جناح بعوضة»: جناح صغير على كفة والميزان مايل ناحيته، والكفة التانية فيها الكرة الأرضية
  wing: {
    fill: [
      'M14 88 A30 30 0 0 0 74 88 Z',
      'M126 108 A30 30 0 0 0 186 108 Z',
      'M32 76 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0',
      'M148 96 C150 82 158 70 170 64 C172 76 168 88 158 96 Z',
    ],
    line: [
      'M100 34 V168',
      'M70 174 H130',
      'M44 66 H156',
      'M44 66 V88',
      'M156 86 V108',
      'M14 88 A30 30 0 0 0 74 88',
      'M126 108 A30 30 0 0 0 186 108',
      'M32 76 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0',
      'M148 96 C150 82 158 70 170 64 C172 76 168 88 158 96 Z',
    ],
    detail: [
      'M45 63 a13 13 0 1 0 0 26',
      'M32 76 H58',
      'M154 82 C158 88 162 92 166 94',
      'M84 44 H116',
      'M92 120 H108',
    ],
  },
  // بعوضة في وضع طيران (نسخة كاملة، للاستخدام لما المحتوى يتكلم عن الحشرة نفسها)
  mosquito: {
    fill: [
      'M108 86 C88 62 62 44 34 34 C44 62 66 84 96 96 Z',
      'M106 84 C92 66 76 52 58 42 C66 62 82 78 100 88 Z',
      'M108 88 C88 92 62 96 40 104 C36 106 36 108 40 108 C62 112 88 106 108 100 Z',
    ],
    line: [
      'M108 86 C88 62 62 44 34 34 C44 62 66 84 96 96 Z',
      'M106 84 C92 66 76 52 58 42 C66 62 82 78 100 88 Z',
      'M108 88 C88 92 62 96 40 104',
      'M108 100 C88 106 62 112 40 108',
      'M40 104 C36 106 36 108 40 108',
      'M98 88 a14 12 0 1 0 28 0 a14 12 0 1 0 -28 0',
      'M126 90 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0',
      'M142 86 L172 74',
      'M132 80 L146 68',
      'M104 104 C92 120 82 130 68 136',
      'M110 106 C102 126 98 140 96 156',
      'M120 104 C130 120 138 130 142 146',
    ],
    detail: [
      'M100 92 C86 94 70 96 54 102',
      'M100 98 C86 102 70 106 56 108',
      'M108 86 C86 66 62 48 40 38',
      'M110 90 C90 74 68 58 48 48',
    ],
  },
  // ميزان: عمود وذراع وكفتين بتعبئة شفافة وتفاصيل على العمود
  scale: {
    fill: ['M15 96 A30 30 0 0 0 75 96 Z', 'M125 96 A30 30 0 0 0 185 96 Z'],
    line: [
      'M100 30 V168',
      'M66 174 H134',
      'M42 68 H158',
      'M42 68 V96',
      'M158 68 V96',
      'M15 96 A30 30 0 0 0 75 96',
      'M125 96 A30 30 0 0 0 185 96',
      'M84 50 a16 16 0 1 0 32 0 a16 16 0 1 0 -32 0',
    ],
    detail: ['M92 60 H108', 'M92 140 H108', 'M84 96 H116', 'M42 96 L15 96', 'M158 96 L185 96'],
  },
  // ساعة رملية
  hourglass: {
    fill: ['M62 36 C62 92 100 100 100 100 C100 100 138 92 138 36 Z'],
    line: [
      'M62 36 H138',
      'M62 166 H138',
      'M62 36 C62 92 100 100 100 100 C100 100 138 92 138 36',
      'M62 166 C62 110 100 100 100 100 C100 100 138 110 138 166',
      'M100 122 V140',
    ],
    detail: ['M86 150 H114', 'M80 44 H120', 'M80 158 H120'],
  },
  // لهب
  flame: {
    fill: ['M100 28 C128 66 148 88 148 118 A48 48 0 0 1 52 118 C52 94 70 80 84 54 C88 74 98 80 98 80 C98 80 94 52 100 28 Z'],
    line: [
      'M100 28 C128 66 148 88 148 118 A48 48 0 0 1 52 118 C52 94 70 80 84 54 C88 74 98 80 98 80 C98 80 94 52 100 28',
      'M100 104 C114 118 120 128 120 136 A20 20 0 0 1 80 136 C80 126 92 118 100 104',
    ],
    detail: ['M100 128 V150', 'M74 112 C84 122 90 130 92 140', 'M126 112 C116 122 110 130 108 140'],
  },
  // قبر
  grave: {
    fill: ['M62 168 V92 A38 38 0 0 1 138 92 V168 Z'],
    line: ['M62 168 V92 A38 38 0 0 1 138 92 V168', 'M42 168 H158', 'M100 92 V128', 'M84 108 H116'],
    detail: ['M138 130 C150 120 156 108 156 96', 'M70 150 H130', 'M100 44 V58'],
  },
  // مصحف على حامل: صفحتين بتعبئة + سطور داخلية
  mushaf: {
    fill: [
      'M100 92 C80 78 52 76 30 82 V142 C52 136 80 138 100 150 Z',
      'M100 92 C120 78 148 76 170 82 V142 C148 136 120 138 100 150 Z',
    ],
    line: [
      'M100 92 C80 78 52 76 30 82 V142 C52 136 80 138 100 150 C120 138 148 136 170 142 V82 C148 76 120 78 100 92 Z',
      'M100 92 V150',
      'M100 150 L72 176',
      'M100 150 L128 176',
    ],
    detail: [
      'M44 100 C60 100 78 104 92 110',
      'M44 116 C60 116 78 120 92 126',
      'M156 100 C140 100 122 104 108 110',
      'M156 116 C140 116 122 120 108 126',
      'M100 60 L104 68 L112 72 L104 76 L100 84 L96 76 L88 72 L96 68 Z',
    ],
  },
  // قلب
  heart: {
    fill: ['M100 166 C42 126 30 92 30 72 A30 30 0 0 1 100 66 A30 30 0 0 1 170 72 C170 92 158 126 100 166 Z'],
    line: [
      'M100 166 C42 126 30 92 30 72 A30 30 0 0 1 100 66 A30 30 0 0 1 170 72 C170 92 158 126 100 166 Z',
      'M52 100 H78 L88 82 L100 116 L112 94 H148',
    ],
    detail: ['M64 128 C78 140 92 150 100 156', 'M136 128 C122 140 108 150 100 156'],
  },
  // طريق
  road: {
    fill: ['M28 176 L88 56 H112 L172 176 Z'],
    line: ['M28 176 L88 56', 'M172 176 L112 56'],
    detail: ['M100 168 V150', 'M100 136 V118', 'M100 104 V86', 'M100 72 V60'],
  },
  // يد
  hand: {
    fill: ['M60 176 C58 154 60 134 64 116 L136 124 C138 142 140 160 140 176 Z'],
    line: [
      'M70 116 V66 A7 7 0 0 1 84 66 V110',
      'M88 110 V58 A7 7 0 0 1 102 58 V108',
      'M106 108 V66 A7 7 0 0 1 120 66 V114',
      'M124 114 V82 A7 7 0 0 1 136 82 V124',
      'M64 116 C48 110 38 96 44 82',
      'M60 176 C58 154 60 134 64 116',
      'M136 124 C138 142 140 160 140 176',
      'M60 176 H140',
    ],
    detail: ['M74 140 C88 148 112 148 126 140', 'M78 156 C90 162 110 162 122 156'],
  },
  // ساعة
  clock: {
    fill: ['M100 32 A68 68 0 1 0 100 168 A68 68 0 1 0 100 32'],
    line: [
      'M100 32 A68 68 0 1 0 100 168 A68 68 0 1 0 100 32',
      'M100 100 V60',
      'M100 100 L134 118',
    ],
    detail: ['M100 40 V52', 'M100 148 V160', 'M40 100 H52', 'M148 100 H160', 'M100 52 L110 56'],
  },
  // قطرة
  drop: {
    fill: ['M100 34 C128 80 144 104 144 124 A44 44 0 0 1 56 124 C56 104 72 80 100 34 Z'],
    line: ['M100 34 C128 80 144 104 144 124 A44 44 0 0 1 56 124 C56 104 72 80 100 34'],
    detail: ['M84 126 C84 140 94 148 106 148', 'M100 96 C92 112 88 122 88 130'],
  },
  // سلسلة
  chain: {
    fill: ['M78 100 a30 22 0 1 0 60 0 a30 22 0 1 0 -60 0'],
    line: [
      'M78 100 a30 22 0 1 0 60 0 a30 22 0 1 0 -60 0',
      'M62 100 a30 22 0 1 0 60 0 a30 22 0 1 0 -60 0',
    ],
    detail: ['M78 84 V116', 'M120 84 V116'],
  },
  // فانوس
  lantern: {
    fill: ['M70 66 H130 L120 152 H80 Z'],
    line: ['M84 66 L100 44 L116 66', 'M70 66 H130 L120 152 H80 Z', 'M76 152 H124'],
    detail: [
      'M100 88 C108 98 112 106 112 112 A12 12 0 0 1 88 112 C88 106 92 98 100 88',
      'M80 78 H120',
      'M82 140 H118',
    ],
  },
  // هلال
  moon: {
    fill: ['M124 34 A66 66 0 1 0 124 166 A54 54 0 1 1 124 34 Z'],
    line: ['M124 34 A66 66 0 1 0 124 166 A54 54 0 1 1 124 34'],
    detail: ['M148 62 L152 74 L164 78 L152 82 L148 94 L144 82 L132 78 L144 74 Z'],
  },
  // خوف: قلب متشقق وعلامات رجفة على الجانبين
  fear: {
    fill: ['M100 168 C58 138 34 112 34 84 C34 62 50 48 68 48 C82 48 94 56 100 68 C106 56 118 48 132 48 C150 48 166 62 166 84 C166 112 142 138 100 168 Z'],
    line: [
      'M100 168 C58 138 34 112 34 84 C34 62 50 48 68 48 C82 48 94 56 100 68 C106 56 118 48 132 48 C150 48 166 62 166 84 C166 112 142 138 100 168 Z',
      'M104 60 L92 86 L106 96 L92 118 L104 146',
      'M22 72 H8',
      'M20 96 H4',
      'M24 120 H10',
      'M178 72 H192',
      'M180 96 H196',
      'M176 120 H190',
    ],
    detail: ['M62 78 C58 88 58 98 62 106', 'M138 78 C142 88 142 98 138 106'],
  },
  // نفاق: قناع بوجهين، نص ضاحك ونص عابس وفاصل في النص
  hypocrisy: {
    fill: ['M100 30 C58 30 40 60 40 96 C40 140 66 172 100 172 C134 172 160 140 160 96 C160 60 142 30 100 30 Z'],
    line: [
      'M100 30 C58 30 40 60 40 96 C40 140 66 172 100 172 C134 172 160 140 160 96 C160 60 142 30 100 30 Z',
      'M100 30 V172',
      'M64 84 a11 8 0 1 0 22 0 a11 8 0 1 0 -22 0',
      'M114 84 a11 8 0 1 0 22 0 a11 8 0 1 0 -22 0',
      'M62 128 C74 142 88 142 98 130',
      'M102 130 C112 142 126 142 138 128',
      'M72 56 C84 46 94 44 100 44',
    ],
    detail: ['M112 50 L128 50', 'M116 62 L134 58', 'M118 150 L134 152', 'M54 150 L70 152'],
  },
  // آخرة: باب مفتوح والشمس بتطلع من وراه
  hereafter: {
    fill: [],
    line: [
      'M56 164 V104 H144 V164',
      'M44 164 H156',
      'M38 176 H162',
      'M100 78 V58',
      'M66 84 L54 70',
      'M134 84 L146 70',
      'M74 100 H126',
      'M82 164 V120 H118 V164',
      'M100 132 a10 10 0 1 0 0.1 0',
    ],
    detail: ['M62 96 V88', 'M138 96 V88', 'M92 132 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0'],
  },
  // فتنة: موج ومركب صغير بيتقاذفه والريح حواليه
  trial: {
    fill: ['M76 100 L124 100 L112 116 L88 116 Z', 'M100 64 C112 70 120 78 122 92 L100 92 Z'],
    line: [
      'M76 100 L124 100 L112 116 L88 116 Z',
      'M100 100 V62',
      'M100 64 C112 70 120 78 122 92 L100 92',
      'M28 124 C44 110 60 138 76 124 C92 110 108 138 124 124 C140 110 156 138 172 124',
      'M28 148 C44 134 60 162 76 148 C92 134 108 162 124 148 C140 134 156 162 172 148',
      'M28 172 C44 158 60 186 76 172 C92 158 108 186 124 172 C140 158 156 186 172 172',
      'M34 66 C46 58 58 58 68 64',
      'M132 58 C144 52 156 54 166 62',
    ],
    detail: ['M88 76 L112 76', 'M92 84 L108 84'],
  },
  // فيل: جسم وودن كبيرة وخرطوم وناب
  elephant: {
    fill: ['M38 120 C38 94 62 80 96 80 C130 80 152 94 154 116 C156 134 146 146 128 148 L66 148 C48 146 38 136 38 120 Z'],
    line: [
      'M38 120 C38 94 62 80 96 80 C130 80 152 94 154 116 C156 134 146 146 128 148 L66 148 C48 146 38 136 38 120 Z',
      'M150 96 C168 96 180 110 180 128 C180 148 172 162 160 174',
      'M150 84 C164 80 176 90 174 106 C172 120 160 126 150 118',
      'M64 148 V174',
      'M92 148 V174',
      'M120 148 V174',
      'M144 146 V170',
      'M174 140 C182 144 188 150 190 158',
      'M40 112 C30 116 26 124 30 132',
    ],
    detail: ['M158 108 a6 6 0 1 0 12 0 a6 6 0 1 0 -12 0', 'M60 100 C74 92 92 90 106 94', 'M166 150 C172 158 174 166 172 172'],
  },
  // شجرة يابسة: جذع وأفرع من غير ورق وأرض متشققة
  drytree: {
    fill: ['M94 176 L94 118 L106 118 L106 176 Z'],
    line: [
      'M94 176 C94 150 96 132 100 118 C104 132 106 150 106 176',
      'M100 128 C86 116 74 106 66 90',
      'M100 120 C114 108 126 98 132 82',
      'M100 106 C92 94 86 86 82 74',
      'M100 102 C108 90 114 82 118 70',
      'M100 176 C88 180 78 184 70 190',
      'M100 176 C112 180 122 184 130 190',
      'M34 184 C50 178 66 190 82 184',
      'M118 184 C134 178 150 190 166 184',
    ],
    detail: ['M96 150 L104 150', 'M96 162 L104 162', 'M86 100 L74 94', 'M114 96 L126 90'],
  },
  // ذكرى/احتساب: شاهدين وقاعدة واحدة وشمعة صغيرة
  memorial: {
    fill: [],
    line: [
      'M40 170 V116 A28 28 0 0 1 96 116 V170 Z',
      'M104 170 V130 A22 22 0 0 1 148 130 V170 Z',
      'M26 170 H172',
      'M20 182 H178',
      'M54 134 H82',
      'M54 146 H74',
      'M54 158 H82',
      'M118 146 H136',
      'M118 158 H132',
      'M40 170 C30 174 24 176 18 176',
      'M148 170 C158 174 164 176 170 176',
      'M100 176 C100 168 102 160 108 154',
      'M108 154 C104 148 104 142 108 138',
      'M108 154 C112 148 112 142 108 138',
      'M108 154 C102 152 98 148 96 144',
    ],
    detail: ['M48 124 A22 22 0 0 1 88 124', 'M112 138 A18 18 0 0 1 140 138', 'M64 170 V164', 'M126 170 V164'],
  },
};

export const Illustration: React.FC<{name?: string; size?: number; delay?: number}> = ({
  name,
  size = 380,
  delay = 5,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 20, stiffness: 80}});
  const float = Math.sin((frame / fps) * 1.5) * 7;
  // never draw a human figure: an unknown or blocked name renders nothing rather than a fallback body
  const key = String(name || '');
  if (!key || HUMAN_BLOCK.has(key)) return null;
  if (!SHAPES[key] && BY_ID[key]) return <LibraryIcon name={key} size={size} delay={delay} />;
  const shape = SHAPES[key];
  if (!shape) return null;
  return (
    <div style={{display: 'flex', justifyContent: 'center', transform: `translateY(${float}px)`}}>
      <svg width={size} height={size} viewBox="0 0 200 200" fill="none" style={{overflow: 'visible'}}>
        <defs>
          <linearGradient id="ill-grad" gradientUnits="userSpaceOnUse" x1="24" y1="16" x2="176" y2="186">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="55%" stopColor={C.amber} />
            <stop offset="100%" stopColor={C.active} />
          </linearGradient>
          <linearGradient id="ill-fill" gradientUnits="userSpaceOnUse" x1="40" y1="20" x2="160" y2="180">
            <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.26" />
            <stop offset="100%" stopColor={C.active} stopOpacity="0.05" />
          </linearGradient>
          <filter id="ill-glow" filterUnits="userSpaceOnUse" x={-200} y={-200} width={600} height={600}>
            <feGaussianBlur stdDeviation="5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="ill-halo">
            <stop offset="0%" stopColor={C.amber} stopOpacity="0.24" />
            <stop offset="100%" stopColor={C.amber} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="100" cy="100" r="94" fill="url(#ill-halo)" />
        <g
          opacity={Math.min(1, p * 1.3)}
          style={{transformOrigin: '100px 100px', transform: `scale(${0.82 + 0.18 * p})`}}
        >
          {(shape.fill || []).map((d, i) => (
            <path key={`f${i}`} d={d} fill="url(#ill-fill)" stroke="none" />
          ))}
          <g
            filter="url(#ill-glow)"
            stroke="url(#ill-grad)"
            strokeWidth="4.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          >
            {shape.line.map((d, i) => (
              <path key={`l${i}`} d={d} />
            ))}
          </g>
          <g
            stroke="url(#ill-grad)"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
            opacity={0.55}
          >
            {(shape.detail || []).map((d, i) => (
              <path key={`d${i}`} d={d} />
            ))}
          </g>
        </g>
      </svg>
    </div>
  );
};
