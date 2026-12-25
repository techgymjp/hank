# Google Play のストア素材

20言語分。techgymjp/play-publisher の「Upload store listing」が読む置き場所に合わせている。

| 中身 | 場所 |
|---|---|
| 掲載文の原稿（アプリ名・説明・画像の見出し・リリースノート） | `listings/<言語コード>.txt` |
| 登録に使う掲載文 | `listings/listings.json`（自動で作る） |
| リリースノート | `release-notes.json`（自動で作る） |
| アイコン | `play/icon-512.png` |
| スクリーンショット（1080 × 1920、6枚） | `play/<言語コード>/screenshots/` |
| フィーチャーグラフィック（1024 × 500） | `play/<言語コード>/feature-graphic.png` |

原稿を直したら `node tools/store-text.mjs` を実行する。文字数（アプリ名30・簡単な説明80・詳しい説明3000〜4000）と、称号などの言葉がゲーム内と同じかを調べてから、2つの JSON を書き出す。

Play Console の申告は、プライバシーポリシー https://techgym.jp/privacy-policy/ 、広告「含む」、広告 ID「使用する」、対象年齢 13 歳以上。
