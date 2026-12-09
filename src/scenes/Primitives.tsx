import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, PAD} from '../design/tokens';
import {GlassCard} from '../components/GlassCard';
import {Headline} from '../components/Headline';
import {StampBadge} from '../components/StampBadge';
import {CTAButton} from '../components/CTAButton';
import {PhoneCard} from '../components/PhoneCard';
import {AvatarNetwork} from '../components/AvatarNetwork';
import {Ornament} from '../components/Ornament';
import {s2f} from '../engine/timeline';
import {quoteSize} from '../engine/size';

type Base = {data: any; start: number; end: number};

// hard cut: every card, title and row is fully drawn on the scene's first frame, so a cut
// never leaves a dim or empty frame (and the previous scene can never show through)
const enter = (_frame: number, _fps: number, _delay = 0) => 1;

/** Title block shared by most scenes. */
const Title: React.FC<{text: string; highlight?: string; size?: number; at?: number}> = ({
  text,
  highlight,
  size = 66,
  at = 0,
}) => (
  <div style={{padding: '0 40px'}}>
    <Headline text={text} highlight={highlight} size={size} at={at} />
  </div>
);

export const SceneQuote: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = enter(frame, fps, 4);
  // a diacritised line is Quran: give it the Quranic face so the marks sit right
  const isQuran = (String(data.text || '').match(/[\u064B-\u0652]/g) || []).length >= 3;
  // the Quranic face runs narrow, so a diacritised line needs ~15% more size to hold the card
  const quotePx = quoteSize(data.size, data.text);
  const quoteFit = isQuran ? Math.min(96, Math.round(quotePx * 1.15)) : quotePx;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: PAD, paddingBottom: 300}}>
      <div style={{position: 'absolute', top: 220, opacity: 0.5}}>
        <Ornament size={130} />
      </div>
      <div
        style={{
          transform: `translateY(${interpolate(p, [0, 1], [70, 0])}px)`,
          opacity: p,
          width: '100%',
        }}
      >
        <GlassCard style={{padding: '64px 52px', borderRight: `8px solid ${C.amber}`}}>
          <div
            style={{
              fontFamily: isQuran ? "'Amiri Quran', 'Cairo', serif" : FONT.display,
              fontWeight: isQuran ? 400 : 700,
              fontSize: quoteFit,
              lineHeight: isQuran ? 2.05 : 1.65,
              color: '#F4FBF8',
              direction: 'rtl',
              textAlign: 'center',
            }}
          >
            {data.text}
          </div>
        </GlassCard>
        {data.source ? (
          <div
            style={{
              marginTop: 34,
              textAlign: 'center',
              fontFamily: FONT.body,
              fontWeight: 600,
              fontSize: 38,
              color: C.amber,
              direction: 'rtl',
              opacity: interpolate(frame, [s2f(0.6), s2f(1.2)], [0, 1], {extrapolateRight: 'clamp'}),
            }}
          >
            {data.source}
          </div>
        ) : null}
      </div>
    </AbsoluteFill>
  );
};

export const SceneBullets: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const items: string[] = data.items || [];
  return (
    <AbsoluteFill style={{padding: PAD, paddingBottom: 300, justifyContent: 'center'}}>
      {data.title ? (
        <div style={{marginBottom: 60}}>
          <Title text={data.title} highlight={data.highlight} size={68} />
        </div>
      ) : null}
      <div style={{display: 'flex', flexDirection: 'column', gap: 26, direction: 'rtl'}}>
        {items.map((item, i) => {
          const p = enter(frame, fps, 8 + i * 8);
          return (
            <div
              key={i}
              style={{
                transform: `translateX(${interpolate(p, [0, 1], [80, 0])}px)`,
                opacity: p,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 24,
                background: 'rgba(255,255,255,0.05)',
                border: `1px solid ${C.glassBorder}`,
                borderRadius: 34,
                padding: '30px 34px',
              }}
            >
              <div
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  marginTop: 16,
                  flexShrink: 0,
                  background: `linear-gradient(160deg, #FDE68A, ${C.amber})`,
                  boxShadow: '0 0 18px rgba(245,158,11,0.5)',
                }}
              />
              <div style={{fontFamily: FONT.body, fontWeight: 600, fontSize: 44, lineHeight: 1.5, color: '#EAF3F0'}}>
                {item}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const SceneIsnad: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const narrators: string[] = data.narrators || [];
  return (
    <AbsoluteFill style={{padding: PAD, paddingBottom: 300, justifyContent: 'center'}}>
      {data.title ? (
        <div style={{marginBottom: 50}}>
          <Title text={data.title} size={60} />
        </div>
      ) : null}
      <div style={{display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, direction: 'rtl'}}>
        {narrators.map((name, i) => {
          const p = enter(frame, fps, 6 + i * 7);
          return (
            <React.Fragment key={i}>
              <div
                style={{
                  opacity: p,
                  transform: `scale(${interpolate(p, [0, 1], [0.85, 1])})`,
                  background: i === narrators.length - 1 ? 'rgba(245,158,11,0.16)' : 'rgba(255,255,255,0.06)',
                  border: `1px solid ${i === narrators.length - 1 ? 'rgba(245,158,11,0.7)' : C.glassBorder}`,
                  borderRadius: 28,
                  padding: '24px 44px',
                  fontFamily: FONT.body,
                  fontWeight: 700,
                  fontSize: 42,
                  color: '#EAF3F0',
                  minWidth: 380,
                  textAlign: 'center',
                }}
              >
                {name}
              </div>
              {i < narrators.length - 1 ? (
                <div
                  style={{
                    opacity: p,
                    color: C.amber,
                    fontSize: 34,
                    lineHeight: 1,
                    fontFamily: FONT.body,
                  }}
                >
                  ↓
                </div>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
      {data.verdict ? (
        <div
          style={{
            marginTop: 46,
            textAlign: 'center',
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 54,
            color: C.amber,
            direction: 'rtl',
          }}
        >
          {data.verdict}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

const GRADE_COLOR: Record<string, string> = {
  'صحيح': '#10B981',
  'حسن': '#F59E0B',
  'ضعيف': '#F87171',
  'لا يصح': '#DC2626',
  'باطل': '#DC2626',
  'موضوع': '#DC2626',
};

export const SceneGrading: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const color = GRADE_COLOR[data.grade] || C.amber;
  const p = enter(frame, fps, 4);
  return (
    <AbsoluteFill style={{padding: PAD, paddingBottom: 300, justifyContent: 'center'}}>
      {data.text ? (
        <div
          style={{
            fontFamily: FONT.display,
            fontWeight: 700,
            fontSize: 56,
            lineHeight: 1.6,
            color: '#F4FBF8',
            direction: 'rtl',
            textAlign: 'center',
            marginBottom: 60,
            opacity: p,
          }}
        >
          {data.text}
        </div>
      ) : null}
      <div style={{display: 'flex', justifyContent: 'center', position: 'relative', height: 220}}>
        <div
          style={{
            position: 'absolute',
            transform: `rotate(-9deg) scale(${interpolate(p, [0, 1], [1.6, 1])})`,
            opacity: p,
            border: '3px solid #FFF',
            background: color,
            borderRadius: 26,
            padding: '26px 60px',
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 96,
            color: '#fff',
            boxShadow: `0 22px 70px ${color}66`,
            direction: 'rtl',
          }}
        >
          {data.grade}
        </div>
      </div>
      {data.source ? (
        <div
          style={{
            marginTop: 84,
            textAlign: 'center',
            fontFamily: FONT.body,
            fontWeight: 600,
            fontSize: 36,
            color: 'rgba(234,243,240,0.75)',
            direction: 'rtl',
          }}
        >
          {data.source}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

export const SceneTimeline: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const events: {year: string; text: string}[] = data.events || [];
  return (
    <AbsoluteFill style={{padding: PAD, paddingBottom: 300, justifyContent: 'center'}}>
      {data.title ? (
        <div style={{marginBottom: 60}}>
          <Title text={data.title} size={62} />
        </div>
      ) : null}
      <div style={{position: 'relative', paddingRight: 70, direction: 'rtl'}}>
        <div style={{position: 'absolute', right: 22, top: 10, bottom: 10, width: 4, background: 'rgba(245,158,11,0.35)', borderRadius: 4}} />
        {events.map((ev, i) => {
          const p = enter(frame, fps, 6 + i * 9);
          return (
            <div key={i} style={{display: 'flex', gap: 26, alignItems: 'flex-start', marginBottom: 34, opacity: p}}>
              <div
                style={{
                  position: 'absolute',
                  right: 12,
                  width: 24,
                  height: 24,
                  borderRadius: '50%',
                  background: C.amber,
                  boxShadow: '0 0 20px rgba(245,158,11,0.7)',
                  marginTop: 10,
                }}
              />
              <div style={{minWidth: 130, fontFamily: FONT.body, fontWeight: 800, fontSize: 40, color: C.amber}}>
                {ev.year}
              </div>
              <div style={{fontFamily: FONT.body, fontWeight: 600, fontSize: 40, lineHeight: 1.45, color: '#EAF3F0'}}>
                {ev.text}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const SceneCounter: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const target = Number(data.value) || 1;
  const p = spring({frame: frame - 6, fps, config: {damping: 11, stiffness: 60, mass: 1.2}});
  const value = Math.round(interpolate(p, [0, 1], [0, target]));
  const pop = enter(frame, fps, 2);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: PAD, paddingBottom: 300}}>
      <div style={{transform: `scale(${interpolate(pop, [0, 1], [0.6, 1])})`, opacity: pop, marginBottom: 10}}>
        <Ornament size={220} />
      </div>
      <div
        style={{
          fontFamily: FONT.display,
          fontWeight: 800,
          fontSize: 210,
          color: C.white,
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
          textShadow: '0 0 60px rgba(245,158,11,0.45)',
        }}
      >
        {value}
        {data.suffix ? <span style={{fontSize: 90, color: C.amber}}>{data.suffix}</span> : null}
      </div>
      <div
        style={{
          fontFamily: FONT.body,
          fontWeight: 600,
          fontSize: 46,
          color: 'rgba(234,243,240,0.82)',
          marginTop: 24,
          direction: 'rtl',
          textAlign: 'center',
        }}
      >
        {data.label}
      </div>
    </AbsoluteFill>
  );
};

export const SceneComparison: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const loser = data.loser === 'right' ? 'right' : 'left';
  const stampAt = s2f(0.9);
  const card = (side: 'left' | 'right', delay: number) => {
    const d = side === 'left' ? data.left : data.right;
    const p = enter(frame, fps, delay);
    const isLoser = loser === side;
    return (
      <div style={{position: 'relative', transform: `translateY(${interpolate(p, [0, 1], [80, 0])}px)`, opacity: p}}>
        <GlassCard
          dim={isLoser && frame >= stampAt}
          style={{
            width: 420,
            height: 420,
            padding: '34px 24px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 18,
            direction: 'rtl',
          }}
        >
          <div style={{fontFamily: FONT.body, fontWeight: 700, fontSize: 40, color: '#EAF3F0', textAlign: 'center'}}>
            {d.label}
          </div>
          <div style={{fontFamily: FONT.display, fontWeight: 800, fontSize: 96, color: isLoser && frame >= stampAt ? '#94A3B8' : C.white, lineHeight: 1}}>
            {d.value}
          </div>
          {d.note ? (
            <div style={{fontFamily: FONT.body, fontWeight: 600, fontSize: 30, color: 'rgba(234,243,240,0.7)'}}>{d.note}</div>
          ) : null}
        </GlassCard>
        {isLoser ? (
          <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', zIndex: 5}}>
            <StampBadge text={data.stamp || 'خطأ'} at={stampAt} fontSize={52} />
          </div>
        ) : null}
      </div>
    );
  };
  return (
    <AbsoluteFill style={{padding: PAD, paddingBottom: 300, justifyContent: 'center'}}>
      {data.title ? (
        <div style={{marginBottom: 60}}>
          <Title text={data.title} highlight={data.highlight} size={64} />
        </div>
      ) : null}
      <div style={{display: 'flex', gap: 34, justifyContent: 'center'}}>
        {card('right', 10)}
        {card('left', 4)}
      </div>
    </AbsoluteFill>
  );
};

export const SceneChecklist: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingBottom: 220}}>
      {data.title ? (
        <div style={{marginBottom: 40}}>
          <Title text={data.title} size={58} />
        </div>
      ) : null}
      <PhoneCard
        rows={data.rows || []}
        pending={data.pending || ''}
        title={data.cardTitle || ''}
        flipAt={s2f(2.2)}
        at={6}
      />
    </AbsoluteFill>
  );
};

export const SceneNetwork: React.FC<Base> = ({data}) => {
  return (
    <AbsoluteFill>
      {data.title ? (
        <div style={{position: 'absolute', top: 300, left: 0, right: 0}}>
          <Title text={data.title} size={62} />
        </div>
      ) : null}
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', paddingBottom: 160}}>
        <AvatarNetwork names={data.avatars || []} size={900} radius={320} popAt={6} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

export const SceneCTA: React.FC<Base> = ({data}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = enter(frame, fps, 2);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: PAD, paddingBottom: 320}}>
      <div style={{opacity: p, marginBottom: 50}}>
        <Ornament size={190} />
      </div>
      {data.title ? (
        <div style={{marginBottom: 70}}>
          <Title text={data.title} highlight={data.highlight} size={72} />
        </div>
      ) : null}
      <CTAButton text={data.cta || 'تابع للمزيد'} at={10} />
      {data.sub ? (
        <div
          style={{
            marginTop: 40,
            fontFamily: FONT.body,
            fontWeight: 600,
            fontSize: 36,
            color: 'rgba(234,243,240,0.75)',
            direction: 'rtl',
            textAlign: 'center',
          }}
        >
          {data.sub}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
