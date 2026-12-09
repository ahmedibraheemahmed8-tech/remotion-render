const noise = (freq: number, opacity: number) =>
  'url("data:image/svg+xml;utf8,' +
  "<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'>" +
  "<filter id='n'>" +
  `<feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='4' stitchTiles='stitch'/>` +
  "<feColorMatrix type='saturate' values='0'/></filter>" +
  `<rect width='180' height='180' filter='url(%23n)' opacity='${opacity}'/></svg>")`;

/** Fine paper tooth, tiled. */
export const GRAIN_FINE = noise(0.85, 0.55);
/** Coarser fibre for the parchment sheets. */
export const GRAIN_COARSE = noise(0.32, 0.4);
