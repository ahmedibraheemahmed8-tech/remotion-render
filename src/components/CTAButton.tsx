import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';

export const CTAButton: React.FC<{text: string; at?: number; width?: number}> = ({text, at = 0, width = 820}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 13, stiffness: 120}});
  const pulse = 1 + Math.sin((frame - at) / 9) * 0.018;
  return (
    <div
      style={{
        width,
        transform: `scale(${p * pulse})`,
        opacity: interpolate(p, [0, 0.5], [0, 1], {extrapolateRight: 'clamp'}),
        background: `linear-gradient(135deg, #FBBF24, ${C.gold} 55%, #D97706)`,
        borderRadius: 999,
        padding: '34px 20px',
        textAlign: 'center',
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: 46,
        color: '#231303',
        boxShadow: '0 22px 60px rgba(245,158,11,0.42), inset 0 2px 0 rgba(255,255,255,0.55)',
        direction: 'rtl',
      }}
    >
      {text}
    </div>
  );
};
