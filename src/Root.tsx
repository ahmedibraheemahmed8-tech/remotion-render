import React from 'react';
import {Composition, CalculateMetadataFunction} from 'remotion';
import {MainVideo} from './MainVideo';
import {FPS, HEIGHT, WIDTH} from './design/tokens';
import {VideoProps, Word} from './engine/timeline';
import {normalizeSceneList} from './engine/scenes';
import demo from './demo.json';
import {SheetRoot, ShapeRoot} from './ConceptSheet';

export type RawProps = {
  audio: string;
  duration: number;
  words: Word[];
  plan?: any;
  scenes?: any;
  meta?: Record<string, unknown>;
};

const calculateMetadata: CalculateMetadataFunction<RawProps> = ({props}) => {
  const duration = typeof props.duration === 'number' && props.duration > 0 ? props.duration : 30;
  const words = Array.isArray(props.words) ? props.words : [];
  const scenes = normalizeSceneList(props.scenes, words, duration);
  const out: VideoProps = {audio: props.audio ?? '', duration, words, scenes, meta: props.meta};
  return {durationInFrames: Math.max(60, Math.round(duration * FPS)), props: out as any};
};

export const RemotionRoot: React.FC = () => {
  return (
    <>
    <SheetRoot />
    <ShapeRoot />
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
