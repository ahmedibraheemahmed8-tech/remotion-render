import React from 'react';
import {AbsoluteFill} from 'remotion';
import {C, FONT, HEIGHT, WIDTH} from './design/tokens';
import {Character, Expression, Pose} from './components/Character';
import {useFonts} from './components/useFonts';
import {FONT_FACES} from './styles/fontFaces';

const EXPS: Expression[] = ['neutral', 'warm', 'serious', 'surprised'];
const POSES: Pose[] = ['front', 'point', 'open'];

/** Visual check sheet: every expression and pose the rig can draw. */
export const CharacterSheet: React.FC = () => {
  useFonts();
  return (
    <AbsoluteFill style={{backgroundColor: C.charcoal, padding: 24, display: 'flex', flexDirection: 'column'}}>
      <style dangerouslySetInnerHTML={{__html: FONT_FACES}} />
      {POSES.map((pose, pi) => (
        <div key={pose} style={{display: 'flex', flexDirection: 'row', gap: 8, flex: 1}}>
          {EXPS.map((exp, ei) => (
            <div key={exp} style={{width: WIDTH / 4 - 12}}>
              <Character expression={exp} pose={pose} seed={ei + pi * 4} width={WIDTH / 4 - 24} />
              <div
                style={{
                  fontFamily: FONT.body,
                  fontSize: 22,
                  color: C.paper,
                  textAlign: 'center',
                  direction: 'ltr',
                }}
              >
                {pose}/{exp}
              </div>
            </div>
          ))}
        </div>
      ))}
    </AbsoluteFill>
  );
};
