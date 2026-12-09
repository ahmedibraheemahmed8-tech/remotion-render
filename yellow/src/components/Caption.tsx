import React, {useMemo} from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {captionGroups, Word} from '../engine/timeline';

export const Caption: React.FC<{words: Word[]; bottom?: number}> = ({words, bottom = 230}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const groups = useMemo(() => captionGroups(words), [words]);

  if (!groups.length) return null;

  let gi = groups.findIndex((g) => t >= g.start - 0.08 && t <= g.end + 0.45);
  if (gi < 0) {
    // between groups: hold the last finished one briefly, otherwise nothing
    for (let i = groups.length - 1; i >= 0; i--) {
      if (t > groups[i].end) {
        if (t - groups[i].end < 0.45) gi = i;
        break;
      }
    }
  }
  if (gi < 0) return null;

  const g = groups[gi];
  const HK = /[\u064B-\u0652]/g;
  const quranGroup = g.words.some((w) => (String(w.w).match(HK) || []).length >= 1);
  // a diacritised caption stays on one line and shrinks to fit the pill
  const letters = g.words.reduce((n, w) => n + String(w.w).replace(HK, '').length, 0);
  const fit = quranGroup ? Math.max(30, Math.min(54, Math.floor(860 / (letters * 0.52 + (g.words.length - 1) * 0.4)))) : 54;
  const gStartFrame = Math.round(g.start * fps);
  const enter = spring({frame: frame - gStartFrame, fps, config: {damping: 16, stiffness: 160, mass: 0.6}});
  const translateY = interpolate(enter, [0, 1], [26, 0]);

  return (
    <div
      style={{
        position: 'absolute',
        bottom,
        left: 60,
        right: 60,
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          background: C.pill,
          borderRadius: 64,
          padding: '26px 42px',
          boxShadow: '0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.8)',
          display: 'flex',
          flexDirection: 'row',
          flexWrap: quranGroup ? 'nowrap' : 'wrap',
          gap: '6px 18px',
          justifyContent: 'center',
          alignItems: 'center',
          direction: 'rtl',
          maxWidth: 940,
          transform: `translateY(${translateY}px)`,
          opacity: enter,
        }}
      >
        {g.words.map((w, i) => {
          const isActive = t >= w.s - 0.02 && t < w.e;
          const spoken = t >= w.e;
          return (
            <span
              key={i}
              style={{
                fontFamily: (String(w.w).match(HK) || []).length >= 1 ? "'Amiri Quran', 'Cairo', serif" : FONT.body,
                fontWeight: (String(w.w).match(HK) || []).length >= 1 ? 400 : 700,
                whiteSpace: 'nowrap',
                fontSize: fit,
                lineHeight: 1.5,
                color: isActive ? C.active : spoken ? '#374151' : C.ink,
                transform: isActive ? 'scale(1.06)' : 'scale(1)',
                display: 'inline-block',
                textShadow: isActive ? '0 2px 10px rgba(217,119,6,0.25)' : 'none',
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
