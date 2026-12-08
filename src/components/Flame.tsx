import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from '../design/tokens';

export const Flame: React.FC<{
  size?: number;
  alive?: boolean;
  extinguishAt?: number;
  intensity?: number;
  dim?: boolean;
}> = ({size = 170, alive = true, extinguishAt, intensity = 1, dim = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;

  const out =
    extinguishAt === undefined
      ? alive
        ? 0
        : 1
      : interpolate(frame, [extinguishAt, extinguishAt + 12], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });

  const sway = Math.sin(t * 2.1) * 4.5 * (1 - out);
  const flicker = (0.94 + Math.sin(t * 9.5) * 0.05 + Math.sin(t * 15.7) * 0.03) * (1 - out * 0.9);
  const glow = (0.55 + Math.sin(t * 3.4) * 0.12) * intensity * (1 - out);

  return (
    <div style={{position: 'relative', width: size, height: size * 1.2}}>
      <div
        style={{
          position: 'absolute',
          inset: -size * 0.35,
          borderRadius: '50%',
          background: `radial-gradient(circle, rgba(245,158,11,${0.34 * glow}) 0%, rgba(245,158,11,0) 68%)`,
        }}
      />
      <svg
        viewBox="0 0 100 120"
        width={size}
        height={size * 1.2}
        style={{
          transform: `rotate(${sway}deg) scaleY(${flicker})`,
          transformOrigin: '50% 92%',
          filter: dim ? 'grayscale(1) brightness(0.65)' : 'none',
        }}
      >
        <defs>
          <linearGradient id="flameOuter" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="45%" stopColor={C.amber} />
            <stop offset="100%" stopColor="#EA580C" />
          </linearGradient>
          <linearGradient id="flameInner" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FEF3C7" />
            <stop offset="100%" stopColor="#FBBF24" />
          </linearGradient>
        </defs>
        <path
          d="M50 4 C 63 34, 90 47, 90 74 C 90 98, 72 114, 50 114 C 28 114, 10 98, 10 74 C 10 47, 37 34, 50 4 Z"
          fill="url(#flameOuter)"
          opacity={1 - out}
        />
        <path
          d="M50 44 C 58 60, 70 68, 70 82 C 70 95, 61 104, 50 104 C 39 104, 30 95, 30 82 C 30 68, 42 60, 50 44 Z"
          fill="url(#flameInner)"
          opacity={0.92 * (1 - out)}
        />
      </svg>
      {out > 0.25 ? (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.5,
            opacity: out * 0.5,
            filter: 'grayscale(1)',
          }}
        >
          💨
        </div>
      ) : null}
    </div>
  );
};
