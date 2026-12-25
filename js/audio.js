// 音はすべて計算で作る。外部の音源は使わず、遊び始める前に全部を用意しておく。
let ctx, out, muted = false;
const buf = {};
const R = 22050;

function rng(seed) { return () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1; }
function wood(len, parts, noise, seed) { // 木を打つ音：減衰する倍音＋短い雑音
  const d = new Float32Array(len * R | 0), r = rng(seed);
  let lp = 0;
  for (let i = 0; i < d.length; i++) {
    const t = i / R; let v = 0;
    for (const [f, a, k] of parts) v += a * Math.sin(6.2832 * f * t) * Math.exp(-k * t);
    lp += (r() - lp) * 0.35;
    d[i] = (v + lp * noise * Math.exp(-90 * t)) * Math.min(1, i / 12);
  }
  return d;
}
function creak() { // きしみ：不規則な間隔のこすれが、胴の響きを鳴らす
  const d = new Float32Array(0.2 * R | 0), r = rng(77);
  let next = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
  const res = (f, q) => [2 * q * Math.cos(6.2832 * f / R), -q * q];
  const [a1, a2] = res(620, 0.985), [b1, b2] = res(1480, 0.975);
  for (let i = 0; i < d.length; i++) {
    let x = 0;
    if (i >= next) { x = 0.6 + 0.4 * r(); next = i + 95 + 40 * r() + i * 0.012; }
    const y = x + a1 * y1 + a2 * y2; y2 = y1; y1 = y;
    const z = x + b1 * z1 + b2 * z2; z2 = z1; z1 = z;
    d[i] = (y * 0.16 + z * 0.12) * Math.sin(Math.PI * i / d.length);
  }
  return d;
}
const RECIPES = {
  creak,
  clack: () => wood(0.28, [[780, .5, 26], [1290, .3, 40], [2110, .16, 60]], 0.9, 11),
  boom: () => wood(0.9, [[74, .9, 5], [122, .5, 8], [251, .28, 16], [520, .15, 30]], 1.1, 23),
  stamp: () => wood(0.3, [[165, .7, 20], [330, .3, 30], [690, .12, 50]], 0.8, 31),
  pop: () => {
    const d = new Float32Array(0.12 * R | 0); let p = 0;
    for (let i = 0; i < d.length; i++) { const t = i / R; p += 6.2832 * (320 + 3600 * t) / R; d[i] = 0.4 * Math.sin(p) * Math.exp(-28 * t); }
    return d;
  },
  good: () => {
    const d = new Float32Array(0.6 * R | 0);
    [[0, 784], [0.09, 1175]].forEach(([s, f]) => {
      for (let i = s * R | 0; i < d.length; i++) { const t = i / R - s; d[i] += 0.26 * (Math.sin(6.2832 * f * t) + .35 * Math.sin(6.2832 * f * 3.9 * t) * Math.exp(-30 * t)) * Math.exp(-9 * t) * Math.min(1, t * 400); }
    });
    return d;
  },
};
export const SOUND_NAMES = Object.keys(RECIPES);

export function openAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try { ctx = new AC({ latencyHint: 'interactive' }); } catch { return; }
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.8;
  out.connect(ctx.destination);
}
export function loadSound(name) {
  if (!ctx) return;
  const d = RECIPES[name]();
  buf[name] = ctx.createBuffer(1, d.length, R);
  buf[name].getChannelData(0).set(d);
}
/** 指やキーの操作の中で呼ぶ（スマホの再生制限を解くため） */
export function unlock() { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.8; }
export function play(name, rate = 1, vol = 1) {
  if (!ctx || muted || ctx.state !== 'running' || !buf[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(out); s.start();
}
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume().catch(() => {}); });
