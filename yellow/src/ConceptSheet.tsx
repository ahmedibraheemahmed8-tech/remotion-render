import React from 'react';
import {Composition} from 'remotion';
import {BY_ID, CONCEPTS, pickIcon} from './library';
import {C} from './design/tokens';
import {Illustration} from './components/Illustration';

const W = 1600;
const COLS = 8;
const ROWS = 6;
const CELL = W / COLS;

const Cell: React.FC<{label: string; id: string}> = ({label, id}) => {
  const icon = BY_ID[id];
  const vb = icon?.vb ?? '0 0 512 512';
  const [, , vbW] = vb.split(/[\s,]+/).map(Number);
  const strokeW = vbW > 100 ? 16 : 2;
  return (
    <div style={{width: CELL, height: CELL, display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center', border: '1px solid #1d3b37'}}>
      <svg width={CELL * 0.72} height={CELL * 0.72} viewBox={vb} fill="none">
        <defs>
          <linearGradient id={`g-${id}`} gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FCD34D" />
            <stop offset="55%" stopColor={C.amber} />
            <stop offset="100%" stopColor={C.active} />
          </linearGradient>
        </defs>
        <g stroke={`url(#g-${id})`} strokeWidth={strokeW} strokeLinecap="round" strokeLinejoin="round"
          dangerouslySetInnerHTML={{__html: icon?.body ?? ''}} />
      </svg>
      <div style={{fontFamily: 'Cairo, sans-serif', fontSize: 26, color: '#FDF8EE', marginTop: 4}}>{label}</div>
      <div style={{fontFamily: 'monospace', fontSize: 16, color: '#7f9a95'}}>{id}</div>
    </div>
  );
};

export const ConceptSheet: React.FC<{start: number; count: number; labels?: string[]}> = ({start, count, labels}) => {
  const items = (labels ?? CONCEPTS).slice(start, start + count).map((label) => ({label, id: pickIcon(label) ?? ''}));
  return (
    <div style={{width: W, height: CELL * ROWS, backgroundColor: '#082421', display: 'flex', flexWrap: 'wrap'}}>
      {items.map((it, i) => <Cell key={i} {...it} />)}
    </div>
  );
};

export const SheetRoot: React.FC = () => (
  <Composition id="ConceptSheet" component={ConceptSheet as any} durationInFrames={1} fps={30}
    width={W} height={CELL * ROWS} defaultProps={{start: 0, count: 48}} />
);

const SHAPE_LIST = ['fear', 'hypocrisy', 'hereafter', 'trial', 'elephant', 'drytree', 'memorial'];
export const ShapeSheet: React.FC = () => (
  <div style={{width: 1600, height: 560, backgroundColor: '#082421', display: 'flex'}}>
    {SHAPE_LIST.map((n) => (
      <div key={n} style={{width: 228, display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 40}}>
        <Illustration name={n} size={200} delay={0} />
        <div style={{fontFamily: 'monospace', fontSize: 18, color: '#7f9a95'}}>{n}</div>
      </div>
    ))}
  </div>
);
export const ShapeRoot: React.FC = () => (
  <Composition id="ShapeSheet" component={ShapeSheet} durationInFrames={60} fps={30} width={1600} height={560} />
);
