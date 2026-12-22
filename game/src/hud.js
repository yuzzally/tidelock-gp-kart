// Heads-up display: lap counter, position, timer, tide state, minimap,
// item slot, speed and drift charge, plus menu, countdown and results.
import { VIEW_W, VIEW_H, WORLD_W, WORLD_H, TOTAL_LAPS, SHORTCUT_A, SHORTCUT_B, clamp, fmtTime } from './config.js';
import { ITEMS } from './items.js';
import { drawStar } from './render.js';

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = 'rgba(13,22,38,0.78)';
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#ffffff', align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = weight + ' ' + size + 'px system-ui, sans-serif';
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function drawHud(ctx, G) {
  const player = G.karts[0];
  if (G.state === 'menu') { drawMenu(ctx, G); return; }
  drawRacePanel(ctx, G, player);
  drawTidePill(ctx, G);
  if (G.state !== 'finished') {
    drawMinimap(ctx, G);
    drawItemSlot(ctx, G, player);
    drawSpeed(ctx, G, player);
  }
  if (G.toastTimer > 0 && G.toast) {
    const w = Math.max(300, G.toast.length * 11 + 50);
    panel(ctx, VIEW_W / 2 - w / 2, VIEW_H - 118, w, 44, 22);
    text(ctx, G.toast, VIEW_W / 2, VIEW_H - 95, 20, '#ffe66d', 'center');
  }
  if (G.bannerTimer > 0 && G.banner && G.state !== 'finished') {
    ctx.globalAlpha = clamp(G.bannerTimer, 0, 1);
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(13,22,38,0.85)';
    ctx.strokeText(G.banner, VIEW_W / 2, 158);
    text(ctx, G.banner, VIEW_W / 2, 158, 54, '#ffffff', 'center', 900);
    ctx.globalAlpha = 1;
  }
  if (G.state === 'countdown') drawCountdown(ctx, G);
  if (G.paused && G.state === 'racing') drawPause(ctx);
  if (G.state === 'finished') drawResults(ctx, G);
}

function drawRacePanel(ctx, G, player) {
  panel(ctx, 22, 20, 252, 118);
  text(ctx, 'LAP', 44, 48, 19, '#9fd8e8');
  text(ctx, Math.min(player.lap, TOTAL_LAPS) + '/' + TOTAL_LAPS, 118, 50, 44, '#ffffff');
  text(ctx, 'POS', 44, 102, 19, '#9fd8e8');
  text(ctx, player.position + '/8', 118, 104, 40, '#ffcf3f');
  text(ctx, fmtTime(G.raceTime), 262, 50, 21, '#ffffff', 'right');
  text(ctx, 'BEST ' + fmtTime(player.bestLap), 262, 82, 15, '#c7d7e8', 'right', 700);
  text(ctx, 'SEED ' + G.seed, 262, 108, 14, '#8fb3c9', 'right', 700);
}

function drawTidePill(ctx, G) {
  const low = G.tide === 'low';
  const label = low ? 'TIDE: LOW - shortcut open' : 'TIDE: HIGH - shortcut flooded';
  const w = 430;
  ctx.fillStyle = low ? 'rgba(20,101,62,0.88)' : 'rgba(10,74,104,0.9)';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(VIEW_W / 2 - w / 2, 20, w, 46, 23);
  ctx.fill(); ctx.stroke();
  // Wave glyph.
  ctx.strokeStyle = '#bff3ff';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (const dy of [-7, 5]) {
    ctx.beginPath();
    const cx = VIEW_W / 2 - w / 2 + 38, cy = 43 + dy;
    ctx.moveTo(cx - 16, cy);
    ctx.quadraticCurveTo(cx - 8, cy - 8, cx, cy);
    ctx.quadraticCurveTo(cx + 8, cy + 8, cx + 16, cy);
    ctx.stroke();
  }
  text(ctx, label, VIEW_W / 2 + 22, 44, 21, '#ffffff', 'center', 900);
}

function drawMinimap(ctx, G) {
  const w = 252, h = 176, x = VIEW_W - w - 22, y = 20;
  panel(ctx, x, y, w, h);
  const sx = (wx) => x + 14 + (wx / WORLD_W) * (w - 28);
  const sy = (wy) => y + 12 + (wy / WORLD_H) * (h - 24);
  // Shortcut chord first, dashed, so the tide choice reads on the map.
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = G.tide === 'low' ? '#ffd60a' : '#38bdf8';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(sx(SHORTCUT_A[0]), sy(SHORTCUT_A[1]));
  ctx.lineTo(sx(SHORTCUT_B[0]), sy(SHORTCUT_B[1]));
  ctx.stroke();
  ctx.restore();
  ctx.beginPath();
  G.track.line.forEach((p, i) => {
    if (i === 0) ctx.moveTo(sx(p.x), sy(p.y)); else ctx.lineTo(sx(p.x), sy(p.y));
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#3d4457';
  ctx.lineWidth = 4;
  ctx.stroke();
  for (const kart of G.karts) {
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(0,0,0,0.45)';
    ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
    ctx.beginPath();
    ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
  text(ctx, 'MAP', x + 16, y + h - 16, 13, '#9fd8e8', 'left', 800);
}

function drawItemSlot(ctx, G, player) {
  const x = 22, y = VIEW_H - 142, w = 300, h = 120;
  panel(ctx, x, y, w, h);
  text(ctx, 'ITEM  [E]', x + 20, y + 24, 16, '#9fd8e8');
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(x + 18, y + 40, 64, 64, 14); ctx.fill();
    drawItemIcon(ctx, item.icon, x + 50, y + 72, 24, item.color);
    text(ctx, item.name, x + 98, y + 58, 21, '#ffffff');
    text(ctx, item.blurb, x + 98, y + 84, 13.5, '#c7d7e8', 'left', 600);
    if (player.itemCharges > 1) {
      text(ctx, 'x' + player.itemCharges, x + w - 18, y + 26, 24, '#ffd60a', 'right', 900);
    }
  } else {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.setLineDash([7, 6]);
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.roundRect(x + 18, y + 40, 64, 64, 14); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'Drive through a gold', x + 98, y + 58, 17, '#c7d7e8', 'left', 650);
    text(ctx, 'star box to pick one up', x + 98, y + 82, 17, '#c7d7e8', 'left', 650);
  }
  if (player.shield > 0) {
    text(ctx, 'SHIELD ' + player.shield.toFixed(0) + 's', x + w - 18, y + 24, 15, '#7ff0e2', 'right', 900);
  }
}

export function drawItemIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  if (icon === 'pepper') {
    ctx.rotate(0.6);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.8);
    ctx.quadraticCurveTo(s * 0.95, -s * 0.55, s * 0.55, s * 0.45);
    ctx.quadraticCurveTo(s * 0.3, s * 0.95, -s * 0.35, s * 0.9);
    ctx.quadraticCurveTo(s * 0.25, s * 0.3, -s * 0.45, -s * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f8f4e';
    ctx.beginPath(); ctx.ellipse(-s * 0.25, -s * 0.8, s * 0.42, s * 0.2, -0.5, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'bubble') {
    ctx.fillStyle = 'rgba(78,205,196,0.35)';
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.85, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-s * 0.32, -s * 0.36, s * 0.3, s * 0.15, -0.7, 0, Math.PI * 2); ctx.fill();
  } else if (icon === 'coconut') {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(0, 0, s * 0.82, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3d2817';
    for (const [dx, dy] of [[-0.3, -0.25], [0.3, -0.25], [0, 0.3]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, s * 0.13, 0, Math.PI * 2); ctx.fill();
    }
  } else if (icon === 'gull') {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, side * s * 0.15);
      ctx.quadraticCurveTo(-s * 0.3, side * s * 0.95, -s * 1.0, side * s * 1.05);
      ctx.quadraticCurveTo(-s * 0.45, side * s * 0.4, s * 0.15, side * s * 0.3);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.75, s * 0.34, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fb8500';
    ctx.beginPath();
    ctx.moveTo(s * 0.7, -s * 0.12); ctx.lineTo(s * 1.15, 0); ctx.lineTo(s * 0.7, s * 0.12);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.fillStyle = color;
    drawStar(ctx, 0, 0, s, s * 0.48);
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpeed(ctx, G, player) {
  const x = VIEW_W - 274, y = VIEW_H - 142, w = 252, h = 120;
  panel(ctx, x, y, w, h);
  const kmh = Math.round(Math.abs(player.speed) * 0.42);
  text(ctx, String(kmh), x + w - 68, y + 44, 46, '#ffffff', 'right', 900);
  text(ctx, 'km/h', x + w - 18, y + 56, 17, '#9fd8e8', 'right', 800);
  // Drift charge bar: yellow at mini-turbo, blue at super.
  text(ctx, 'DRIFT', x + 20, y + 84, 14, '#9fd8e8');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x + 20, y + 96, w - 40, 13, 7); ctx.fill();
  const frac = clamp(player.driftCharge / 1.35, 0, 1);
  if (frac > 0) {
    ctx.fillStyle = player.driftCharge >= 1.35 ? '#4ea8ff' : player.driftCharge >= 0.55 ? '#ffcf3f' : '#e2e8f0';
    ctx.beginPath(); ctx.roundRect(x + 20, y + 96, (w - 40) * frac, 13, 7); ctx.fill();
  }
  if (player.boost > 0) text(ctx, 'BOOST!', x + 20, y + 34, 22, '#ffb703', 'left', 900);
  else if (player.drifting) text(ctx, 'DRIFTING', x + 20, y + 34, 19, '#bff3ff', 'left', 900);
}

function drawCountdown(ctx, G) {
  const t = G.countdown;
  const label = t > 0.55 ? String(Math.ceil(t - 0.55)) : 'GO!';
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2 - 90);
  const scale = 1 + Math.max(0, (t % 1)) * 0.12;
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(13,22,38,0.72)';
  ctx.beginPath(); ctx.arc(0, 0, label === 'GO!' ? 104 : 84, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = label === 'GO!' ? '#57cc5e' : '#ffcf3f';
  ctx.lineWidth = 7; ctx.stroke();
  text(ctx, label, 0, 4, label === 'GO!' ? 74 : 96, '#ffffff', 'center', 900);
  ctx.restore();
  text(ctx, 'WASD / arrows drive - SHIFT drift - E item', VIEW_W / 2, VIEW_H - 34, 19, '#ffffff', 'center', 750);
}

function drawMenu(ctx, G) {
  ctx.fillStyle = 'rgba(10,18,34,0.42)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 700, h = 470, x = VIEW_W / 2 - w / 2, y = 92;
  panel(ctx, x, y, w, h, 24);
  text(ctx, 'TIDELOCK GP', VIEW_W / 2, y + 66, 68, '#ffcf3f', 'center', 900);
  text(ctx, 'The tide redraws the shortcut every lap.', VIEW_W / 2, y + 118, 24, '#ffffff', 'center', 750);
  text(ctx, 'Last lap\'s fast line is this lap\'s trap.', VIEW_W / 2, y + 150, 24, '#bff3ff', 'center', 750);
  const lines = [
    '8 karts - 3 laps - 24 item boxes - 5 comeback items',
    '9,999 seeded circuits: add ?seed=1 to 9999 to the address',
    '',
    'W A S D / arrows   drive        SHIFT / SPACE   drift, release for turbo',
    'E / click   use item            P pause   R restart   M mute',
    'Mouse hold also drives toward the pointer.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, VIEW_W / 2, y + 198 + i * 31, 19, i === 0 ? '#ffe66d' : '#dbeafe', 'center', 700);
  });
  const pulse = 1 + Math.sin(G.time * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW_W / 2, y + h - 52);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath(); ctx.roundRect(-190, -30, 380, 60, 30); ctx.fill();
  text(ctx, 'PRESS ENTER OR CLICK TO RACE', 0, 1, 21, '#ffffff', 'center', 900);
  ctx.restore();
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(10,18,34,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PAUSED', VIEW_W / 2, VIEW_H / 2 - 30, 64, '#ffffff', 'center', 900);
  text(ctx, 'P resume - R restart - M mute', VIEW_W / 2, VIEW_H / 2 + 28, 22, '#dbeafe', 'center', 700);
}

function drawResults(ctx, G) {
  const w = 560, h = 520, x = VIEW_W - w - 46, y = 104;
  panel(ctx, x, y, w, h, 24);
  const player = G.karts[0];
  text(ctx, 'FINISH - ' + ordinal(player.position) + ' PLACE', x + w / 2, y + 48, 40, '#ffcf3f', 'center', 900);
  text(ctx, 'Your time ' + fmtTime(player.finishTime) + '   Best lap ' + fmtTime(player.bestLap),
    x + w / 2, y + 92, 20, '#ffffff', 'center', 750);
  const order = G.karts.slice().sort((a, b) => a.position - b.position);
  order.forEach((kart, i) => {
    const ry = y + 140 + i * 40;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,207,63,0.20)';
      ctx.beginPath(); ctx.roundRect(x + 22, ry - 17, w - 44, 36, 10); ctx.fill();
    }
    text(ctx, String(i + 1), x + 48, ry, 22, '#ffffff', 'center', 900);
    ctx.fillStyle = kart.body;
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x + 72, ry - 11, 34, 22, 6); ctx.fill(); ctx.stroke();
    text(ctx, kart.name, x + 122, ry, 21, '#ffffff', 'left', 800);
    const shown = kart.finishTime != null ? fmtTime(kart.finishTime) : 'racing...';
    text(ctx, shown, x + w - 36, ry, 20, '#c7d7e8', 'right', 700);
  });
  text(ctx, 'Press R or ENTER to race again', x + w / 2, y + h - 34, 20, '#ffe66d', 'center', 850);
}

export function ordinal(n) {
  return n === 1 ? '1ST' : n === 2 ? '2ND' : n === 3 ? '3RD' : n + 'TH';
}
