import { CONFIG as C } from './config.js?v=f6785527d6';
import { limitOf, newLean, holdFor, stepHold, stepRecover, startTopple, stepTopple } from './physics.js?v=f6785527d6';
import { TEXT, LANGS, isRtl, pickLang } from './i18n.js?v=f6785527d6';
import { judge, dealPrefs, tired, needOf, rankOf } from './score.js?v=f6785527d6';
import { setWords, drawDocument } from './doc.js?v=f6785527d6';
import * as S from './scene.js?v=f6785527d6';
import * as Ads from './ads.js?v=f6785527d6';
import { APP_VERSION } from './build-info.js?v=f6785527d6';
import * as A from './audio.js?v=f6785527d6';

const $ = id => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem('hanko.' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('hanko.' + k, v); } catch {} } };
const fmt = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
const deg = r => (r * 180 / Math.PI).toFixed(1);
const people = S.people, LAST = C.staff.length - 1;

// ---- 言語 ----
const EN_PAGE = /\/en\/(index\.html)?$/.test(location.pathname);   // 英語の公開ページは、端末の言語に関係なく英語で始める
let lang = pickLang([new URLSearchParams(location.search).get('lang'), EN_PAGE && 'en', store.get('lang'), ...(navigator.languages || [navigator.language])]);
let tx = TEXT[lang];
// 長い単語の言語（スワヒリ語など）で、タイトルが画面や左半分からはみ出さないようにする
function fitTitle() {
  const h = document.querySelector('h1'), r = document.createRange(); h.style.fontSize = ''; r.selectNodeContents(h);
  const k = innerWidth * (innerWidth > innerHeight ? .47 : .92) / (r.getBoundingClientRect().width || 1);
  if (k < 1) h.style.fontSize = `${(parseFloat(getComputedStyle(h).fontSize) * k).toFixed(1)}px`;
}
function applyLang(l) {
  lang = l; tx = TEXT[l];
  document.documentElement.lang = l;
  document.documentElement.dir = isRtl(l) ? 'rtl' : 'ltr';
  document.title = tx.title;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = tx[e.dataset.t]; });
  $('mute').setAttribute('aria-label', tx.sound);
  setWords(tx.seals); S.drawWords(); fitTitle();
  $('privacy').href = l === 'ja' ? 'https://techgym.jp/privacy-policy/' : 'https://techgym.jp/privacy-policy-en/';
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
let prefs = dealPrefs(), streak = 0, total = 0, marks = [];
let over = false, sheet = 1, top = 0, beaten = false; // 残業か、何枚目か、自己ベスト、今回更新したか
let lost = false, passed = false;  // 浅すぎて終わったか、目標の線を越えたか
let body = null;                  // いまの人の動き（残業では速くなる）
let lockAt = 0, tapAt = 0;
let rank = null;
let shot = null, shotUrl = '';     // 書類の画像
let hinted = false, fellAt = 0;
let redos = 0, before = null;      // 広告でやり直した回数、直前のおじぎの前の成績

const bossFace = i => prefs[i] === 'normal' ? 'right' : prefs[i];
const wide = () => innerWidth > innerHeight;   // 横長の画面では、文字を左、絵を右に分ける
const textSide = () => wide() ? .36 : 0;
const room = () => innerHeight - (Ads.native ? 60 : 0);   // アプリではバナーの分だけ低い
const under = y => wide() ? -.9 : room() < 600 ? y + 1 : y;   // 書類の上に人物が見える高さ
const PREF = { normal: 'prefNormal', strict: 'prefStrict', easy: 'prefEasy' };
const screen = s => { document.body.dataset.screen = s; Ads.setBanner(['title', 'how', 'pause', 'result'].includes(s)); };
function focus(i, snap) { const p = people[i], n = people[i - 1]; S.look(S.fit({ x: n ? (p.x * .58 + n.x * .42) : p.x, side: textSide() }, p.x, headRoom()), snap); }
// 頭より上に空けておく高さ。縦長では上に文字、横長では文字が左なので少しでよい
const headRoom = () => wide() ? 24 : innerHeight < 600 ? 222 : innerHeight < 700 ? 268 : 316;

function goTitle(snap) {
  A.music(null); S.night(0); S.goalAt(null);
  state = 'title'; screen('title'); fitTitle(); S.calm(); S.clearStamps();
  people.forEach(p => { p.th = p.hop = 0; S.setFace(p, 'left'); });
  rising = false;
  S.look({ x: people[LAST - 1].x, w: !wide() && room() < 600 ? 8 : 6.6, yaw: .7, y: 2.2, ty: (wide() ? 2.4 : room() < 600 ? 1.3 : room() < 700 ? 1.2 : 1.9) - (Ads.native ? .45 : 0), side: wide() ? .5 : 0 }, snap);
}
const bestKey = () => over ? 'best.over' : 'best.normal';
// 長い言葉の言語でも画面の端に付かないように、1行の幅を画面に収める
function fitLine(e) {
  e.style.cssText = 'width:max-content;white-space:nowrap';
  const big = e.classList.contains('great') ? +getComputedStyle(e).getPropertyValue('--s') || 1 : 1; // 連続成功で大きくなる分
  const k = innerWidth * .94 / (e.offsetWidth * big), px = parseFloat(getComputedStyle(e).fontSize);
  e.style.cssText = k < 1 ? `font-size:${(px * k).toFixed(1)}px` : '';
}
function begin(mode) { over = mode; restart(); }
function newSheet() { prefs = dealPrefs(); marks = C.staff.map(() => null); S.clearStamps(); S.night(over ? Math.min(1, .25 + (sheet - 1) * C.overtime.dark) : 0); showInfo(); }
function addScore(n) {
  total += n; $('score').textContent = total;
  if (top && !beaten && total > top) { beaten = true; showInfo(); A.play('record', 1, .6); }
}
function showInfo() {
  $('info').textContent = [over && fmt(tx.sheet, { n: sheet }), top && !beaten && fmt(tx.best, { n: top }), beaten && tx.newRec].filter(Boolean).join('　');
  $('info').className = beaten ? 'rec' : '';
}
function restart() {
  streak = total = redos = 0; lost = false; sheet = 1; shot = null; beaten = false; top = +store.get(bestKey()) || 0; $('score').textContent = 0;
  newSheet(); A.music(over ? 'night' : 'day');
  best = 0; won = false; fallen = 0; rising = false; hinted = false;
  people.forEach(p => { p.th = p.hop = 0; });
  $('dots').innerHTML = '<i></i>'.repeat(LAST + 1);
  screen('play');
  setTurn(LAST, true);
}
function setTurn(i, snap) {
  cur = i; state = 'ready'; lean = newLean(); body = over ? tired(people[i].t, sheet) : people[i].t; limit = limitOf(people[i].t); A.hush(1);
  const need = needOf(i, prefs[i - 1]); passed = false; S.goalAt(need ? people[i] : null, need * limit);
  S.calm(); if (snap) S.clearPaper(); focus(i, snap);
  people.forEach((p, k) => S.setFace(p, k < i ? bossFace(k) : 'left'));
  $('who').textContent = tx.roles[i];
  $('pref').textContent = tx[PREF[prefs[i - 1]]]; $('pref').className = prefs[i - 1];
  $('angle').className = $('left').className = $('verdict').className = '';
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
  lean = holdFor(n, body, limit);
  state = 'recover'; releaseAt = t; steps = 0;
  if (lean.fell) fall();
}
let finger = null, spaceDown = false;
addEventListener('pointerdown', e => {
  if (e.target.closest('button,select,a,img')) { A.unlock(); return; }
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
addEventListener('blur', () => { if (Ads.native && state === 'hold') { pause(); return; } finger = null; spaceDown = false; release(performance.now()); });
addEventListener('contextmenu', e => { if (e.target.id !== 'doc') e.preventDefault(); }); // 書類の画像は長押しで保存できる
document.addEventListener('touchmove', e => { if (document.body.dataset.screen !== 'how') e.preventDefault(); }, { passive: false });

// ---- 結果 ----
function bowed() {
  before = { best, streak };
  best = Math.max(best, lean.max);
  const j = judge(lean.max / limit, C.staff[cur].need, prefs[cur - 1], streak);
  const back = j.verdict === 'shallow';       // 浅すぎたら、その場で不決裁
  streak = j.streak; lost = back; hinted ||= !back;   // うまくいくまでは、次の回でも操作の見本を出す
  if (!back) { addScore(j.points); marks[cur] = { th: lean.max }; S.stamp(people[cur], lean.max); }
  $('verdict').textContent = tx[j.verdict];
  $('points').textContent = back ? '✕' : `+${j.points}` + (j.mult > 1 ? `  ×${j.mult}` : '');
  $('verdict').className = 'show ' + j.verdict;
  state = 'between'; wait = back && canRedo() ? C.redo.look : C.nextWait;
  people[cur].th = 0; S.calm(); A.hush(1); S.setFace(people[cur], back ? 'worry' : 'happy');
  S.goalAt(null);
  S.setFace(people[cur - 1], j.verdict === 'shallow' ? 'brow' : j.verdict === 'great' ? 'happy' : bossFace(cur - 1));
  if (j.verdict !== 'shallow') people[cur - 1].nod = .4;
  $('angle').textContent = deg(lean.max) + '°'; $('angle').className = 'show';
  $('left').textContent = fmt(tx.left, { d: deg(limit - lean.max) }); $('left').className = 'show';
  if (back) { A.play('paper', .8); A.play('clack', .5, .7); } else A.play('stamp');
  if (j.verdict === 'great') { cheer(j.mult); wait = C.fx.wait; } else if (j.verdict === 'ok') { A.play('good', .85, .5); S.burst(people[cur], 12); }
  fitLine($('verdict'));
  if (navigator.vibrate) navigator.vibrate(12);
}
/** 見事なおじぎの演出。n=続いた回数（倍率）。揺れ、寄り、集中線、紙吹雪、太鼓を重ね、続くほど強くする */
function cheer(n, who = people[cur]) {
  const F = C.fx, calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  S.burst(who, F.paper + F.paperUp * (n - 1));
  if (!calm) {
    S.punch(F.shake + F.shakeUp * (n - 1), F.zoom + F.zoomUp * (n - 1));
    const [x, y] = S.toScreen(who.x, who.h * .6, 0), e = $('rays');
    e.style.setProperty('--x', `${x}px`); e.style.setProperty('--y', `${y}px`); e.style.setProperty('--a', Math.min(1, .5 + n * .1));
    e.className = ''; void e.offsetWidth; e.className = 'go';
  }
  $('verdict').style.setProperty('--s', 1 + n * .07);
  A.play('drum', 1.1 - n * .04, 1); A.play('cheer', 1 + (n - 1) * .122, .9);
  if (n > 2) setTimeout(() => A.play('drum', 1.25, .8), 130);
  if (navigator.vibrate) navigator.vibrate(n > 2 ? [30, 40, 60] : 35);
}
function fall() {
  before = { best, streak };
  state = 'topple'; fellAt = performance.now(); fallen = cur; S.goalAt(null); front = cur; landed = false; acc = 0;
  people[cur].th = lean.th; startTopple(people, cur, lean.om);
  S.calm(); S.setFace(people[cur], 'panic'); A.music(null);
  $('who').textContent = $('pref').textContent = ''; $('hint').hidden = true;
  if (navigator.vibrate) navigator.vibrate(30);
}
function onHit(i) {
  front = i;
  if (i === 0) A.play('drop');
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
  state = 'result'; screen('result'); lock();
  const record = total > top; if (record) store.set(bestKey(), total);
  if (record && !beaten) A.play('record', 1, .6);
  if (won || lost) A.music(null);
  rank = won || over ? rankOf(total, over) : null;    // 称号は決裁できたとき（残業はいつでも）

  rising = !won && !lost; riseT = 0;
  if (!won && !lost) for (let i = 0; i <= fallen; i++) marks[i] = { th: people[i].th, fell: true };
  const c = drawDocument({ redos, rank, lost, tx, rtl: isRtl(lang), marks, won, sheet: over ? sheet : 0, record, top, score: total, best: deg(best), fallen, url: Ads.native ? C.siteUrl : (location.host + location.pathname).replace(/\/(en\/)?(index\.html)?$/, '') });
  const img = $('doc');
  img.alt = `${rank ? tx.titles[rank.i] + ' ' : ''}${won ? tx.clear : lost ? tx.lost : tx.fell} ${won || lost ? `${tx.deep} ${deg(best)}°` : `${tx.count} ${fallen}`} ${tx.score} ${total}`;
  img.style.visibility = 'hidden';
  $('paper').querySelector('canvas')?.remove(); $('paper').prepend(c);  // 画像の変換を待たずに、まず描いたものを見せる
  const mine = marks;                                   // すぐやり直した場合、古い画像は使わない
  c.toBlob(b => {
    if (!b || mine !== marks) return;
    shot = new File([b], 'ojigi-hanko.png', { type: 'image/png' });
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    img.src = shotUrl = URL.createObjectURL(b); img.style.visibility = '';
  }, 'image/png');
}
// 倒れている間の連打が、そのままボタンを押さないようにする。押し続けている間は少し延ばす
function lock() {
  lockAt = tapAt = performance.now();
  const bs = document.querySelectorAll('#result button');
  $('result').classList.add('lock'); bs.forEach(b => { b.disabled = true; });
  const mine = lockAt;
  (function wake() {
    if (mine !== lockAt || state !== 'result') return;
    const now = performance.now(), end = Math.min(Math.max(lockAt + C.resultLock, tapAt + 350), lockAt + 2 * C.resultLock);
    if (now < end) { setTimeout(wake, end - now); return; }
    $('result').classList.remove('lock'); bs.forEach(b => { b.disabled = false; });
  })();
}
addEventListener('pointerdown', () => { tapAt = performance.now(); }, true);
let toastT;
function toast(s) { $('toast').textContent = s; $('toast').className = 'show'; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').className = ''; }, 1800); }
// アプリでは Android の共有メニューを出す。決裁書の画像も付ける
async function shareApp(text, url) {
  const { Share, Filesystem } = Ads.plugins, msg = `${text}\n${url}`;
  let files;
  try {
    const data = await new Promise((ok, ng) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = ng; r.readAsDataURL(shot); });
    files = [(await Filesystem.writeFile({ path: shot.name, data, directory: 'CACHE' })).uri];
  } catch { /* 画像を用意できなければ、文章だけ送る */ }
  try { await Share.share({ title: tx.title, dialogTitle: tx.share, text: msg, ...(files && { files }) }); } catch { /* 送らずに閉じた */ }
}
async function share() {
  const url = lang === 'ja' ? C.shareUrl : C.shareUrlOther;
  const text = `${rank ? `【${tx.titles[rank.i]}】` : ''}${lost ? tx.lost : fmt(won ? tx.shareClear : tx.shareFell, { n: fallen, d: deg(best) })}\n${over ? `${tx.over} ${fmt(tx.sheet, { n: sheet })} / ` : ''}${tx.score} ${total}${redos ? ` / ${fmt(tx.redoN, { n: redos })}` : ''}\n${tx.beat}\n${tx.title} ${C.shareTag}`;
  if (Ads.native) { await shareApp(text, url); return; }
  if (navigator.share) {
    // 画像付きで送ると url を捨てるアプリがあるため、本文にも入れる
    const withImage = shot && navigator.canShare?.({ files: [shot] });
    try { await navigator.share(withImage ? { files: [shot], text: `${text}\n${url}` } : { title: tx.title, text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); }
  catch {
    const a = document.createElement('textarea'); a.value = `${text}\n${url}`; document.body.append(a); a.select();
    const ok = document.execCommand('copy'); a.remove(); if (!ok) return;
  }
  toast(tx.copied);
}
// 画像ごと共有できない環境（多くのパソコン）では、保存ボタンを出す
const canSendImage = Ads.native || (() => { try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; } })();
$('save').hidden = canSendImage;
document.querySelector('.row').classList.toggle('three', !canSendImage);
$('save').onclick = () => { if (!shotUrl || !shot) return; const a = document.createElement('a'); a.href = shotUrl; a.download = shot.name; document.body.append(a); a.click(); a.remove(); };
// 画面を移るときの全画面広告（アプリだけ）。読み込めていなければ、すぐ先へ進む
let moving = false;
async function go(f) {
  if (!Ads.native) { f(); return; }
  if (moving) return;
  moving = true; try { await Ads.showInterstitial(); } finally { moving = false; }
  f();
}
$('start').onclick = () => go(() => begin(false)); $('over').onclick = () => go(() => begin(true)); $('retry').onclick = () => go(restart); $('share').onclick = share;
$('home').onclick = () => go(() => goTitle(true));
addEventListener('resize', () => { if (state === 'title') { goTitle(true); fitTitle(); } else if (['ready', 'hold', 'recover', 'between'].includes(state)) focus(cur, true); });
$('howBtn').onclick = () => { state = 'how'; screen('how'); $('how').scrollTop = 0; };
$('backBtn').onclick = () => go(() => goTitle(true));
let muted = store.get('muted') === '1';
const showMute = () => { $('mute').setAttribute('aria-pressed', muted); A.setMuted(muted); };
$('mute').onclick = () => { muted = !muted; store.set('muted', muted ? 1 : 0); showMute(); };

// ---- 毎フレーム ----
let last = performance.now(), idleSkip = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (state === 'how' || state === 'pause') { last = now; return; }                       // 見えていない間は描かない
  if ((state === 'title') && (idleSkip = !idleSkip)) return;         // 待ち画面は半分の回数で十分
  const ms = now - last, dt = Math.min(ms / 1000, .1), time = now / 1000; last = now;
  if (state !== 'title') S.watchSpeed(ms);
  let actor = null, q = 0;

  if (state === 'hold') {
    const n = Math.floor((now - pressAt) / 1000 / C.step);
    while (steps < n && !lean.fell) { stepHold(lean, body, limit); steps++; }
  } else if (state === 'recover') {
    const n = Math.floor((now - releaseAt) / 1000 / C.step);
    while (steps < n && !lean.fell && !lean.done) { stepRecover(lean, body, limit); steps++; }
  }
  if (state === 'hold' || state === 'recover') {
    const p = people[cur];
    if (lean.fell) fall();
    else if (lean.done) bowed();
    else {
      actor = p; q = lean.th / limit; p.th = lean.th;
      if (!passed && lean.max / limit >= needOf(cur, prefs[cur - 1]) && prefs[cur - 1] !== 'easy') { passed = true; S.goalPassed(true); A.play('pop', 1.5, .5); }
      S.setFace(p, q > C.warn.panic ? 'panic' : q > C.warn.creak ? 'worry' : 'left');
      A.hush(q > C.warn.creak ? Math.max(.08, 1 - (q - C.warn.creak) * 2.2) : 1);
      if (q > C.warn.creak && time > creakAt) {
        const k = (q - C.warn.creak) / (1 - C.warn.creak);
        A.play('creak', .8 + k * .75, .35 + k * .65); creakAt = time + .24 - k * .15;
      }
    }
  } else if (state === 'between') {
    if ((wait -= dt) <= 0) {
      if (lost) failed(() => { fallen = 0; S.look({ x: people[Math.max(1, cur)].x, w: 7, ty: under(-2.3) }); showResult(); });
      else if (cur > 1) { S.setFace(people[cur], 'left'); setTurn(cur - 1); }
      else { // 10人目の会長は、誰にも頭を下げず、まっすぐ押すだけ
        state = 'final'; cur = 0; riseT = 0; S.calm(); S.setFace(people[1], 'left');
        S.look(S.fit({ x: people[0].x + .4, w: 5.4, yaw: .25, side: textSide() }, people[0].x, headRoom()));
        $('who').textContent = tx.roles[0]; $('pref').textContent = '';
        $('angle').className = $('left').className = $('verdict').className = '';
        [...$('dots').children].forEach((d, k) => { d.className = k < LAST ? 'done' : 'now'; });
      }
    }
  } else if (state === 'final') {
    const p = people[0], was = riseT; riseT += dt;
    p.hop = riseT > .55 && riseT < .95 ? Math.sin((riseT - .55) / .4 * Math.PI) * .7 : 0;
    if (was < .95 && riseT >= .95) { marks[0] = { th: 0 }; S.stamp(p, 0);
      const bonus = C.clearBonus; addScore(bonus);
      $('verdict').textContent = tx.clear; $('points').textContent = `+${bonus}`; $('verdict').className = 'show great'; cheer(C.score.maxMult, p); fitLine($('verdict')); A.play('boom', 1.4); A.play('stamp'); if (navigator.vibrate) navigator.vibrate(40); }
    if (riseT > 2 && over) { // 残業は次の書類へ
      sheet++; people.forEach(q => { q.hop = 0; }); newSheet(); setTurn(LAST, true); A.play('paper');
    } else if (riseT > 2) { won = true; S.look({ x: people[1].x, w: 7, ty: under(-2.3) }); people.forEach(p => S.setFace(p, 'happy')); showResult(); }
  } else if (state === 'topple') {
    acc += dt * (people[0].falling && !landed ? C.topple.slow : 1);
    while (acc >= C.step) { acc -= C.step; stepTopple(people, fallen, onHit, onLand); }
    if (front > 0) S.look({ x: people[front].x - 1, w: 7, side: textSide() });
    else S.look({ x: people[0].x - .5, w: 6.2, yaw: .2, y: 1.5, ty: 1.9, side: textSide() });
    if (landed && (wait -= dt) <= 0) failed(() => { S.look({ x: people[0].x - .7, w: 7, yaw: .3, ty: under(-2.6) }); showResult(); });
  } else if (state === 'offer') {
    if ((offerT -= dt) <= 0) decline();
    $('time').firstElementChild.style.transform = `scaleX(${Math.max(0, offerT / C.redo.seconds)})`;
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
    S.setFace(p, b ? 'blink' : state === 'ready' && i < cur ? bossFace(i) : 'left');
  });
  for (const p of people) if (p.nod > 0 && state !== 'topple') { p.nod -= dt; if (p.i !== cur || state === 'between') p.hop = Math.max(0, Math.sin((.4 - p.nod) / .4 * Math.PI)) * .16; if (p.nod <= 0) p.hop = 0; }
  S.render(dt, time, actor, q);
  // 漢字の印を読めない人にも誰が上司か分かるよう、日本語以外では頭の上に役職名を出す
  const tag = $('boss'), on = lang !== 'ja' && state === 'ready';
  if (on) {
    const b = people[cur - 1], [x, y] = S.toScreen(b.x, b.h, 0), half = tag.offsetWidth / 2, left = textSide() * innerWidth;
    if (tag.textContent !== tx.roles[cur - 1]) tag.textContent = tx.roles[cur - 1];
    tag.style.transform = `translate(${Math.round(Math.max(left + 8, x - half))}px,${Math.round(y - 38)}px)`;
  }
  if (tag.hidden === on) tag.hidden = !on;
}

// ---- 失敗のやり直し（アプリだけ）。広告を最後まで見ると、同じ人・同じ上司からもう一度おじぎできる ----
let offerT = 0, giveUp = null;
const canRedo = () => redos < C.redo.max && Ads.rewardReady();
function failed(finish) {
  if (!canRedo()) { finish(); return; }
  state = 'offer'; offerT = C.redo.seconds; giveUp = finish; screen('offer');
  const b = [$('redo'), $('giveUp')]; b.forEach(e => { e.disabled = true; }); // 連打で押してしまわないようにする
  setTimeout(() => b.forEach(e => { e.disabled = false; }), 600);
}
function decline() { if (state !== 'offer') return; const f = giveUp; giveUp = null; f(); }
async function redo() {
  if (state !== 'offer') return;
  state = 'ad';
  if (!await Ads.showRewarded()) { state = 'offer'; decline(); return; }
  redos++; ({ best, streak } = before); lost = false; fallen = 0; landed = false;
  people.forEach(p => { p.th = p.hop = 0; });
  A.music(over ? 'night' : 'day'); screen('play'); setTurn(cur, true);
}
$('redo').onclick = redo; $('giveUp').onclick = decline;

// ---- ポーズ（アプリだけ）。戻るボタンか、別のアプリへ切り替えたとき ----
let paused = '', pausedAt = 0;
function pause() {
  if (!['ready', 'hold', 'recover', 'between', 'final', 'topple'].includes(state) || Ads.isShowing()) return;
  finger = null; spaceDown = false;
  if (state === 'hold') { people[cur].th = 0; setTurn(cur, true); }    // 押している途中なら、その人の最初からにする
  paused = state; pausedAt = performance.now(); state = 'pause'; A.hold(true); screen('pause');
}
function resume() {
  const gap = performance.now() - pausedAt; releaseAt += gap; fellAt += gap;
  state = paused; screen('play'); A.hold(false);
}
$('resume').onclick = () => go(() => { if (state === 'pause') resume(); });
$('quit').onclick = () => go(() => { A.hold(false); goTitle(true); });
if (Ads.native) {
  $('appInfo').hidden = false; $('ver').textContent = APP_VERSION;
  $('adSet').onclick = Ads.showPrivacyOptions;
  Ads.started.then(() => { $('adSet').hidden = !Ads.needsPrivacyOptions(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  Ads.plugins.App.addListener('backButton', () => {
    if (Ads.isShowing() || moving) return;
    if (state === 'how') $('backBtn').click();
    else if (state === 'pause') $('resume').click();
    else if (state === 'offer') decline();
    else if (state === 'title' || state === 'result' || state === 'load') Ads.plugins.App.exitApp();
    else pause();
  });
}

// @web-only
// ---- 版の確認。端末に古いページが残っていたら、一度だけ新しいものを読み直す ----
async function refresh() {
  try {
    const { v } = await (await fetch('version.json', { cache: 'no-store' })).json();
    if (!v || v === document.body.dataset.version || sessionStorage.getItem('hanko.reload') === v) return;
    if (state !== 'load' && state !== 'title') return;   // 遊んでいる途中では読み直さない
    sessionStorage.setItem('hanko.reload', v);
    const u = new URL(location.href); u.searchParams.set('v', v); location.replace(u);
  } catch { /* 通信できないときは、いまの版で遊べればよい */ }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && state === 'title') refresh(); }); // 開いたままのページに戻ったとき
refresh();
// @web-only-end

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
  $('start').disabled = $('over').disabled = false; goTitle(true);
  requestAnimationFrame(frame);
}
load().catch(e => { console.error(e); $('load').firstElementChild.textContent = 'WebGL ✕'; });
