import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';

export const PhoneCard: React.FC<{
  rows: {name: string; done: boolean}[];
  pending: string;
  title?: string;
  flipAt?: number;
  at?: number;
  width?: number;
}> = ({rows, pending, title = 'سلسلة النهاردة', flipAt = 9999, at = 0, width = 880}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = spring({frame: frame - at, fps, config: {damping: 14, stiffness: 120}});
  const translateY = interpolate(p, [0, 1], [120, 0]);
  const flip = interpolate(frame, [flipAt, flipAt + 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        width,
        borderRadius: 40,
        background: C.pill,
        padding: '38px 40px 34px',
        boxShadow: '0 30px 90px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.9)',
        transform: `translateY(${translateY}px)`,
        opacity: interpolate(p, [0, 0.4], [0, 1], {extrapolateRight: 'clamp'}),
        direction: 'rtl',
        fontFamily: FONT.body,
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 26,
        }}
      >
        <div style={{fontWeight: 700, fontSize: 40, color: C.ink}}>{title}</div>
        <div
          style={{
            background: '#FDE68A',
            color: '#92400E',
            fontWeight: 700,
            fontSize: 28,
            padding: '8px 18px',
            borderRadius: 999,
          }}
        >
          {rows.filter((r) => r.done).length + (flip > 0.5 ? 1 : 0)}/{rows.length}
        </div>
      </div>
      {rows.map((row, i) => {
        const isPending = row.name === pending;
        const done = row.done || (isPending && flip > 0.5);
        const enter = spring({frame: frame - at - 6 - i * 5, fps, config: {damping: 14}});
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '20px 22px',
              marginBottom: 12,
              borderRadius: 24,
              background: done ? 'rgba(16,185,129,0.10)' : isPending ? 'rgba(217,119,6,0.08)' : 'rgba(31,41,55,0.04)',
              border: done
                ? '1px solid rgba(16,185,129,0.35)'
                : isPending
                  ? '2px dashed #D97706'
                  : '1px solid rgba(31,41,55,0.10)',
              transform: `translateX(${interpolate(enter, [0, 1], [40, 0])}px)`,
              opacity: enter,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 18}}>
              <div
                style={{
                  width: 52,
                  height: 52,
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 30,
                  fontWeight: 700,
                  color: '#fff',
                  background: done ? C.green : isPending ? '#FBBF24' : '#CBD5E1',
                  transition: 'none',
                }}
              >
                {done ? '✓' : row.name.trim().charAt(0)}
              </div>
              <div style={{fontSize: 36, fontWeight: 600, color: C.ink}}>{row.name}</div>
            </div>
            <div
              style={{
                fontSize: 28,
                fontWeight: 700,
                color: done ? C.green : isPending ? '#B45309' : '#94A3B8',
              }}
            >
              {done ? 'تم ✓' : isPending ? 'لسه' : '—'}
            </div>
          </div>
        );
      })}
    </div>
  );
};
