// 計測ロジック（画面・DOM・ブラウザ API に依存しない部分）
// 時刻は引数 now で受け取る。ここに DOM や localStorage への依存を持ち込まない

// 判定の間隔（ミリ秒）
const TICK_MS = 1000;
// 前回の判定からこれ以上空いたら、その間は数えない（画面消灯などで計測が止まっていたとみなす）
const MAX_GAP_MS = 3000;

const AXES = ['x', 'y', 'z'];

function createCounter(totalMs) {
  const counter = { totalMs: totalMs, lastTick: null, peak: 0, sumSq: 0, count: 0, axes: {} };
  for (const axis of AXES) counter.axes[axis] = { peak: 0, sumSq: 0 };
  return counter;
}

function resetWindow(counter) {
  counter.peak = 0;
  counter.sumSq = 0;
  counter.count = 0;
  for (const axis of AXES) {
    counter.axes[axis].peak = 0;
    counter.axes[axis].sumSq = 0;
  }
}

// センサー値（3軸の加速度）を受け取るたびに呼ぶ。判定までの間の最大値と二乗和を、
// 合成値と各軸（絶対値）について覚えておく。戻り値は合成値
function addSample(counter, x, y, z) {
  const value = Math.sqrt(x * x + y * y + z * z);
  if (value > counter.peak) counter.peak = value;
  counter.sumSq += value * value;
  counter.count++;
  const components = { x: Math.abs(x), y: Math.abs(y), z: Math.abs(z) };
  for (const axis of AXES) {
    const w = counter.axes[axis];
    const a = components[axis];
    if (a > w.peak) w.peak = a;
    w.sumSq += a * a;
  }
  return value;
}

// 計測を開始・再開するときに呼ぶ。停止前の値は持ち越さない
function startCounting(counter, now) {
  counter.lastTick = now;
  resetWindow(counter);
}

// 判定ごとに呼ぶ。前回の判定からの最大値がしきい値以上なら、経過時間を積算する
// 戻り値: { result: 'active'（稼働）/ 'idle'（振動なし）/ 'nodata'（センサー値が届いていない）,
//          peak: 最大値, rms: 二乗平均平方根, count: 受け取ったセンサー値の数,
//          axes: { x: { peak, rms }, y: {...}, z: {...} } 各軸の絶対値の最大値と RMS }
// 判定に使うのは合成値の最大値だけで、各軸の値は記録用
function tick(counter, now, threshold) {
  const elapsed = now - counter.lastTick;
  const peak = counter.peak;
  const count = counter.count;
  const rms = count > 0 ? Math.sqrt(counter.sumSq / count) : 0;
  const axes = {};
  for (const axis of AXES) {
    const w = counter.axes[axis];
    axes[axis] = { peak: w.peak, rms: count > 0 ? Math.sqrt(w.sumSq / count) : 0 };
  }
  counter.lastTick = now;
  resetWindow(counter);

  let result;
  if (count === 0) {
    result = 'nodata';
  } else if (peak < threshold) {
    result = 'idle';
  } else {
    result = 'active';
    if (elapsed > 0 && elapsed <= MAX_GAP_MS) counter.totalMs += elapsed;
  }
  return { result: result, peak: peak, rms: rms, count: count, axes: axes };
}

// しきい値の入力を解釈する。正の数でなければ null
function parseThreshold(text) {
  const value = Number(text);
  if (text === '' || !Number.isFinite(value) || value <= 0) return null;
  return value;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

// ミリ秒を「HH:mm:ss」にする（100時間以上は桁が増える）
function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;
}

// 時刻（エポックミリ秒）を端末の時刻で「YYYY-MM-DD HH:mm:ss」にする
function formatDateTime(epochMs) {
  const d = new Date(epochMs);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ` +
    `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

const RESULT_LABELS = { active: '稼働', idle: '待機', nodata: 'センサー値なし' };

function csvField(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
}

// 各軸の最大値・RMS の列。軸ごとの値がない古い記録は空欄にする
function axisFields(axes) {
  const fields = [];
  for (const axis of AXES) {
    const a = axes && axes[axis];
    fields.push(a ? a.peak.toFixed(3) : '', a ? a.rms.toFixed(3) : '');
  }
  return fields;
}

// 1秒ごとの記録と機器情報から CSV の文字列を作る（BOM は付けない）
function buildCsv(rows, machine) {
  const header = ['日時', '機械ID・名前', '取り付け位置', 'メモ', '最大値(m/s²)', 'RMS(m/s²)',
    'X最大値(m/s²)', 'X RMS(m/s²)', 'Y最大値(m/s²)', 'Y RMS(m/s²)', 'Z最大値(m/s²)', 'Z RMS(m/s²)',
    'サンプル数', 'しきい値(m/s²)', '判定', '積算時間(秒)'];
  const lines = [header.map(csvField).join(',')];
  for (const row of rows) {
    lines.push([
      formatDateTime(row.t), machine.name, machine.position, machine.memo,
      row.peak.toFixed(3), row.rms.toFixed(3), ...axisFields(row.axes), row.count, row.threshold,
      RESULT_LABELS[row.result], Math.floor(row.totalMs / 1000)
    ].map(csvField).join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
