import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from '../design/tokens';
import {ArtActiveContext} from './Illustration';

/** Gold eight-point star ornament used as the recurring decorative motif. */
export const Ornament: React.FC<{size?: number; opacity?: number; spin?: boolean; color?: string}> = ({
  size = 150,
  opacity = 0.9,
  spin = true,
  color = C.amber,
}) => {
  const artActive = React.useContext(ArtActiveContext);
  if (artActive) return null;
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const rot = spin ? (frame / fps) * 8 : 0;
  const pts = (r1: number, r2: number) => {
    const out: string[] = [];
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? r1 : r2;
      const a = (Math.PI / 8) * i - Math.PI / 2;
      out.push(`${50 + Math.cos(a) * r},${50 + Math.sin(a) * r}`);
    }
    return out.join(' ');
  };
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{opacity, transform: `rotate(${rot}deg)`}}>
      <polygon points={pts(46, 26)} fill="none" stroke={color} strokeWidth={1.6} />
      <polygon points={pts(34, 18)} fill="none" stroke={color} strokeWidth={1} opacity={0.75} />
      <circle cx="50" cy="50" r="6" fill={color} opacity={0.9} />
    </svg>
  );
};
