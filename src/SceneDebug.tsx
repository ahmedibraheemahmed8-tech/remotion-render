import React from 'react';
import {Composition} from 'remotion';
import {normalizeSceneList} from './engine/scenes';

/** Dev-only: shows what normalizeSceneList does to a plan (scene types + chosen drawings),
 *  so duplicate drawings can be checked without rendering the whole video. */
const SAMPLE = {
  scenes: [
    {type: 'hook', start: 0, end: 4, data: {text: 'شايف الدنيا دي اللي انت مهما جرت ما هتحصل منها شيء'}},
    {type: 'bullets', start: 4, end: 10, data: {icon: 'مسجد', title: 'القصة', items: ['تروح الطبيب.. تلاقي ورم خبيث كبير', 'مفيش وجع']}},
    {type: 'quote', start: 10, end: 18, data: {text: 'وَلَا يُنَبِّئُكَ مِثْلُ خَبِيرٍ', source: 'سورة فاطر: ١٤'}},
    {type: 'quote', start: 18, end: 26, data: {text: 'الخبير بها بيقولك: دي ولا حاجة.. لا تعدل جناح بعوضة'}},
    {type: 'cta', start: 26, end: 30, data: {icon: 'مسجد', title: 'تذكر', cta: 'لا تغتر بها'}},
    {type: 'grading', start: 30, end: 34, data: {icon: 'مسجد', grade: 'آية قرآنية'}},
    {type: 'quote', start: 34, end: 38, data: {text: 'وَلَا يُنَبِّئُكَ مِثْلُ خَبِيرٍ'}},
    {type: 'quote', start: 38, end: 42, data: {text: 'وَلَا يُنَبِّئُكَ مِثْلُ خَبِيرٍ'}},
  ],
};

export const SceneDebug: React.FC<{scenes?: any[]; duration?: number}> = ({scenes, duration}) => {
  const list = normalizeSceneList(scenes ?? SAMPLE.scenes, [], duration ?? 42);
  const ids = list.map((s: any) => String(s.data?.illustration || '-'));
  const unique = new Set(ids).size;
  return (
    <div style={{width: 1080, height: 1350, backgroundColor: '#082421', padding: 40, fontFamily: 'monospace'}}>
      <div style={{color: '#FCD34D', fontSize: 40, marginBottom: 20}}>
        scenes {list.length} / unique drawings {unique}
      </div>
      {list.map((s: any, i: number) => (
        <div key={i} style={{color: '#FDF8EE', fontSize: 34, marginBottom: 14}}>
          {i} {s.type} [{s.start.toFixed(1)}-{s.end.toFixed(1)}] {String(s.data?.illustration || '-')}
        </div>
      ))}
    </div>
  );
};

export const SceneDebugRoot: React.FC = () => (
  <Composition
    id="SceneDebug"
    component={SceneDebug as any}
    durationInFrames={1}
    fps={30}
    width={1080}
    height={1350}
  />
);
