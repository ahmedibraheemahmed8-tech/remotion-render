import React, {useMemo} from 'react';
import {spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT, SAFE, SAFE_W} from '../design/tokens';
import {captionGroups, Word} from '../engine/timeline';

const strip = (s: string) =>
  String(s || '')
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0600-\u06FF\s]/g, '')
    .trim();

export const PaperCaption: React.FC<{words: Word[]; keywords?: string[]; scenes?: any[]; cueCaptions?: boolean}> = ({words, keywords = [], scenes = [], cueCaptions = false}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const groups = useMemo(() => {
    if (cueCaptions && scenes.length) {
      // SRT mode: one caption per cue, over exactly the scene's own interval
      return scenes.map((sc: any) => {
        const txt = String((sc.data && (sc.data.cue || sc.data.text)) || '').trim();
        const ws = txt.split(/\s+/).filter(Boolean);
        const tot = ws.reduce((n: number, w: string) => n + Math.max(1, w.length), 0) || 1;
        let c = sc.start;
        const span = sc.end - sc.start;
        return {
          start: sc.start,
          end: sc.end,
          words: ws.map((w: string) => {
            const e = c + (span * Math.max(1, w.length)) / tot;
            const o = {w, s: c, e};
            c = e;
            return o;
          }),
        };
      });
    }
    return captionGroups(words, 4);
  }, [words, cueCaptions, scenes]);
  const keys = useMemo(() => new Set(keywords.map(strip).filter(Boolean)), [keywords.join('|')]);

  if (!groups.length) return null;

  let gi = cueCaptions
    ? groups.findIndex((g) => frame >= Math.round(g.start * fps) && frame < Math.round(g.end * fps))
    : groups.findIndex((g) => t >= g.start - 0.08 && t <= g.end + 0.4);
  if (gi < 0 && !cueCaptions) {
    for (let i = groups.length - 1; i >= 0; i--) {
      if (t > groups[i].end) {
        if (t - groups[i].end < 0.4) gi = i;
        break;
      }
    }
  }
  if (gi < 0) return null;

  const g = groups[gi];
  const HK = /[\u064B-\u0652]/g;
  const hasHk = (x: string) => (String(x).match(HK) || []).length >= 1;
  const quranGroup = g.words.some((w) => hasHk(w.w));
  // a diacritised caption is set in the Quranic face on ONE line and shrinks to fit the box
  const letters = g.words.reduce((n, w) => n + String(w.w).replace(HK, '').length, 0);
  const fit = quranGroup ? Math.max(30, Math.min(62, Math.floor((SAFE_W - 90) / (letters * 0.5 + (g.words.length - 1) * 0.35)))) : 62;
  const enter = spring({frame: frame - Math.round(g.start * fps), fps, config: {damping: 18, stiffness: 180, mass: 0.6}});

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        width: SAFE_W,
        bottom: SAFE.bottom + 40,
        zIndex: 50,
        display: 'flex',
        justifyContent: 'center',
        opacity: enter,
        transform: `translateY(${(1 - enter) * 24}px)`,
      }}
    >
      <div
        style={{
          background: 'rgba(8,6,4,0.95)',
          border: '2px solid rgba(232,217,184,0.3)',
          borderRadius: 28,
          padding: '18px 34px',
          display: 'flex',
          flexWrap: quranGroup ? 'nowrap' : 'wrap',
          gap: '4px 16px',
          justifyContent: 'center',
          alignItems: 'center',
          direction: 'rtl',
          maxWidth: SAFE_W,
        }}
      >
        {g.words.map((w, i) => {
          const isActive = t >= w.s - 0.02 && t < w.e;
          const isKey = keys.has(strip(w.w));
          return (
            <span
              key={i}
              style={{
                fontFamily: hasHk(w.w) ? "'Amiri Quran', 'Cairo', serif" : FONT.body,
                fontWeight: hasHk(w.w) ? 400 : 800,
                whiteSpace: 'nowrap',
                fontSize: fit,
                lineHeight: 1.42,
                color: isKey || isActive ? C.goldLight : C.white,
                textShadow: isKey
                  ? '0 0 24px rgba(233,185,73,0.55), 0 3px 10px rgba(0,0,0,0.7)'
                  : '0 3px 10px rgba(0,0,0,0.65)',
                transform: isActive ? 'scale(1.07)' : 'scale(1)',
                display: 'inline-block',
              }}
            >
              {w.w}
            </span>
          );
        })}
      </div>
    </div>
  );
};
