import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, SAFE, SAFE_W} from '../design/tokens';
import {easeOutBack} from '../design/easing';
import {PaperCard} from '../components/PaperCard';
import {Character, Expression, Pose} from '../components/Character';
import {Word} from '../engine/timeline';
import {YScene} from '../engine/yellow';

/** The second set of compositions: the same clip needs more than one layout, or every
 *  scene looks like the one before it. Each of these changes the frame itself, not the
 *  colour: where the character stands, whether there is a card at all, how the words
 *  arrive. */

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
        opacity: Math.max(0, Math.min(1, (frame - delay) / 8)),
        transform: `scale(${from + (1 - from) * p})`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** A slow push or pull on the whole scene, alternating direction scene by scene, so the
 *  frame is never completely still. */
export const Camera: React.FC<{children: React.ReactNode; index?: number; amount?: number}> = ({
  children,
  index = 0,
  amount = 0.06,
}) => {
  const frame = useCurrentFrame();
  const {durationInFrames} = useVideoConfig();
  const p = durationInFrames <= 1 ? 0 : Math.min(1, frame / (durationInFrames - 1));
  const dir = index % 2 === 0 ? 1 : -1;
  const scale = 1 + amount * (dir > 0 ? p : 1 - p);
  return (
    <AbsoluteFill
      style={{
        transform: `scale(${scale}) translate(${(p - 0.5) * dir * 22}px, ${(p - 0.5) * -14}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const hasTashkeel = (s: string) => {
  const marks = (s.match(/[\u064B-\u0652\u0670]/g) || []).length;
  const letters = (s.match(/[\u0621-\u064A]/g) || []).length;
  return marks >= 6 && marks / Math.max(1, letters) > 0.2;
};

const expressionOf = (scene: YScene): Expression => {
  const e = scene.data?.expression;
  return e === 'warm' || e === 'serious' || e === 'surprised' ? e : 'neutral';
};
const poseOf = (scene: YScene): Pose => {
  const p = scene.data?.pose;
  return p === 'point' || p === 'open' ? p : 'front';
};

const Marked: React.FC<{text?: string; keyword?: string}> = ({text, keyword}) => {
  const body = String(text || '');
  const key = String(keyword || '').trim();
  if (!key || !body.includes(key)) return <>{body}</>;
  const at = body.indexOf(key);
  return (
    <>
      {body.slice(0, at)}
      <span style={{color: C.gold}}>{key}</span>
      {body.slice(at + key.length)}
    </>
  );
};

/** Split a sentence into at most three chips at word boundaries, so the words arrive one
 *  after the other instead of landing as one block. */
const chipsOf = (text: string, max = 3): string[] => {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length < 5) return [words.join(' ')];
  const n = Math.min(max, Math.max(2, Math.round(words.length / 4)));
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.floor((words.length * i) / n);
    const b = Math.floor((words.length * (i + 1)) / n);
    out.push(words.slice(a, b).join(' '));
  }
  return out.filter(Boolean);
};

const chipStyle: React.CSSProperties = {
  background: `linear-gradient(158deg, ${C.paperLight} 0%, ${C.paper} 55%, ${C.paperDark} 100%)`,
  border: `9px solid ${C.white}`,
  borderRadius: 18,
  boxShadow: '0 14px 0 rgba(0,0,0,0.3), 0 20px 40px rgba(0,0,0,0.45)',
  padding: '16px 26px',
  fontFamily: FONT.display,
  fontWeight: 800,
  fontSize: 54,
  lineHeight: 1.35,
  color: C.ink,
  direction: 'rtl',
  textAlign: 'right',
};

/** 1. Close-up: the character fills the lower half, the sentence arrives as chips. */
export const CloseupScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const chips = chipsOf(String(scene.data?.text || ''));
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: SAFE_W,
          top: SAFE.top + 10,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 16,
          zIndex: 20,
        }}
      >
        {chips.map((c, i) => (
          <Pop key={i} delay={4 + i * 14} from={0.78}>
            <div style={chipStyle}>
              <Marked text={c} keyword={scene.data?.keyword} />
            </div>
          </Pop>
        ))}
      </div>
      <div style={{position: 'absolute', bottom: SAFE.bottom + 40, left: '50%', transform: 'translateX(-50%)', zIndex: 5}}>
        <Pop delay={2} from={0.9}>
          <Character
            expression={expressionOf(scene)}
            pose={poseOf(scene)}
            seed={index + 4}
            // more chips need a smaller head, or the third one lands on his face
            width={chips.length >= 3 ? 540 : chips.length === 2 ? 600 : 660}
            words={words}
          />
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

/** 2. Split frame: two cards side by side, the character small in the corner. */
export const SplitScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const items = Array.isArray(scene.data?.items) ? scene.data.items : [];
  const left = String(scene.data?.left || items[0] || '');
  const right = String(scene.data?.right || items[1] || '');
  const card = (text: string, delay: number, rotate: number) => (
    <Pop delay={delay} from={0.84}>
      <PaperCard style={{padding: '38px 30px', minHeight: 400, width: '100%'}} rotate={rotate}>
        <div
          style={{
            fontFamily: FONT.display,
            fontWeight: 800,
            fontSize: 58,
            lineHeight: 1.5,
            color: C.ink,
            direction: 'rtl',
            textAlign: 'center',
          }}
        >
          <Marked text={text} keyword={scene.data?.keyword} />
        </div>
      </PaperCard>
    </Pop>
  );
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: SAFE_W,
          top: SAFE.top + 150,
          display: 'flex',
          gap: 22,
          alignItems: 'flex-start',
        }}
      >
        <div style={{flex: 1}}>{card(left, 2, 1.1)}</div>
        <div style={{flex: 1}}>{card(right, 12, -1.1)}</div>
      </div>
      <div style={{position: 'absolute', bottom: SAFE.bottom + 120, right: SAFE.left, width: 300}}>
        <Pop delay={18} from={0.8}>
          <Character expression={expressionOf(scene)} pose="point" seed={index + 4} width={380} words={words} />
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

/** 3. One word, full frame, no character: the beat that lands hardest. */
export const WordScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene}) => {
  const raw = String(scene.data?.word || scene.data?.keyword || scene.data?.text || '').trim();
  const word = raw.split(/\s+/).slice(0, 3).join(' ');
  const size = word.length > 16 ? 108 : word.length > 10 ? 140 : 176;
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: SAFE.left, width: SAFE_W, top: '24%'}}>
        <Pop from={0.6}>
          <PaperCard style={{padding: '70px 40px', minHeight: 520}} rotate={-0.5}>
            <div
              style={{
                fontFamily: FONT.display,
                fontWeight: 800,
                fontSize: size,
                lineHeight: 1.25,
                color: C.ink,
                direction: 'rtl',
                textAlign: 'center',
              }}
            >
              {word}
            </div>
            <div style={{marginTop: 34, height: 8, background: C.gold, width: '46%', marginLeft: 'auto', marginRight: 'auto', borderRadius: 6}} />
          </PaperCard>
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

/** 4. Icon list: the points arrive one by one, the character stays at the edge. */
export const ListScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const items = (Array.isArray(scene.data?.items) ? scene.data.items : String(scene.data?.text || '').split('،'))
    .map((x: any) => String(x || '').trim())
    .filter(Boolean)
    .slice(0, 3);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          width: SAFE_W * 0.82,
          top: SAFE.top + 90,
          display: 'flex',
          flexDirection: 'column',
          gap: 26,
        }}
      >
        {items.map((t: string, i: number) => (
          <Pop key={i} delay={4 + i * 16} from={0.82}>
            <div style={{display: 'flex', alignItems: 'center', gap: 18, direction: 'rtl'}}>
              <div
                style={{
                  width: 74,
                  height: 74,
                  borderRadius: '50%',
                  background: C.gold,
                  color: C.white,
                  fontFamily: FONT.display,
                  fontWeight: 800,
                  fontSize: 40,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: `6px solid ${C.white}`,
                  boxShadow: '0 8px 0 rgba(0,0,0,0.28)',
                  flex: '0 0 auto',
                }}
              >
                {i + 1}
              </div>
              <div style={{...chipStyle, fontSize: 46, flex: 1}}>{t}</div>
            </div>
          </Pop>
        ))}
      </div>
      <div style={{position: 'absolute', bottom: SAFE.bottom + 110, right: SAFE.left + 16, width: 310}}>
        <Pop delay={10} from={0.85}>
          <Character expression={expressionOf(scene)} pose="open" seed={index + 4} width={310} words={words} />
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

/** 5. Verse on the whole frame: an ornament frame instead of a card, the character small. */
export const VerseScene: React.FC<{scene: YScene; words: Word[]; index: number}> = ({scene, words, index}) => {
  const text = String(scene.data?.text || '');
  const quran = hasTashkeel(text);
  const frame = useCurrentFrame();
  const grow = Math.min(1, frame / 22);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: 'absolute',
          left: 54,
          right: 54,
          top: SAFE.top + 80,
          bottom: SAFE.bottom + 470,
          border: `10px solid ${C.gold}`,
          borderRadius: 26,
          boxShadow: `0 0 0 16px ${C.paperDark} inset, 0 0 60px rgba(0,0,0,0.5)`,
          background: `linear-gradient(150deg, ${C.paperLight} 0%, ${C.paper} 58%, ${C.paperDark} 100%)`,
          transform: `scale(${0.96 + 0.04 * grow})`,
          opacity: 0.4 + 0.6 * grow,
        }}
      >
        <div
          style={{
            position: 'absolute',
            inset: 26,
            border: `4px solid ${C.paperEdge}`,
            borderRadius: 16,
          }}
        />
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '90px 66px 90px',
          }}
        >
          <div
            style={{
              fontFamily: quran ? FONT.quran : FONT.display,
              fontWeight: quran ? 400 : 800,
              // a long quotation needs a smaller face than a four-word one
              fontSize:
                (text.length > 90 ? 58 : text.length > 60 ? 74 : text.length > 34 ? 96 : quran ? 118 : 104) *
                (quran ? 1 : 1),
              lineHeight: quran ? 1.85 : 1.45,
              color: C.ink,
              direction: 'rtl',
              textAlign: 'center',
            }}
          >
            <Marked text={text} keyword={scene.data?.keyword} />
          </div>
        </div>
      </div>
      <div style={{position: 'absolute', bottom: SAFE.bottom + 150, left: SAFE.left, width: 260}}>
        <Pop delay={14} from={0.8}>
          <Character expression="serious" pose="front" seed={index + 4} width={250} words={words} />
        </Pop>
      </div>
    </AbsoluteFill>
  );
};

/** A per-scene atmosphere: the same clip should not feel lit the same way for a minute. */
export const Tint: React.FC<{kind?: string}> = ({kind = 'warm'}) => {
  const map: Record<string, string> = {
    warm: 'radial-gradient(circle at 50% 28%, rgba(201,150,43,0.18) 0%, rgba(0,0,0,0) 62%)',
    deep: 'linear-gradient(180deg, rgba(8,6,4,0.6) 0%, rgba(0,0,0,0) 42%, rgba(8,6,4,0.66) 100%)',
    ember: 'radial-gradient(circle at 78% 20%, rgba(180,70,47,0.24) 0%, rgba(0,0,0,0) 58%)',
  };
  return <AbsoluteFill style={{background: map[kind] || map.warm, pointerEvents: 'none'}} />;
};
