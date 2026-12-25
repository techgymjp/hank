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
// ---- 曲 ----  木琴ふうの短い繰り返し。最後の音の余韻は先頭へ回し、つなぎ目を消す
function tune(bpm, notes, bass, tap) {
  const beat = 60 / bpm / 2, steps = notes.length, n = Math.round(steps * beat * R), d = new Float32Array(n), r = rng(5);
  const hit = (step, midi, vol, k, ring) => {
    const f = 440 * 2 ** ((midi - 69) / 12), s = Math.round(step * beat * R), len = ring * R | 0;
    const w1 = 6.2832 * f / R, w2 = w1 * 3.93;
    for (let i = 0; i < len; i++) { const t = i / R; d[(s + i) % n] += vol * Math.min(1, i / 40) * (Math.sin(w1 * i) * Math.exp(-k * t) + .22 * Math.sin(w2 * i) * Math.exp(-k * 4 * t)); }
  };
  notes.forEach((m, i) => { if (m) hit(i, m, .17, 9, .45); });
  bass.forEach((m, i) => { if (m) hit(i * 2, m, .24, 6, .6); });
  for (let i = 0; i < steps; i++) if (tap[i % tap.length]) { const s = Math.round(i * beat * R); for (let j = 0; j < 500; j++) d[(s + j) % n] += r() * .05 * tap[i % tap.length] * Math.exp(-j / 90); }
  return d;
}
RECIPES.day = () => tune(116,
  [72, 0, 76, 79, 0, 76, 81, 0, 79, 0, 76, 0, 74, 76, 0, 0, 72, 0, 76, 79, 0, 81, 84, 0, 81, 79, 0, 76, 74, 0, 72, 0,
   69, 0, 72, 76, 0, 72, 77, 0, 76, 0, 72, 0, 71, 74, 0, 0, 72, 0, 76, 79, 0, 81, 79, 76, 74, 0, 79, 0, 72, 0, 0, 0],
  [48, 55, 48, 55, 48, 55, 50, 55, 48, 55, 48, 55, 53, 55, 48, 55, 45, 52, 45, 52, 41, 48, 43, 50, 48, 55, 48, 55, 43, 50, 48, 0], [1, 0, .5, 0]);
RECIPES.night = () => tune(100,
  [69, 0, 0, 72, 0, 76, 0, 0, 74, 72, 0, 69, 0, 0, 67, 0, 69, 0, 0, 72, 0, 77, 76, 0, 74, 0, 71, 0, 0, 0, 0, 0,
   69, 0, 0, 72, 0, 76, 0, 79, 77, 76, 0, 74, 0, 72, 0, 0, 71, 0, 74, 0, 68, 0, 71, 0, 69, 0, 0, 0, 0, 0, 0, 0],
  [45, 52, 45, 52, 43, 50, 43, 50, 41, 48, 41, 48, 40, 47, 40, 47, 45, 52, 45, 52, 41, 48, 41, 48, 40, 47, 40, 44, 45, 52, 45, 0], [.8, 0, 0, .5]);
RECIPES.drum = () => { // 太鼓
  const d = new Float32Array(.6 * R | 0), r = rng(41); let p = 0, lp = 0;
  for (let i = 0; i < d.length; i++) { const t = i / R; p += 6.2832 * (62 + 95 * Math.exp(-22 * t)) / R; lp += (r() - lp) * .4; d[i] = .95 * Math.sin(p) * Math.exp(-6.5 * t) + lp * .7 * Math.exp(-55 * t); }
  return d;
};
RECIPES.cheer = () => { // 見事：駆け上がる和音と、はじけるシンバル
  const d = new Float32Array(1.0 * R | 0), r = rng(67); let hp = 0;
  [[0, 523], [.05, 659], [.1, 784], [.15, 1047], [.15, 1319]].forEach(([s, f]) => { for (let i = s * R | 0; i < d.length; i++) { const t = i / R - s; d[i] += .15 * (Math.sin(6.2832 * f * t) + .4 * Math.sin(12.566 * f * t) + .2 * Math.sin(18.85 * f * t)) * Math.exp(-5 * t) * Math.min(1, t * 500); } });
  for (let i = 0; i < d.length; i++) { const x = r(); hp += (x - hp) * .6; d[i] += (x - hp) * .3 * Math.exp(-6 * i / R); }
  return d;
};
RECIPES.record = () => { // 新記録
  const d = new Float32Array(1.1 * R | 0);
  [[0, 784], [.1, 988], [.2, 1175], [.32, 1568]].forEach(([s, f]) => { for (let i = s * R | 0; i < d.length; i++) { const t = i / R - s; d[i] += .2 * Math.sin(6.2832 * f * t) * Math.exp(-5 * t) * Math.min(1, t * 400); } });
  return d;
};
RECIPES.drop = () => { // 会長がゆっくり倒れる間の、下がっていく音
  const d = new Float32Array(1.7 * R | 0); let p = 0;
  for (let i = 0; i < d.length; i++) { const k = i / d.length; p += 6.2832 * (330 - 230 * k) / R; d[i] = .16 * (Math.sin(p) + .3 * Math.sin(2 * p)) * Math.min(1, k * 12) * (1 - k); }
  return d;
};
RECIPES.paper = () => { // 書類をめくる
  const d = new Float32Array(.32 * R | 0), r = rng(9); let lp = 0;
  for (let i = 0; i < d.length; i++) { const k = i / d.length, x = r(); lp += (x - lp) * .5; d[i] = (x - lp) * .3 * Math.sin(Math.PI * k) * (.5 + .5 * Math.sin(k * 40)); }
  return d;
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
  let peak = 0; for (const v of d) peak = Math.max(peak, Math.abs(v));
  if (peak > .95) for (let i = 0; i < d.length; i++) d[i] *= .95 / peak;   // 音割れを防ぐ
  buf[name] = ctx.createBuffer(1, d.length, R);
  buf[name].getChannelData(0).set(d);
}
let held = false;                    // ポーズ中と広告の間は鳴らさない
export function hold(on) { held = on; if (ctx) on ? ctx.suspend() : ctx.resume().catch(() => {}); }
/** 指やキーの操作の中で呼ぶ（スマホの再生制限を解くため） */
export function unlock() { if (ctx && !held && ctx.state !== 'running') ctx.resume().catch(() => {}); }
export function setMuted(m) { muted = m; if (out) out.gain.value = m ? 0 : 0.8; }
export function play(name, rate = 1, vol = 1) {
  if (!ctx || muted || ctx.state !== 'running' || !buf[name]) return;
  const s = ctx.createBufferSource(), g = ctx.createGain();
  s.buffer = buf[name]; s.playbackRate.value = rate; g.gain.value = vol;
  s.connect(g).connect(out); s.start();
}
let song = null, songGain = null;
/** 曲を流す。name=null で止める */
export function music(name) {
  if (song) { const s = song; songGain.gain.setTargetAtTime(0, ctx.currentTime, .05); s.stop(ctx.currentTime + .3); song = null; }
  if (!ctx || !name || !buf[name]) return;
  song = ctx.createBufferSource(); song.buffer = buf[name]; song.loop = true;
  songGain = ctx.createGain(); songGain.gain.value = .5;
  song.connect(songGain).connect(out); song.start();
}
/** 限界に近づくほど曲を引っこめ、きしみを目立たせる（1=ふつう 0=無音） */
export function hush(v) { if (song) songGain.gain.setTargetAtTime(.5 * v, ctx.currentTime, .06); }
document.addEventListener('visibilitychange', () => { if (ctx) document.hidden || held ? ctx.suspend() : ctx.resume().catch(() => {}); });
