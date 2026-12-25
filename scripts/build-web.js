// アプリ（Android）に入れるファイルを www/ にまとめる。Web 版（GitHub Pages）はリポジトリの直下をそのまま公開するので使わない
import { rmSync, mkdirSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('../', import.meta.url), out = new URL('www/', root);
rmSync(out, { recursive: true, force: true }); mkdirSync(out);
for (const f of ['index.html', 'style.css', 'icon.svg', 'js', 'vendor', 'LICENSE']) cpSync(new URL(f, root), new URL(f, out), { recursive: true });
// Google Play 用のビルドでだけ本番の広告を使う
const mode = process.env.ADMOB_MODE === 'production' ? 'production' : 'test';
const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const version = process.env.VERSION_CODE ? `v${process.env.VERSION_NAME || pkg.version} (build ${process.env.VERSION_CODE})` : 'dev';
writeFileSync(new URL('js/build-info.js', out), `// ビルド時に生成\nexport const AD_MODE = '${mode}';\nexport const APP_VERSION = '${version}';\n`);
// Web 版だけの部分は、隠すのではなくファイルから取り除く（使わない機能を入れたままにしない）
const cut = (file, from, to) => {
  const u = new URL(file, out); let s = readFileSync(u, 'utf8'), n = 0;
  for (let a; (a = s.indexOf(from)) >= 0; n++) {
    const b = s.indexOf(to, a);
    if (b < 0) throw new Error(`${to} が ${file} に足りない`);
    s = s.slice(0, a) + s.slice(b + to.length);
  }
  if (!n) throw new Error(`${from} が ${file} に見つからない`);
  writeFileSync(u, s);
};
cut('js/main.js', '// @web-only', '// @web-only-end');
cut('index.html', '<!-- @web-only -->', '<!-- @web-only-end -->');
console.log(`www/ を作成（広告: ${mode}、版: ${version}）`);
