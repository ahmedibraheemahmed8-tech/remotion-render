import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {interpolate} from 'remotion';
import {C} from './design/tokens';
import {Background} from './components/Background';
import {Caption} from './components/Caption';
import {useFonts} from './components/useFonts';
import {FONT_FACES} from './styles/fontFaces';
import {VideoProps, s2f} from './engine/timeline';
import {SceneRenderer} from './engine/SceneRenderer';

const FADE = 16;

const SceneFade: React.FC<{durationInFrames: number; children: React.ReactNode}> = ({
  durationInFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(
    frame,
    [0, FADE, Math.max(FADE + 1, durationInFrames - FADE), durationInFrames],
    [0, 1, 1, 0],
    {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'},
  );
  return <AbsoluteFill style={{opacity}}>{children}</AbsoluteFill>;
};

export const MainVideo: React.FC<VideoProps> = ({audio, words, scenes}) => {
  useFonts();
  return (
    <AbsoluteFill style={{backgroundColor: C.bgEdge}}>
      <style dangerouslySetInnerHTML={{__html: FONT_FACES}} />
      {audio ? <Audio src={staticFile(audio)} /> : null}
      <Background />
      {scenes.map((s, i) => {
        const from = s2f(s.start);
        const dur = Math.max(FADE * 2 + 2, s2f(s.end - s.start));
        return (
          <Sequence key={`${s.type}-${i}`} from={from} durationInFrames={dur} name={s.type}>
            <SceneFade durationInFrames={dur}>
              <SceneRenderer scene={s} />
            </SceneFade>
          </Sequence>
        );
      })}
      <Caption words={words} />
    </AbsoluteFill>
  );
};
