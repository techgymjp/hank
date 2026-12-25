// 公開前に必ず実行する： node tools/stamp.mjs
// 全ファイルの読み込み先に版の番号（中身から作る）を付け、端末に残った古いファイルと新しいファイルが混ざるのを防ぐ。
// 続けて en/index.html も作り直す。--check を付けると、書き換えずに最新かどうかだけを調べる
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { makeEn } from './make-en.mjs';
const root = new URL('../', import.meta.url), at = f => new URL(f, root), read = f => readFileSync(at(f), 'utf8');
const js = readdirSync(at('js/')).filter(f => f.endsWith('.js')).map(f => 'js/' + f);
const strip = s => s.replace(/\?v=[0-9a-f]+/g, '').replace(/(data-version=")[0-9a-f]*/g, '$1');
const hash = createHash('sha256');
for (const f of ['index.html', 'style.css', 'vendor/three.slim.js', ...js].sort()) hash.update(f + strip(read(f)));
const v = hash.digest('hex').slice(0, 10), out = {};
for (const f of js) out[f] = strip(read(f)).replace(/(from '\.{1,2}\/[^']+\.js)'/g, `$1?v=${v}'`);
out['index.html'] = strip(read('index.html')).replace(/((?:href|src)="(?:style\.css|vendor\/[^"]+\.js|js\/[^"]+\.js))"/g, `$1?v=${v}"`).replace('data-version="', `data-version="${v}`);
out['en/index.html'] = makeEn(out['index.html']);
out['version.json'] = JSON.stringify({ v }) + '\n';
mkdirSync(at('en/'), { recursive: true });
const get = f => { try { return read(f); } catch { return ''; } };
const old = Object.keys(out).filter(f => get(f) !== out[f]);
if (process.argv.includes('--check')) { if (old.length) { console.error('版の番号が古い。node tools/stamp.mjs を実行する：', old.join(' ')); process.exit(1); } console.log('版', v, 'OK'); }
else { for (const f of old) writeFileSync(at(f), out[f]); console.log('版', v); }
