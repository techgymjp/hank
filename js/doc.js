// 印影と、結果に出す決裁書の画像を描く。
import { CONFIG as C } from './config.js?v=016755c494';
const RED = '#d63a26', INK = '#2b1a14';

// 印に彫る文字。言語を変えるたびに入れ替える
let words = [];
export const setWords = w => { words = w; };
/** 漢字やハングルの2文字は縦に、ほかは横に並べる */
export const isTall = () => /^[\u3400-\u9fff\uac00-\ud7af]{2}$/.test(words[0]);
/** 中心(0,0)、半径 a×b の楕円（square なら四角）に収まる最大の大きさで、印の文字を書く */
export function sealText(g, i, a, b, square) {
  const tall = isTall(), lines = tall ? [...words[i]] : words[i].split('|');
  const fam = tall ? '"Hiragino Mincho ProN","Noto Serif CJK JP","Yu Mincho","Songti TC","Noto Serif TC","AppleMyungjo","Noto Serif KR",serif' : getComputedStyle(document.body).fontFamily;
  const lead = tall ? 1.05 : /[\u0600-\u0e7f]/.test(words[i]) ? 1.3 : 1.08;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = document.documentElement.dir || 'ltr';
  let size = Math.round(b * 1.1);
  for (; size > 6; size--) {
    g.font = `900 ${size}px ${fam}`;
    if (lines.every((t, k) => {
      const x = g.measureText(t).width / 2 / a, y = (Math.abs(k - (lines.length - 1) / 2) * lead + .36) * size / b;
      return square ? x <= 1 && y <= 1 : x * x + y * y <= 1;
    })) break;
  }
  lines.forEach((t, k) => g.fillText(t, 0, (k - (lines.length - 1) / 2) * lead * size + size * .05));
}
/** 役職名だけの架空の印。中心(0,0)、半径r */
export function drawSeal(g, i, r) {
  const square = C.types[C.staff[i].type].square;
  g.strokeStyle = g.fillStyle = RED; g.lineWidth = r * .1;
  g.beginPath();
  if (square) g.rect(-r * .9, -r * .9, r * 1.8, r * 1.8); else g.arc(0, 0, r * .93, 0, 7);
  g.stroke();
  sealText(g, i, r * .84, r * .84, square);
}
function fit(g, text, x, y, width, size, weight = 800) {
  const fam = getComputedStyle(document.body).fontFamily;
  do g.font = `${weight} ${size}px ${fam}`; while (g.measureText(text).width > width && --size > 12);
  g.fillText(text, x, y);
}
/**
 * o = { tx, rtl, marks:[{th, fell}|null]（0が会長）, won, score, best, fallen, url, lost（浅すぎて終わった）, rank（称号。なければ null）, sheet（残業の枚数。通常は0）, record, top（自己ベスト） }
 * 傾きは遊んだ結果をそのまま使う
 */
export function drawDocument(o) {
  const S = 1080, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), { tx } = o, dir = o.rtl ? 'rtl' : 'ltr';
  const L = 70, R = S - 70, from = o.rtl ? R : L, to = o.rtl ? L : R;
  const text = (s, side, y, w, size, col = INK, weight) => { g.direction = dir; g.textBaseline = 'alphabetic'; g.textAlign = side === 'c' ? 'center' : (side === 'from') === !o.rtl ? 'left' : 'right'; g.fillStyle = col; fit(g, s, side === 'c' ? S / 2 : side === 'from' ? from : to, y, w, size, weight); };
  g.fillStyle = '#fffaf0'; g.fillRect(0, 0, S, S);
  text(o.sheet ? `${tx.doc} (${tx.over} / ${tx.sheet.replace('{n}', o.sheet)})` : tx.doc, 'c', 112, 800, 64, INK, 900);
  text(tx.subject, 'from', 186, R - L, 33, INK, 600);
  g.fillStyle = '#ddd2bf'; g.fillRect(L, 208, R - L, 3);

  // 結果
  // 称号がもらえた回は称号を大きく、そうでなければ何が起きたかを大きく書く
  const what = o.won ? tx.clear : o.lost ? tx.lost : tx.fell;
  text(o.rank ? tx.titles[o.rank.i] : what, 'from', 266, 560, 58, RED, 900);
  text(`${o.rank ? what + '　' : ''}${o.won || o.lost ? `${tx.deep} \u2068${o.best}°\u2069` : `${tx.count} \u2068${o.fallen}\u2069`}${o.redos ? '　' + tx.redoN.replace('{n}', o.redos) : ''}`, 'from', 312, 560, 32, INK, 700);
  if (o.rank) {
    const stars = '★'.repeat(o.rank.i + 1) + '☆'.repeat(5 - o.rank.i);
    text(`${stars}${o.rank.rest ? '　' + tx.next.replace('{n}', o.rank.rest) : ''}`, 'from', 396, 948, 38, INK, 900);
  }
  text(o.record ? tx.newRec : tx.score, 'to', 246, 340, o.record ? 38 : 30, o.record ? RED : INK, o.record ? 900 : 700);
  text(String(o.score), 'to', 328, 330, 92, INK, 900);
  if (!o.record && o.top) text(tx.best.replace('{n}', o.top), 'to', 358, 340, 25, INK, 600);

  // 押印欄。上段の左端が会長、下段の右端が新人
  const w = (R - L) / 5, top = 418, head = 46, h = 277;
  g.strokeStyle = INK; g.lineWidth = 3;
  for (let i = 0; i < 10; i++) {
    const x = L + (i % 5) * w, y = top + (i / 5 | 0) * h;
    g.strokeRect(x, y, w, h);
    g.beginPath(); g.moveTo(x, y + head); g.lineTo(x + w, y + head); g.stroke();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = dir;
    fit(g, tx.roles[i], x + w / 2, y + head / 2 + 1, w - 14, 25, 700);
  }
  o.marks.forEach((m, i) => {
    if (!m) return;
    const x = L + (i % 5 + .5) * w, y = top + (i / 5 | 0) * h + head + 98, r = 46 + 17 * C.types[C.staff[i].type].w;
    g.save();
    if (m.fell) { // 倒れた印は、左へこすれた跡になる
      g.translate(x + 12, y + 22 + (i * 37 % 5) * 6 - 12); g.globalAlpha = .1;
      for (let k = 9; k > 0; k--) { g.save(); g.translate(-k * 7, 0); g.rotate(-m.th * (1 - k * .035)); drawSeal(g, i, r); g.restore(); }
      g.globalAlpha = .92;
    } else { g.translate(x, y); g.globalAlpha = .95; }
    g.rotate(-m.th); drawSeal(g, i, r); g.restore();
    if (!m.fell) { g.direction = 'ltr'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = INK; fit(g, (m.th * 180 / Math.PI).toFixed(1) + '°', x, y + 122, w - 20, 33, 800); }
  });
  g.fillStyle = RED; g.fillRect(0, S - 74, S, 74);
  text(tx.title, 'from', S - 24, 480, 34, '#fff', 900);
  g.direction = 'ltr'; g.textAlign = o.rtl ? 'left' : 'right'; g.fillStyle = '#fff'; fit(g, o.url, to, S - 26, 430, 27, 600);
  return c;
}
