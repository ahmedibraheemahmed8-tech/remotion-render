import React from 'react';
import {C} from '../design/tokens';
import {GRAIN_COARSE} from '../design/grain';

type Props = {
  children?: React.ReactNode;
  style?: React.CSSProperties;
  rotate?: number;
  shadow?: number;
};

/** A sheet of aged parchment, cut out with a white paper edge and a soft 2.5D shadow. */
export const PaperCard: React.FC<Props> = ({children, style, rotate = -0.7, shadow = 1}) => (
  <div
    style={{
      position: 'relative',
      background: `linear-gradient(158deg, ${C.paperLight} 0%, ${C.paper} 52%, ${C.paperDark} 100%)`,
      borderRadius: 20,
      border: `10px solid ${C.white}`,
      boxShadow: `0 ${18 * shadow}px ${44 * shadow}px rgba(0,0,0,0.55), 0 2px 0 rgba(255,255,255,0.5) inset`,
      transform: `rotate(${rotate}deg)`,
      overflow: 'hidden',
      ...style,
    }}
  >
    <div
      style={{
        position: 'absolute',
        inset: 0,
        backgroundImage: GRAIN_COARSE,
        opacity: 0.28,
        mixBlendMode: 'multiply',
        pointerEvents: 'none',
      }}
    />

    <div
      style={{
        position: 'absolute',
        inset: 0,
        background:
          'radial-gradient(circle at 28% 16%, rgba(255,255,255,0.35) 0%, rgba(255,255,255,0) 55%), radial-gradient(circle at 82% 88%, rgba(120,86,36,0.18) 0%, rgba(120,86,36,0) 60%)',
        pointerEvents: 'none',
      }}
    />
    {children}
  </div>
);
