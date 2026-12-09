import React from 'react';
import {AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {C} from './design/tokens';
import {Background} from './components/Background';
import {Caption} from './components/Caption';
import {useFonts} from './components/useFonts';
import {FONT_FACES} from './styles/fontFaces';
import {VideoProps, s2f} from './engine/timeline';
import {SceneRenderer} from './engine/SceneRenderer';

export const MainVideo: React.FC<VideoProps> = ({audio, words, scenes, cueCaptions}) => {
  useFonts();
  return (
    <AbsoluteFill style={{backgroundColor: C.bgEdge}}>
      <style dangerouslySetInnerHTML={{__html: FONT_FACES}} />
      {audio ? <Audio src={staticFile(audio)} /> : null}
      <Background />
      {scenes.map((s, i) => {
        const from = s2f(s.start);
        const dur = Math.max(2, s2f(s.end - s.start));
        return (
          <Sequence key={`${s.type}-${i}`} from={from} durationInFrames={dur} name={s.type}>
            <SceneRenderer scene={s} />
          </Sequence>
        );
      })}
      <Caption words={words} scenes={scenes} cueCaptions={!!cueCaptions} />
    </AbsoluteFill>
  );
};
