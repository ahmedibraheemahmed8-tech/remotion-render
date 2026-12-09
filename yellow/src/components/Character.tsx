import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from '../design/tokens';
import {Word} from '../engine/timeline';

export type Expression = 'neutral' | 'warm' | 'serious' | 'surprised';
export type Pose = 'front' | 'point' | 'open';

type Shape = {d: string; fill: string};

const EDGE = 18;

const arms = (pose: Pose): Shape[] => {
  const sleeve = C.robeShade;
  if (pose === 'point') {
    return [
      {d: 'M 104 248 Q 66 236 40 198 L 68 170 Q 100 208 132 234 Z', fill: sleeve},
      {d: 'M 220 246 Q 254 322 250 424 L 206 424 Q 208 336 190 264 Z', fill: sleeve},
      {d: 'M 36 196 Q 12 172 30 150 Q 52 134 70 154 Q 86 176 62 194 Z', fill: C.skin},
    ];
  }
  if (pose === 'open') {
    return [
      {d: 'M 100 244 Q 52 268 24 320 L 62 344 Q 90 296 132 270 Z', fill: sleeve},
      {d: 'M 220 244 Q 268 268 296 320 L 258 344 Q 230 296 188 270 Z', fill: sleeve},
      {d: 'M 18 318 Q 2 342 22 358 Q 46 370 62 350 Q 72 328 50 314 Z', fill: C.skin},
      {d: 'M 302 318 Q 318 342 298 358 Q 274 370 258 350 Q 248 328 270 314 Z', fill: C.skin},
    ];
  }
  return [
    {d: 'M 98 246 Q 56 330 58 436 L 104 436 Q 104 340 128 262 Z', fill: sleeve},
    {d: 'M 222 246 Q 264 330 262 436 L 216 436 Q 216 340 192 262 Z', fill: sleeve},
  ];
};

const body = (pose: Pose): Shape[] => [
  // robe
  {
    d: 'M 160 196 Q 106 200 92 246 Q 68 330 62 470 L 258 470 Q 252 330 228 246 Q 214 200 160 196 Z',
    fill: C.robe,
  },
  ...arms(pose),
  // neck
  {d: 'M 140 172 L 180 172 L 180 210 Q 160 220 140 210 Z', fill: C.skinShade},
  // head
  {d: 'M 160 40 Q 232 40 232 118 Q 232 190 160 194 Q 88 190 88 118 Q 88 40 160 40 Z', fill: C.skin},
  // ears
  {d: 'M 92 112 Q 76 112 76 126 Q 76 140 92 140 Z', fill: C.skinShade},
  {d: 'M 228 112 Q 244 112 244 126 Q 244 140 228 140 Z', fill: C.skinShade},
  // beard
  {
    d: 'M 96 140 Q 100 196 160 206 Q 220 196 224 140 Q 214 178 160 180 Q 106 178 96 140 Z',
    fill: C.hair,
  },
  // turban
  {d: 'M 84 78 Q 96 18 160 16 Q 224 18 236 78 Q 198 52 160 52 Q 122 52 84 78 Z', fill: C.white},
  {d: 'M 86 74 Q 160 42 234 74 L 234 96 Q 160 64 86 96 Z', fill: C.paperEdge},
];

const mouthPath = (open: number, exp: Expression) => {
  const curve = exp === 'warm' ? 16 : exp === 'serious' ? -6 : exp === 'surprised' ? 8 : 6;
  const w = 30 + open * 6;
  if (open < 0.1) return `M ${-w} 0 Q 0 ${curve} ${w} 0`;
  const h = 10 + open * 26;
  return `M ${-w} 0 Q 0 ${-h * 0.5} ${w} 0 Q 0 ${h} ${-w} 0 Z`;
};

export const Character: React.FC<{
  expression?: Expression;
  pose?: Pose;
  seed?: number;
  width?: number;
  words?: Word[];
  style?: React.CSSProperties;
}> = ({expression = 'neutral', pose = 'front', seed = 1, width = 620, words, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const uid = React.useId().replace(/[^a-zA-Z0-9]/g, '');

  const speaking = (words || []).some((w) => t >= w.s - 0.03 && t <= w.e + 0.03);
  const open =
    expression === 'surprised' && !speaking
      ? 0.4
      : speaking
        ? 0.3 + 0.5 * Math.abs(Math.sin(t * 13.5 + seed))
        : 0.04;

  const period = 2.4 + (seed % 3) * 0.45;
  const phase = ((t + seed * 0.63) % period) / period;
  const blink = phase > 0.94 ? Math.sin(((phase - 0.94) / 0.06) * Math.PI) : 0;

  const bob = Math.sin(t * 1.7 + seed) * 5;
  const tilt = Math.sin(t * 0.9 + seed) * 1.8;
  const browLift = expression === 'surprised' ? -10 : expression === 'serious' ? 6 : 0;
  const browTilt = expression === 'serious' ? 8 : expression === 'warm' ? -4 : 0;

  const shapes = body(pose);

  return (
    <div style={{width, ...style}}>
      <svg
        viewBox="0 0 320 480"
        width="100%"
        style={{
          overflow: 'visible',
          // one hard offset shadow: the blurred second pass was the most expensive thing per frame
          filter: 'drop-shadow(14px 22px 0 rgba(0,0,0,0.32))',
          transform: `translateY(${bob}px) perspective(1400px) rotateY(-5deg) rotate(${tilt * 0.4}deg)`,
        }}
      >
        <ellipse cx={160} cy={472} rx={132} ry={18} fill="rgba(0,0,0,0.38)" />
        {shapes.map((s, i) => (
          <g key={i}>
            <path d={s.d} fill={C.white} stroke={C.white} strokeWidth={EDGE} strokeLinejoin="round" />
            <path d={s.d} fill={s.fill} />
          </g>
        ))}

        {/* brows */}
        <g transform={`translate(0 ${browLift})`}>
          <path
            d="M 108 96 Q 128 86 148 96"
            fill="none"
            stroke={C.hair}
            strokeWidth={9}
            strokeLinecap="round"
            transform={`rotate(${browTilt} 128 96)`}
          />
          <path
            d="M 172 96 Q 192 86 212 96"
            fill="none"
            stroke={C.hair}
            strokeWidth={9}
            strokeLinecap="round"
            transform={`rotate(${-browTilt} 192 96)`}
          />
        </g>

        {/* eyes with a lid that closes for the blink */}
        {[128, 192].map((cx) => (
          <g key={cx}>
            <defs>
              <clipPath id={`eye${uid}${cx}`}>
                <ellipse cx={cx} cy={124} rx={14} ry={15} />
              </clipPath>
            </defs>
            <ellipse cx={cx} cy={124} rx={14} ry={15} fill={C.white} />
            <g clipPath={`url(#eye${uid}${cx})`}>
              <circle cx={cx} cy={126} r={10} fill={C.ink} />
              <circle cx={cx + 4} cy={121} r={3.5} fill={C.white} />
              {/* the lid sits ABOVE the eye at rest and slides down only on the blink:
                  with the old offset it covered the eye at blink=0, so every face was drawn
                  with its eyes shut. 73 = eye top (109) minus the lid height (36). */}
              <rect x={cx - 18} y={73 + blink * 34} width={36} height={36} fill={C.skin} />
            </g>
            {/* the closed-eye crease shows only while the lid is down */}
            <path
              d={`M ${cx - 15} 118 Q ${cx} 107 ${cx + 15} 118`}
              fill="none"
              stroke={C.hair}
              strokeWidth={5}
              strokeLinecap="round"
              opacity={Math.min(1, blink * 2.5) * 0.85}
            />
          </g>
        ))}

        {/* nose */}
        <path d="M 160 128 Q 152 152 163 155" fill="none" stroke={C.skinShade} strokeWidth={6} strokeLinecap="round" />

        {/* mouth, open with the words being spoken */}
        <g transform="translate(160 174)">
          {open < 0.1 ? (
            <path d={mouthPath(open, expression)} fill="none" stroke={C.ink} strokeWidth={6} strokeLinecap="round" />
          ) : (
            <>
              <path d={mouthPath(open, expression)} fill="#6B2B22" stroke={C.ink} strokeWidth={4} />
              <ellipse cx={0} cy={open * 10} rx={10} ry={3 + open * 3} fill="#8C3A30" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};
