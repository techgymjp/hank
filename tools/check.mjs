// 確認用： node tools/check.mjs  物理の手ごたえ、再現性、文言の抜けを調べる
import assert from 'node:assert';
import { CONFIG as C } from '../js/config.js';
import { limitOf, holdFor, stepRecover, startTopple, stepTopple } from '../js/physics.js';
import { judge, dealPrefs, tired, rankOf } from '../js/score.js';
import { TEXT, LANGS, KEYS } from '../js/i18n.js';
const d = r => +(r * 57.2958).toFixed(1);
for (const [k, t] of Object.entries(C.types)) {
  if (t.square) continue;
  const L = limitOf(t); let ok = 0, best, bestTime;
  for (let n = 0; n < 1000; n++) {
    const run = () => { const s = holdFor(n, t, L); let m = 0; while (!s.fell && !s.done && m < 5000) { stepRecover(s, t, L); m++; } return [s, m]; };
    const [a, m] = run(); assert.deepEqual(a, run()[0]); assert(m < 5000);
    if (a.fell) break; ok = n; best = a.max; bestTime = m;
  }
  let h = 0; while (!holdFor(h, t, L).fell) h++;
  console.log(k, '限界', d(L), '最長で押せる秒', (ok * C.step).toFixed(3), 'その角度', d(best), '戻る秒', (bestTime * C.step).toFixed(2), '押し続けて倒れる秒', (h * C.step).toFixed(2));
}
for (let from = 1; from < C.staff.length; from++) {
  let x = 0, prev = 0;
  const b = C.staff.map((s, i) => { const t = C.types[s.type]; if (i) x += prev + C.gap + t.w / 2; prev = t.w / 2; return { x, w: t.w, h: t.h, th: 0, om: 0 }; });
  b[from].th = limitOf(C.types[C.staff[from].type]); startTopple(b, from, .7);
  let hits = 0, end = 0, first = 0, n = 0;
  while (!end && n < 5000) { n++; stepTopple(b, from, i => { hits++; if (!i) first = n; }, i => { if (!i) end = n; }); }
  assert.equal(hits, from); assert(end);
  if (from === 9 || from === 1) console.log(from, '人倒し：会長に届く秒', (first * C.step).toFixed(2), '着地', (end * C.step).toFixed(2), b.map(p => d(p.th)).join(' '));
}
// 得点
const J = (r, p = 'normal', s = 0) => judge(r, .6, p, s);
assert.equal(judge(.2, .6, 'normal', 0).points, 0);
for (let i = C.staff.length - 1; i > 0; i--) { // 目標の線から倒れるまでの、押す長さの幅
  const t = C.types[C.staff[i].type], L = limitOf(t), w = { need: 0, strict: 0 };
  for (let n = 0; n < 600; n++) { const h = holdFor(n, t, L); while (!h.fell && !h.done) stepRecover(h, t, L); if (h.fell) continue; if (h.max / L >= C.staff[i].need) w.need++; if (h.max / L >= C.score.strictNeed) w.strict++; }
  console.log(TEXT.ja.roles[i], '成功の幅ms', Math.round(w.need * C.step * 1000), '深いのが好き', Math.round(w.strict * C.step * 1000));
}
// ほぼ完璧なら、好みの並びにかかわらず最高の称号に届く。浅く通すだけでは届かない
const run = r => { let lo = 1e9, hi = 0; for (let k = 0; k < 400; k++) { const p = dealPrefs(); let s = C.clearBonus, st = 0; for (let i = C.staff.length - 1; i > 0; i--) { const j = judge(r, C.staff[i].need, p[i - 1], st); st = j.streak; s += j.points; } lo = Math.min(lo, s); hi = Math.max(hi, s); } return [lo, hi]; };
console.log('得点の幅 深さ75%', run(.75), '82%', run(.82), '92%', run(.92));
assert.equal(rankOf(run(.92)[0], false).i, 5); assert(rankOf(run(.75)[1], false).i <= 2);
for (const s of [1, 4, 8, 50]) for (const [k, t] of Object.entries(C.types)) if (!t.square) {
  const b = tired(t, s), L = limitOf(t); let g = 0;
  for (let n = 0; n < 500; n++) { const h = holdFor(n, b, L); while (!h.fell && !h.done) stepRecover(h, b, L); if (!h.fell && h.max / L >= C.score.great) g++; }
  assert(g * C.step > .02, k + s); if (k === 'thin') console.log('残業', s, '枚目 見事の幅ms', Math.round(g * C.step * 1000));
}
assert.equal(J(.95, 'normal', 1).mult, 2); assert.equal(J(.95, 'normal', 9).mult, C.score.maxMult);
assert.equal(J(.7, 'normal', 3).streak, 0); assert.equal(J(.3).verdict, 'shallow'); assert.equal(J(.7, 'strict').verdict, 'shallow');
assert.equal(J(.9, 'easy', 2).points, J(.1, 'easy', 2).points); assert.equal(J(.9, 'easy', 2).streak, 2);
for (let i = 0; i < 500; i++) { const p = dealPrefs(); assert.equal(p.filter(x => x === 'strict').length, C.prefs.strict); assert.equal(p.filter(x => x === 'easy').length, C.prefs.easy); assert.equal(p[p.length - 2], 'normal'); }
assert.equal(LANGS.length, 20);
for (const l of LANGS) {
  for (const k of KEYS) assert(TEXT[l][k], l + k);
  assert.equal(TEXT[l].titles.length, C.ranks.normal.length, l);
  assert.equal(TEXT[l].roles.length, C.staff.length, l);
  assert(/\{d\}/.test(TEXT[l].left) && /\{n\}/.test(TEXT[l].shareFell) && /\{d\}/.test(TEXT[l].shareClear), l);
}
console.log('OK');
