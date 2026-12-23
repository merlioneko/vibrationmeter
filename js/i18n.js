// 画面の文言の切り替え
// 辞書は js/locales/<言語>.js が I18N_MESSAGES に登録する。言語を足すときは辞書ファイルを作り、
// HTML でこのファイルの後に読み込むだけでよい
// このファイルは読み込んだだけでは何もしない（DOM に触るのは initI18n / applyTranslations を呼んだとき）

const LANG_STORAGE_KEY = 'vibrationmeter.lang';
const DEFAULT_LANG = 'ja';
const I18N_MESSAGES = {};
let currentLang = DEFAULT_LANG;

// 候補（優先順）のうち、辞書がある最初の言語を返す。'en-US' は 'en' に、'zh' は 'zh-CN' などにも一致する
function resolveLanguage(candidates, available, fallback) {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const wanted = String(candidate).toLowerCase();
    const exact = available.find((lang) => lang.toLowerCase() === wanted);
    if (exact) return exact;
    const base = wanted.split('-')[0];
    const sameBase = available.find((lang) => lang.toLowerCase().split('-')[0] === base);
    if (sameBase) return sameBase;
  }
  return fallback;
}

// 「{name}」を params の値で置き換える。params にない名前はそのまま残す
function formatMessage(template, params) {
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    params && Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match);
}

// 今の言語の文言。辞書にないキーは日本語、それもなければキーそのものを返す
function t(key, params) {
  const messages = I18N_MESSAGES[currentLang] || {};
  const fallback = I18N_MESSAGES[DEFAULT_LANG] || {};
  const template = key in messages ? messages[key] : (key in fallback ? fallback[key] : key);
  return formatMessage(template, params);
}

// data-i18n（中身の文字）と data-i18n-placeholder（入力欄の例）を今の言語の文言にする
function applyTranslations(root) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}

// 言語を決めて画面に反映する。優先順は URL の ?lang= → 保存した設定 → ブラウザの言語 → 日本語
// 言語の切り替え画面を作るときは、選んだ言語を LANG_STORAGE_KEY に保存して再読み込みする
function initI18n() {
  let saved = null;
  try {
    saved = localStorage.getItem(LANG_STORAGE_KEY);
  } catch (error) {
    saved = null; // 保存できない環境では保存した設定がないものとして扱う
  }
  const fromUrl = new URLSearchParams(location.search).get('lang');
  const browser = navigator.languages || [navigator.language];
  currentLang = resolveLanguage([fromUrl, saved, ...browser], Object.keys(I18N_MESSAGES), DEFAULT_LANG);
  document.documentElement.lang = currentLang;
  applyTranslations(document);
}
