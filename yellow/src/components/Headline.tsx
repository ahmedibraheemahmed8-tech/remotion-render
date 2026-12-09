import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';

export const Headline: React.FC<{
  text: string;
  highlight?: string;
  at?: number;
  size?: number;
  color?: string;
  align?: 'center' | 'right';
}> = ({text, highlight, at = 0, size = 78, color = C.white, align = 'center'}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 16, stiffness: 110}});
  const translateY = interpolate(p, [0, 1], [40, 0]);

  let parts: {t: string; hi: boolean}[] = [{t: text, hi: false}];
  if (highlight && text.includes(highlight)) {
    const [a, b] = text.split(highlight);
    parts = [
      {t: a, hi: false},
      {t: highlight, hi: true},
      {t: b, hi: false},
    ].filter((x) => x.t !== '');
  }

  return (
    <div
      style={{
        fontFamily: FONT.display,
        fontWeight: 800,
        fontSize: size,
        lineHeight: 1.32,
        color,
        direction: 'rtl',
        textAlign: align,
        transform: `translateY(${translateY}px)`,
        opacity: p,
        textShadow: '0 8px 34px rgba(0,0,0,0.55)',
        padding: '0 10px',
      }}
    >
      {parts.map((part, i) =>
        part.hi ? (
          <span
            key={i}
            style={{
              color: C.amber,
              textShadow: '0 0 34px rgba(245,158,11,0.55)',
              position: 'relative',
            }}
          >
            {part.t}
            <span
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 6,
                height: 10,
                borderRadius: 8,
                background: 'linear-gradient(90deg, rgba(245,158,11,0), rgba(245,158,11,0.55), rgba(245,158,11,0))',
              }}
            />
          </span>
        ) : (
          <span key={i}>{part.t}</span>
        ),
      )}
    </div>
  );
};
