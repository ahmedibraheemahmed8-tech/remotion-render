import React from 'react';
import {Composition} from 'remotion';
import {ICONS, HUMAN_BLOCK} from './library';
import {C} from './design/tokens';

/** Dev-only contact sheet of the whole library, used to audit "no human figure" by eye.
 *  Blocked icons are drawn in red so the list can be checked against the pictures. */
const W = 1600;
const COLS = 8;
const ROWS = 8;
const CELL = W / COLS;

export const LibSheet: React.FC<{start: number; count: number}> = ({start, count}) => {
  const items = ICONS.slice(start, start + count);
  return (
    <div style={{width: W, height: CELL * ROWS, backgroundColor: '#082421', display: 'flex', flexWrap: 'wrap'}}>
      {items.map((icon) => {
        const [, , vbW] = icon.vb.split(/[\s,]+/).map(Number);
        const strokeW = vbW > 100 ? 16 : 2;
        const blocked = HUMAN_BLOCK.has(icon.id);
        return (
          <div
            key={icon.id}
            style={{
              width: CELL,
              height: CELL,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid #1d3b37',
              backgroundColor: blocked ? '#2a0f0f' : 'transparent',
            }}
          >
            <svg width={CELL * 0.7} height={CELL * 0.7} viewBox={icon.vb} fill="none">
              <g
                stroke={blocked ? '#ef4444' : C.amber}
                strokeWidth={strokeW}
                strokeLinecap="round"
                strokeLinejoin="round"
                dangerouslySetInnerHTML={{__html: icon.body}}
              />
            </svg>
            <div style={{fontFamily: 'monospace', fontSize: 13, color: '#7f9a95'}}>{icon.id}</div>
          </div>
        );
      })}
    </div>
  );
};

export const LibRoot: React.FC = () => (
  <Composition
    id="LibSheet"
    component={LibSheet as any}
    durationInFrames={1}
    fps={30}
    width={W}
    height={CELL * ROWS}
    defaultProps={{start: 0, count: 64}}
  />
);
