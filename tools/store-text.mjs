// ストアの掲載文を調べ、play-publisher 用の listings.json と release-notes.json にまとめる： node tools/store-text.mjs [言語コード…]
// 元の文章は docs/store/listings/<言語コード>.txt。言語コードを付けると、その言語だけを調べて書き出さない
import { readFileSync, writeFileSync } from 'node:fs';
import { TEXT } from '../js/i18n.js';
export const PLAY = { ja: 'ja-JP', en: 'en-US', es: 'es-ES', pt: 'pt-BR', de: 'de-DE', fr: 'fr-FR', it: 'it-IT', ko: 'ko-KR', 'zh-Hant': 'zh-TW', id: 'id', ru: 'ru-RU', vi: 'vi', tr: 'tr-TR', th: 'th', ar: 'ar', hi: 'hi-IN', bn: 'bn-BD', ur: 'ur', sw: 'sw', ta: 'ta-IN' };
export function readText(code) {
  const s = readFileSync(new URL(`../docs/store/listings/${code}.txt`, import.meta.url), 'utf8'), i = s.indexOf('\n---\n'), o = { full: s.slice(i + 5).trim() };
  for (const l of s.slice(0, i).split('\n')) { const m = l.match(/^(\w+): (.*)$/); if (m) o[m[1]] = m[2].trim(); }
  return o;
}
const len = s => [...s].length;
if (process.argv[1].endsWith('store-text.mjs')) {
  const only = process.argv.slice(2), list = {}, notes = {}; let bad = 0;
  for (const [l, code] of Object.entries(PLAY)) {
    if (only.length && !only.includes(code)) continue;
    const e = [], t = TEXT[l]; let o;
    try { o = readText(code); } catch { console.log(code, 'ファイルがない'); bad++; continue; }
    for (const k of ['title', 'short', 'tagline', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'notes', 'full']) if (!o[k]) e.push(k + ' がない');
    if (len(o.title || '') > 30) e.push(`title ${len(o.title)}字（30まで）`);
    if (len(o.short || '') > 80) e.push(`short ${len(o.short)}字（80まで）`);
    if (len(o.full) < 3000 || len(o.full) > 4000) e.push(`full ${len(o.full)}字（3000〜4000）`);
    // 説明文に出すゲーム内の言葉は、実際の画面と同じにする
    const bare = s => s.replace(/[!！¡…。]/g, '').trim().toLowerCase(), body = o.full.toLowerCase();
    for (const w of [...t.titles, t.over, bare(t.great), bare(t.clear), bare(t.lost)]) if (!body.includes(w.toLowerCase())) e.push('ゲーム内の言葉がない: ' + w);
    if (/\p{Extended_Pictographic}/u.test(o.full + o.title + o.short)) e.push('絵文字がある');
    if (/no\.? ?1\b|#1\b|無料|\bfree\b|gratis|gratuit|kostenlos|бесплатн|ücretsiz|miễn phí|무료|免費|ฟรี|مجان|मुफ़्त|ফ্রি|مفت|இலவச|\bbure\b/iu.test(o.full + o.title + o.short)) e.push('価格や順位の言葉がある');
    console.log(code, `title ${len(o.title)} short ${len(o.short)} full ${len(o.full)}`, e.length ? 'NG ' + e.join(' / ') : 'OK');
    bad += e.length; list[code] = { title: o.title, short: o.short, full: o.full }; notes[code] = o.notes;
  }
  if (bad) process.exit(1);
  if (!only.length) { writeFileSync(new URL('../docs/store/listings/listings.json', import.meta.url), JSON.stringify(list, null, 1) + '\n'); writeFileSync(new URL('../docs/store/release-notes.json', import.meta.url), JSON.stringify(notes, null, 1) + '\n'); console.log('listings.json と release-notes.json を書き出した'); }
}
