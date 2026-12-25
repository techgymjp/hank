# おじぎハンコ

ハンコの社員になり、左の上司へ倒れる直前まで傾く、縦画面・指1本の3Dゲーム。

- 公開先：https://techgymjp.github.io/hank/ （GitHub Pages、`main` ブランチの直下）
- 英語の公開先：https://techgymjp.github.io/hank/en/ 
- **公開前に `node tools/stamp.mjs` を実行する。** 版の番号を付け直し、英語ページも作り直す。忘れると、端末に残った古いファイルと混ざって表示が崩れる
- そのあと `main` へプッシュすると反映される
- 手元で動かす：`python3 -m http.server` のあと http://localhost:8000/

| ファイル | 内容 |
|---|---|
| `js/config.js` | **調整する数値はすべてここ**（傾く速さ、戻る強さ、限界の角度、間隔、画質） |
| `js/physics.js` | 傾きと将棋倒しの計算。乱数なし |
| `js/score.js` | 得点、称号、上司の好みの割り当て。白い線（必要な深さ）に届かないとその場で終わり |
| `js/doc.js` | 印影と、結果に出る決裁書の画像 |
| `js/scene.js` | 3Dの見た目とカメラ |
| `js/audio.js` | 音。すべて計算で作り、外部音源は使わない |
| `js/i18n.js` | 20言語の文言 |
| `js/main.js` | 操作と進行 |

確認：`node tools/stamp.mjs --check` と `node tools/check.mjs`（手ごたえの数値、再現性、文言の抜け）

`vendor/three.slim.js` は three.js 0.180.0（MIT）から使う部分だけを抜き出したもの。作り直すとき：

```bash
npm i --no-save three@0.180.0 esbuild && npx esbuild tools/three-entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=vendor/three.slim.js
```
