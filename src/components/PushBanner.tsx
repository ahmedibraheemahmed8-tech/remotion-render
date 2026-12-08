import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';

export const PushBanner: React.FC<{
  items: string[];
  at?: number;
  stagger?: number;
  width?: number;
  right?: number;
}> = ({items, at = 0, stagger = 18, width = 620, right = -30}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <div style={{position: 'absolute', top: 0, right, display: 'flex', flexDirection: 'column', gap: 16}}>
      {items.map((text, i) => {
        const start = at + i * stagger;
        const p = spring({frame: frame - start, fps, config: {damping: 14, stiffness: 130}});
        return (
          <div
            key={i}
            style={{
              width,
              transform: `translateX(${interpolate(p, [0, 1], [width + 60, 0])}px)`,
              opacity: p,
              background: 'rgba(15,23,42,0.92)',
              border: '1px solid rgba(255,255,255,0.14)',
              borderRadius: 28,
              padding: '20px 24px',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              boxShadow: '0 18px 46px rgba(0,0,0,0.55)',
              direction: 'rtl',
              fontFamily: FONT.body,
            }}
          >
            <div
              style={{
                width: 54,
                height: 54,
                borderRadius: 16,
                background: `linear-gradient(160deg, ${C.amber}, #EA580C)`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 28,
              }}
            >
              🔥
            </div>
            <div style={{flex: 1}}>
              <div style={{color: C.white, fontSize: 30, fontWeight: 600, lineHeight: 1.35}}>{text}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
