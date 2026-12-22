// The eight karts: grid placement, per-racer state, reset for a new race.
import { RACERS, KART_COUNT } from './config.js';
import { pointAt } from './track.js';
import { mulberry32, seededShuffle } from './random.js';

export function createKarts(track, seed) {
  const rng = mulberry32(seed * 104729 + 7);
  // AI identity order and skill are part of the seeded variant; the player
  // always keeps kart 0 and starts fifth, with rivals to chase and to fear.
  const aiOrder = seededShuffle(rng, RACERS.slice(1));
  const karts = [];
  for (let i = 0; i < KART_COUNT; i++) {
    const racer = i === 0 ? RACERS[0] : aiOrder[i - 1];
    karts.push({
      id: i,
      isPlayer: i === 0,
      name: racer.name, body: racer.body, trim: racer.trim, helmet: racer.helmet,
      x: 0, y: 0, angle: 0, vx: 0, vy: 0, speed: 0,
      steerVis: 0, wheelSpin: 0,
      prog: 0, lastIndex: 0, lap: 1, position: i + 1,
      lapStart: 0, bestLap: null, finishTime: null, finished: false,
      item: null, itemCharges: 0, itemTimer: 0,
      shield: 0, boost: 0, boostPower: 0,
      driftCharge: 0, drifting: false, driftDir: 0,
      spinTimer: 0, spinCount: 0, spinAngle: 0,
      surface: 'asphalt', offTrack: false,
      skill: i === 0 ? 1 : 0.90 + rng() * 0.13,
      aggression: 0.35 + rng() * 0.6,
      laneBias: (rng() - 0.5) * 74,
      wobblePhase: rng() * Math.PI * 2,
      aiItemDelay: 0, aiMistake: 0,
      flash: 0,
    });
  }
  resetGrid(track, karts);
  return karts;
}

// Two columns, four rows, staggered behind the finish line (centreline
// index 0). Grid slot order puts the player fifth.
const GRID_ORDER = [1, 2, 3, 4, 0, 5, 6, 7];

export function resetGrid(track, karts) {
  for (let slot = 0; slot < KART_COUNT; slot++) {
    const kart = karts[GRID_ORDER[slot]];
    const row = Math.floor(slot / 2);
    const col = slot % 2;
    const back = 7 + row * 5;                // centreline samples behind the line
    const lateral = col === 0 ? -42 : 42;
    const p = pointAt(track, -back, lateral);
    kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
    kart.vx = 0; kart.vy = 0; kart.speed = 0;
    kart.prog = -back;
    kart.lastIndex = ((track.N - back) % track.N + track.N) % track.N;
    kart.lap = 1; kart.position = slot + 1;
    kart.lapStart = 0; kart.bestLap = null;
    kart.finishTime = null; kart.finished = false;
    kart.item = null; kart.itemCharges = 0; kart.itemTimer = 0;
    kart.shield = 0; kart.boost = 0; kart.boostPower = 0;
    kart.driftCharge = 0; kart.drifting = false;
    kart.spinTimer = 0; kart.spinCount = 0; kart.spinAngle = 0;
    kart.surface = 'asphalt'; kart.offTrack = false; kart.flash = 0;
    kart.aiItemDelay = 0; kart.aiMistake = 0;
  }
}
