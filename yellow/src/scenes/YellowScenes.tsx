import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, SAFE, SAFE_W} from '../design/tokens';
import {easeOutBack} from '../design/easing';
import {PaperCard} from '../components/PaperCard';
import {Character, Expression, Pose} from '../components/Character';
import {DottedMap} from '../components/DottedMap';
import {Word} from '../engine/timeline';
import {YScene} from '../engine/yellow';
import {Camera, Tint, CloseupScene, SplitScene, WordScene, ListScene, VerseScene} from './YellowScenes2';

/** The frame layout: a card in the upper band, the character standing in the lower
 *  band, the caption over the character's legs. Nothing overlaps the card. */
const Z = {
  cardTop: SAFE.top + 20,
  cardMaxH: 470,
  charBottom: SAFE.bottom + 60,
  charBig: 500,
  charSmall: 380,
};

const Pop: React.FC<{delay?: number; from?: number; children: React.ReactNode; style?: React.CSSProperties}> = ({
  delay = 0,
  from = 0.72,
  children,
  style,
}) => {
  const frame = useCurrentFrame();
  const p = easeOutBack((frame - delay) / 15);
  return (
    <div
      style={{
        transform: `scale(${from + (1 - from) * p})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A gold marker over the words the plan chose as keywords. */
const Marked: React.FC<{text?: string; keyword?: string; style?: React.CSSProperties}> = ({text, keyword, style}) => {
  const body = String(text || '');
  const key = String(keyword || '').trim();
  if (!key || !body.includes(key)) return <span style={style}>{body}</span>;
  const at = body.indexOf(key);
  return (
    <span style={style}>
      {body.slice(0, at)}
      <span style={{color: C.gold, textShadow: '0 2px 18px rgba(201,150,43,0.35)'}}>{key}</span>
      {body.slice(at + key.length)}
    </span>
  );
};

const hasTashkeel = (s: string) => {
  const marks = (s.match(/[\u064B-\u0652\u0670]/g) || []).length;
  const letters = (s.match(/[\u0621-\u064A]/g) || []).length;
  return marks >= 6 && marks / Math.max(1, letters) > 0.2;
};

const fitFont = (text: string, base: number, lo = 54) => {
  const n = String(text || '').length;
  if (n > 130) return Math.max(lo, base - 26);
  if (n > 90) return Math.max(lo, base - 18);
  if (n > 60) return Math.max(lo, base - 10);
  return base;
};

const Kicker: React.FC<{children: React.ReactNode}> = ({children}) => (
  <div
    style={{
      display: 'inline-block',
      fontFamily: FONT.display,
      fontWeight: 700,
      fontSize: 32,
      letterSpacing: 1,
      color: C.ember,
      borderBottom: `4px solid ${C.gold}`,
      paddingBottom: 8,
      marginBottom: 22,
      direction: 'rtl',
    }}
  >
    {children}
  </div>
);

const expressionOf = (scene: YScene): Expression => {
  const e = scene.data?.expression;
  return e === 'warm' || e === 'serious' || e === 'surprised' ? e : 'neutral';
};
const poseOf = (scene: YScene): Pose => {
  const p = scene.data?.pose;
  return p === 'point' || p === 'open' ? p : 'front';
};

const Card: React.FC<{scene: YScene; quran?: boolean; rotate?: number; children?: React.ReactNode}> = ({
  scene,
  quran,
  rotate = -0.8,
  children,
}) => {
  const text = String(scene.data?.text || '');
  // a word with a haraka drawn in the display face reads wrong: the tanwin over a reh
  // looks like the dot of a zain («كافرًا» came out as «كافزًا»). The Quranic face draws
  // the marks where they belong, so any diacritised card switches to it.
  const marked = /[\u064B-\u0652\u0670]/.test(text);
  const isQ = quran ?? marked;
  return (
    <PaperCard style={{padding: '40px 44px 52px', minHeight: 240}} rotate={rotate}>
      {scene.data?.title ? <Kicker>{scene.data.title}</Kicker> : null}
      <div
        style={{
          fontFamily: isQ ? FONT.quran : FONT.display,
          fontWeight: isQ ? 400 : 800,
          fontSize: isQ ? fitFont(text, 74, 56) : fitFont(text, 68, 52),
          lineHeight: isQ ? 1.75 : 1.42,
          color: C.ink,
          direction: 'rtl',
          textAlign: isQ ? 'center' : 'right',
        }}
      >
        <Marked text={text} keyword={scene.data?.keyword} />
      </div>
      {scene.data?.source ? (
        <div
          style={{
            marginTop: 24,
            fontFamily: FONT.display,
            fontWeight: 600,
            fontSize: 32,
            color: C.inkSoft,
            direction: 'rtl',
            textAlign: 'left',
          }}
        >
          {scene.data.source}
        </div>
      ) : null}
      {children}
    </PaperCard>
  );
};

const CharacterSlot: React.FC<{
  scene: YScene;
  words: Word[];
  index: number;
  width?: number;
  side?: 'center' | 'left' | 'right';
  delay?: number;
  pose?: Pose;
  expression?: Expression;
}> = ({scene, words, index, width = Z.charBig, side = 'center', delay = 6, pose, expression}) => (
  <div
    style={{
      position: 'absolute',
      bottom: Z.charBottom,
      left: side === 'center' ? '50%' : side === 'left' ? SAFE.left - 20 : undefined,
      right: side === 'right' ? SAFE.left - 20 : undefined,
      transform: side === 'center' ? 'translateX(-50%)' : undefined,
    }}
  >
    <Pop delay={delay} from={0.62}>
      <Character
        expression={expression || expressionOf(scene)}
        pose={pose || poseOf(scene)}
        seed={index + 4}
        width={width}
        words={words}
      />
    </Pop>
  </div>
);

export const HookScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => (
  <AbsoluteFill>
    <div style={{position: 'absolute', left: SAFE.left, width: SAFE_W, top: Z.cardTop}}>
      <Pop>
        <Card scene={scene} rotate={-0.9} />
      </Pop>
    </div>
    <CharacterSlot scene={scene} words={words} index={index} pose="front" expression="serious" />
  </AbsoluteFill>
);

export const TalkScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => (
  <AbsoluteFill>
    <div style={{position: 'absolute', left: SAFE.left, width: SAFE_W, top: Z.cardTop}}>
      <Pop delay={2}>
        <Card scene={scene} rotate={0.7} />
      </Pop>
    </div>
    <CharacterSlot scene={scene} words={words} index={index} />
  </AbsoluteFill>
);

export const QuoteScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const quran = hasTashkeel(String(scene.data?.text || ''));
  return (
    <AbsoluteFill>
      <CharacterSlot scene={scene} words={words} index={index} width={340} side="left" pose="front" />
      <div style={{position: 'absolute', left: SAFE.left, width: SAFE_W, top: Z.cardTop + 40}}>
        <Pop>
          <Card scene={scene} quran={quran} rotate={-1.2} />
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

export const MapScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const span = Math.max(1, Math.round((scene.end - scene.start) * fps));
  const progress = Math.min(1, (frame / span) * 1.35);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: (1080 - 760) / 2, width: 760, top: Z.cardTop + 30}}>
        <Pop>
          <PaperCard style={{padding: '30px 26px 22px'}} rotate={0.8}>
            {scene.data?.title ? <Kicker>{scene.data.title}</Kicker> : null}
            {scene.data?.text ? (
              <div
                style={{
                  marginTop: 0,
                  fontFamily: FONT.display,
                  fontWeight: 800,
                  fontSize: 46,
                  color: C.ink,
                  direction: 'rtl',
                  textAlign: 'center',
                }}
              >
                <Marked text={scene.data.text} keyword={scene.data.keyword} />
              </div>
            ) : null}
            <div style={{display: 'flex', justifyContent: 'center', marginTop: 8}}>
              <DottedMap progress={progress} width={640} />
            </div>
          </PaperCard>
        </Pop>
      </div>
      <CharacterSlot scene={scene} words={words} index={index} width={300} side="left" pose="open" />
    </AbsoluteFill>
  );
};

export const CtaScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => (
  <AbsoluteFill>
    <CharacterSlot scene={scene} words={words} index={index} pose="point" expression="warm" width={Z.charSmall} />
    <div style={{position: 'absolute', left: SAFE.left, width: SAFE_W, top: Z.cardTop}}>
      <Pop delay={2}>
        <Card scene={scene} rotate={-0.6}>
          <div style={{marginTop: 26, textAlign: 'center'}}>
            <span
              style={{
                display: 'inline-block',
                background: C.gold,
                color: C.white,
                fontFamily: FONT.display,
                fontWeight: 800,
                fontSize: 44,
                padding: '16px 48px',
                borderRadius: 16,
                border: `7px solid ${C.white}`,
                boxShadow: '0 10px 0 rgba(0,0,0,0.28)',
              }}
            >
              {scene.data?.cta || 'تابع للمزيد'}
            </span>
          </div>
        </Card>
      </Pop>
    </div>
  </AbsoluteFill>
);

export const SceneBody: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  // every scene gets a slow camera move and its own atmosphere, so nothing sits still
  const bg = String(scene.data?.bg || ['warm', 'deep', 'ember'][index % 3]);
  const inner = () => {
    if (scene.type === 'hook') return <HookScene scene={scene} words={words} index={index} />;
    if (scene.type === 'quote') return <QuoteScene scene={scene} words={words} index={index} />;
    if (scene.type === 'map') return <MapScene scene={scene} words={words} index={index} />;
    if (scene.type === 'cta') return <CtaScene scene={scene} words={words} index={index} />;
    if (scene.type === 'closeup') return <CloseupScene scene={scene} words={words} index={index} />;
    if (scene.type === 'split') return <SplitScene scene={scene} words={words} index={index} />;
    if (scene.type === 'word') return <WordScene scene={scene} words={words} index={index} />;
    if (scene.type === 'list') return <ListScene scene={scene} words={words} index={index} />;
    if (scene.type === 'verse') return <VerseScene scene={scene} words={words} index={index} />;
    return <TalkScene scene={scene} words={words} index={index} />;
  };
  return (
    <Camera index={index}>
      <Tint kind={bg} />
      {inner()}
    </Camera>
  );
};
