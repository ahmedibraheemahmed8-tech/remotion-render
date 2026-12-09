import React from 'react';
import {AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame} from 'remotion';
import {C} from './design/tokens';
import {PaperBackground} from './components/PaperBackground';
import {PaperCaption} from './components/PaperCaption';
import {useFonts} from './components/useFonts';
import {FONT_FACES} from './styles/fontFaces';
import {Word, s2f} from './engine/timeline';
import {YScene} from './engine/yellow';
import {SceneBody} from './scenes/YellowScenes';

export type YellowProps = {
  audio: string;
  duration: number;
  words: Word[];
  scenes: YScene[];
  meta?: Record<string, unknown>;
};

/** Camera over the paper: a slow Ken Burns push with a small drift. */
const SceneFrame: React.FC<{index: number; durationInFrames: number; children: React.ReactNode}> = ({
  index,
  durationInFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const p = durationInFrames <= 1 ? 0 : Math.min(1, frame / (durationInFrames - 1));
  const zoom = 1.015 + 0.055 * p;
  const dx = (index % 2 === 0 ? -1 : 1) * (6 + 12 * p);
  const dy = -4 - 14 * p;
  // a hard cut: the scene is fully drawn on its first frame and gone on the cut. No fade in,
  // no fade out, no empty frame between scenes (the old character can never linger).
  return (
    <AbsoluteFill style={{transform: `scale(${zoom}) translate(${dx}px, ${dy}px)`}}>{children}</AbsoluteFill>
  );
};

export const MainVideo: React.FC<YellowProps> = ({audio, words, scenes, cueCaptions}: any) => {
  useFonts();
  const keywords = (scenes || []).map((s) => String(s.data?.keyword || '')).filter(Boolean);
  return (
    <AbsoluteFill style={{backgroundColor: C.charcoalDeep}}>
      <style dangerouslySetInnerHTML={{__html: FONT_FACES}} />
      {audio ? <Audio src={staticFile(audio)} /> : null}
      <PaperBackground />
      {(scenes || []).map((s, i) => {
        const from = s2f(s.start);
        const dur = Math.max(6, s2f(s.end - s.start));
        return (
          <Sequence key={`${s.type}-${i}`} from={from} durationInFrames={dur} name={s.type}>
            <SceneFrame index={i} durationInFrames={dur}>
              <SceneBody scene={s} words={words} index={i} />
            </SceneFrame>
          </Sequence>
        );
      })}
      <PaperCaption words={words} keywords={keywords} scenes={scenes} cueCaptions={!!cueCaptions} />
    </AbsoluteFill>
  );
};
