import React from 'react';
import {fitSize} from './size';
import {AbsoluteFill} from 'remotion';
import {Headline} from '../components/Headline';
import {Ornament} from '../components/Ornament';
import {ArtActiveContext, Illustration} from '../components/Illustration';
import {PAD} from '../design/tokens';
import {Scene} from './scenes';
import {
  SceneBullets,
  SceneCTA,
  SceneChecklist,
  SceneComparison,
  SceneCounter,
  SceneGrading,
  SceneIsnad,
  SceneNetwork,
  SceneQuote,
  SceneTimeline,
} from '../scenes/Primitives';

const SceneHookTitle: React.FC<{data: any}> = ({data}) => (
  <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: PAD, paddingBottom: 320}}>
    <div style={{marginBottom: 46, opacity: 0.75}}>
      <Ornament size={140} />
    </div>
    <Headline text={data.text || ''} highlight={data.highlight} size={fitSize(data.size, 84)} at={0} />
    {data.sub ? (
      <div
        style={{
          marginTop: 40,
          fontFamily: "'IBM Plex Sans Arabic', sans-serif",
          fontWeight: 600,
          fontSize: 40,
          color: 'rgba(234,243,240,0.8)',
          direction: 'rtl',
          textAlign: 'center',
        }}
      >
        {data.sub}
      </div>
    ) : null}
  </AbsoluteFill>
);

export const SceneRenderer: React.FC<{scene: Scene}> = ({scene}) => {
  const base = {data: scene.data, start: scene.start, end: scene.end};
  const art = scene.data && scene.data.illustration ? String(scene.data.illustration) : '';
  return (
    <ArtActiveContext.Provider value={!!art}>
      {renderScene(scene.type, scene, base)}
      {art ? (
        <AbsoluteFill style={{alignItems: 'center', paddingTop: 150}}>
          <Illustration name={art} size={380} delay={5} />
        </AbsoluteFill>
      ) : null}
    </ArtActiveContext.Provider>
  );
};

const renderScene = (type: string, scene: Scene, base: any) => {
  switch (type) {
    case 'hook':
      return <SceneHookTitle data={scene.data} />;
    case 'quote':
      return <SceneQuote {...base} />;
    case 'bullets':
      return <SceneBullets {...base} />;
    case 'isnad':
      return <SceneIsnad {...base} />;
    case 'grading':
      return <SceneGrading {...base} />;
    case 'timeline':
      return <SceneTimeline {...base} />;
    case 'counter':
      return <SceneCounter {...base} />;
    case 'comparison':
      return <SceneComparison {...base} />;
    case 'checklist':
      return <SceneChecklist {...base} />;
    case 'network':
      return <SceneNetwork {...base} />;
    case 'cta':
      return <SceneCTA {...base} />;
    default:
      return null;
  }
};
