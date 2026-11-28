# ComfyUI-H3-Bridge

動画Aと動画Bの中間カット生成や、動画の先頭カット追加、ループ生成、中間区間のリテイク生成などをまとめて行える ComfyUI カスタムノードです。プレビュー、コマ単位トリミングバー、音声波形確認、参照画像・プロンプト保持、Latentアップスケール、デフリッカー、オーバーラップ結合までを1つのノードで扱えます。

本カスタムノードは **Gemini** を活用してコーディングしており、ライセンスは **GNU General Public License v3.0 (GPL-3.0)** です（[LICENSE](LICENSE) 参照）。

---

## 画面構成と各エリアの役割（画像なしテキストガイド）

スクリーンショットを見なくても操作できるよう、ノードUIの構成を上から順・左右に分けて説明します。

1. **上部ソケット（入出力）**
   - **入力（Inputs）**: `model`（`MODEL`）、`clip`（`CLIP`）、`vae_video`（`VAE`）、`vae_audio`（`VAE`）、任意の `prompt_input`（`STRING`）、任意の `latent_upscale_model`（`LATENT_UPSCALE_MODEL`）、任意の `optical_flow_model`（`*`）。
   - **出力（Outputs）**: `cut_image`（`IMAGE`）、`cut_audio`（`AUDIO`）、`combined_image`（`IMAGE`）、`combined_audio`（`AUDIO`）、`fps`（`FLOAT`）。
2. **左カラム（タイムライン・トリミングバー・波形・参照画像・プロンプト）**
   - **上部ステータス＆モードバー**: A・Bridge（秒数とフレーム数）・B の有効時間表示、4つのモード選択ボタン（`ab`、`head_b`、`a_loop`、`a_retake`）、リアルタイム警告／ステータス表示、および現在の処理ステージを表示するプログレスバー（`0%`〜`100%`）を備えています。
   - **Video A / Bridge / Video B トラック行**:
     - **Video A / Video B スロット**: ドラッグ＆ドロップまたはフォルダボタンから動画ファイル（例：`sample_clip_a.mp4`、`sample_clip_b.mp4`）を読み込みます。プレビュー映像表示欄の下に独立したコマ単位トリミングバーがあり、`-` / `1.0x` / `+` ズームボタンと左右ハンドルのドラッグでトリミング範囲を指定できます。下部には再生／一時停止、シーク、ミュート、音量操作があります。
     - **Bridge スロット**: 生成するブリッジの長さ（秒）をスライダーまたは数値入力で指定します。生成フレーム数はトリミング幅ではなく、このブリッジ秒数と `fps` から算出されます。
   - **音声波形セクション（AUDIO WAVEFORM）**: Video A と Video B の音声波形を表示し、トリミング有効区間やブリッジ位置を視覚的に確認できます。
   - **参照画像セクション（REFERENCE IMAGES `REF 0`〜`REF 3`）**: 任意の参照画像を最大4スロットまで登録でき、ドロップ・フォルダ選択・クリア（`×`）・スロット間ドラッグ並び替えに対応します。プロンプトと参照画像情報は `localStorage` およびノードプロパティに保持されます。
   - **プロンプトセクション（PROMPT）**: テキスト入力欄と、`prompt_input`（`STRING`）の接続状態を示すボタンを備えています。
3. **右カラム（SAMPLER & UPSCALE パネル）**
   - `overlap_offset`（`5`、`22`、`39`、`56`）、`aspect_ratio`、`megapixels`、`sampler_name`、`scheduler`、`steps`、`cfg`、`noise_seed`（実行後シード更新モード切替付き）、`ref_image_size`、`enable_latent_upscale`、`latent_upscale_steps`、`upscale_width`、`upscale_height`、`enable_deflicker`、`deflicker_strength`、`fps` の各設定と、`Compact` / `Expand` 切替ボタンを配置しています。

---

## ブリッジモードと結合順序

### `ab`（動画A → ブリッジ → 動画B）
動画A末尾と動画B先頭をガイドにしてブリッジを生成し、`動画A → 生成ブリッジ → 動画B` の順でオーバーラップ結合します。

### `head_b`（先頭カット追加 → 動画B）
動画Bの冒頭へつながる先頭カットを生成し、`生成カット → 動画B` の順でオーバーラップ結合します。

### `a_loop`（動画Aループ）
動画A末尾を先頭ガイド、動画A先頭を末尾ガイドにして生成し、結合時には生成動画末尾のオフセット分を削ったうえで `動画A + 生成ブリッジ` をオーバーラップ結合します。リピート再生時に先頭へ自然につながりやすくなります。

### `a_retake`（動画Aリテイク）
動画Aのトリミング範囲を基準に前半（`[0, a_start]`）・生成対象（`[a_start, a_end]`）・後半（`[a_end, 1]`）に分け、リテイクカットを生成したうえで `動画A前半 → 生成リテイク → 動画A後半` の順でオーバーラップ結合し、元の動画Aのフレーム数（例：`134F`）および音声尺に揃えます（末尾付近の繋がりも滑らかになるよう調整済みです）。

- **中間範囲の必須条件**: `a_retake` は「前半＋リテイク範囲＋後半」が残る**中間範囲のみ**を受け付けます。
- **端まで広げた場合の警告・停止**: トリミングが先頭（`<= 0.005`）または末尾（`>= 0.995`）に触れて前半・後半のどちらかが空になる場合、UI上にリアルタイムで `Warning: Retake requires interior trim` を表示し、実行時は `ValueError: Warning: Retake mode requires an interior range (both before and after trim must remain).` で停止します。

---

## プログレス表示の流れ

実際の処理パイプラインに沿って、プログレスバーのステージ表示が遷移します。

- `Conditioning...`（15%）: 素材・ガイド読み込みと条件付け準備
- `Sampling...`（40%〜65%）: サンプリング実行
- `Upscaling...`（65%）: `enable_latent_upscale` 有効時のLatentアップスケール
- `VAE decoding...`（82%）: 映像・音声LatentのVAEデコードとリサイズ
- `Deflickering...`（91%）: `enable_deflicker` 有効時のデフリッカー処理
- `Combining timeline...`（94%）: モードに応じたオーバーラップ結合
- `Completed`（100%）: 処理完了

---

## 依存モデル未接続時の挙動

- `latent_upscale_model` が未接続の場合、`enable_latent_upscale` が有効でもアップスケール処理をスキップし、ベース解像度のまま処理を継続します。
- `optical_flow_model` が未接続の場合、`enable_deflicker` が有効でもエラーで停止せず、内蔵の簡易輝度平滑化・フレームブレンドへフォールバックして処理を完了します。

---

## 導入手順

1. `ComfyUI-H3-Bridge` フォルダを `ComfyUI/custom_nodes/ComfyUI-H3-Bridge` に配置します。
2. 必要に応じて依存パッケージをインストールします（`pip install -r requirements.txt`）。
3. ComfyUI を再起動し、ブラウザでスーパーリロード（`Ctrl+F5` または `Cmd+Shift+R`）を行います。
4. サンプルワークフローは [workflows/ComfyUI-H3-Bridge-example.json](workflows/ComfyUI-H3-Bridge-example.json) を参照してください。