// Seeded randomness: ?seed=1..9999 gives 9,999 honest circuit variants
// (decoration placement, item-box shuffle, AI skill and name order, kerb
// colours, and the starting tide phase). Same seed, same circuit, every time.
export function mulberry32(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function seededShuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
  }
  return out;
}

export function parseSeed(search) {
  const raw = new URLSearchParams(search || '').get('seed');
  const n = raw == null ? NaN : parseInt(raw, 10);
  if (!isFinite(n)) return null;
  return ((Math.abs(n) - 1) % 9999) + 1;
}
