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
| `js/ads.js` | 広告（AdMob）。アプリだけで動き、Web 版では何もしない |
| `scripts/build-web.js` | アプリに入れるファイルを `www/` にまとめる |
| `android/` | Android のプロジェクト（Capacitor 8） |

確認：`node tools/stamp.mjs --check` と `node tools/check.mjs`（手ごたえの数値、再現性、文言の抜け）

`vendor/three.slim.js` は three.js 0.180.0（MIT）から使う部分だけを抜き出したもの。作り直すとき：

```bash
npm i --no-save three@0.180.0 esbuild && npx esbuild tools/three-entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=vendor/three.slim.js
```

## Android アプリ

Web 版と同じゲームを Capacitor でアプリにしたもの。パッケージ名は `jp.techgym.hank`（Google Play に一度出すと変えられない）。ゲームのファイルは同梱するので、通信がなくても遊べる。構成は techgymjp/jet-fighter の `docs/ANDROID_PORTING.md` と同じ。

- Google Play：https://play.google.com/store/apps/details?id=jp.techgym.hank（Web 版の「遊び方」からもリンク。アプリの中には出さない）
- 動作確認用のリリース画面：https://github.com/techgymjp/hank/releases/tag/android-latest
- APK を直接：https://github.com/techgymjp/hank/releases/latest/download/ojigi-hanko.apk

<img src="docs/apk-qr.png" alt="リリース画面の QR コード" width="180">

`main` へプッシュすると、`.github/workflows/android.yml` が動作確認用の APK（テスト広告）を作り、上のリリース画面に載せる。

| 広告 | 出す場面 |
|---|---|
| バナー | トップ・遊び方・ポーズ・結果の画面の下 |
| 全画面 | はじめる・残業・もう一度・タイトルへ・遊び方からもどる・ポーズからの再開。読み込めていなければ出さずに進む |
| リワード | 失敗したとき「広告を見てやり直す」。同じ人・同じ上司からやり直せる。1ゲーム3回まで（`js/config.js` の `redo`） |

戻るボタンと、別のアプリへの切り替えでポーズする。プライバシーポリシー・広告の設定（EU など必要な地域だけ）・版の番号は「遊び方」の下にある。

### Google Play へ出すまで

1. AdMob の ID は設定済み。アプリ ID は `android/app/src/main/res/values/strings.xml` の `admob_app_id`、広告ユニット ID 3つは `js/ads.js` の `production`
2. GitHub の Settings → Secrets and variables → Actions に、`ANDROID_KEYSTORE_BASE64`・`ANDROID_KEYSTORE_PASSWORD`・`ANDROID_KEY_ALIAS`・`ANDROID_KEY_PASSWORD` を登録する
3. Actions の「Android build」を動かすと、本番広告で署名済みの `ojigi-hanko-release-aab` ができる
4. ストアの文章と画像（20言語、`docs/store/listing.md`）の登録と申請は、techgymjp/play-publisher の Actions で行う

## ライセンス

All rights reserved. 著作権はテックジム株式会社に帰属する。無断での複製・改変・再配布、Web サイトやアプリとしての公開を禁止する。テックジムの受講生が学習目的で複製・改変することは許可する（商用利用は不可。詳しくは `LICENSE`）。three.js は MIT License（`vendor/three.LICENSE`）。
