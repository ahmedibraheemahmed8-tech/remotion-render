import React from 'react';
import {C} from '../design/tokens';

const LAND =
  'M 118 540 Q 84 388 196 300 Q 320 204 470 248 Q 622 292 704 402 Q 764 492 660 566 Q 536 646 378 612 Q 214 578 118 540 Z';
const ISLE_A = 'M 742 232 Q 800 214 826 258 Q 842 300 792 312 Q 736 318 726 278 Q 720 248 742 232 Z';
const ISLE_B = 'M 196 664 Q 258 650 282 692 Q 296 736 238 742 Q 182 744 176 706 Q 174 678 196 664 Z';
const ROUTE = 'M 214 500 Q 320 420 430 436 Q 540 452 622 372';

/** An ink map on paper with a dotted route that draws itself. */
export const DottedMap: React.FC<{progress: number; width?: number}> = ({progress, width = 900}) => {
  const p = Math.max(0, Math.min(1, progress));
  return (
    <svg viewBox="90 190 740 580" width={width} style={{overflow: 'visible'}}>
      <defs>
        <mask id="routeMask">
          <rect x="0" y="0" width={900 * p} height="900" fill="#fff" />
        </mask>
      </defs>
      <path d={LAND} fill="rgba(196,170,124,0.22)" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
      <path d={ISLE_A} fill="rgba(196,170,124,0.22)" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
      <path d={ISLE_B} fill="rgba(196,170,124,0.22)" stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
      {/* faint latitude lines, like an old survey map */}
      {[320, 440, 560].map((y) => (
        <line key={y} x1={110} y1={y} x2={790} y2={y} stroke={C.ink} strokeWidth={1.5} opacity={0.18} strokeDasharray="4 14" />
      ))}
      <g mask="url(#routeMask)">
        <path d={ROUTE} fill="none" stroke={C.ember} strokeWidth={9} strokeLinecap="round" strokeDasharray="2 22" />
      </g>
      <circle cx={214} cy={500} r={13} fill={C.white} stroke={C.ink} strokeWidth={5} />
      <g opacity={p > 0.92 ? 1 : 0.25}>
        <circle cx={622} cy={372} r={16} fill={C.goldLight} stroke={C.ink} strokeWidth={5} />
        <circle cx={622} cy={372} r={26} fill="none" stroke={C.ember} strokeWidth={3} opacity={0.6} />
      </g>
    </svg>
  );
};
