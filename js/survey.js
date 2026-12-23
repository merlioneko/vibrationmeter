const STORAGE_KEY = 'vibrationmeter.survey.v1';
const form = document.getElementById('survey');
const result = document.getElementById('result');
const msg = document.getElementById('msg');

// 回答を「Qn. 質問: 回答」の形の文章にまとめる
function buildAnswerText() {
  const lines = ['【振動稼働タイマー 要件確認アンケート 回答】', ''];
  form.querySelectorAll('.q').forEach((q) => {
    const answers = [];
    q.querySelectorAll('input[type="checkbox"]:checked, input[type="radio"]:checked').forEach((el) => answers.push(el.value));
    q.querySelectorAll('input[type="text"], input[type="number"], textarea').forEach((el) => {
      const text = el.value.trim();
      if (text) answers.push(el.classList.contains('other') ? `（その他・補足）${text}` : text);
    });
    lines.push(`${q.dataset.q}: ${answers.length ? answers.join(' / ') : '（未回答）'}`);
  });
  return lines.join('\n');
}

function saveAnswers() {
  const data = {};
  form.querySelectorAll('input, textarea').forEach((el) => {
    if (el.type === 'checkbox' || el.type === 'radio') {
      if (el.checked) (data[el.name] = data[el.name] || []).push(el.value);
    } else {
      data[el.name] = el.value;
    }
  });
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    msg.textContent = '※この端末では一時保存できません。ページを閉じる前に回答を送ってください。';
  }
}

function loadAnswers() {
  let data = null;
  try {
    data = JSON.parse(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    data = null;
  }
  if (!data) return;
  form.querySelectorAll('input, textarea').forEach((el) => {
    const value = data[el.name];
    if (value === undefined) return;
    if (el.type === 'checkbox' || el.type === 'radio') {
      el.checked = Array.isArray(value) && value.includes(el.value);
    } else {
      el.value = value;
    }
  });
}

function refresh() {
  saveAnswers();
  result.value = buildAnswerText();
}

form.addEventListener('input', refresh);
form.addEventListener('change', refresh);

document.getElementById('copyBtn').addEventListener('click', async () => {
  const text = buildAnswerText();
  result.value = text;
  try {
    await navigator.clipboard.writeText(text);
    msg.textContent = '回答をコピーしました。メールやチャットに貼り付けて送ってください。';
  } catch (error) {
    result.select();
    msg.textContent = '自動でコピーできませんでした。下の欄の文章を選択してコピーしてください。';
  }
});

document.getElementById('mailBtn').addEventListener('click', () => {
  const subject = encodeURIComponent('振動稼働タイマー 要件確認アンケート 回答');
  const body = encodeURIComponent(buildAnswerText());
  location.href = `mailto:?subject=${subject}&body=${body}`;
});

document.getElementById('clearBtn').addEventListener('click', () => {
  if (!confirm('入力した回答をすべて消去します。よろしいですか？')) return;
  form.reset();
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    // 保存できない環境では消すものもない
  }
  result.value = '';
  msg.textContent = '';
});

loadAnswers();
result.value = buildAnswerText();
