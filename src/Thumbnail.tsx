import React from 'react';
import {AbsoluteFill, Composition} from 'remotion';
import {Background} from './components/Background';
import {Illustration} from './components/Illustration';
import {C, FONT, HEIGHT, WIDTH} from './design/tokens';

const AYAH = 'وَلَا يُنَبِّئُكَ مِثْلُ خَبِيرٍ';

export const Thumbnail: React.FC = () => (
  <AbsoluteFill style={{backgroundColor: C.bgEdge}}>
    <Background />
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: 80}}>
      <Illustration name="mushaf" size={520} delay={0} />
      <div
        style={{
          marginTop: 40,
          fontFamily: "'Amiri Quran', 'Cairo', serif",
          fontWeight: 400,
          fontSize: 96,
          lineHeight: 2,
          color: C.pill,
          textAlign: 'center',
          textShadow: '0 8px 40px rgba(0,0,0,0.55)',
        }}
      >
        {AYAH}
      </div>
      <div style={{marginTop: 18, fontFamily: FONT.body, fontSize: 40, color: C.amber}}>سورة فاطر: ١٤</div>
      <div
        style={{
          marginTop: 56,
          padding: '22px 44px',
          borderRadius: 999,
          background: C.pill,
          fontFamily: FONT.display,
          fontWeight: 700,
          fontSize: 42,
          color: C.ink,
        }}
      >
        الدنيا ما تساوي جناح بعوضة
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

export const ThumbRoot: React.FC = () => (
  <Composition id="Thumbnail" component={Thumbnail} durationInFrames={60} fps={30} width={WIDTH} height={HEIGHT} />
);
