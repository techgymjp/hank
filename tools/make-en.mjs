// 英語の公開ページ en/index.html を index.html から作る： node tools/make-en.mjs
// 検索やリンクの見出しを英語にするためのページで、ゲーム本体は同じものを使う
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { TEXT } from '../js/i18n.js';
const root = new URL('../', import.meta.url), en = TEXT.en, site = 'https://techgymjp.github.io/hank/';
const desc = 'Bow as low as you dare. Lean too far and topple the whole company! A one-finger 3D game starring Japanese name stamps.';
export function makeEn() {
  let s = readFileSync(new URL('index.html', root), 'utf8');
  const sub = (a, b) => { if (!s.match(a)) throw new Error('見つからない: ' + a); s = s.replace(a, () => b); };
  sub('<html lang="ja">', '<html lang="en">');
  sub('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="../">');
  sub(/<title>.*?<\/title>/, `<title>${en.title}</title>`);
  sub(/(?<=name="description" content=")[^"]*/, desc);
  sub(/(?<=og:title" content=")[^"]*/, en.title);
  sub(/(?<=og:description" content=")[^"]*/, desc);
  sub(/(?<=og:url" content=")[^"]*/, site + 'en/');
  sub(/(?<=og:image" content=")[^"]*/, site + 'og-en.png');
  sub(/(?<=rel="canonical" href=")[^"]*/, site + 'en/');
  // 読み込み前に見える文字も英語にする
  s = s.replace(/(data-t="(\w+)"[^>]*>)[^<]+/g, (_, a, k) => a + en[k]);
  return s;
}
if (process.argv[1]?.endsWith('make-en.mjs')) { mkdirSync(new URL('en/', root), { recursive: true }); writeFileSync(new URL('en/index.html', root), makeEn()); }
