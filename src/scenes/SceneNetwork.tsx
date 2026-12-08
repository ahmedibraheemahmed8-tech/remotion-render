import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {AvatarNetwork} from '../components/AvatarNetwork';
import {Headline} from '../components/Headline';
import {Plan, Word, s2f} from '../engine/timeline';

export const SceneNetwork: React.FC<{plan: Plan; words: Word[]; start: number; end: number}> = ({
  plan,
  words,
  start,
  end,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const highlight = Math.floor(Math.max(0, frame - 30) / 42) % plan.network.avatars.length;

  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 300, left: 0, right: 0}}>
        <Headline text={plan.headline.text} highlight={plan.headline.highlight} at={0} size={68} />
      </div>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingBottom: 140}}>
        <AvatarNetwork
          names={plan.network.avatars}
          size={900}
          radius={320}
          popAt={8}
          highlight={frame > 30 ? highlight : null}
        />
      </AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          bottom: 404,
          left: 0,
          right: 0,
          textAlign: 'center',
          fontFamily: FONT.body,
          fontWeight: 600,
          fontSize: 44,
          color: 'rgba(232,240,238,0.72)',
          direction: 'rtl',
        }}
      >
        {plan.network.center}
      </div>
    </AbsoluteFill>
  );
};
