// TIDELOCK GP - race orchestration: state machine, laps and the flipping
// tide, positions, camera, staged screenshot setups and test hooks.
// The tide redraws the shortcut every lap: last lap's fast line is this
// lap's trap.
import { VIEW_W, VIEW_H, TOTAL_LAPS, DEFAULT_SEED, clamp } from './config.js';
import { parseSeed, mulberry32 } from './random.js';
import { buildTrack, pointAt, tideForLap } from './track.js';
import { createKarts, resetGrid } from './karts.js';
import { driveKart, collideKarts, emptyControls, startBoost } from './drive.js';
import { aiControls } from './ai.js';
import { createItemBoxes, updateItems, useItem, giveItem, hitKart, ITEMS } from './items.js';
import { prerenderStatic, drawScene } from './render.js';
import { drawHud, ordinal } from './hud.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';

const params = new URLSearchParams(location.search);
const seed = parseSeed(location.search) || DEFAULT_SEED;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

const track = buildTrack(seed);
const G = {
  seed, track,
  karts: createKarts(track, seed),
  boxes: createItemBoxes(track, seed),
  hazards: [], gulls: [], particles: [],
  state: 'menu', paused: false, frozen: false,
  time: 0, raceTime: 0, countdown: 0, lastBeep: 99,
  tide: track.startTide,
  toast: '', toastTimer: 0, banner: '', bannerTimer: 0,
  camera: { x: 760, y: 1280, zoom: 0.84 },
  rng: mulberry32(seed * 99991 + 17),
  audio: createAudio(),
  staticCanvas: prerenderStatic(track),
  injectedControls: null,
  shotMode: shot || null,
};
const player = () => G.karts[0];

function showToast(msg, seconds = 2.6) {
  G.toast = msg;
  G.toastTimer = seconds;
}
function showBanner(msg, seconds = 1.8) {
  G.banner = msg;
  G.bannerTimer = seconds;
}

function resetRace(nextState) {
  resetGrid(track, G.karts);
  G.boxes = createItemBoxes(track, seed);
  G.hazards = [];
  G.gulls = [];
  G.particles = [];
  G.raceTime = 0;
  G.tide = track.startTide;
  G.toast = ''; G.toastTimer = 0;
  G.banner = ''; G.bannerTimer = 0;
  G.paused = false;
  G.state = nextState;
  if (nextState === 'countdown') {
    G.countdown = 3.55;
    G.lastBeep = 99;
  }
  updatePositions();
  snapCameraToGrid();
}

function snapCameraToGrid() {
  const p = pointAt(track, 6, 0);
  G.camera.x = p.x + 60;
  G.camera.y = p.y - 30;
  G.camera.zoom = 0.86;
}

function updatePositions() {
  const order = G.karts.slice().sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
  order.forEach((kart, i) => { kart.position = i + 1; });
  return order;
}

function checkLaps(kart) {
  const N = track.N;
  if (kart.lapStart === 0 && kart.prog >= 0 && G.state === 'racing') {
    kart.lapStart = G.raceTime;
  }
  const lapNow = Math.floor(kart.prog / N) + 1;
  if (lapNow > kart.lap && kart.lapStart > 0) {
    const lapTime = G.raceTime - kart.lapStart;
    if (lapTime > 5 && (kart.bestLap == null || lapTime < kart.bestLap)) {
      kart.bestLap = lapTime;
    }
    kart.lapStart = G.raceTime;
  }
  if (lapNow > kart.lap) {
    kart.lap = lapNow;
    if (kart.isPlayer && lapNow <= TOTAL_LAPS && G.state === 'racing') {
      const before = G.tide;
      G.tide = tideForLap(track, lapNow);
      if (lapNow === TOTAL_LAPS) showBanner('FINAL LAP!');
      else showBanner('LAP ' + lapNow + '/' + TOTAL_LAPS);
      if (G.tide !== before) {
        showToast(G.tide === 'low'
          ? 'Tide dropped: the sandbar shortcut is OPEN'
          : 'Tide rose: the shortcut is FLOODED', 3.4);
        G.audio.tide();
      } else {
        G.audio.lap();
      }
    }
  }
  if (!kart.finished && kart.prog >= TOTAL_LAPS * N) {
    kart.finished = true;
    kart.finishTime = G.raceTime;
    updatePositions();
    if (kart.isPlayer) {
      G.state = 'finished';
      showBanner('FINISH - ' + ordinal(kart.position) + '!');
      confettiBurst(kart.x, kart.y, 130);
      G.audio.finish();
    }
  }
}

function confettiBurst(x, y, count) {
  const cols = ['#ff5a4e', '#ffd60a', '#2ec4b6', '#4ea8ff', '#ff6b81', '#57cc5e'];
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, sp = 90 + Math.random() * 330;
    G.particles.push({
      kind: 'confetti', x, y,
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 190,
      life: 1.6 + Math.random() * 1.4, maxLife: 3,
      size: 8 + Math.random() * 8,
      color: cols[i % cols.length], rot: Math.random() * Math.PI,
    });
  }
}

function updateParticles(dt) {
  for (const p of G.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'confetti' || p.kind === 'splash' || p.kind === 'spark') p.vy += 420 * dt;
    if (p.kind === 'smoke' || p.kind === 'dust') { p.vx *= (1 - dt); p.vy *= (1 - dt); }
    if (p.rot != null) p.rot += dt * 7;
  }
  G.particles = G.particles.filter((p) => p.life > 0);
}

function updateCamera(dt) {
  if (G.shotMode) return;
  const p = player();
  let tx, ty, tz;
  if (G.state === 'menu' || G.state === 'countdown') {
    const g = pointAt(track, 8, 0);
    tx = g.x + 70; ty = g.y - 26; tz = 0.86;
  } else {
    tx = p.x + p.vx * 0.34;
    ty = p.y + p.vy * 0.34;
    tz = G.state === 'finished' ? 0.92 : 1.0;
  }
  const k = Math.min(1, dt * 4.2);
  G.camera.x += (tx - G.camera.x) * k;
  G.camera.y += (ty - G.camera.y) * k;
  G.camera.zoom += (tz - G.camera.zoom) * Math.min(1, dt * 2.4);
}

export function update(dt) {
  G.time += dt;
  G.toastTimer = Math.max(0, G.toastTimer - dt);
  G.bannerTimer = Math.max(0, G.bannerTimer - dt);
  updateParticles(dt);
  if (G.paused || G.frozen) { updateCamera(dt); return; }

  if (G.state === 'countdown') {
    G.countdown -= dt;
    const beep = Math.ceil(G.countdown - 0.55);
    if (beep !== G.lastBeep && beep >= 0) {
      G.lastBeep = beep;
      G.audio.beep(beep === 0);
    }
    if (G.countdown <= 0) {
      G.state = 'racing';
      showBanner('GO!', 1.1);
    }
    updateCamera(dt);
    return;
  }

  if (G.state === 'racing' || G.state === 'finished') {
    if (G.state === 'racing') G.raceTime += dt;
    for (const kart of G.karts) {
      let ctl;
      if (kart.isPlayer && G.state === 'racing') {
        ctl = G.injectedControls || input.controls();
      } else {
        ctl = aiControls(G, kart, dt);
      }
      if (ctl.useItem) useItem(G, kart);
      driveKart(G, kart, ctl, dt);
    }
    collideKarts(G);
    updateItems(G, dt);
    for (const kart of G.karts) checkLaps(kart);
    updatePositions();
    const p = player();
    G.audio.engine(clamp(Math.abs(p.speed) / 520, 0, 1), G.state === 'racing');
  }
  updateCamera(dt);
}

function render() {
  drawScene(ctx, G);
  drawHud(ctx, G);
}

// ------------------------------------------------------------- shot staging
// Deterministic staged states for screenshots: real karts, items and HUD,
// arranged by the same placement code the race uses, then frozen.
function placeKart(kart, indexFloat, lateral, speed, lap) {
  const p = pointAt(track, indexFloat, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.speed = speed;
  kart.prog = (lap - 1) * track.N + indexFloat;
  kart.lastIndex = ((Math.round(indexFloat) % track.N) + track.N) % track.N;
  kart.lap = lap;
  kart.lapStart = 1;
}

function seedParticles(kind, x, y, count, color, spread = 60) {
  for (let i = 0; i < count; i++) {
    G.particles.push({
      kind,
      x: x + (Math.random() - 0.5) * spread,
      y: y + (Math.random() - 0.5) * spread,
      vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70,
      life: 2.5, maxLife: 3, size: 8 + Math.random() * 10, color,
      rot: Math.random() * Math.PI,
    });
  }
}

function stageShot(name) {
  G.frozen = true;
  const p = player();
  if (name === 'cover') {
    G.state = 'racing';
    G.raceTime = 0.4;
    showBanner('GO!', 9);
    const g = pointAt(track, 8, 0);
    G.camera = { x: g.x + 40, y: g.y - 46, zoom: 0.96 };
  } else if (name === 'drift') {
    G.state = 'racing';
    G.raceTime = 31.8;
    G.tide = tideForLap(track, 2);
    placeKart(p, 104, -24, 366, 2);
    p.angle += 0.52;
    p.drifting = true;
    p.driftDir = 1;
    p.driftCharge = 1.55;
    p.boost = 0.9; p.boostPower = 1.34;
    p.bestLap = 17.9;
    giveItem(p, 'pepper');
    placeKart(G.karts[1], 112, 30, 336, 2);
    placeKart(G.karts[2], 97, 36, 348, 2);
    placeKart(G.karts[3], 118, -34, 328, 2);
    placeKart(G.karts[4], 88, -10, 320, 2);
    placeKart(G.karts[5], 80, 28, 312, 2);
    placeKart(G.karts[6], 124, 8, 332, 2);
    placeKart(G.karts[7], 72, -30, 304, 2);
    updatePositions();
    const back = p.angle + Math.PI;
    seedParticles('flame', p.x + Math.cos(back) * 46, p.y + Math.sin(back) * 46, 16, '#ffb703', 44);
    seedParticles('smoke', p.x + Math.cos(back) * 34, p.y + Math.sin(back) * 34, 14, '#4ea8ff', 58);
    showToast('Drift charged: release SHIFT for the blue turbo', 9);
    G.camera = { x: p.x + 60, y: p.y - 30, zoom: 1.04 };
  } else if (name === 'tide') {
    G.state = 'racing';
    G.raceTime = 47.3;
    G.tide = 'high';
    // Player wading the flooded sandbar on the final lap.
    p.x = 1265; p.y = 425; p.angle = Math.PI;
    p.vx = -118; p.vy = 0; p.speed = 118;
    p.prog = 2 * track.N + 168;
    p.lastIndex = 168;
    p.lap = 3; p.lapStart = 1; p.bestLap = 17.2;
    p.surface = 'flooded';
    giveItem(p, 'bubble');
    p.shield = 5;
    placeKart(G.karts[1], 188, -18, 324, 3);   // rivals take the bay route
    placeKart(G.karts[2], 176, 30, 316, 3);
    placeKart(G.karts[3], 205, 0, 328, 3);
    placeKart(G.karts[4], 150, -28, 310, 3);
    placeKart(G.karts[5], 138, 24, 302, 3);
    placeKart(G.karts[6], 222, -14, 322, 3);
    placeKart(G.karts[7], 128, 6, 296, 3);
    updatePositions();
    seedParticles('splash', p.x, p.y, 26, '#dff6ff', 76);
    showToast('High tide: the shortcut is a trap this lap', 9);
    G.camera = { x: 1240, y: 545, zoom: 0.9 };
  } else if (name === 'finish') {
    G.state = 'finished';
    G.raceTime = 54.6;
    G.tide = tideForLap(track, 3);
    placeKart(p, 7, -18, 356, 3);
    p.prog = TOTAL_LAPS * track.N + 7;
    p.finished = true;
    p.finishTime = 54.6;
    p.bestLap = 17.4;
    giveItem(p, 'starfruit');
    const times = [56.1, 57.0, 58.2, 59.4, 60.8, 62.5, 64.3];
    for (let i = 1; i < 8; i++) {
      placeKart(G.karts[i], 2 - i * 3.2, i % 2 ? 38 : -38, 328, 3);
      G.karts[i].prog = TOTAL_LAPS * track.N + 2 - i * 3.2;
      G.karts[i].finished = true;
      G.karts[i].finishTime = times[i - 1];
      G.karts[i].bestLap = 17.6 + i * 0.35;
    }
    updatePositions();
    confettiBurst(p.x, p.y - 30, 90);
    for (const c of G.particles) { c.life = 2.6; c.vy *= 0.25; }
    G.camera = { x: p.x + 245, y: p.y - 24, zoom: 0.94 };
  }
}

// ------------------------------------------------------------------- input
const input = createInput(canvas, {
  onAnyKey() { G.audio.unlock(); },
  isRacing: () => G.state === 'racing' && !G.paused,
  onConfirm() {
    G.audio.unlock();
    if (G.state === 'menu' || G.state === 'finished') resetRace('countdown');
  },
  onPause() {
    if (G.state === 'racing') G.paused = !G.paused;
  },
  onRestart() {
    if (G.state !== 'menu') resetRace('countdown');
  },
  onMute() {
    const muted = G.audio.toggleMute();
    showToast(muted ? 'Sound off (M)' : 'Sound on (M)');
  },
});

// -------------------------------------------------------------------- loop
let lastTs = performance.now();
function frame(ts) {
  const dt = clamp((ts - lastTs) / 1000, 0, 1 / 30);
  lastTs = ts;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

resetRace(shot ? 'racing' : 'menu');
if (shot) stageShot(shot);
render();
requestAnimationFrame(frame);

// Headless playtest hooks: drive the real update loop with injected
// controls and read back genuine game state.
window.__game = {
  version: 'tidelock-gp-1',
  game: G,
  items: ITEMS,
  startRace(instant = false) {
    resetRace(instant ? 'racing' : 'countdown');
    if (instant) showBanner('GO!', 1);
  },
  step(dt, controls) {
    G.injectedControls = controls ? Object.assign(emptyControls(), controls) : null;
    update(dt);
    G.injectedControls = null;
    render();
  },
  giveItem(id) { giveItem(player(), id); },
  useItem() { return useItem(G, player()); },
  hitPlayer(source = 'coconut') { return hitKart(G, player(), source); },
  setTide(t) { G.tide = t; },
  placePlayer(indexFloat, lateral = 0, lap = 1, speed = 0) {
    placeKart(player(), indexFloat, lateral, speed, lap);
  },
  boostPlayer(seconds = 1, power = 1.35) { startBoost(player(), seconds, power); },
  render,
};
