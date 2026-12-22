// TIDELOCK GP - shared constants. Original coastal kart racer, no external assets.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_W = 2600;
export const WORLD_H = 1800;
export const TOTAL_LAPS = 3;
export const KART_COUNT = 8;
export const ITEM_BOX_COUNT = 24;
export const TRACK_HALF = 92;          // asphalt half-width in world units
export const SHORTCUT_HALF = 66;       // sandbar shortcut half-width
export const DEFAULT_SEED = 2026;

// Closed-loop control points, raced east along the start straight, up the east
// coast, west across the top, down into the lagoon bay, then home. The bay dip
// (points 6-8) is what the tide sandbar shortcut cuts across.
export const TRACK_POINTS = [
  [840, 1318], [1400, 1338], [1880, 1252], [2120, 1010],
  [2060, 650], [1760, 425], [1410, 790], [1060, 790],
  [760, 425], [420, 650], [330, 1010], [430, 1260],
];

// The sandbar chord across the bay mouth. At low tide it is a fast packed-sand
// shortcut; at high tide the same chord is flooded and painfully slow.
export const SHORTCUT_A = [1760, 425];
export const SHORTCUT_B = [760, 425];

// Eight racers, distinct by colour and name. Index 0 is always the player.
export const RACERS = [
  { name: 'YOU',     body: '#ffcf3f', trim: '#20304a', helmet: '#ff5a4e' },
  { name: 'MARINA',  body: '#2ec4b6', trim: '#0b3b39', helmet: '#ffffff' },
  { name: 'CORAL',   body: '#ff6b81', trim: '#5c1a24', helmet: '#ffe3ec' },
  { name: 'DUNE',    body: '#f4a259', trim: '#5b3413', helmet: '#fff3e0' },
  { name: 'LAGOON',  body: '#4ea8ff', trim: '#123a63', helmet: '#dff1ff' },
  { name: 'PALM',    body: '#57cc5e', trim: '#17451b', helmet: '#eaffea' },
  { name: 'VIOLET',  body: '#9b5de5', trim: '#33124f', helmet: '#f1e4ff' },
  { name: 'EMBER',   body: '#ef476f', trim: '#4d1020', helmet: '#ffe0e8' },
];

export const KERB_PALETTES = [
  ['#ff5a4e', '#fff6ea'], ['#2ec4b6', '#fff6ea'],
  ['#ffcf3f', '#20304a'], ['#4ea8ff', '#fff6ea'],
];

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
export function angleWrap(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}
export function fmtTime(sec) {
  if (!isFinite(sec) || sec == null) return '--:--.-';
  const m = Math.floor(sec / 60), s = sec - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
}
