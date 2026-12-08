import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {FONT} from '../design/tokens';

export const StampBadge: React.FC<{
  text: string;
  at: number;
  fontSize?: number;
  style?: React.CSSProperties;
}> = ({text, at, fontSize = 58, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 12, stiffness: 220, mass: 0.6}});
  if (frame < at) return null;
  const scale = interpolate(p, [0, 1], [2.4, 1]);
  const opacity = interpolate(frame, [at, at + 4], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        position: 'absolute',
        border: '2px solid #FFF',
        background: '#DC2626',
        color: '#FFF',
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize,
        padding: '18px 38px',
        borderRadius: 18,
        letterSpacing: 1,
        transform: `rotate(-12deg) scale(${scale})`,
        opacity,
        boxShadow: '0 18px 50px rgba(220,38,38,0.45)',
        direction: 'rtl',
        ...style,
      }}
    >
      {text}
    </div>
  );
};
