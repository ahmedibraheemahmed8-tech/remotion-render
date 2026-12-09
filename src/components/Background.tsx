import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, HEIGHT, WIDTH} from '../design/tokens';

const rand = (i: number, salt = 1) => {
  const x = Math.sin(i * 127.1 * salt + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const Dust: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  // 24 dots instead of 70: the dust is barely visible and every dot is a painted layer
  const dots = new Array(24).fill(0).map((_, i) => {
    const baseX = rand(i) * WIDTH;
    const speed = 14 + rand(i, 2) * 30;
    const y = ((rand(i, 3) * HEIGHT - t * speed) % (HEIGHT + 120) + HEIGHT + 120) % (HEIGHT + 120);
    const size = 2 + rand(i, 4) * 4.5;
    const drift = Math.sin(t * 0.6 + i) * 18;
    const opacity = 0.08 + rand(i, 5) * 0.28;
    return (
      <div
        key={i}
        style={{
          position: 'absolute',
          left: baseX + drift,
          top: y - 60,
          width: size,
          height: size,
          borderRadius: '50%',
          // a soft radial gradient instead of a blurred box-shadow: same look, no blur pass
          background: `radial-gradient(circle, rgba(245,158,11,0.95) 0%, rgba(245,158,11,0.35) 45%, rgba(245,158,11,0) 70%)`,
          opacity,
        }}
      />
    );
  });
  return <AbsoluteFill>{dots}</AbsoluteFill>;
};

export const Background: React.FC<{children?: React.ReactNode}> = ({children}) => {
  return (
    <AbsoluteFill style={{backgroundColor: C.bgEdge}}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 50% 46%, ${C.bgCenter} 0%, ${C.bgMid} 52%, ${C.bgEdge} 100%)`,
        }}
      />
      <AbsoluteFill
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(245,158,11,0.15) 0%, rgba(245,158,11,0.06) 34%, rgba(245,158,11,0) 58%)',
        }}
      />
      <Dust />
      {children}
    </AbsoluteFill>
  );
};
