import React from 'react';
import {CalculateMetadataFunction, Composition} from 'remotion';
import {MainVideo, YellowProps} from './MainVideo';
import {CharacterSheet} from './CharacterSheet';
import {FPS, HEIGHT, WIDTH} from './design/tokens';
import {Word} from './engine/timeline';
import {normalizeYellowScenes} from './engine/yellow';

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
  const duration = candidates.length ? Math.max(...candidates) : 30;
  const words = Array.isArray(props.words) ? props.words : [];
  const scenes = normalizeYellowScenes(props.scenes, words, duration);
  const cueCaptions = Array.isArray(props.scenes) && props.scenes.length > 0 && props.scenes.every((x: any) => x && x.locked === true);
  const out: YellowProps = {audio: props.audio ?? '', duration, words, scenes, cueCaptions, meta: props.meta} as any;
  // ceil, not round: the picture must cover the whole audio track (rounding down dropped
  // the last AAC frame and broke the audio fingerprint). Must match build.mjs.
  return {durationInFrames: Math.max(30, Math.ceil(duration * FPS)), props: out as any};
};

const DEMO: RawProps = {
  audio: '',
  duration: 12,
  words: [
    {w: 'الدنيا', s: 0.4, e: 0.9},
    {w: 'ما', s: 0.95, e: 1.1},
    {w: 'تساوي', s: 1.15, e: 1.7},
    {w: 'عند', s: 1.75, e: 2.0},
    {w: 'الله', s: 2.05, e: 2.5},
    {w: 'جناح', s: 2.6, e: 3.0},
    {w: 'بعوضة', s: 3.05, e: 3.6},
  ],
  scenes: [
    {type: 'hook', start: 0, end: 3, data: {text: 'الدنيا ما تساوي جناح بعوضة', keyword: 'بعوضة', kicker: 'حديث شريف'}},
    {type: 'quote', start: 3, end: 8, data: {text: 'لو كانت الدنيا تعدل عند الله جناح بعوضة', source: 'رواه الترمذي', keyword: 'بعوضة'}},
    {type: 'cta', start: 8, end: 12, data: {text: 'تابع للمزيد من الأحاديث', cta: 'تابع', keyword: 'الأحاديث'}},
  ],
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="MainVideo"
      component={MainVideo as any}
      durationInFrames={Math.round(12 * FPS)}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
      defaultProps={DEMO as any}
      calculateMetadata={calculateMetadata as any}
    />
    <Composition
      id="CharacterSheet"
      component={CharacterSheet}
      durationInFrames={30}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
  </>
);
