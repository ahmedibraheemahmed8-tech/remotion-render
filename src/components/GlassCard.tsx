import React from 'react';
import {C} from '../design/tokens';

export const GlassCard: React.FC<{
  children?: React.ReactNode;
  style?: React.CSSProperties;
  dim?: boolean;
  glow?: boolean;
}> = ({children, style, dim, glow}) => {
  return (
    <div
      style={{
        position: 'relative',
        background: dim ? 'rgba(255,255,255,0.035)' : 'rgba(255,255,255,0.065)',
        border: `1px solid ${glow ? 'rgba(245,158,11,0.85)' : C.glassBorder}`,
        borderRadius: 44,
        boxShadow: glow
          ? '0 0 0 3px rgba(245,158,11,0.25), 0 24px 80px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.14)'
          : '0 24px 70px rgba(0,0,0,0.42), inset 0 1px 0 rgba(255,255,255,0.10)',
        filter: dim ? 'saturate(0.25) brightness(0.78)' : 'none',
        overflow: 'hidden',
        ...style,
      }}
    >
      {children}
    </div>
  );
};
