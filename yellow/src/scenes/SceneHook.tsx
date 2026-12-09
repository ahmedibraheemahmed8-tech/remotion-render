import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, PAD} from '../design/tokens';
import {GlassCard} from '../components/GlassCard';
import {Flame} from '../components/Flame';
import {StampBadge} from '../components/StampBadge';
import {Headline} from '../components/Headline';
import {Plan, Word, s2f} from '../engine/timeline';
import {cue} from '../engine/cues';

export const SceneHook: React.FC<{plan: Plan; words: Word[]; start: number; end: number}> = ({
  plan,
  words,
  start,
  end,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = (abs: number) => s2f(abs - start);

  const loserAt = local(cue(words, start, end, ['لوحد', 'بس', 'يفضل', 'بوقف', 'بيوقف', 'مش'], 0.5));
  const stampFrame = Math.max(20, loserAt + 10);
  const shake = interpolate(frame, [stampFrame, stampFrame + 3, stampFrame + 20], [0, 1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const shakeX = Math.sin(frame * 3.1) * 16 * shake;
  const shakeY = Math.cos(frame * 2.7) * 10 * shake;

  const cardIn = (delay: number) => spring({frame: frame - delay, fps, config: {damping: 12, stiffness: 110}});

  const cardStyle: React.CSSProperties = {
    width: 430,
    height: 560,
    padding: '40px 26px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    direction: 'rtl',
  };

  const card = (side: 'A' | 'B', delay: number) => {
    const data = side === 'A' ? plan.hook.cardA : plan.hook.cardB;
    const isLoser = plan.hook.loser === side;
    const p = cardIn(delay);
    return (
      <div
        style={{
          position: 'relative',
          transform: `translateY(${interpolate(p, [0, 1], [90, 0])}px) scale(${interpolate(p, [0, 1], [0.9, 1])})`,
          opacity: p,
        }}
      >
        <GlassCard dim={isLoser && frame >= loserAt} style={cardStyle}>
          <div
            style={{
              fontFamily: FONT.body,
              fontWeight: 700,
              fontSize: 38,
              color: '#E8F0EE',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {data.label}
          </div>
          <Flame
            size={168}
            extinguishAt={isLoser ? loserAt + 4 : undefined}
            dim={isLoser && frame >= loserAt}
          />
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 800,
              fontSize: 128,
              color: isLoser && frame >= loserAt ? '#94A3B8' : C.white,
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {data.count}
          </div>
        </GlassCard>
        {isLoser ? (
          <div style={{position: 'absolute', left: '50%', top: '44%', transform: 'translate(-50%, -50%)', zIndex: 5}}>
            <StampBadge text={plan.hook.stamp} at={stampFrame} fontSize={54} />
          </div>
        ) : null}
      </div>
    );
  };

  return (
    <AbsoluteFill style={{padding: PAD, justifyContent: 'center', paddingBottom: 300}}>
      <div style={{transform: `translate(${shakeX}px, ${shakeY}px)`}}>
        <div style={{marginBottom: 80}}>
          <Headline text={plan.headline.text} highlight={plan.headline.highlight} at={0} size={82} />
        </div>
        <div style={{display: 'flex', gap: 36, justifyContent: 'center'}}>
          {card('B', 12)}
          {card('A', 4)}
        </div>
      </div>
    </AbsoluteFill>
  );
};
