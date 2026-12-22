// Arcade kart physics: throttle, steering, drift with a charged mini-turbo,
// surface slowdown (sand, grass, lagoon, flooded shortcut), spin-outs and
// gentle kart-to-kart contact. Controls arrive as a plain object so the
// player, the AI and the headless playtest all drive the same code path.
import { clamp, angleWrap } from './config.js';
import { surfaceAt, nearestIndex } from './track.js';

export const BASE_TOP_SPEED = 332;   // world units per second on asphalt

export function emptyControls() {
  return { throttle: 0, brake: 0, steer: 0, drift: false, useItem: false };
}

export function driveKart(G, kart, ctl, dt) {
  const surf = surfaceAt(G.track, kart.x, kart.y, G.tide);
  kart.surface = surf.type;
  kart.offTrack = surf.type !== 'asphalt' && surf.type !== 'sandbar';

  if (kart.spinTimer > 0) {
    kart.spinTimer -= dt;
    kart.spinAngle += dt * 11;
    ctl = emptyControls();
  } else {
    kart.spinAngle = 0;
  }

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  let fwd = kart.vx * fx + kart.vy * fy;
  let lat = -kart.vx * fy + kart.vy * fx;

  // Steering: sharper while drifting, calmer at a standstill.
  const speedFrac = clamp(Math.abs(fwd) / BASE_TOP_SPEED, 0, 1);
  const wantDrift = ctl.drift && Math.abs(ctl.steer) > 0.15 && fwd > 115 && kart.spinTimer <= 0;
  if (wantDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDir = Math.sign(ctl.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!ctl.drift || fwd < 70) {
      // Release: a held drift pays out as a mini-turbo.
      if (kart.driftCharge >= 1.35) startBoost(kart, 1.15, 1.34);
      else if (kart.driftCharge >= 0.55) startBoost(kart, 0.75, 1.24);
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge = Math.min(1.8, kart.driftCharge + dt * (0.75 + speedFrac * 0.55));
    }
  }
  const turnRate = (kart.drifting ? 2.85 : 2.05) * (0.35 + 0.65 * speedFrac) * surf.grip;
  const steerIn = kart.drifting
    ? kart.driftDir * (0.72 + 0.28 * Math.max(0, ctl.steer * kart.driftDir))
    : ctl.steer;
  if (fwd > 8) kart.angle += steerIn * turnRate * dt;
  else if (fwd < -8) kart.angle -= steerIn * turnRate * dt * 0.7;
  kart.steerVis += (clamp(ctl.steer, -1, 1) - kart.steerVis) * Math.min(1, dt * 10);

  // Longitudinal forces.
  const boosting = kart.boost > 0;
  if (boosting) kart.boost -= dt;
  const top = BASE_TOP_SPEED * surf.top * (boosting ? kart.boostPower : 1) * (kart.isPlayer ? 1 : kart.skill);
  if (ctl.throttle > 0) {
    const pull = boosting ? 560 : 385;
    fwd += pull * ctl.throttle * dt * clamp(1 - fwd / (top * 1.25), 0.12, 1);
  }
  if (ctl.brake > 0) {
    fwd -= (fwd > 20 ? 620 : 260) * ctl.brake * dt;
    fwd = Math.max(fwd, -150);
  }
  // Drag toward the surface top speed; off-track bites hard.
  const drag = kart.offTrack ? 1.55 : 0.42;
  if (fwd > top) fwd -= (fwd - top) * Math.min(1, dt * (boosting ? 0.7 : drag + 1.4));
  fwd -= fwd * dt * (ctl.throttle > 0 ? 0.06 : 0.55);
  if (kart.spinTimer > 0) fwd -= fwd * dt * 2.6;

  // Lateral grip: velocity mostly follows the nose, less so while drifting.
  const grip = (kart.drifting ? 2.1 : 7.5) * surf.grip;
  lat -= lat * Math.min(1, dt * grip);

  const nfx = Math.cos(kart.angle), nfy = Math.sin(kart.angle);
  kart.vx = nfx * fwd - nfy * lat;
  kart.vy = nfy * fwd + nfx * lat;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.speed = fwd;
  kart.wheelSpin += fwd * dt * 0.09;
  kart.flash = Math.max(0, kart.flash - dt * 3);

  emitDriveParticles(G, kart, fwd, dt);
  updateProgress(G, kart);
}

export function startBoost(kart, seconds, power) {
  kart.boost = Math.max(kart.boost, seconds);
  kart.boostPower = Math.max(kart.boostPower, power);
  if (kart.boost <= 0) kart.boostPower = power;
}

// Progress is unwrapped centreline samples; crossing multiples of the lap
// length is what advances laps (and, for the player, flips the tide).
function updateProgress(G, kart) {
  const near = nearestIndex(G.track, kart.x, kart.y, kart.lastIndex);
  const N = G.track.N;
  let delta = near.index - kart.lastIndex;
  if (delta > N / 2) delta -= N;
  if (delta < -N / 2) delta += N;
  // A genuine shortcut gains ground gradually; a teleport-sized snap from a
  // neighbouring straight is not progress, so cap the per-step gain.
  delta = clamp(delta, -14, 26);
  kart.prog += delta;
  kart.lastIndex = near.index;
  kart.trackDist = near.dist;
}

export function collideKarts(G) {
  const ks = G.karts;
  for (let i = 0; i < ks.length; i++) {
    for (let j = i + 1; j < ks.length; j++) {
      const a = ks[i], b = ks[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      const min = 44;
      if (d2 > min * min || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (min - d) / 2;
      const ux = dx / d, uy = dy / d;
      a.x -= ux * push; a.y -= uy * push;
      b.x += ux * push; b.y += uy * push;
      const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      if (rel < 0) {
        a.vx += ux * rel * 0.42; a.vy += uy * rel * 0.42;
        b.vx -= ux * rel * 0.42; b.vy -= uy * rel * 0.42;
      }
    }
  }
}

function emitDriveParticles(G, kart, fwd, dt) {
  if (!G.particles || G.particles.length > 420) return;
  const back = kart.angle + Math.PI;
  const bx = kart.x + Math.cos(back) * 24, by = kart.y + Math.sin(back) * 24;
  if (kart.boost > 0 && Math.random() < 0.9) {
    G.particles.push({
      kind: 'flame', x: bx, y: by,
      vx: Math.cos(back) * 130 + (Math.random() - 0.5) * 40,
      vy: Math.sin(back) * 130 + (Math.random() - 0.5) * 40,
      life: 0.32, maxLife: 0.32, size: 13 + Math.random() * 10,
      color: Math.random() < 0.5 ? '#ffb703' : '#fb8500',
    });
  }
  if (kart.drifting && fwd > 160 && Math.random() < 0.75) {
    const charged = kart.driftCharge >= 1.35 ? '#4ea8ff' : kart.driftCharge >= 0.55 ? '#ffcf3f' : '#ffffff';
    G.particles.push({
      kind: 'smoke', x: bx, y: by,
      vx: (Math.random() - 0.5) * 60, vy: (Math.random() - 0.5) * 60 - 18,
      life: 0.55, maxLife: 0.55, size: 9 + Math.random() * 9, color: charged,
    });
  }
  if ((kart.surface === 'flooded' || kart.surface === 'lagoon' || kart.surface === 'ocean') && Math.abs(fwd) > 60) {
    for (let i = 0; i < 2; i++) {
      G.particles.push({
        kind: 'splash', x: kart.x + (Math.random() - 0.5) * 34, y: kart.y + (Math.random() - 0.5) * 34,
        vx: (Math.random() - 0.5) * 120, vy: -40 - Math.random() * 90,
        life: 0.45, maxLife: 0.45, size: 4 + Math.random() * 6, color: '#dff6ff',
      });
    }
  }
  if (kart.offTrack && kart.surface !== 'flooded' && Math.abs(fwd) > 120 && Math.random() < 0.5) {
    G.particles.push({
      kind: 'dust', x: bx, y: by,
      vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70,
      life: 0.6, maxLife: 0.6, size: 10 + Math.random() * 10, color: '#e8d8ae',
    });
  }
  void dt;
}

export function headingError(kart, tx, ty) {
  return angleWrap(Math.atan2(ty - kart.y, tx - kart.x) - kart.angle);
}
