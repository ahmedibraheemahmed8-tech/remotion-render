import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {AvatarNetwork} from '../components/AvatarNetwork';
import {Plan, Word, s2f} from '../engine/timeline';
import {cue} from '../engine/cues';

export const SceneStakes: React.FC<{plan: Plan; words: Word[]; start: number; end: number}> = ({
  plan,
  words,
  start,
  end,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = (abs: number) => s2f(abs - start);

  const breakAt = Math.max(14, local(cue(words, start, end, ['ساب', 'سيب', 'بيسيب', 'اتكسر', 'بيكسر', 'نص', 'وقف'], 0.45)));
  const brokenIdx = Math.max(0, plan.network.avatars.indexOf(plan.stakes.broken));
  const bannerP = spring({frame: frame - breakAt - 6, fps, config: {damping: 12, stiffness: 200}});

  return (
    <AbsoluteFill>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', top: 40}}>
        <AvatarNetwork
          names={plan.network.avatars}
          size={900}
          radius={320}
          popAt={0}
          broken={frame >= breakAt ? brokenIdx : null}
          dim={frame >= breakAt}
          extinguishAt={breakAt + 4}
          lineProgress={frame >= breakAt ? 0.25 : 1}
        />
      </AbsoluteFill>
      {frame >= breakAt ? (
        <div
          style={{
            position: 'absolute',
            top: 830,
            left: -80,
            right: -80,
            transform: `rotate(-7deg) scale(${interpolate(bannerP, [0, 1], [1.35, 1])})`,
            opacity: bannerP,
            background: 'linear-gradient(135deg, #B91C1C, #DC2626)',
            borderTop: '3px solid rgba(255,255,255,0.9)',
            borderBottom: '3px solid rgba(255,255,255,0.9)',
            padding: '34px 20px',
            textAlign: 'center',
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 74,
            color: '#fff',
            direction: 'rtl',
            boxShadow: '0 24px 70px rgba(220,38,38,0.45)',
          }}
        >
          {plan.stakes.banner}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
