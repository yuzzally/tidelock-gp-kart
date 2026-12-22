// Synthesised sound only: engine hum, countdown beeps, pickups, boosts,
// hits and a finish jingle. Created on the first user gesture, M mutes.
export function createAudio() {
  let ctx = null, master = null, engine = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter); filter.connect(engineGain); engineGain.connect(master);
    engine.frequency.value = 70;
    engine.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain); gain.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, freq) {
    if (!ctx || muted) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(); src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = freq;
    const gain = ctx.createGain(); gain.gain.value = vol;
    src.connect(filter); filter.connect(gain); gain.connect(master);
    src.start();
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    engine(speedFrac, racing) {
      if (!ctx || !engine) return;
      const target = racing && !muted ? 0.028 + speedFrac * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engine.frequency.setTargetAtTime(65 + speedFrac * 185, ctx.currentTime, 0.06);
    },
    beep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.16); },
    pickup() { tone(660, 0.12, 'sine', 0.2); tone(990, 0.16, 'sine', 0.2, null, 0.09); },
    boost() { noise(0.5, 0.25, 900); tone(220, 0.45, 'sawtooth', 0.1, 660); },
    shield() { tone(520, 0.3, 'sine', 0.18, 780); },
    shieldPop() { tone(780, 0.25, 'sine', 0.2, 300); noise(0.2, 0.15, 1400); },
    drop() { tone(300, 0.18, 'triangle', 0.18, 160); },
    gull() { tone(1250, 0.16, 'square', 0.07, 900); tone(1250, 0.16, 'square', 0.07, 850, 0.18); },
    hit() { noise(0.35, 0.3, 320); tone(160, 0.4, 'triangle', 0.24, 60); },
    lap() { tone(587, 0.16, 'square', 0.13); tone(880, 0.24, 'square', 0.13, null, 0.14); },
    tide() { noise(0.8, 0.16, 500); tone(392, 0.5, 'sine', 0.14, 523); },
    finish() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'square', 0.15, null, i * 0.16));
    },
  };
}
