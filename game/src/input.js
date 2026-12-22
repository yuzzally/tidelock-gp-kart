// Keyboard and mouse controls.
// Drive: W A S D or arrows. Drift: SHIFT or SPACE. Item: E or click.
// Pause P, restart R, mute M. Holding the mouse also drives: the kart
// steers toward the pointer side and accelerates while held.
import { emptyControls } from './drive.js';

export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = {
    mouseDown: false, mouseX: 0, mouseY: 0,
    useItemQueued: false,
  };

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
    if (ev.repeat) return;
    keys.add(k);
    hooks.onAnyKey && hooks.onAnyKey(k);
    if (k === 'e') state.useItemQueued = true;
    if (k === 'p') hooks.onPause && hooks.onPause();
    if (k === 'r') hooks.onRestart && hooks.onRestart();
    if (k === 'm') hooks.onMute && hooks.onMute();
    if (k === 'enter') hooks.onConfirm && hooks.onConfirm();
  });
  window.addEventListener('keyup', (ev) => keys.delete(ev.key.toLowerCase()));
  window.addEventListener('blur', () => { keys.clear(); state.mouseDown = false; });

  canvas.addEventListener('pointermove', (ev) => {
    const r = canvas.getBoundingClientRect();
    state.mouseX = (ev.clientX - r.left) / r.width;
    state.mouseY = (ev.clientY - r.top) / r.height;
  });
  canvas.addEventListener('pointerdown', (ev) => {
    state.mouseDown = true;
    hooks.onAnyKey && hooks.onAnyKey('mouse');
    if (ev.button === 0 && hooks.isRacing && hooks.isRacing()) state.useItemQueued = true;
    else hooks.onConfirm && hooks.onConfirm();
  });
  window.addEventListener('pointerup', () => { state.mouseDown = false; });

  function controls() {
    const ctl = emptyControls();
    if (keys.has('w') || keys.has('arrowup')) ctl.throttle = 1;
    if (keys.has('s') || keys.has('arrowdown')) ctl.brake = 1;
    if (keys.has('a') || keys.has('arrowleft')) ctl.steer -= 1;
    if (keys.has('d') || keys.has('arrowright')) ctl.steer += 1;
    if (keys.has('shift') || keys.has(' ')) ctl.drift = true;
    if (state.mouseDown && hooks.isRacing && hooks.isRacing()) {
      ctl.throttle = 1;
      const off = (state.mouseX - 0.5) * 2;
      if (Math.abs(off) > 0.12) ctl.steer = Math.max(-1, Math.min(1, off * 1.6));
    }
    if (state.useItemQueued) { ctl.useItem = true; state.useItemQueued = false; }
    return ctl;
  }

  return { controls, keys, state };
}
