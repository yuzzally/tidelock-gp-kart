// Painting the coast: a pre-rendered static island (ocean, sand, grass,
// lagoon, kerbed asphalt, decorations) plus dynamic karts, item boxes,
// hazards, gulls, particles, the finish arch and the tide-flooded shortcut.
import {
  VIEW_W, VIEW_H, WORLD_W, WORLD_H, TRACK_HALF, SHORTCUT_HALF,
  SHORTCUT_A, SHORTCUT_B, clamp,
} from './config.js';
import { pointAt } from './track.js';
import { mulberry32 } from './random.js';

function traceLine(ctx, line, close = true) {
  ctx.beginPath();
  ctx.moveTo(line[0].x, line[0].y);
  for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y);
  if (close) ctx.closePath();
}

function blob(ctx, cx, cy, rx, ry, wobble, rng) {
  ctx.beginPath();
  const steps = 42;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const w = 1 + Math.sin(a * 3 + wobble) * 0.035 + Math.sin(a * 7 + wobble * 2) * 0.02;
    const x = cx + Math.cos(a) * rx * w, y = cy + Math.sin(a) * ry * w;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  void rng;
}

export function prerenderStatic(track) {
  const c = document.createElement('canvas');
  c.width = WORLD_W; c.height = WORLD_H;
  const ctx = c.getContext('2d');
  const rng = mulberry32(track.seed * 271828 + 3);

  // Sunset ocean.
  const ocean = ctx.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  ocean.addColorStop(0, '#155e75');
  ocean.addColorStop(0.45, '#0e7490');
  ocean.addColorStop(0.78, '#155e63');
  ocean.addColorStop(1, '#134e4a');
  ctx.fillStyle = ocean;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  for (let i = 0; i < 900; i++) {
    const x = rng() * WORLD_W, y = rng() * WORLD_H;
    ctx.fillStyle = rng() < 0.16 ? 'rgba(255,183,120,0.5)' : 'rgba(255,255,255,0.16)';
    ctx.fillRect(x, y, 6 + rng() * 22, 2);
  }
  // Sun glitter lane.
  const glitter = ctx.createLinearGradient(1500, 0, 2600, 1800);
  glitter.addColorStop(0, 'rgba(255,170,90,0)');
  glitter.addColorStop(0.5, 'rgba(255,170,90,0.20)');
  glitter.addColorStop(1, 'rgba(255,170,90,0)');
  ctx.fillStyle = glitter;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  // Island sand, then grass heart.
  blob(ctx, WORLD_W / 2, WORLD_H / 2, 1225, 815, 1.7, rng);
  ctx.fillStyle = '#f2d492';
  ctx.fill();
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,246,220,0.85)'; ctx.stroke();
  blob(ctx, WORLD_W / 2, WORLD_H / 2, 1135, 725, 4.1, rng);
  const grass = ctx.createRadialGradient(1250, 850, 200, 1300, 900, 1200);
  grass.addColorStop(0, '#5da85c');
  grass.addColorStop(0.6, '#47894e');
  grass.addColorStop(1, '#356b42');
  ctx.fillStyle = grass;
  ctx.fill();
  for (let i = 0; i < 2600; i++) {
    const x = 180 + rng() * (WORLD_W - 360), y = 140 + rng() * (WORLD_H - 280);
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(20,60,30,0.10)';
    ctx.fillRect(x, y, 3 + rng() * 7, 2 + rng() * 4);
  }

  // Lagoon in the island heart.
  blob(ctx, 1235, 1010, 470, 205, 2.6, rng);
  const lagoon = ctx.createRadialGradient(1235, 1010, 60, 1235, 1010, 500);
  lagoon.addColorStop(0, '#67e8f9');
  lagoon.addColorStop(0.7, '#22b8cf');
  lagoon.addColorStop(1, '#0e8fa8');
  ctx.fillStyle = lagoon;
  ctx.fill();
  ctx.lineWidth = 10; ctx.strokeStyle = '#f7e3ac'; ctx.stroke();
  for (let i = 0; i < 130; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng());
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(1235 + Math.cos(a) * r * 430, 1010 + Math.sin(a) * r * 180, 8 + rng() * 18, 2);
  }

  drawShortcutBase(ctx);
  drawTrack(ctx, track, rng);
  drawStartLine(ctx, track);
  for (const d of track.decorations) drawDecoration(ctx, d);
  drawGrandstand(ctx, rng);
  drawLighthouseBase(ctx);
  drawBunting(ctx, track);
  return c;
}

function drawShortcutBase(ctx) {
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT_A[0], SHORTCUT_A[1]);
  ctx.lineTo(SHORTCUT_B[0], SHORTCUT_B[1]);
  ctx.lineWidth = SHORTCUT_HALF * 2 + 26;
  ctx.strokeStyle = '#e9cf96';
  ctx.stroke();
  ctx.lineWidth = SHORTCUT_HALF * 2;
  ctx.strokeStyle = '#f6dfa8';
  ctx.stroke();
  // Packed-sand tyre lines and direction chevrons (raced west, A to B).
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(160,120,60,0.35)';
  for (const off of [-34, 34]) {
    ctx.beginPath();
    ctx.moveTo(SHORTCUT_A[0], SHORTCUT_A[1] + off);
    ctx.lineTo(SHORTCUT_B[0], SHORTCUT_B[1] + off);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(146,104,46,0.55)';
  for (let x = SHORTCUT_A[0] - 130; x > SHORTCUT_B[0] + 60; x -= 150) {
    ctx.beginPath();
    ctx.moveTo(x, SHORTCUT_A[1] - 26);
    ctx.lineTo(x - 42, SHORTCUT_A[1]);
    ctx.lineTo(x, SHORTCUT_A[1] + 26);
    ctx.lineTo(x - 16, SHORTCUT_A[1]);
    ctx.closePath();
    ctx.fill();
  }
}

function drawTrack(ctx, track, rng) {
  const line = track.line;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Kerbs: alternating painted segments wider than the asphalt.
  for (let i = 0; i < line.length; i += 4) {
    ctx.beginPath();
    const a = line[i], b = line[(i + 4) % line.length];
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y);
    ctx.lineWidth = TRACK_HALF * 2 + 22;
    ctx.strokeStyle = track.kerb[Math.floor(i / 4) % 2];
    ctx.stroke();
  }
  traceLine(ctx, line);
  ctx.lineWidth = TRACK_HALF * 2;
  ctx.strokeStyle = '#3d4457';
  ctx.stroke();
  traceLine(ctx, line);
  ctx.lineWidth = TRACK_HALF * 2 - 26;
  ctx.strokeStyle = '#454e63';
  ctx.stroke();
  // Asphalt speckle.
  for (let i = 0; i < 1500; i++) {
    const p = line[Math.floor(rng() * line.length)];
    const off = (rng() - 0.5) * (TRACK_HALF * 2 - 30);
    const x = p.x - Math.sin(p.angle) * off, y = p.y + Math.cos(p.angle) * off;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.13)';
    ctx.fillRect(x, y, 4, 3);
  }
  // Edge lines and centre dashes.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= line.length; i++) {
      const p = line[i % line.length];
      const x = p.x - Math.sin(p.angle) * side * (TRACK_HALF - 9);
      const y = p.y + Math.cos(p.angle) * side * (TRACK_HALF - 9);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,200,0.75)';
  for (let i = 0; i < line.length; i += 9) {
    const p = line[i];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillRect(-13, -3, 26, 6);
    ctx.restore();
  }
}

function drawStartLine(ctx, track) {
  const p = pointAt(track, 0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  const rows = 8, cols = 3, w = (TRACK_HALF * 2) / rows, h = 15;
  for (let r = 0; r < rows; r++) {
    for (let cIdx = 0; cIdx < cols; cIdx++) {
      ctx.fillStyle = (r + cIdx) % 2 ? '#14181f' : '#ffffff';
      ctx.fillRect(-h * 1.5 + cIdx * h, -TRACK_HALF + r * w, h, w);
    }
  }
  ctx.restore();
  // Grid slot paint behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  for (let slot = 0; slot < 8; slot++) {
    const back = 7 + Math.floor(slot / 2) * 5;
    const lat = slot % 2 === 0 ? -42 : 42;
    const g = pointAt(track, -back, lat);
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.strokeRect(-30, -24, 60, 48);
    ctx.restore();
  }
}

function drawDecoration(ctx, d) {
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(d.rot);
  ctx.scale(d.size, d.size);
  if (d.kind === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(10, 12, 34, 15, 0.5, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      ctx.strokeStyle = i % 2 ? '#2f8f4e' : '#3cab5c';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(Math.cos(a) * 26, Math.sin(a) * 26, Math.cos(a) * 44, Math.sin(a) * 44 + 7);
      ctx.stroke();
    }
    ctx.fillStyle = '#8a5a33';
    ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(-6, 5, 5, 0, Math.PI * 2); ctx.arc(6, 6, 5, 0, Math.PI * 2); ctx.fill();
  } else if (d.kind === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(6, 9, 26, 13, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ['#9aa3ad', '#8b95a1', '#a7b0b8', '#7e8894'][d.hue];
    ctx.beginPath();
    ctx.moveTo(-24, 12); ctx.lineTo(-14, -14); ctx.lineTo(6, -20); ctx.lineTo(24, -4); ctx.lineTo(18, 14);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(-14, -14); ctx.lineTo(6, -20); ctx.lineTo(2, -2); ctx.lineTo(-10, 0);
    ctx.closePath(); ctx.fill();
  } else if (d.kind === 'umbrella') {
    const cols = ['#ff6b81', '#4ecdc4', '#ffd60a', '#9b5de5'];
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(8, 10, 30, 14, 0.4, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#ffffff' : cols[d.hue];
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 32, (i / 8) * Math.PI * 2, ((i + 1) / 8) * Math.PI * 2);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#5b3413';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else { // tent
    const cols = ['#ff8c42', '#2ec4b6', '#ef476f', '#ffd60a'];
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(-24, -8, 56, 40);
    ctx.fillStyle = cols[d.hue];
    ctx.fillRect(-30, -22, 60, 44);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * 12 - 3, -22, 6, 44);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-30, -22, 60, 44);
  }
  ctx.restore();
}

function drawGrandstand(ctx, rng) {
  const x = 600, y = 1470, w = 560, h = 120;
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.fillRect(x + 12, y + 16, w, h);
  ctx.fillStyle = '#20304a';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#ffcf3f';
  ctx.fillRect(x, y, w, 26);
  ctx.fillStyle = '#20304a';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TIDELOCK GRANDSTAND', x + w / 2, y + 19);
  const crowd = ['#ff6b81', '#4ecdc4', '#ffd60a', '#ffffff', '#9b5de5', '#57cc5e'];
  for (let row = 0; row < 4; row++) {
    ctx.fillStyle = row % 2 ? '#2b3f5e' : '#243650';
    ctx.fillRect(x + 8, y + 34 + row * 21, w - 16, 19);
    for (let i = 0; i < 46; i++) {
      ctx.fillStyle = crowd[Math.floor(rng() * crowd.length)];
      ctx.beginPath();
      ctx.arc(x + 20 + i * 11.6 + rng() * 4, y + 43 + row * 21 + rng() * 4, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawLighthouseBase(ctx) {
  const x = 2335, y = 835;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x + 16, y + 20, 62, 30, 0.4, 0, Math.PI * 2); ctx.fill();
  for (let i = 3; i >= 0; i--) {
    ctx.fillStyle = i % 2 ? '#ff5a4e' : '#ffffff';
    ctx.beginPath(); ctx.arc(x, y, 13 + i * 7, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#20304a';
  ctx.beginPath(); ctx.arc(x, y, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe66d';
  ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6ea';
  ctx.strokeStyle = '#c9a86a';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x - 58, y + 22, 52, 36, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.moveTo(x - 62, y + 24); ctx.lineTo(x - 32, y + 4); ctx.lineTo(x - 2, y + 24);
  ctx.closePath(); ctx.fill();
}

function drawBunting(ctx, track) {
  const cols = ['#ff5a4e', '#ffd60a', '#2ec4b6', '#4ea8ff', '#ff6b81'];
  for (let i = 0; i < 40; i++) {
    const p = pointAt(track, -46 + i * 2.4, i % 2 ? -128 : 128);
    ctx.fillStyle = cols[i % cols.length];
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.beginPath();
    ctx.moveTo(-9, 0); ctx.lineTo(9, 0); ctx.lineTo(0, 18);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ---------------------------------------------------------------- dynamic
export function drawScene(ctx, G) {
  const cam = G.camera;
  ctx.fillStyle = '#0b3b4a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  ctx.drawImage(G.staticCanvas, 0, 0);
  drawTideWater(ctx, G);
  drawBuoys(ctx, G);
  for (const box of G.boxes) if (box.active) drawItemBox(ctx, G, box);
  for (const hz of G.hazards) drawCoconut(ctx, hz);
  drawParticles(ctx, G, false);
  const sorted = G.karts.slice().sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, G, kart);
  for (const gull of G.gulls) drawGull(ctx, gull);
  drawParticles(ctx, G, true);
  drawFinishArch(ctx, G);
  drawShortcutSigns(ctx, G);
  drawLighthouseBeam(ctx, G);
  ctx.restore();
  drawSunsetVignette(ctx);
}

function drawTideWater(ctx, G) {
  if (G.tide !== 'high') return;
  const t = G.time;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(SHORTCUT_A[0], SHORTCUT_A[1]);
  ctx.lineTo(SHORTCUT_B[0], SHORTCUT_B[1]);
  ctx.lineWidth = SHORTCUT_HALF * 2 + 18;
  ctx.strokeStyle = 'rgba(14,116,144,0.78)';
  ctx.stroke();
  ctx.lineWidth = SHORTCUT_HALF * 2 - 12;
  ctx.strokeStyle = 'rgba(34,184,207,0.72)';
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 22; i++) {
    const x = SHORTCUT_B[0] + 40 + i * 44 + Math.sin(t * 1.7 + i) * 8;
    const y = SHORTCUT_A[1] + Math.sin(i * 2.3) * 38;
    ctx.beginPath();
    ctx.moveTo(x - 16, y);
    ctx.quadraticCurveTo(x, y - 7, x + 16, y);
    ctx.stroke();
  }
}

function drawBuoys(ctx, G) {
  for (const b of G.track.buoys) {
    const bob = Math.sin(G.time * 1.6 + b.phase) * 3;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(b.x + 4, b.y + bob + 6, b.r + 3, b.r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(b.x, b.y + bob, b.r * 0.45, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawItemBox(ctx, G, box) {
  const bob = Math.sin(G.time * 3 + box.phase) * 4;
  const pulse = 1 + Math.sin(G.time * 4 + box.phase) * 0.07;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(255,214,10,0.28)';
  ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(G.time * 2 + box.phase) * 0.16);
  const grad = ctx.createLinearGradient(-18, -18, 18, 18);
  grad.addColorStop(0, '#ffe66d');
  grad.addColorStop(0.55, '#ffb703');
  grad.addColorStop(1, '#fb8500');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fff3c4';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(-18, -18, 36, 36, 9);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7c4a03';
  drawStar(ctx, 0, 0, 11, 5);
  ctx.restore();
}

export function drawStar(ctx, x, y, r, inner) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 ? inner : r;
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawCoconut(ctx, hz) {
  ctx.save();
  ctx.translate(hz.x, hz.y);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(4, 7, 17, 9, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(hz.spin);
  ctx.fillStyle = '#7f5539';
  ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5c3d27';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, 10, 0.4, 2.4); ctx.stroke();
  ctx.fillStyle = '#3d2817';
  for (const [x, y] of [[-5, -4], [5, -4], [0, 4]]) {
    ctx.beginPath(); ctx.arc(x, y, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGull(ctx, gull) {
  const flap = Math.sin(gull.flap) * 16;
  ctx.save();
  ctx.translate(gull.x, gull.y);
  ctx.fillStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.ellipse(8, 20, 26, 10, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(gull.angle);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, side * 4);
    ctx.quadraticCurveTo(-8, side * (24 + flap), -26, side * (34 + flap));
    ctx.quadraticCurveTo(-12, side * 12, 4, side * 8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 9, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(17, 0, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fb8500';
  ctx.beginPath(); ctx.moveTo(23, -3); ctx.lineTo(34, 0); ctx.lineTo(23, 3); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#14181f';
  ctx.beginPath(); ctx.arc(19, -2, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawParticles(ctx, G, front) {
  for (const p of G.particles) {
    const isFront = p.kind === 'confetti' || p.kind === 'spark';
    if (isFront !== front) continue;
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.globalAlpha = a * (p.kind === 'smoke' || p.kind === 'dust' ? 0.5 : 0.95);
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (p.kind === 'smoke' ? (1.6 - a * 0.6) : 1), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawKart(ctx, G, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(5, 9, 32, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle + kart.spinAngle);

  // Wheels.
  ctx.fillStyle = '#14181f';
  for (const [wx, wy] of [[16, -19], [16, 19], [-17, -20], [-17, 20]]) {
    ctx.save();
    ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(kart.steerVis * 0.42);
    ctx.beginPath(); ctx.roundRect(-10, -6, 20, 12, 5); ctx.fill();
    ctx.fillStyle = '#3d4457';
    ctx.beginPath(); ctx.roundRect(-6, -3, 12, 6, 3); ctx.fill();
    ctx.fillStyle = '#14181f';
    ctx.restore();
  }
  // Body: tapered nose, side pods, cockpit.
  ctx.fillStyle = kart.body;
  ctx.strokeStyle = kart.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(28, -13, 12, -16);
  ctx.lineTo(-14, -18);
  ctx.quadraticCurveTo(-27, -17, -27, -7);
  ctx.lineTo(-27, 7);
  ctx.quadraticCurveTo(-27, 17, -14, 18);
  ctx.lineTo(12, 16);
  ctx.quadraticCurveTo(28, 13, 30, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.roundRect(-26, -21, 12, 42, 4); ctx.fill();   // spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.roundRect(6, -4, 22, 8, 4); ctx.fill();      // nose stripe
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-6, 0, 15, 12, 0, 0, Math.PI * 2); ctx.fill();
  // Driver torso and helmet.
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-8, 0, 10, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-4, 0, 9.5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = kart.body;
  ctx.fillRect(-13, -2.5, 18, 5);
  ctx.fillStyle = '#20304a';
  ctx.beginPath(); ctx.ellipse(2, 0, 4.5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  // Number roundel.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(14, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#20304a';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.id + 1), 14, 0.5);
  if (kart.flash > 0) {
    ctx.globalAlpha = kart.flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, 0, 32, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // Shield bubble and identity marker sit above the kart, unrotated.
  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(78,205,196,0.20)';
    ctx.strokeStyle = 'rgba(160,255,245,0.9)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, 40 + Math.sin(G.time * 6) * 2, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-14, -16, 10, 5, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (kart.isPlayer) {
    const bob = Math.sin(G.time * 5) * 4;
    ctx.fillStyle = '#ffcf3f';
    ctx.strokeStyle = '#20304a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(kart.x, kart.y - 44 + bob);
    ctx.lineTo(kart.x - 11, kart.y - 62 + bob);
    ctx.lineTo(kart.x + 11, kart.y - 62 + bob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (G.state === 'racing' && G.raceTime > 2.5) {
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const w = ctx.measureText(kart.name).width + 14;
    ctx.fillStyle = 'rgba(16,24,40,0.62)';
    ctx.beginPath(); ctx.roundRect(kart.x - w / 2, kart.y - 52, w, 19, 9); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(kart.name, kart.x, kart.y - 38);
  }
}

function drawFinishArch(ctx, G) {
  const p = pointAt(G.track, 0, 0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle);
  // Posts.
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(8, side * (TRACK_HALF + 26) + 8, 20, 14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = side < 0 ? '#ff5a4e' : '#2ec4b6';
    ctx.beginPath(); ctx.arc(0, side * (TRACK_HALF + 26), 17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(0, side * (TRACK_HALF + 26), 9, 0, Math.PI * 2); ctx.fill();
  }
  // Banner across the track with a soft shadow so it reads as overhead.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.roundRect(-16, -TRACK_HALF - 30, 52, (TRACK_HALF + 30) * 2, 12); ctx.fill();
  const grad = ctx.createLinearGradient(0, -TRACK_HALF, 0, TRACK_HALF);
  grad.addColorStop(0, '#ff5a4e');
  grad.addColorStop(0.5, '#ffcf3f');
  grad.addColorStop(1, '#2ec4b6');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#20304a';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-24, -TRACK_HALF - 34, 48, (TRACK_HALF + 34) * 2, 12);
  ctx.fill(); ctx.stroke();
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillStyle = '#20304a';
  ctx.font = '900 34px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('TIDELOCK GP', 0, 1);
  ctx.restore();
  // Checker flags on the banner ends.
  for (const side of [-1, 1]) {
    for (let r = 0; r < 3; r++) {
      for (let cIdx = 0; cIdx < 2; cIdx++) {
        ctx.fillStyle = (r + cIdx) % 2 ? '#14181f' : '#ffffff';
        ctx.fillRect(-20 + cIdx * 13, side * (TRACK_HALF + 6) + (side < 0 ? r * 9 - 27 : r * 9), 13, 9);
      }
    }
  }
  ctx.restore();
}

function drawShortcutSigns(ctx, G) {
  const low = G.tide === 'low';
  for (const [x, y, label] of [
    [SHORTCUT_A[0] + 30, SHORTCUT_A[1] - 108, low ? 'SHORTCUT OPEN' : 'SHORTCUT FLOODED'],
    [SHORTCUT_B[0] - 30, SHORTCUT_B[1] - 108, low ? 'SANDBAR OPEN' : 'SANDBAR FLOODED'],
  ]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.roundRect(-86, -20 + 6, 172, 42, 10); ctx.fill();
    ctx.fillStyle = low ? '#1d7a4f' : '#0e5a74';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.roundRect(-86, -22, 172, 42, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, 0);
    ctx.restore();
  }
}

function drawLighthouseBeam(ctx, G) {
  const x = 2335, y = 835;
  const a = G.time * 0.45;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  const grad = ctx.createLinearGradient(0, 0, 420, 0);
  grad.addColorStop(0, 'rgba(255,230,140,0.34)');
  grad.addColorStop(1, 'rgba(255,230,140,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(420, -52); ctx.lineTo(420, 52);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawSunsetVignette(ctx) {
  const grad = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.42, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(30,16,48,0.30)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const warm = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  warm.addColorStop(0, 'rgba(255,150,80,0.10)');
  warm.addColorStop(0.5, 'rgba(255,150,80,0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}
