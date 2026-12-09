import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, HEIGHT, WIDTH} from '../design/tokens';
import {GRAIN_FINE} from '../design/grain';

const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 * salt + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const Dust: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  // 22 dots instead of 64: same dust, a third of the painted layers
  const dots = new Array(22).fill(0).map((_, i) => {
    const baseX = rand(i) * WIDTH;
    const speed = 9 + rand(i, 2) * 26;
    const span = HEIGHT + 160;
    const y = (((rand(i, 3) * span - t * speed) % span) + span) % span;
    const size = 2 + rand(i, 4) * 5.5;
    return (
      <div
        key={i}
        style={{
          position: 'absolute',
          left: baseX + Math.sin(t * 0.5 + i) * 18,
          top: y - 80,
          width: size,
          height: size,
          borderRadius: '50%',
          background: C.paperLight,
          opacity: 0.04 + rand(i, 5) * 0.15,
        }}
      />
    );
  });
  return <AbsoluteFill>{dots}</AbsoluteFill>;
};

export const PaperBackground: React.FC<{children?: React.ReactNode}> = ({children}) => (
  <AbsoluteFill style={{backgroundColor: C.charcoalDeep}}>
    <AbsoluteFill
      style={{
        background: `radial-gradient(circle at 50% 38%, ${C.charcoalSoft} 0%, ${C.charcoal} 46%, ${C.charcoalDeep} 100%)`,
      }}
    />
    <AbsoluteFill style={{backgroundImage: GRAIN_FINE, opacity: 0.32, mixBlendMode: 'overlay'}} />
    <AbsoluteFill
      style={{
        background:
          'radial-gradient(circle at 50% 48%, rgba(0,0,0,0) 42%, rgba(0,0,0,0.55) 78%, rgba(0,0,0,0.8) 100%)',
      }}
    />
    <Dust />
    {children}
  </AbsoluteFill>
);
