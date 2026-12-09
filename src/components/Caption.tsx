import React, {useMemo} from 'react';
import {interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {C, FONT} from '../design/tokens';
import {captionGroups, Word} from '../engine/timeline';

export const Caption: React.FC<{words: Word[]; scenes?: any[]; cueCaptions?: boolean; bottom?: number}> = ({words, scenes = [], cueCaptions = false, bottom = 230}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const groups = useMemo(() => captionGroups(words), [words]);

  // user-supplied SRT: the caption IS the cue, shown over exactly the scene's own interval
  // (same start, same end, same text as the card). No word grouping, no offset, no hold.
  const cueScenes = scenes;
  if (cueCaptions && cueScenes.length) {
    const sc = cueScenes.find((x) => frame >= Math.round(x.start * fps) && frame < Math.round(x.end * fps));
    if (!sc) return null;
    const txt = String(sc.data.cue || sc.data.text || sc.data.title || '').trim();
    if (!txt) return null;
    const HKc = /[\u064B-\u0652]/g;
    const quran = (txt.match(HKc) || []).length >= 6;
    const size = txt.length > 70 ? 40 : txt.length > 45 ? 46 : 54;
    return (
      <div style={{position: 'absolute', bottom, left: 60, right: 60, display: 'flex', justifyContent: 'center'}}>
        <div
          style={{
            background: C.pill,
            borderRadius: 64,
            padding: '26px 42px',
            boxShadow: '0 24px 60px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.8)',
            direction: 'rtl',
            maxWidth: 940,
            textAlign: 'center',
            fontFamily: quran ? "'Amiri Quran', 'Cairo', serif" : FONT.body,
            fontWeight: quran ? 400 : 700,
            fontSize: size,
            lineHeight: 1.5,
            color: C.ink,
          }}
        >
          {txt}
        </div>
      </div>
    );
  }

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
          flexWrap: 'wrap',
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
                fontFamily: FONT.body,
                fontWeight: 700,
                fontSize: 54,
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
