// 得点の決まり。描画には依存しない。
import { CONFIG as C } from './config.js?v=d6a4b1a31c';

/** 好みの割り当て。人数は一定。新人の上司（最初の相手）は必ずふつう */
export function dealPrefs(random = Math.random) {
  const out = C.staff.map(() => 'normal'), seats = [...Array(C.staff.length - 2).keys()];
  for (const k of ['strict', 'easy']) for (let n = 0; n < C.prefs[k]; n++) out[seats.splice(Math.floor(random() * seats.length), 1)[0]] = k;
  return out;
}
/** この人が次へ進むのに必要な深さ（限界に対する割合）。気にしない上司は0 */
export const needOf = (i, pref) => pref === 'easy' ? 0 : pref === 'strict' ? C.score.strictNeed : C.staff[i].need;
/** 称号の段（0〜5）と、次の称号までの得点（最高位なら0） */
export function rankOf(score, over) {
  const R = C.ranks[over ? 'over' : 'normal'];
  let i = 0; while (i + 1 < R.length && score >= R[i + 1]) i++;
  return { i, rest: i + 1 < R.length ? R[i + 1] - score : 0 };
}
/** 残業での動き。枚数が進むほど速く傾く */
export function tired(type, sheet) {
  const f = Math.min(C.overtime.maxFast, 1 + C.overtime.faster * (sheet - 1));
  return { ...type, push: type.push * f, surge: type.surge * f };
}
/** r=限界に対する深さ need=満足する深さ pref=上司の好み streak=見事が続いている数 */
export function judge(r, need, pref, streak) {
  const S = C.score;
  if (pref === 'easy') return { verdict: r >= S.easyDeep ? 'easyDeep' : 'ok', points: S.easyPoints, mult: 1, streak };
  if (r < (pref === 'strict' ? S.strictNeed : need)) return { verdict: 'shallow', points: 0, mult: 1, streak: 0 };
  const great = r >= S.great, next = great ? streak + 1 : 0, mult = Math.max(1, Math.min(S.maxMult, next));
  return { verdict: great ? 'great' : 'ok', points: Math.round(S.base * r * (pref === 'strict' ? S.strictBonus : 1) * mult), mult, streak: next };
}
