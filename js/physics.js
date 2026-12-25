// 描画に依存しない計算だけを置く。乱数は使わない。
import { CONFIG as C } from './config.js?v=a03f1508cb';

export const limitOf = t => Math.atan(t.w / t.h) * C.limitScale * (t.limit || 1);
// 頭が重い人は、ある角度から急に引っぱられる
const lateOf = (s, t, limit) => t.late ? t.late * Math.max(0, s.th / limit - t.lateFrom) : 0;
export const newLean = () => ({ th: 0, om: 0, t: 0, max: 0, fell: false, done: false });

export function stepHold(s, t, limit) {
  s.t += C.step;
  s.om += (t.push + t.surge * s.t + lateOf(s, t, limit)) * C.step;
  move(s, limit);
}
export function stepRecover(s, t, limit) {
  s.om -= (t.brace + t.spring * Math.max(0, 1 - s.th / limit) - lateOf(s, t, limit) * 0.3) * C.step;
  move(s, limit);
  if (s.th <= 0 && s.om < 0) {
    s.th = 0;
    s.om *= -0.22;
    if (s.om < 0.16) { s.om = 0; s.done = true; }
  }
}
function move(s, limit) {
  s.th += s.om * C.step;
  if (s.th > s.max) s.max = s.th;
  if (s.th >= limit) s.fell = true;
}
/** n刻みだけ押した時点の状態。離した瞬間はこれで計算し直し、画面の更新間隔の影響をなくす */
export function holdFor(n, t, limit) {
  const s = newLean();
  for (let i = 0; i < n && !s.fell; i++) stepHold(s, t, limit);
  return s;
}

// ---- 将棋倒し ----
// 横から見た長方形として扱い、左下の角を軸に回す
function corners(b, th = b.th) {
  const c = Math.cos(th), s = Math.sin(th), px = b.x - b.w / 2;
  return [[px, 0], [px + b.w * c, b.w * s], [px + b.w * c - b.h * s, b.w * s + b.h * c], [px - b.h * s, b.h * c]];
}
function overlap(a, b) {
  const A = corners(a), B = corners(b);
  for (const th of [a.th, b.th]) for (const [ax, ay] of [[Math.cos(th), Math.sin(th)], [-Math.sin(th), Math.cos(th)]]) {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, y] of A) { const d = x * ax + y * ay; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, y] of B) { const d = x * ax + y * ay; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 <= b0 + 1e-4 || b1 <= a0 + 1e-4) return false;
  }
  return true;
}
/** bodies[0]が会長。from番の人から左へ倒す。onHit(番号)=押された / onLand(番号)=机に着いた */
export function startTopple(bodies, from, om) {
  bodies.forEach(b => { b.falling = false; b.landed = false; b.om = 0; });
  bodies[from].falling = true;
  bodies[from].om = Math.max(om, 0.5);
}
export function stepTopple(bodies, from, onHit, onLand) {
  const T = C.topple, dt = C.step;
  for (let i = 0; i <= from; i++) {
    const b = bodies[i];
    if (!b.falling) continue;
    b.om += T.gravity * (0.12 + Math.sin(b.th)) / b.h * 2 * dt;
    b.th += b.om * dt;
    if (b.th >= Math.PI / 2) {
      b.th = Math.PI / 2;
      b.om = b.om > 0.6 ? -b.om * T.bounce : 0;
      if (!b.landed) { b.landed = true; onLand(i); }
    }
    const n = bodies[i - 1];
    if (n && overlap(b, n)) {
      if (!n.falling) { n.falling = true; n.om = Math.max(T.kick, b.om * T.transfer); onHit(i - 1); }
      while (b.th > 0 && overlap(b, n)) b.th -= 0.003;
      b.om = Math.min(b.om, Math.max(n.om, 0));
    }
  }
}
