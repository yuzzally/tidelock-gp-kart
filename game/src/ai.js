// Rival drivers: follow the racing line with a personal lane bias, brake for
// curvature, drift the fast corners, use items, and rubber-band gently so
// the pack stays a race instead of a parade.
import { clamp } from './config.js';
import { pointAt } from './track.js';
import { emptyControls, headingError } from './drive.js';

export function aiControls(G, kart, dt) {
  const ctl = emptyControls();
  if (kart.finished) { ctl.throttle = 0.4; return ctl; }

  const speed = Math.max(0, kart.speed);
  const lookAhead = 16 + speed * 0.055;
  const wobble = Math.sin(G.time * 0.55 + kart.wobblePhase) * 16;
  const target = pointAt(G.track, kart.lastIndex + lookAhead, kart.laneBias + wobble);
  const err = headingError(kart, target.x, target.y);
  ctl.steer = clamp(err * 2.1, -1, 1);

  // Brake by curvature ahead, scaled by skill and a mild rubber band:
  // rivals far behind the player find a little pace, leaders ease off.
  const ahead = pointAt(G.track, kart.lastIndex + 26, 0);
  const player = G.karts[0];
  const gap = player.prog - kart.prog;               // samples behind player
  const band = clamp(1 + gap * 0.00055, 0.93, 1.09);
  const cornerSpeed = (332 - ahead.curve * 400) * kart.skill * band;
  if (speed > cornerSpeed + 55 && Math.abs(err) > 0.22) {
    ctl.brake = 0.75;
    ctl.throttle = 0;
  } else {
    ctl.throttle = 1;
  }
  if (Math.abs(err) > 0.85) { ctl.throttle = 0.25; ctl.brake = 0.4; }

  // Drift long fast corners, release on the straight like a player would.
  const wantDrift = ahead.curve > 0.30 && speed > 205 && Math.abs(err) > 0.28;
  ctl.drift = wantDrift || (kart.drifting && kart.driftCharge < 0.8 && Math.abs(err) > 0.16);

  // Occasional small mistakes keep the field human, never race-ending.
  if (kart.aiMistake > 0) {
    kart.aiMistake -= dt;
    ctl.steer += Math.sin(G.time * 9 + kart.id) * 0.35;
  } else if (G.rng() < dt * 0.012 * (1.2 - kart.aggression)) {
    kart.aiMistake = 0.5;
  }

  // Item use: boosts on straights, traps when chased, gulls when close.
  if (kart.item) {
    kart.aiItemDelay -= dt;
    const straight = ahead.curve < 0.16;
    let fire = kart.aiItemDelay <= 0;
    if ((kart.item === 'pepper' || kart.item === 'starfruit') && !straight) fire = false;
    if (kart.item === 'bubble' && kart.shield > 0) fire = false;
    if (fire && G.rng() < dt * 2.2) ctl.useItem = true;
  }
  return ctl;
}
