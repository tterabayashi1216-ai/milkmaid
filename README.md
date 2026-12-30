# マジぎりぎりまで牛乳を注ぐ女

De Melkmeid · 1658 — 長押しで注ぎ、フチで止めるブラウザゲーム。

遊ぶ: https://tterabayashi1216-ai.github.io/milkmaid/

## 起動（Node.js 不要。Python だけでOK）

    python serve.py          # http://localhost:5173/
    python serve.py --lan    # 同じWi-Fiのスマホからも開ける

ビルドは不要です。Three.js 0.170.0 は jsDelivr、書体は Google Fonts から読み込むため、ネット接続が必要です。

## 原画の素材

`assets/milkmaid.jpg` はヨハネス・フェルメール『牛乳を注ぐ女』（アムステルダム国立美術館蔵、Google Art Project 版、パブリックドメイン）。
出典: https://commons.wikimedia.org/wiki/File:Johannes_Vermeer_-_Het_melkmeisje_-_Google_Art_Project.jpg

`assets/cut/` は、そこから人物・机・背景・小物を切り抜いたものです。輪郭や補修を直すときは `tools/cutout.ps1` の座標を編集して再実行します（ffmpeg が必要）。

    powershell -ExecutionPolicy Bypass -File tools/cutout.ps1

画像が欠けている場合は、フェルメール風の色の仮テクスチャを自動生成して動き続けます。

## どこを触るか

| 変えたいもの | ファイル |
|---|---|
| 判定の厳しさ・点数・ラベル・ランク | `src/config.js` |
| ステージの順番・器の割り当て・曲 | `src/stages/index.js` |
| 器の形・注がれる速さ（`rate`）・風・波 | `src/vessels.js` |
| 各ステージの背景・光 | `src/stages/*.js` |
| 人物の動き（傾け・呼吸） | `src/figure.js` |
| 原画の板の配置・持ち上げ量 | `src/layers.js` |
| 器の絵肌（原画から写し取る場所・色） | `src/skins.js` |
| 牛乳の質感（色・映り込み・筋） | `src/milkskin.js` |
| 大洪水で垂れる牛乳（速さ・膜の厚み・波） | `src/flood.js` |
| 結果画面の注いで戻す絵（速さ・傾き） | `src/living.js` |
| 牛乳の流れ・波紋・泡・飛沫 | `src/milk.js` |
| 光の爆発・金の粒 | `src/effects.js` |
| カメラ・油絵フィルタ・空 | `src/scene.js` |
| 曲・効果音 | `src/audio.js` |
| 進行・ヒットストップ | `src/game.js` |
| 文字まわり | `src/ui.js` / `style.css` / `index.html` |

## 公開

GitHub Pages（main ブランチの直下）で公開しています。main に push すると数分で反映されます。
別の場所に置くときは、`index.html` の `og:url`・`og:image`・`canonical` の URL を書き換えてください。
