# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 概要

スマートフォンの加速度センサーで機械（工業用ミシン）の振動を検知し、稼働時間を積算する Web アプリの試作。仕様・仕組み・保存形式・修正履歴・未確認点は `README.md` に詳しくまとまっているので、変更前にまず読むこと。

- **Android アプリではない**。ユーザー共通の `~/.claude/CLAUDE.md`（Kotlin / Gradle 前提）のうち、言語・ビルド・検証コマンドに関する項目はこのリポジトリには当てはまらない。基本方針（範囲外の変更をしない、ライブラリ追加・保存形式変更は事前確認、ロジックを画面から分けてテストする等）は従う
- ページは `index.html`（アプリ）と `survey.html`（相手先への要件確認アンケート）の 2 つ。CSS は `css/`、JavaScript は `js/` に分け、HTML から `<link>` と `<script src>`（ES モジュールではない通常のスクリプト）で読み込む。外部ライブラリ・ビルド手順・サーバー処理・パッケージ管理はない。この構成を崩さない
- 公開は GitHub Pages（`main` ブランチがそのまま https://merlioneko.github.io/vibrationmeter/ になる）。`main` への push は即公開になる

## 実行・確認

- ビルド・lint・テストのコマンドはない
- センサー値はブラウザが HTTPS か `localhost` でしか渡さないため、`file://` で開くと値が 0 のまま。ローカルで確かめるときは `localhost` で配信する（例：`python -m http.server 8000` → `http://localhost:8000/`）
- PC には加速度センサーがないので、動作確認は headless Chrome などで `devicemotion` イベントを模擬して行う（README「テスト」参照）。テスト用のファイルはリポジトリに含まれていない
- 実際のセンサー値・Wake Lock・CSV の保存先は実機（iPhone / Pixel）でしか確かめられない。確かめていないことを確認済みと書かない

## コードの構成（index.html）

`index.html` は `js/counter-logic.js`、`js/i18n.js`、`js/locales/ja.js`、`js/app.js` の順に読み込む。見た目は `css/app.css`。

- `js/counter-logic.js`：画面・DOM・ブラウザ API に依存しない計測ロジック（`createCounter` / `startCounting` / `addSample` / `tick` / `parseThreshold` / 書式関数 / `buildCsv`）。テストはこのファイルを単体で読み込んで実行する前提なので、ここに DOM や `localStorage` などへの依存を持ち込まない。時刻は引数 `now` で受け取る
- `js/i18n.js`：画面の言語の決定（`initI18n`）と文言の取り出し（`t`）。読み込んだだけでは DOM に触らない。辞書は `js/locales/<言語>.js`（今は `ja.js` のみ）
- `js/app.js`：センサー（`handleMotion`）、1 秒ごとの判定（`startTimer`）、保存（`localStorage` / IndexedDB）、Wake Lock、canvas グラフ、画面更新
- アンケートは `survey.html` / `css/survey.css` / `js/survey.js`

押さえておくべき設計判断（理由は README「仕組み」）:

- 判定は 1 秒ごと。その間に届いた値の**最大値**がしきい値以上なら稼働とし、`performance.now()` で測った**実際の経過時間**を足す。間隔が 3 秒を超えたら足さない。タイマーの回数で数える方式に戻さない
- 振動の大きさは `event.acceleration`（重力除去済み）の 3 軸合成値
- 再開時は停止前のサンプルを持ち越さない（`startCounting` で初期化）

## 保存形式（変更時は事前確認）

- `localStorage` キー `vibrationmeter.v1`：`{totalMs, threshold, machine: {name, position, memo}}`
- `localStorage` キー `vibrationmeter.lang`：画面の言語（`ja` などの文字列）
- IndexedDB：DB `vibrationmeter`、ストア `log`、キー `t`。24 時間より古い記録は 10 分ごとに削除
- CSV：UTF-8 BOM 付き・CRLF、列構成は README の表のとおり。見出しと判定は画面の言語によらず英語に固定
- アンケート：`localStorage` キー `vibrationmeter.survey.v1`

## 慣習

- 画面の文言・コメント・README・コミット以外の文書は日本語
- アプリの画面に出す文言は HTML や JS に直接書かず、`js/locales/ja.js` にキーを足して、HTML は `data-i18n` / `data-i18n-placeholder`、JS は `t('キー')` で使う（アンケートは対象外）
- 機能や挙動を変えたら、同じコミットで `README.md` の該当箇所（画面の項目、仕組み、コードの構成の表、テスト、修正履歴、未確認の点）も更新する。これまでのコミットはすべてこの形
- コミットメッセージは英語の 1 行要約
