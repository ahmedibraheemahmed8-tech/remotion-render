import React from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from '../design/tokens';
import {BY_ID} from '../library';

/** Library icon drawn in the channel style: amber gradient, glow, halo, float. */
export const LibraryIcon: React.FC<{name: string; size?: number; delay?: number}> = ({
  name,
  size = 380,
  delay = 5,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - delay, fps, config: {damping: 20, stiffness: 80}});
  const float = Math.sin((frame / fps) * 1.5) * 7;
  const icon = BY_ID[name];
  if (!icon) return null;
  const [, , vbW] = icon.vb.split(/[\s,]+/).map(Number);
  const strokeW = vbW > 100 ? 16 : 2;
  return (
    <div style={{display: 'flex', justifyContent: 'center', transform: `translateY(${float}px)`}}>
      <svg width={size} height={size} viewBox={icon.vb} fill="none" style={{overflow: 'visible'}}>
        <defs>
          <linearGradient id="lib-grad" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="55%" stopColor={C.amber} />
            <stop offset="100%" stopColor={C.active} />
          </linearGradient>
          <filter id="lib-glow" filterUnits="userSpaceOnUse" x={-vbW} y={-vbW} width={vbW * 3} height={vbW * 3}>
            <feGaussianBlur stdDeviation={vbW > 100 ? 9 : 0.6} result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g
          opacity={Math.min(1, p * 1.3)}
          style={{transformOrigin: 'center', transform: `scale(${0.86 + 0.14 * p})`}}
          filter="url(#lib-glow)"
          fill="none"
          
          stroke="url(#lib-grad)"
          strokeWidth={strokeW}
          strokeLinecap="round"
          strokeLinejoin="round"
          dangerouslySetInnerHTML={{__html: icon.body}}
        />
      </svg>
    </div>
  );
};
