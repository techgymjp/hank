import { CONFIG as C } from './config.js';
import { limitOf, newLean, holdFor, stepHold, stepRecover, startTopple, stepTopple } from './physics.js';
import { TEXT, LANGS, isRtl, pickLang } from './i18n.js';
import * as S from './scene.js';
import * as A from './audio.js';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem('hanko.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hanko.' + k, v); } catch {} } };
const fmt = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const deg = r => (r * 180 / Math.PI).toFixed(1);
const people = S.people, LAST = C.staff.length - 1;

// ---- 言語 ----
let lang = pickLang([new URLSearchParams(location.search).get('lang'), store.get('lang'), ...(navigator.languages || [navigator.language])]);
let tx = TEXT[lang];
function applyLang(l) {
  lang = l; tx = TEXT[l];
  document.documentElement.lang = l;
  document.documentElement.dir = isRtl(l) ? 'rtl' : 'ltr';
  document.title = tx.title;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tx[e.dataset.t]; });
  $('mute').setAttribute('aria-label', tx.sound);
}
$('lang').append(...LANGS.map(l => new Option(TEXT[l].name, l)));
$('lang').value = lang;
$('lang').onchange = e => { applyLang(e.target.value); store.set('lang', lang); };
applyLang(lang);

// ---- 状態 ----
let state = 'load';        // load title how ready hold recover between topple result
let cur = LAST;            // いまおじぎをする人の番号
let lean = newLean(), limit = 1, best = 0, won = false, fallen = 0;
let pressAt = 0, releaseAt = 0, steps = 0, wait = 0, creakAt = 0;
let landed = false, acc = 0, rising = false, riseT = 0, front = 0;
let hinted = false, fellAt = 0;

const screen = s => { document.body.dataset.screen = s; };
function focus(i, snap) { const p = people[i], n = people[i - 1]; S.look({ x: n ? (p.x * .58 + n.x * .42) : p.x }, snap); }

function goTitle(snap) {
  state = 'title'; screen('title'); S.calm();
  people.forEach(p => { p.th = p.hop = 0; S.setFace(p, 'left'); });
  rising = false;
  S.look({ x: people[LAST - 1].x, w: 6.6, yaw: .7, y: 2.2, ty: innerWidth > innerHeight ? 3.1 : 1.9 }, snap);
}
function restart() {
  best = 0; won = false; fallen = 0; rising = false; hinted = false;
  people.forEach(p => { p.th = p.hop = 0; });
  $('dots').innerHTML = '<i></i>'.repeat(LAST);
  screen('play');
  setTurn(LAST, true);
}
function setTurn(i, snap) {
  cur = i; state = 'ready'; lean = newLean(); limit = limitOf(people[i].t);
  S.calm(); focus(i, snap);
  people.forEach((p, k) => S.setFace(p, k < i ? 'right' : 'left'));
  $('who').textContent = tx.roles[i];
  $('angle').className = $('left').className = '';
  $('hint').hidden = hinted;
  [...$('dots').children].forEach((d, k) => { d.className = k < LAST - i ? 'done' : k === LAST - i ? 'now' : ''; });
}

// ---- 操作。押した長さは入力の時刻で測る ----
function press(t) {
  A.unlock();
  if (state === 'topple' && performance.now() - fellAt > 900) { skipTopple(); return; }
  if (state !== 'ready') return;
  state = 'hold'; pressAt = t; steps = 0; lean = newLean(); creakAt = 0;
  $('hint').hidden = true;
}
function release(t) {
  if (state !== 'hold') return;
  const n = Math.max(0, Math.floor((t - pressAt) / 1000 / C.step));
  lean = holdFor(n, people[cur].t, limit);
  state = 'recover'; releaseAt = t; steps = 0;
  if (lean.fell) fall();
}
let finger = null, spaceDown = false;
addEventListener('pointerdown', e => {
  if (e.target.closest('button,select,a')) { A.unlock(); return; }
  if (finger !== null || e.button > 0) return;
  finger = e.pointerId; press(e.timeStamp);
});
const up = e => { A.unlock(); if (e.pointerId === finger) { finger = null; release(e.timeStamp); } };
addEventListener('pointerup', up); addEventListener('pointercancel', up);
addEventListener('keydown', e => {
  if (e.code !== 'Space') return;
  if (document.body.dataset.screen === 'play') { e.preventDefault(); if (!e.repeat && !spaceDown) { spaceDown = true; press(e.timeStamp); } }
});
addEventListener('keyup', e => { if (e.code === 'Space' && spaceDown) { spaceDown = false; e.preventDefault(); release(e.timeStamp); } });
addEventListener('blur', () => { finger = null; spaceDown = false; release(performance.now()); });
addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('touchmove', e => { if (document.body.dataset.screen !== 'how') e.preventDefault(); }, { passive: false });

// ---- 結果 ----
function bowed() {
  best = Math.max(best, lean.max); hinted = true;
  state = 'between'; wait = C.nextWait;
  people[cur].th = 0; S.calm(); S.setFace(people[cur], 'happy');
  people[cur - 1].nod = .4;
  $('angle').textContent = deg(lean.max) + '°'; $('angle').className = 'show';
  $('left').textContent = fmt(tx.left, { d: deg(limit - lean.max) }); $('left').className = 'show';
  A.play('stamp'); A.play('good', 1 + .25 * lean.max / limit, .5);
  if (navigator.vibrate) navigator.vibrate(12);
}
function fall() {
  state = 'topple'; fellAt = performance.now(); fallen = cur; front = cur; landed = false; acc = 0;
  people[cur].th = lean.th; startTopple(people, cur, lean.om);
  S.calm(); S.setFace(people[cur], 'panic');
  $('who').textContent = ''; $('hint').hidden = true;
  if (navigator.vibrate) navigator.vibrate(30);
}
function onHit(i) {
  front = i;
  S.setFace(people[i], 'panic');
  const near = 1 - i / LAST;                 // 会長に近いほど低く、大きく
  A.play('clack', 1.5 - 1.05 * near, .55 + .4 * near);
}
function onLand(i) {
  if (i === 0) { landed = true; wait = C.topple.settle; A.play('boom'); if (navigator.vibrate) navigator.vibrate([60, 40, 90]); }
}
// 何度もやり直す人が待たされないよう、倒れている途中に押すと結果まで進める
function skipTopple() {
  for (let n = 0; n < 5000 && !landed; n++) stepTopple(people, fallen, i => S.setFace(people[i], 'panic'), onLand);
  wait = 0;
}
function showResult() {
  state = 'result'; screen('result'); rising = !won; riseT = 0;
  $('rTitle').textContent = won ? tx.clear : tx.fell;
  $('rLabel').textContent = won ? tx.deep : tx.count;
  $('rNum').textContent = won ? deg(best) + '°' : fallen;
  $('rSub').textContent = !won && best ? `${tx.deep} \u2068${deg(best)}°\u2069` : '';
}
let toastT;
function toast(s) { $('toast').textContent = s; $('toast').className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, 1800); }
async function share() {
  const url = `${location.origin}${location.pathname}?lang=${lang}`;
  const text = `${fmt(won ? tx.shareClear : tx.shareFell, { n: fallen, d: deg(best) })}\n${tx.title}`;
  if (navigator.share) {
    try { await navigator.share({ title: tx.title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); }
  catch {
    const a = document.createElement('textarea'); a.value = `${text}\n${url}`; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); if (!ok) return;
  }
  toast(tx.copied);
}
$('start').onclick = restart; $('retry').onclick = restart; $('share').onclick = share;
$('home').onclick = () => goTitle(true);
$('howBtn').onclick = () => { state = 'how'; screen('how'); $('how').scrollTop = 0; };
$('backBtn').onclick = () => goTitle(true);
let muted = store.get('muted') === '1';
const showMute = () => { $('mute').setAttribute('aria-pressed', muted); A.setMuted(muted); };
$('mute').onclick = () => { muted = !muted; store.set('muted', muted ? 1 : 0); showMute(); };

// ---- 毎フレーム ----
let last = performance.now(), idleSkip = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (state === 'how') { last = now; return; }                       // 見えていない間は描かない
  if ((state === 'title') && (idleSkip = !idleSkip)) return;         // 待ち画面は半分の回数で十分
  const ms = now - last, dt = Math.min(ms / 1000, .1), time = now / 1000; last = now;
  if (state !== 'title') S.watchSpeed(ms);
  let actor = null, q = 0;

  if (state === 'hold') {
    const n = Math.floor((now - pressAt) / 1000 / C.step);
    while (steps < n && !lean.fell) { stepHold(lean, people[cur].t, limit); steps++; }
  } else if (state === 'recover') {
    const n = Math.floor((now - releaseAt) / 1000 / C.step);
    while (steps < n && !lean.fell && !lean.done) { stepRecover(lean, people[cur].t, limit); steps++; }
  }
  if (state === 'hold' || state === 'recover') {
    const p = people[cur];
    if (lean.fell) fall();
    else if (lean.done) bowed();
    else {
      actor = p; q = lean.th / limit; p.th = lean.th;
      S.setFace(p, q > C.warn.panic ? 'panic' : q > C.warn.creak ? 'worry' : 'left');
      if (q > C.warn.creak && time > creakAt) {
        const k = (q - C.warn.creak) / (1 - C.warn.creak);
        A.play('creak', .8 + k * .75, .35 + k * .65); creakAt = time + .24 - k * .15;
      }
    }
  } else if (state === 'between') {
    if ((wait -= dt) <= 0) {
      if (cur > 1) { S.setFace(people[cur], 'left'); setTurn(cur - 1); }
      else { won = true; cur = 0; A.play('boom', 1.5, .8); S.look({ x: people[1].x, w: 6.8, ty: -.6 }); people.forEach(p => S.setFace(p, 'happy')); showResult(); }
    }
  } else if (state === 'topple') {
    acc += dt * (people[0].falling && !landed ? C.topple.slow : 1);
    while (acc >= C.step) { acc -= C.step; stepTopple(people, fallen, onHit, onLand); }
    if (front > 0) S.look({ x: people[front].x - 1, w: 7 });
    else S.look({ x: people[0].x - .5, w: 6.2, yaw: .2, y: 1.5, ty: 1.9 });
    if (landed && (wait -= dt) <= 0) { S.look({ x: people[0].x - .7, w: 6.8, yaw: .3, ty: -.6 }); showResult(); }
  } else if (state === 'result') {
    riseT += dt;
    if (rising) people.forEach((p, i) => {                            // すぐ起き上がって笑う
      const t = riseT - C.topple.rise - i * .07;
      if (t <= 0 || i > fallen) return;
      if (p.expr !== 'happy') { S.setFace(p, 'happy'); p.from = p.th; A.play('pop', 1 + i * .07, .4); }
      const k = Math.min(1, t / .3); p.th = p.from * (1 - k) ** 2; p.hop = Math.sin(k * Math.PI) * .5;
    });
    else if (won) people.forEach((p, i) => { p.hop = Math.max(0, Math.sin(riseT * 7 - i * .7)) * .35 * Math.max(0, 1 - riseT / 3); });
  }
  if (state === 'title' || state === 'ready') people.forEach((p, i) => { // まばたき
    const b = (time + i * 1.37) % 3.7 < .13;
    S.setFace(p, b ? 'blink' : state === 'ready' && i < cur ? 'right' : 'left');
  });
  for (const p of people) if (p.nod > 0 && state !== 'topple') { p.nod -= dt; if (p.i !== cur || state === 'between') p.hop = Math.max(0, Math.sin((.4 - p.nod) / .4 * Math.PI)) * .16; if (p.nod <= 0) p.hop = 0; }
  S.render(dt, time, actor, q);
}

// ---- 読み込み。音と絵がすべてそろうまで「はじめる」を出さない ----
const tick = () => new Promise(r => setTimeout(r));
async function load() {
  const total = A.SOUND_NAMES.length + 2; let n = 0;
  const step = async () => { $('bar').value = ++n / total; await tick(); };
  A.openAudio(); showMute();
  for (const s of A.SOUND_NAMES) { A.loadSound(s); await step(); }
  S.init($('c')); await step();
  goTitle(true); state = 'load'; screen('load');
  S.warmUp(); await step();
  $('start').disabled = false; goTitle(true);
  requestAnimationFrame(frame);
}
load().catch(e => { console.error(e); $('load').firstElementChild.textContent = 'WebGL ✕'; });
