export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;

export const C = {
  // «أصفر» identity: aged paper, charcoal, ink and a gold accent
  charcoal: '#15110C',
  charcoalDeep: '#0A0806',
  charcoalSoft: '#241C12',
  paper: '#E8D9B8',
  paperLight: '#F4E9CF',
  paperDark: '#D6C098',
  paperEdge: '#C4AA7C',
  ink: '#2A2118',
  inkSoft: '#4A3C2C',
  gold: '#C9962B',
  goldLight: '#E9B949',
  ember: '#B4462F',
  leaf: '#5C7A4A',
  white: '#FFFDF7',
  skin: '#EFD3B4',
  skinShade: '#DDBB95',
  hair: '#3A2A1C',
  robe: '#6B4A32',
  robeShade: '#553A26',
  // kept so the older emerald components still compile
  bgCenter: '#082421',
  bgMid: '#061B18',
  bgEdge: '#030F0E',
  amber: '#F59E0B',
  pill: '#FDF8EE',
  active: '#D97706',
  red: '#DC2626',
  coral: '#F87171',
  blue: '#3B82F6',
  purple: '#8B5CF6',
  green: '#10B981',
  glassBorder: 'rgba(255,255,255,0.12)',
};

export const FONT = {
  display: "'Cairo', 'IBM Plex Sans Arabic', sans-serif",
  body: "'Cairo', 'IBM Plex Sans Arabic', sans-serif",
  quran: "'Amiri Quran', 'Cairo', serif",
};

export const PAD = 72;

/** TikTok safe area: the interface covers the top bar and the bottom caption/actions. */
export const SAFE = {top: 170, bottom: 470, right: 120, left: 64};
export const SAFE_W = WIDTH - SAFE.left - SAFE.right;
export const SAFE_H = HEIGHT - SAFE.top - SAFE.bottom;
