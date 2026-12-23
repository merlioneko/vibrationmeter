// 日本語の文言（基準の辞書。ほかの言語の辞書にないキーはここの文言を使う）
// 「{name}」は表示するときに値で置き換わる
I18N_MESSAGES.ja = {
  'app.title': '機械稼働（振動）時間カウンター',
  'app.heading': '振動稼働タイマー',

  'status.stopped': '停止中（待機）',
  'status.active': '稼働中（振動検知）',
  'status.idle': '待機中（振動なし）',
  'status.noData': 'センサーの値が届いていません',
  'status.paused': '一時停止中',

  'graph.combined': '合成',
  'graph.caption': '直近60秒の振動の大きさ（X・Y・Z は各軸の値の絶対値。赤の点線は合成値のしきい値）',
  'graph.ago': '60秒前',
  'graph.now': '現在',

  'threshold.label': '振動のしきい値 (m/s²):',
  'threshold.invalid': '0 より大きい数を入力してください（現在は {threshold} で判定中）',

  'button.start': '計測スタート',
  'button.pause': '一時停止',
  'button.resume': '計測再開',
  'button.reset': 'リセット',
  'button.exportCsv': 'CSVを書き出す',
  'button.clearLog': '記録を消去',

  'info.currentVib': '現在の振動の大きさ:',

  'wake.default': '計測中は画面の自動消灯を止めます（対応していない端末では、スマホの「自動ロック（画面消灯）」をオフにしてご使用ください）。',
  'wake.unsupported': '※この端末は画面の自動消灯を止められません。スマホの「自動ロック（画面消灯）」をオフにしてご使用ください。',
  'wake.active': '計測中は画面の自動消灯を止めています。',
  'wake.released': '※画面の自動消灯防止が解除されました。画面に戻ると再開します。',
  'wake.failed': '※画面の自動消灯を止められませんでした。スマホの「自動ロック（画面消灯）」をオフにしてご使用ください。',

  'storage.default': '積算時間はこの端末のブラウザに自動保存され、ページを開き直しても続きから数えます。',
  'storage.loadFailed': '※保存データを読み込めませんでした。積算は 0 から始まります。',
  'storage.saveFailed': '※積算時間を保存できません（プライベートブラウズ等）。ページを閉じると積算が消えます。',

  'machine.heading': '対象機器',
  'machine.name': '機械ID・名前',
  'machine.namePlaceholder': '例: ミシン No.3',
  'machine.position': '端末の取り付け位置',
  'machine.positionPlaceholder': '例: アーム上面・ケースなし',
  'machine.memo': 'メモ',
  'machine.memoPlaceholder': '例: 測定条件、布の種類など',

  'log.heading': '振動の記録（CSV）',
  'log.description': '計測中は1秒ごとに振動の大きさと判定を記録します（直近24時間分まで保存）。',
  'log.initial': '記録: 0件',
  'log.status': '記録: {count}件（計測時間 {duration} 相当）',
  'log.unavailable': '※この端末では記録を保存できません（プライベートブラウズ等）。',
  'log.saveFailed': '※記録を保存できませんでした（端末の空き容量を確認してください）。',

  'csv.unavailable': 'この端末では記録を保存できないため、書き出せません。',
  'csv.empty': '記録がありません。計測すると1秒ごとに記録されます。',

  'confirm.clearLog': '振動の記録をすべて消去します。積算時間は消えません。よろしいですか？',
  'confirm.reset': '積算時間を 0 に戻します。元には戻せません。よろしいですか？',

  'sensor.denied': '加速度センサへのアクセスが許可されませんでした。',
  'sensor.error': 'センサの許可取得中にエラーが発生しました: {error}'
};
