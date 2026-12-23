const STORAGE_KEY = 'vibrationmeter.v1';
const DEFAULT_THRESHOLD = 0.5;
const DB_NAME = 'vibrationmeter';
const LOG_STORE = 'log';
const LOG_KEEP_MS = 24 * 60 * 60 * 1000;
const LOG_TRIM_EVERY = 600; // この回数の判定ごとに古い記録を消す
const GRAPH_SPAN_MS = 60 * 1000;

const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const timeDisplay = document.getElementById('timeDisplay');
const currentVib = document.getElementById('currentVib');
const statusEl = document.getElementById('status');
const thresholdInput = document.getElementById('threshold');
const thresholdError = document.getElementById('thresholdError');
const wakeStatus = document.getElementById('wakeStatus');
const storageStatus = document.getElementById('storageStatus');
const machineNameInput = document.getElementById('machineName');
const mountPositionInput = document.getElementById('mountPosition');
const machineMemoInput = document.getElementById('machineMemo');
const logStatus = document.getElementById('logStatus');
const csvBtn = document.getElementById('csvBtn');
const clearLogBtn = document.getElementById('clearLogBtn');
const graph = document.getElementById('graph');
const seriesInputs = Array.from(document.querySelectorAll('.graph-legend input[data-series]'));

let isRunning = false;
let timerInterval = null;
let wakeLock = null;
let threshold = DEFAULT_THRESHOLD;
let counter = createCounter(0);
let machine = { name: '', position: '', memo: '' };

// ----- 保存と読み込み -----
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Number.isFinite(saved.totalMs) && saved.totalMs >= 0) {
      counter = createCounter(saved.totalMs);
    }
    if (saved && parseThreshold(String(saved.threshold)) !== null) {
      threshold = saved.threshold;
    }
    if (saved && saved.machine && typeof saved.machine === 'object') {
      machine = {
        name: String(saved.machine.name || ''),
        position: String(saved.machine.position || ''),
        memo: String(saved.machine.memo || '')
      };
    }
  } catch (error) {
    storageStatus.textContent = t('storage.loadFailed');
  }
  thresholdInput.value = threshold;
  machineNameInput.value = machine.name;
  mountPositionInput.value = machine.position;
  machineMemoInput.value = machine.memo;
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ totalMs: counter.totalMs, threshold: threshold, machine: machine }));
  } catch (error) {
    storageStatus.textContent = t('storage.saveFailed');
  }
}

// ----- 1秒ごとの記録（IndexedDB） -----
let logDb = null;
let logCount = 0;
let ticksSinceTrim = 0;

function idbRequest(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function logStore(mode) {
  return logDb.transaction(LOG_STORE, mode).objectStore(LOG_STORE);
}

async function openLogDb() {
  try {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(LOG_STORE, { keyPath: 't' });
    logDb = await idbRequest(request);
    await trimLog();
  } catch (error) {
    logDb = null;
    logStatus.textContent = t('log.unavailable');
  }
}

async function refreshLogCount() {
  logCount = await idbRequest(logStore('readonly').count());
  updateLogStatus();
}

function updateLogStatus() {
  logStatus.textContent = t('log.status', { count: logCount, duration: formatDuration(logCount * 1000) });
}

async function trimLog() {
  await idbRequest(logStore('readwrite').delete(IDBKeyRange.upperBound(Date.now() - LOG_KEEP_MS)));
  await refreshLogCount();
}

function appendLog(row) {
  if (!logDb) return;
  idbRequest(logStore('readwrite').put(row)).then(() => {
    logCount++;
    ticksSinceTrim++;
    if (ticksSinceTrim >= LOG_TRIM_EVERY) {
      ticksSinceTrim = 0;
      return trimLog();
    }
    updateLogStatus();
  }).catch(() => {
    logStatus.textContent = t('log.saveFailed');
  });
}

function safeFileName(text) {
  return text.trim().replace(/[\\/:*?"<>|\s]+/g, '_');
}

async function exportCsv() {
  if (!logDb) {
    alert(t('csv.unavailable'));
    return;
  }
  const rows = await idbRequest(logStore('readonly').getAll());
  if (rows.length === 0) {
    alert(t('csv.empty'));
    return;
  }
  const csv = buildCsv(rows, machine);
  // Excel で文字化けしないよう BOM を付ける
  const blob = new Blob(['﻿' + csv], { type: 'text/csv' });
  const now = new Date();
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}-` +
    `${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
  const name = safeFileName(machine.name);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vibration_${name ? name + '_' : ''}${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function clearLog() {
  if (!logDb) return;
  if (!confirm(t('confirm.clearLog'))) return;
  await idbRequest(logStore('readwrite').clear());
  await refreshLogCount();
}

// ----- 振動-時間グラフ -----
let samples = []; // { t: performance.now(), v: 合成値, x, y, z: 各軸の絶対値 }
let graphFrame = null;

function drawGraph() {
  const dpr = window.devicePixelRatio || 1;
  const width = graph.clientWidth;
  const height = graph.clientHeight;
  if (graph.width !== Math.round(width * dpr) || graph.height !== Math.round(height * dpr)) {
    graph.width = Math.round(width * dpr);
    graph.height = Math.round(height * dpr);
  }
  const ctx = graph.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  const now = performance.now();
  const firstIndex = samples.findIndex((s) => s.t >= now - GRAPH_SPAN_MS);
  samples = firstIndex === -1 ? [] : samples.slice(firstIndex);

  // 表示する線（合成値・各軸）。チェックを外した線は描かず、縦軸の上限にも含めない
  const series = seriesInputs.filter((input) => input.checked)
    .map((input) => ({ key: input.dataset.series, color: input.dataset.color }));

  let maxValue = 0;
  for (const s of samples) {
    for (const line of series) if (s[line.key] > maxValue) maxValue = s[line.key];
  }
  const yMax = Math.max(threshold * 1.5, maxValue * 1.1, 0.1);
  const top = 14;
  const bottom = height - 16;
  const toX = (t) => width - ((now - t) / GRAPH_SPAN_MS) * width;
  const toY = (v) => bottom - (v / yMax) * (bottom - top);

  // 軸の目盛り
  ctx.fillStyle = '#888';
  ctx.font = '11px sans-serif';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(`${yMax.toFixed(2)} m/s²`, 4, 1);
  ctx.textBaseline = 'bottom';
  ctx.fillText(t('graph.ago'), 4, height - 1);
  ctx.textAlign = 'right';
  ctx.fillText(t('graph.now'), width - 4, height - 1);
  ctx.strokeStyle = '#ddd';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, bottom);
  ctx.lineTo(width, bottom);
  ctx.stroke();

  // しきい値の線
  ctx.strokeStyle = '#dc3545';
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(0, toY(threshold));
  ctx.lineTo(width, toY(threshold));
  ctx.stroke();
  ctx.setLineDash([]);

  // 振動の大きさ。合成値を最後に描いて一番上に重ねる
  if (samples.length > 1) {
    for (const line of series.slice().reverse()) {
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.key === 'v' ? 1.5 : 1;
      ctx.beginPath();
      samples.forEach((s, i) => {
        if (i === 0) ctx.moveTo(toX(s.t), toY(s[line.key]));
        else ctx.lineTo(toX(s.t), toY(s[line.key]));
      });
      ctx.stroke();
    }
  }
}

function graphLoop() {
  drawGraph();
  graphFrame = requestAnimationFrame(graphLoop);
}

function stopGraphLoop() {
  if (graphFrame !== null) cancelAnimationFrame(graphFrame);
  graphFrame = null;
}

// ----- 画面の自動消灯防止 -----
async function requestWakeLock() {
  if (!('wakeLock' in navigator)) {
    wakeStatus.textContent = t('wake.unsupported');
    return;
  }
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    wakeStatus.textContent = t('wake.active');
    wakeLock.addEventListener('release', () => {
      wakeLock = null;
      if (isRunning) wakeStatus.textContent = t('wake.released');
    });
  } catch (error) {
    wakeStatus.textContent = t('wake.failed');
  }
}

function releaseWakeLock() {
  if (wakeLock) {
    wakeLock.release();
    wakeLock = null;
  }
}

// 別のアプリから戻ったときなどに、消灯防止を取り直す
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && isRunning && !wakeLock) {
    requestWakeLock();
  }
});

// ----- センサーと判定 -----
// 加速度センサのイベント処理（重力加速度を除いた値を使用）
function handleMotion(event) {
  const acc = event.acceleration;
  if (acc && acc.x !== null) {
    // 3軸(X, Y, Z)の合成加速度と各軸の値を覚える
    const value = addSample(counter, acc.x, acc.y, acc.z);
    samples.push({ t: performance.now(), v: value, x: Math.abs(acc.x), y: Math.abs(acc.y), z: Math.abs(acc.z) });
    currentVib.textContent = value.toFixed(2);
  }
}

// 1秒ごとに振動をチェックして時間を加算
function startTimer() {
  startCounting(counter, performance.now());
  timerInterval = setInterval(() => {
    const judged = tick(counter, performance.now(), threshold);
    if (judged.result === 'active') {
      statusEl.textContent = t('status.active');
      statusEl.className = "status active";
    } else if (judged.result === 'idle') {
      statusEl.textContent = t('status.idle');
      statusEl.className = "status idle";
    } else {
      statusEl.textContent = t('status.noData');
      statusEl.className = "status warn";
    }
    updateDisplay();
    saveState();
    appendLog({
      t: Date.now(), peak: judged.peak, rms: judged.rms, axes: judged.axes, count: judged.count,
      threshold: threshold, result: judged.result, totalMs: counter.totalMs
    });
  }, TICK_MS);
}

// 累計時間の表示を更新
function updateDisplay() {
  timeDisplay.textContent = formatDuration(counter.totalMs);
}

// しきい値の入力。正の数のときだけ反映する
thresholdInput.addEventListener('input', () => {
  const value = parseThreshold(thresholdInput.value.trim());
  if (value === null) {
    thresholdInput.classList.add('invalid');
    thresholdError.textContent = t('threshold.invalid', { threshold: threshold });
    return;
  }
  thresholdInput.classList.remove('invalid');
  thresholdError.textContent = '';
  threshold = value;
  saveState();
  if (!isRunning) drawGraph();
});

// 対象機器の情報。入力のたびに保存する
function bindMachineField(input, key) {
  input.addEventListener('input', () => {
    machine[key] = input.value;
    saveState();
  });
}
bindMachineField(machineNameInput, 'name');
bindMachineField(mountPositionInput, 'position');
bindMachineField(machineMemoInput, 'memo');

// スタート・ストップボタンの処理
startBtn.addEventListener('click', async () => {
  if (!isRunning) {
    // iOS (iPhone/iPad) 向けのセンサアクセス許可リクエスト
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      try {
        const permission = await DeviceMotionEvent.requestPermission();
        if (permission !== 'granted') {
          alert(t('sensor.denied'));
          return;
        }
      } catch (error) {
        alert(t('sensor.error', { error: error }));
        return;
      }
    }

    samples = [];
    window.addEventListener('devicemotion', handleMotion);
    startTimer();
    isRunning = true;
    startBtn.textContent = t('button.pause');
    startBtn.style.background = "#ffc107";
    startBtn.style.color = "#000";
    graphLoop();
    requestWakeLock();
  } else {
    window.removeEventListener('devicemotion', handleMotion);
    clearInterval(timerInterval);
    isRunning = false;
    stopGraphLoop();
    releaseWakeLock();
    saveState();
    startBtn.textContent = t('button.resume');
    startBtn.style.background = "#007bff";
    startBtn.style.color = "#fff";
    statusEl.textContent = t('status.paused');
    statusEl.className = "status idle";
  }
});

// リセットボタンの処理
resetBtn.addEventListener('click', () => {
  if (!confirm(t('confirm.reset'))) return;
  counter.totalMs = 0;
  saveState();
  updateDisplay();
});

csvBtn.addEventListener('click', exportCsv);
clearLogBtn.addEventListener('click', clearLog);
window.addEventListener('resize', () => { if (!isRunning) drawGraph(); });

// グラフの線の表示・非表示
for (const input of seriesInputs) {
  input.nextElementSibling.style.background = input.dataset.color;
  input.addEventListener('change', () => { if (!isRunning) drawGraph(); });
}

initI18n();
loadState();
updateDisplay();
drawGraph();
openLogDb();
