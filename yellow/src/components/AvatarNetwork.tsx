import React from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {Flame} from './Flame';

const COLORS = [C.gold, C.blue, C.purple, C.green, '#EC4899', '#14B8A6'];

export const AvatarNetwork: React.FC<{
  names: string[];
  size?: number;
  radius?: number;
  popAt?: number;
  highlight?: number | null;
  broken?: number | null;
  dim?: boolean;
  centerFlame?: boolean;
  extinguishAt?: number;
  lineProgress?: number;
}> = ({
  names,
  size = 820,
  radius = 300,
  popAt = 0,
  highlight = null,
  broken = null,
  dim = false,
  centerFlame = true,
  extinguishAt,
  lineProgress = 1,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const cx = size / 2;
  const cy = size / 2;
  const n = names.length;
  const avatar = 132;

  const pts = names.map((_, i) => {
    const angle = (-90 + (360 / n) * i) * (Math.PI / 180);
    return {x: cx + Math.cos(angle) * radius, y: cy + Math.sin(angle) * radius};
  });

  const lineDraw = interpolate(frame - popAt, [0, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div style={{position: 'relative', width: size, height: size}}>
      <svg width={size} height={size} style={{position: 'absolute', inset: 0}}>
        {pts.map((p, i) => {
          const isBroken = broken === i;
          const len = Math.hypot(p.x - cx, p.y - cy);
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={p.x}
              y2={p.y}
              stroke={isBroken ? 'rgba(248,113,113,0.35)' : 'rgba(245,158,11,0.85)'}
              strokeWidth={isBroken ? 3 : 5}
              strokeDasharray="16 14"
              strokeDashoffset={len * (1 - lineDraw * lineProgress)}
              opacity={isBroken ? 0.5 : dim ? 0.35 : 0.95}
              strokeLinecap="round"
            />
          );
        })}
        {broken !== null && pts[broken] ? (
          <text
            x={(cx + pts[broken].x) / 2}
            y={(cy + pts[broken].y) / 2}
            fill="#F87171"
            fontSize={64}
            fontWeight={800}
            textAnchor="middle"
            opacity={interpolate(frame - popAt, [20, 40], [0, 1], {extrapolateRight: 'clamp'})}
          >
            ✕
          </text>
        ) : null}
      </svg>

      {centerFlame ? (
        <div
          style={{
            position: 'absolute',
            left: cx - 95,
            top: cy - 114,
            opacity: dim ? 0.6 : 1,
          }}
        >
          <Flame size={190} extinguishAt={extinguishAt} dim={dim} />
        </div>
      ) : null}

      {names.map((name, i) => {
        const p = spring({frame: frame - popAt - i * 4, fps, config: {damping: 12, stiffness: 140}});
        const isBroken = broken === i;
        const isHi = highlight === i;
        return (
          <div key={i} style={{position: 'absolute', left: pts[i].x - avatar / 2, top: pts[i].y - avatar / 2, width: avatar, height: avatar + 46, transform: `scale(${p})`}}>
          <div
            style={{
              position: 'absolute',
              inset: 0,
              width: avatar,
              height: avatar,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: FONT.display,
              fontWeight: 800,
              fontSize: 54,
              color: '#fff',
              background: isBroken
                ? 'rgba(120,40,40,0.55)'
                : `linear-gradient(160deg, ${COLORS[i % COLORS.length]}, ${COLORS[i % COLORS.length]}aa)`,
              border: isBroken ? '3px dashed #F87171' : '3px solid rgba(255,255,255,0.35)',
              boxShadow: isHi
                ? '0 0 0 10px rgba(245,158,11,0.22), 0 16px 40px rgba(0,0,0,0.5)'
                : '0 14px 36px rgba(0,0,0,0.45)',
              filter: dim && !isBroken ? 'grayscale(0.75) brightness(0.8)' : isBroken ? 'grayscale(0.6)' : 'none',
              opacity: dim && !isBroken ? 0.75 : 1,
            }}
          >
            {name.trim().charAt(0)}
          </div>
          <div
            style={{
              position: 'absolute',
              top: avatar + 6,
              left: -30,
              right: -30,
              textAlign: 'center',
              fontFamily: FONT.body,
              fontWeight: 600,
              fontSize: 30,
              color: isBroken ? '#FCA5A5' : 'rgba(232,240,238,0.85)',
              whiteSpace: 'nowrap',
            }}
          >
            {name}
          </div>
          </div>
        );
      })}
    </div>
  );
};
