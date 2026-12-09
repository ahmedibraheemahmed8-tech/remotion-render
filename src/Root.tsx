import React from 'react';
import {Composition, CalculateMetadataFunction} from 'remotion';
import {MainVideo} from './MainVideo';
import {FPS, HEIGHT, WIDTH} from './design/tokens';
import {VideoProps, Word} from './engine/timeline';
import {normalizeSceneList} from './engine/scenes';
import demo from './demo.json';
import {SheetRoot, ShapeRoot} from './ConceptSheet';
import {ThumbRoot} from './Thumbnail';
import {LibRoot} from './LibrarySheet';
import {SceneDebugRoot} from './SceneDebug';

export type RawProps = {
  audio: string;
  duration: number;
  words: Word[];
  plan?: any;
  scenes?: any;
  meta?: Record<string, unknown>;
};

const calculateMetadata: CalculateMetadataFunction<RawProps> = ({props}) => {
  const meta = (props.meta || {}) as any;
  const candidates = [props.duration, meta.audioDuration, meta.sourceDuration].filter(
    (n) => typeof n === 'number' && n > 0,
  ) as number[];
  // never let a short transcript or a plan cap the render below the real audio length
  const duration = candidates.length ? Math.max(...candidates) : 30;
  const words = Array.isArray(props.words) ? props.words : [];
  const scenes = normalizeSceneList(props.scenes, words, duration);
  const cueCaptions = Array.isArray(props.scenes) && props.scenes.length > 0 && props.scenes.every((x: any) => x && x.locked === true);
  const out: VideoProps = {audio: props.audio ?? '', duration, words, scenes, cueCaptions, meta: props.meta};
  // ceil, not round: build.mjs renders ceil(duration*FPS) frames, so rounding down here
  // left the last chunk asking for a frame that does not exist and killed the render.
  return {durationInFrames: Math.max(60, Math.ceil(duration * FPS)), props: out as any};
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <SheetRoot />
    <ShapeRoot />
    <ThumbRoot />
      <LibRoot />
      <SceneDebugRoot />
    <Composition
      id="MainVideo"
      component={MainVideo as any}
      durationInFrames={Math.round(30 * FPS)}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={demo as any}
      calculateMetadata={calculateMetadata as any}
    />
    </>
  );
};
