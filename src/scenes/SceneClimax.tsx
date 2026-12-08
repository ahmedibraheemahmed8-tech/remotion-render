import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, PAD} from '../design/tokens';
import {Flame} from '../components/Flame';
import {GlassCard} from '../components/GlassCard';
import {CTAButton} from '../components/CTAButton';
import {Plan, Word, s2f} from '../engine/timeline';
import {cue} from '../engine/cues';

export const SceneClimax: React.FC<{plan: Plan; words: Word[]; start: number; end: number}> = ({
  plan,
  words,
  start,
  end,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = (abs: number) => s2f(abs - start);

  const target = Math.max(1, parseInt(plan.climax.counter, 10) || 30);
  const countP = spring({frame: frame - 10, fps, config: {damping: 11, stiffness: 60, mass: 1.2}});
  const value = Math.round(interpolate(countP, [0, 1], [0, target]));
  const pop = spring({frame: frame - 6, fps, config: {damping: 9, stiffness: 90, mass: 0.9}});
  const ctaAt = Math.max(30, local(cue(words, start, end, ['ابدأ', 'ابعت', 'دعو', 'اشترك', 'نزل'], 0.55)));

  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: PAD}}>
      <div style={{transform: `scale(${interpolate(pop, [0, 1], [0.6, 1])})`, opacity: pop, marginTop: -60}}>
        <Flame size={300} intensity={1.25} />
      </div>
      <div
        style={{
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: 210,
          color: C.white,
          lineHeight: 1,
          marginTop: 10,
          fontVariantNumeric: 'tabular-nums',
          textShadow: '0 0 60px rgba(245,158,11,0.45)',
        }}
      >
        {value}
      </div>
      <div
        style={{
          fontFamily: FONT.body,
          fontWeight: 600,
          fontSize: 44,
          color: 'rgba(232,240,238,0.8)',
          marginBottom: 50,
          direction: 'rtl',
        }}
      >
        {plan.climax.winLabel}
      </div>
      <div style={{opacity: interpolate(frame, [24, 40], [0, 1], {extrapolateRight: 'clamp'})}}>
        <GlassCard glow style={{padding: '30px 60px', display: 'flex', alignItems: 'center', gap: 26}}>
          <Flame size={90} />
          <div
            style={{
              fontFamily: FONT.display,
              fontWeight: 800,
              fontSize: 62,
              color: C.amber,
              direction: 'rtl',
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {value} يوم
          </div>
        </GlassCard>
      </div>
      <div style={{position: 'absolute', bottom: 420}}>
        <CTAButton text={plan.climax.cta} at={ctaAt} />
      </div>
    </AbsoluteFill>
  );
};
