// 得点の決まり。描画には依存しない。
import { CONFIG as C } from './config.js';

/** 好みの割り当て。人数は一定。新人の上司（最初の相手）は必ずふつう */
export function dealPrefs(random = Math.random) {
  const out = C.staff.map(() => 'normal'), seats = [...Array(C.staff.length - 2).keys()];
  for (const k of ['strict', 'easy']) for (let n = 0; n < C.prefs[k]; n++) out[seats.splice(Math.floor(random() * seats.length), 1)[0]] = k;
  return out;
}
/** r=限界に対する深さ need=満足する深さ pref=上司の好み streak=見事が続いている数 */
export function judge(r, need, pref, streak) {
  const S = C.score;
  if (pref === 'easy') return { verdict: r >= S.easyDeep ? 'easyDeep' : 'ok', points: S.easyPoints, mult: 1, streak };
  if (r < (pref === 'strict' ? S.strictNeed : need)) return { verdict: 'shallow', points: Math.round(S.base * r * S.shallow), mult: 1, streak: 0 };
  const great = r >= S.great, next = great ? streak + 1 : 0, mult = Math.max(1, Math.min(S.maxMult, next));
  return { verdict: great ? 'great' : 'ok', points: Math.round(S.base * r * (pref === 'strict' ? S.strictBonus : 1) * mult), mult, streak: next };
}
