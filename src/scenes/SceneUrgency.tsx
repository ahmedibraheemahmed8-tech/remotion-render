import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {CountdownClock} from '../components/CountdownClock';
import {PhoneCard} from '../components/PhoneCard';
import {PushBanner} from '../components/PushBanner';
import {Plan, Word, s2f} from '../engine/timeline';
import {cue} from '../engine/cues';

const parseClock = (s: string) => {
  const parts = s.split(':').map((x) => parseInt(x, 10));
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 7200;
};

export const SceneUrgency: React.FC<{plan: Plan; words: Word[]; start: number; end: number}> = ({
  plan,
  words,
  start,
  end,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const local = (abs: number) => s2f(abs - start);

  const pushAt = local(cue(words, start, end, ['ساع', 'باقي', 'قفل', 'فاضل'], 0.25));
  const flipAt = local(cue(words, start, end, ['سجل', 'سجلوش', 'انجز', 'خلاص', 'تمام'], 0.72));

  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', top: 210, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <CountdownClock start={parseClock(plan.urgency.clockStart)} at={6} speed={11} size={104} />
      </div>
      <div style={{position: 'absolute', top: 430, left: 40, right: 40, zIndex: 9}}>
        <PushBanner items={plan.urgency.push} at={Math.max(6, pushAt)} stagger={16} width={620} right={0} />
      </div>
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingTop: 60}}>
        <PhoneCard
          rows={plan.urgency.rows}
          pending={plan.urgency.pending}
          at={local(start + 0.35)}
          flipAt={Math.max(0, flipAt)}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
