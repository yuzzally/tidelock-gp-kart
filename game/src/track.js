// Circuit geometry: a Catmull-Rom closed loop sampled into a centreline,
// surface queries (asphalt / sandbar / flooded / sand / grass / lagoon),
// and seeded decoration placement that never sits on the racing surface.
import {
  TRACK_POINTS, SHORTCUT_A, SHORTCUT_B, TRACK_HALF, SHORTCUT_HALF,
  WORLD_W, WORLD_H, KERB_PALETTES, clamp,
} from './config.js';
import { mulberry32 } from './random.js';

const SAMPLES_PER_SEGMENT = 30;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(seed) {
  const pts = TRACK_POINTS;
  const n = pts.length;
  const line = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s++) {
      const [x, y] = catmull(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT);
      line.push({ x, y, angle: 0, curve: 0, len: 0 });
    }
  }
  const N = line.length;
  let total = 0;
  for (let i = 0; i < N; i++) {
    const a = line[i], b = line[(i + 1) % N], c = line[(i + 6) % N];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.len = Math.hypot(b.x - a.x, b.y - a.y);
    total += a.len;
    const ahead = Math.atan2(c.y - a.y, c.x - a.x);
    let d = ahead - a.angle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    a.curve = Math.abs(d);
  }
  const rng = mulberry32(seed * 7919 + 13);
  const track = {
    seed, line, N, totalLength: total,
    kerb: KERB_PALETTES[Math.floor(rng() * KERB_PALETTES.length)],
    startTide: seed % 2 === 1 ? 'high' : 'low',
    decorations: [],
    buoys: [],
  };
  track.decorations = placeDecorations(track, rng);
  for (let i = 0; i < 26; i++) {
    track.buoys.push({
      x: 60 + rng() * (WORLD_W - 120), y: 50 + rng() * (WORLD_H - 100),
      r: 5 + rng() * 6, phase: rng() * Math.PI * 2,
    });
  }
  track.buoys = track.buoys.filter((b) => surfaceAt(track, b.x, b.y, 'low').type === 'ocean');
  return track;
}

export function pointAt(track, indexFloat, lateral = 0) {
  const N = track.N;
  const i = ((Math.floor(indexFloat) % N) + N) % N;
  const f = indexFloat - Math.floor(indexFloat);
  const a = track.line[i], b = track.line[(i + 1) % N];
  const x = a.x + (b.x - a.x) * f, y = a.y + (b.y - a.y) * f;
  const nx = -Math.sin(a.angle), ny = Math.cos(a.angle);
  return { x: x + nx * lateral, y: y + ny * lateral, angle: a.angle, curve: a.curve };
}

// Nearest centreline sample, searched in a window around the kart's last
// sample (forward-biased so the sandbar shortcut can gain progress).
export function nearestIndex(track, x, y, around) {
  const N = track.N;
  let best = around, bestD = Infinity;
  for (let off = -45; off <= 130; off++) {
    const i = (((around + off) % N) + N) % N;
    const p = track.line[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function distToSegment(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy), 0, 1);
  const cx = ax + vx * t, cy = ay + vy * t;
  return { dist: Math.hypot(px - cx, py - cy), t, x: cx, y: cy };
}

// What a kart is driving on, and how fast that surface lets it go.
export function surfaceAt(track, x, y, tide) {
  const near = nearestIndex(track, x, y, guessIndex(track, x, y));
  if (near.dist <= TRACK_HALF) return { type: 'asphalt', grip: 1, top: 1 };
  const cut = distToSegment(x, y, SHORTCUT_A[0], SHORTCUT_A[1], SHORTCUT_B[0], SHORTCUT_B[1]);
  if (cut.dist <= SHORTCUT_HALF) {
    return tide === 'low'
      ? { type: 'sandbar', grip: 0.94, top: 0.96 }
      : { type: 'flooded', grip: 0.55, top: 0.42 };
  }
  if (inLagoon(x, y)) return { type: 'lagoon', grip: 0.5, top: 0.45 };
  if (!onIsland(x, y)) return { type: 'ocean', grip: 0.5, top: 0.45 };
  if (near.dist <= TRACK_HALF + 95) return { type: 'sand', grip: 0.72, top: 0.62 };
  return { type: 'grass', grip: 0.68, top: 0.58 };
}

// Coarse global guess so surfaceAt works without a kart's last sample.
function guessIndex(track, x, y) {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < track.N; i += 6) {
    const p = track.line[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

export function inLagoon(x, y) {
  const dx = (x - 1235) / 470, dy = (y - 1010) / 205;
  return dx * dx + dy * dy < 1;
}

export function onIsland(x, y) {
  const dx = (x - WORLD_W / 2) / 1210, dy = (y - WORLD_H / 2) / 800;
  return dx * dx + dy * dy < 1;
}

function placeDecorations(track, rng) {
  const kinds = ['palm', 'palm', 'palm', 'rock', 'umbrella', 'tent', 'palm', 'rock'];
  const out = [];
  let guard = 0;
  while (out.length < 130 && guard++ < 4000) {
    const x = 120 + rng() * (WORLD_W - 240);
    const y = 110 + rng() * (WORLD_H - 220);
    const s = surfaceAt(track, x, y, 'low');
    if (s.type === 'asphalt' || s.type === 'sandbar' || s.type === 'lagoon' || s.type === 'ocean') continue;
    const near = nearestIndex(track, x, y, guessIndex(track, x, y));
    if (near.dist < TRACK_HALF + 42) continue;
    const cut = distToSegment(x, y, SHORTCUT_A[0], SHORTCUT_A[1], SHORTCUT_B[0], SHORTCUT_B[1]);
    if (cut.dist < SHORTCUT_HALF + 40) continue;
    out.push({
      kind: kinds[Math.floor(rng() * kinds.length)],
      x, y, size: 0.75 + rng() * 0.7, rot: rng() * Math.PI * 2,
      hue: Math.floor(rng() * 4),
    });
  }
  return out;
}

// Tide for a lap: it flips every lap, phase set by the seed.
export function tideForLap(track, lap) {
  const first = track.startTide;
  if (lap % 2 === 1) return first;
  return first === 'low' ? 'high' : 'low';
}
