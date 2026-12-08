import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';

const fmt = (sec: number) => {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return [h, m, ss].map((v) => String(v).padStart(2, '0')).join(':');
};

export const CountdownClock: React.FC<{
  start: number;
  at?: number;
  speed?: number;
  size?: number;
  color?: string;
}> = ({start, at = 0, speed = 9, size = 108, color = C.coral}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const elapsed = Math.max(0, frame - at) / fps;
  const value = start + elapsed * speed;
  const opacity = interpolate(frame - at, [0, 8], [0, 1], {extrapolateRight: 'clamp'});
  return (
    <div
      style={{
        fontFamily: FONT.body,
        fontWeight: 700,
        fontSize: size,
        color,
        letterSpacing: 4,
        fontVariantNumeric: 'tabular-nums',
        direction: 'ltr',
        opacity,
        textShadow: `0 0 34px ${color}55, 0 6px 24px rgba(0,0,0,0.5)`,
        display: 'flex',
        alignItems: 'center',
        gap: 18,
      }}
    >
      <span style={{fontSize: size * 0.42, opacity: 0.85}}>⏱</span>
      <span>{fmt(value)}</span>
    </div>
  );
};
