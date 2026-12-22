// Items: 24 pick-up boxes on the circuit and five original comeback items,
// weighted by race position so the leader gets defence and the tail gets
// speed. A hit spins a kart exactly once; a Tide Bubble eats one hit.
import { ITEM_BOX_COUNT, clamp } from './config.js';
import { pointAt } from './track.js';
import { mulberry32, seededShuffle } from './random.js';
import { startBoost } from './drive.js';

export const ITEMS = {
  pepper:    { id: 'pepper',    name: 'Sunpepper Boost',    icon: 'pepper', color: '#ff5a4e', blurb: 'A short, hot burst of speed.' },
  bubble:    { id: 'bubble',    name: 'Tide Bubble',        icon: 'bubble', color: '#4ecdc4', blurb: 'A shield that blocks one hit.' },
  coconut:   { id: 'coconut',   name: 'Coconut Roller',     icon: 'coconut', color: '#b08968', blurb: 'Drops a rolling hazard behind you.' },
  gull:      { id: 'gull',      name: 'Seagull Swoop',      icon: 'gull', color: '#f1fa8c', blurb: 'A gull dives at the kart ahead.' },
  starfruit: { id: 'starfruit', name: 'Starfruit Triple',   icon: 'star', color: '#ffd60a', blurb: 'Three boosts, fired when you like.' },
};

// Position-weighted tables, 1st through 8th. Comeback strength rises down
// the field; the leader mostly draws defence and traps.
const WEIGHTS = [
  { coconut: 34, bubble: 30, pepper: 26, gull: 8, starfruit: 2 },
  { coconut: 28, bubble: 26, pepper: 30, gull: 12, starfruit: 4 },
  { coconut: 20, bubble: 22, pepper: 32, gull: 18, starfruit: 8 },
  { coconut: 14, bubble: 18, pepper: 32, gull: 22, starfruit: 14 },
  { coconut: 10, bubble: 14, pepper: 30, gull: 26, starfruit: 20 },
  { coconut: 7, bubble: 11, pepper: 27, gull: 28, starfruit: 27 },
  { coconut: 5, bubble: 8, pepper: 24, gull: 28, starfruit: 35 },
  { coconut: 4, bubble: 6, pepper: 20, gull: 27, starfruit: 43 },
];

export function rollItem(rng, position) {
  const table = WEIGHTS[clamp(position, 1, 8) - 1];
  let total = 0;
  for (const k in table) total += table[k];
  let roll = rng() * total;
  for (const k in table) { roll -= table[k]; if (roll <= 0) return k; }
  return 'pepper';
}

export function createItemBoxes(track, seed) {
  const rng = mulberry32(seed * 31337 + 5);
  // Lateral offsets are shuffled by the seed: the boxes hug the racing line
  // on one circuit and tempt you wide on the next.
  const laterals = seededShuffle(rng,
    [-52, -26, 0, 26, 52, -38, 38, 0, -52, 52, -26, 26,
     0, -38, 38, -52, 52, 0, -26, 26, -38, 38, 0, 0]);
  const boxes = [];
  for (let i = 0; i < ITEM_BOX_COUNT; i++) {
    // First boxes sit just past the finish arch so the grid sees them.
    const idx = 14 + Math.floor((i / ITEM_BOX_COUNT) * (track.N - 20));
    const p = pointAt(track, idx, laterals[i]);
    boxes.push({
      id: i, index: idx, x: p.x, y: p.y, lateral: laterals[i],
      active: true, respawn: 0, phase: rng() * Math.PI * 2,
    });
  }
  return boxes;
}

export function giveItem(kart, itemId) {
  kart.item = itemId;
  kart.itemCharges = itemId === 'starfruit' ? 3 : 1;
  kart.itemTimer = 0;
}

export function useItem(G, kart) {
  if (!kart.item || kart.spinTimer > 0) return false;
  const id = kart.item;
  if (id === 'pepper') {
    startBoost(kart, 1.7, 1.38);
    burst(G, kart.x, kart.y, '#ff8c42', 16);
    G.audio && G.audio.boost();
  } else if (id === 'starfruit') {
    startBoost(kart, 1.25, 1.36);
    burst(G, kart.x, kart.y, '#ffd60a', 14);
    G.audio && G.audio.boost();
  } else if (id === 'bubble') {
    kart.shield = 7;
    burst(G, kart.x, kart.y, '#4ecdc4', 12);
    G.audio && G.audio.shield();
  } else if (id === 'coconut') {
    const back = kart.angle + Math.PI;
    G.hazards.push({
      kind: 'coconut',
      x: kart.x + Math.cos(back) * 46, y: kart.y + Math.sin(back) * 46,
      vx: Math.cos(back) * 60, vy: Math.sin(back) * 60,
      owner: kart.id, life: 14, spin: 0,
    });
    G.audio && G.audio.drop();
  } else if (id === 'gull') {
    const target = kartAhead(G, kart);
    G.gulls.push({
      x: kart.x, y: kart.y - 10, owner: kart.id,
      targetId: target ? target.id : -1,
      angle: kart.angle, speed: 560, life: 4.5, flap: 0,
    });
    G.audio && G.audio.gull();
  }
  kart.itemCharges -= 1;
  if (kart.itemCharges <= 0) kart.item = null;
  return true;
}

export function kartAhead(G, kart) {
  let best = null, bestGap = Infinity;
  for (const other of G.karts) {
    if (other.id === kart.id || other.finished) continue;
    const gap = other.prog - kart.prog;
    if (gap > 2 && gap < 190 && gap < bestGap) { best = other; bestGap = gap; }
  }
  return best;
}

// One hit, one spin. Shield eats the hit; a kart already spinning cannot be
// re-spun, so chained hazards never stun-lock anyone.
export function hitKart(G, kart, source) {
  if (kart.finished) return 'ignored';
  if (kart.shield > 0) {
    kart.shield = 0;
    burst(G, kart.x, kart.y, '#4ecdc4', 18);
    G.audio && G.audio.shieldPop();
    if (kart.isPlayer) G.toast = 'Tide Bubble blocked the hit!';
    return 'blocked';
  }
  if (kart.spinTimer > 0) return 'ignored';
  kart.spinTimer = 1.15;
  kart.spinCount += 1;
  kart.drifting = false;
  kart.driftCharge = 0;
  kart.flash = 1;
  burst(G, kart.x, kart.y, '#ffffff', 20);
  G.audio && G.audio.hit();
  if (kart.isPlayer) G.toast = source === 'gull' ? 'Seagull swoop! You spun out.' : 'Coconut! You spun out.';
  return 'spun';
}

export function updateItems(G, dt) {
  for (const box of G.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of G.karts) {
      if (kart.item || kart.finished || kart.spinTimer > 0) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 34 * 34) {
        box.active = false;
        box.respawn = 6;
        giveItem(kart, rollItem(G.rng, kart.position));
        burst(G, box.x, box.y, '#ffd60a', 12);
        if (kart.isPlayer) {
          G.toast = 'Got ' + ITEMS[kart.item].name + ' - press E';
          G.audio && G.audio.pickup();
        }
        kart.aiItemDelay = 1.2 + G.rng() * 3.2;
        break;
      }
    }
  }

  for (const hz of G.hazards) {
    hz.life -= dt;
    hz.x += hz.vx * dt; hz.y += hz.vy * dt;
    hz.vx *= (1 - dt * 0.7); hz.vy *= (1 - dt * 0.7);
    hz.spin += dt * 6;
    for (const kart of G.karts) {
      if (hz.life <= 0) break;
      const dx = kart.x - hz.x, dy = kart.y - hz.y;
      if (dx * dx + dy * dy < 30 * 30) {
        if (hitKart(G, kart, 'coconut') !== 'ignored') hz.life = 0;
        else if (kart.spinTimer > 0) hz.life = 0;
      }
    }
  }
  G.hazards = G.hazards.filter((h) => h.life > 0);

  for (const gull of G.gulls) {
    gull.life -= dt;
    gull.flap += dt * 16;
    const target = G.karts[gull.targetId];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - gull.y, target.x - gull.x);
      let d = want - gull.angle;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      gull.angle += clamp(d, -3.4 * dt, 3.4 * dt);
      const dx = target.x - gull.x, dy = target.y - gull.y;
      if (dx * dx + dy * dy < 34 * 34) {
        hitKart(G, target, 'gull');
        gull.life = 0;
        burst(G, gull.x, gull.y, '#ffffff', 14);
      }
    }
    gull.x += Math.cos(gull.angle) * gull.speed * dt;
    gull.y += Math.sin(gull.angle) * gull.speed * dt;
  }
  G.gulls = G.gulls.filter((g) => g.life > 0);

  for (const kart of G.karts) {
    if (kart.shield > 0) kart.shield -= dt;
    if (kart.item) kart.itemTimer += dt;
  }
}

export function burst(G, x, y, color, count) {
  if (!G.particles) return;
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 50 + Math.random() * 170;
    G.particles.push({
      kind: 'spark', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.3, maxLife: 0.8,
      size: 3 + Math.random() * 5, color,
    });
  }
}
