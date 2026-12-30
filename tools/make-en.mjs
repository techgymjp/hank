// 英語の公開ページ en/index.html を index.html から作る。tools/stamp.mjs から呼ばれる
// 検索やリンクの見出しを英語にするためのページで、ゲーム本体は同じものを使う
import { TEXT } from '../js/i18n.js';
const en = TEXT.en, site = 'https://techgymjp.github.io/hank/';
const desc = 'Bow as low as you dare. Lean too far and topple the whole company! A one-finger 3D game starring Japanese name stamps.';
export function makeEn(html) {
  let s = html;
  const sub = (a, b) => { if (!s.match(a)) throw new Error('見つからない: ' + a); s = s.replace(a, () => b); };
  sub('<html lang="ja">', '<html lang="en">');
  sub('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../">');
  sub(/<title>.*?<\/title>/, `<title>${en.title}</title>`);
  sub(/(?<=name="description" content=")[^"]*/, desc);
  sub(/(?<=og:title" content=")[^"]*/, en.title);
  sub(/(?<=og:description" content=")[^"]*/, desc);
  sub(/(?<=og:url" content=")[^"]*/, site + 'en/');
  sub(/(?<=og:image" content=")[^"]*/, site + 'og-en.png');
  sub(/(?<=twitter:image" content=")[^"]*/, site + 'og-en.png');
  sub(/(?<=rel="canonical" href=")[^"]*/, site + 'en/');
  // 読み込み前に見える文字も英語にする
  s = s.replace(/(data-t="(\w+)"[^>]*>)[^<]+/g, (_, a, k) => a + en[k]);
  return s;
}
