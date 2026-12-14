'use strict';
/* Morris Math — 數的分與合練習（第一版：單元 1–3） */

const API = 'https://morris-math-sync.chiang0425.workers.dev/sync';
const LEN = 12;          // 一次練習的題數
const REVIEW_N = 2;      // 其中幾題是舊關卡複習
const NEED_OK = 11;      // 過關：至少答對幾題
const NEED_FAST = 8;     // 第 3 步過關：至少幾題「答對而且夠快」
const FLASH_MS = 2000;   // 第 2 步：圓點顯示多久後消失

/* ---------- 課程 ---------- */
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const UNITS = [
  { id: 'u1', zh: '5 以內的分與合', en: 'Number bonds to 5', levels: [
    { id: 'u1-23', nums: [2, 3], zh: '2 和 3', en: '2 & 3' },
    { id: 'u1-4', nums: [4], zh: '4', en: '4' },
    { id: 'u1-5', nums: [5], zh: '5', en: '5' },
    { id: 'u1-mix', nums: range(2, 5), mix: true, zh: '混合', en: 'Mix' } ] },
  { id: 'u2', zh: '6 到 9 的分與合', en: 'Number bonds 6 to 9', levels: [
    { id: 'u2-6', nums: [6], zh: '6', en: '6' },
    { id: 'u2-7', nums: [7], zh: '7', en: '7' },
    { id: 'u2-8', nums: [8], zh: '8', en: '8' },
    { id: 'u2-9', nums: [9], zh: '9', en: '9' },
    { id: 'u2-mix', nums: range(6, 9), mix: true, zh: '混合', en: 'Mix' } ] },
  { id: 'u3', zh: '10 的好朋友', en: 'Friends of 10', levels: [
    { id: 'u3-10', nums: [10], zh: '10', en: '10' },
    { id: 'u3-mix', nums: range(2, 10), mix: true, zh: '總複習', en: 'Review' } ] },
];
const LEVELS = UNITS.flatMap((u) => u.levels.map((l) => Object.assign(l, { unit: u, stages: l.mix ? [3] : [1, 2, 3] })));
const LEVEL = Object.fromEntries(LEVELS.map((l) => [l.id, l]));
const STEPS = LEVELS.flatMap((l) => l.stages.map((st) => ({ lv: l.id, st })));
const stepKey = (lv, st) => lv + '/' + st;

/* ---------- 雙語文字 ---------- */
const TXT = {
  start: ['開始練習', 'Start'], stars: ['星星', 'Stars'],
  s1: ['看得到', 'See it'], s2: ['閃一下', 'Flash'], s3: ['只有數字', 'Numbers only'],
  pass: ['過關了！', 'Level passed!'], good: ['做得很好！', 'Good work!'], done: ['完成了！', 'Finished!'],
  tipSpeed: ['下次試試看不用數，直接說出答案。', 'Next time, try to just know it without counting.'],
  tipAcc: ['慢慢來，看清楚再按。', 'Take your time and look carefully.'],
  correctN: ['答對 {n} 題', '{n} correct'], again: ['再練一次', 'Again'], next: ['下一關', 'Next'], home: ['回首頁', 'Home'],
  locked: ['先完成前面的關卡', 'Finish the earlier levels first'],
  parent: ['家長專區', 'Parents'], setPin: ['設定 4 位數家長密碼', 'Set a 4-digit parent PIN'], setPin2: ['再輸入一次', 'Enter it again'],
  enterPin: ['輸入家長密碼', 'Enter parent PIN'], pinBad: ['密碼不對', 'Wrong PIN'], pinMismatch: ['兩次不一樣，請重設', 'They did not match, try again'],
  back: ['返回', 'Back'], sync: ['雲端同步', 'Cloud sync'], syncNow: ['立即同步', 'Sync now'], syncNone: ['尚未設定同步碼（進度只存在這台裝置）', 'No sync code yet (progress stays on this device)'],
  syncOk: ['上次同步：{t}', 'Last synced: {t}'], syncNever: ['尚未同步', 'Not synced yet'], syncPend: ['待上傳 {n} 筆', '{n} waiting to upload'],
  syncAuth: ['同步碼不正確，請重新輸入', 'Sync code was rejected, please re-enter it'], syncNet: ['目前連不上雲端，稍後會自動重試', 'Cannot reach the cloud right now; it will retry'],
  setCode: ['輸入同步碼', 'Enter sync code'], changeCode: ['更換同步碼', 'Change sync code'], save: ['儲存', 'Save'], skip: ['先略過', 'Skip for now'],
  codeHelp: ['在每台裝置輸入同一組同步碼，進度就會互相同步。', 'Enter the same sync code on every device to share progress.'],
  progress: ['進度', 'Progress'], level: ['關卡', 'Level'], times: ['練習次數', 'Sessions'],
  stuck: ['還在卡的題目', 'Facts that are still slow'], stuckNone: ['目前沒有', 'None right now'], stuckHelp: ['最近 3 次有答錯，或作答時間的中位數超過「夠快」標準', 'Wrong in the last 3 tries, or median time above the "fast" setting'],
  wrongTag: ['答錯過', 'missed'], volume: ['練習量', 'Practice'], today: ['今天', 'Today'], week: ['近 7 天', 'Last 7 days'], total: ['累計', 'Total'], q: ['題', 'questions'], days: ['有練習的天數', 'Days practised'],
  settings: ['設定', 'Settings'], fast: ['「夠快」的標準', '"Fast" means within'], sec: ['秒', 's'], unlock: ['全部關卡解鎖', 'Unlock all levels'], sound: ['音效', 'Sound'], changePin: ['更改家長密碼', 'Change parent PIN'],
  on: ['開', 'On'], off: ['關', 'Off'], quit: ['離開', 'Quit'],
};
const lang = () => getS('lang');
const t = (k, vars) => { let s = (TXT[k] || [k, k])[lang() === 'en' ? 1 : 0]; for (const v in vars || {}) s = s.replace('{' + v + '}', vars[v]); return s; };
const L = (o) => (lang() === 'en' ? o.en : o.zh);

/* ---------- 儲存 ---------- */
const LS = {
  get(k, d) { try { const v = localStorage.getItem('mm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('mm.' + k, JSON.stringify(v)); } catch (e) { /* 空間不足或無痕模式：只留在記憶體 */ } },
};
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 12));

let attempts = LS.get('attempts', []);
let ids = new Set(attempts.map((r) => r.id));
let settings = LS.get('settings', {});
let cursor = LS.get('cursor', 0);
let code = LS.get('code', '');
let lastSync = LS.get('lastSync', 0);
let device = LS.get('device', '');
if (!device) { device = uid().slice(0, 8); LS.set('device', device); }

const DEFAULTS = { lang: 'zh', fast: 4000, unlock: false, sound: true, pin: null };
const getS = (k) => (settings[k] ? settings[k].v : DEFAULTS[k]);
function setS(k, v) { settings[k] = { v, t: Date.now() }; LS.set('settings', settings); sync(); }
const saveAttempts = () => LS.set('attempts', attempts);

/* ---------- 進度（全部由作答紀錄推算） ---------- */
let P = { passed: new Set(), stars: 0, count: {} };
function evalSession(list, st) {
  if (list.length < LEN) return null;
  const rows = list.slice().sort((x, y) => x.ts - y.ts).slice(0, LEN);
  const ok = rows.filter((r) => r.ok).length;
  const fast = rows.filter((r) => r.ok && r.ms <= getS('fast')).length;
  const pass = ok >= NEED_OK && (st < 3 || fast >= NEED_FAST);
  return { ok, fast, pass, stars: pass ? 3 : ok >= 9 ? 2 : 1 };
}
function compute() {
  const ses = new Map();
  for (const r of attempts) {
    let s = ses.get(r.sid);
    if (!s) { s = { lv: r.lv, st: r.st, list: [] }; ses.set(r.sid, s); }
    s.list.push(r);
  }
  const passed = new Set(); const count = {}; let stars = 0;
  for (const s of ses.values()) {
    const e = evalSession(s.list, s.st);
    if (!e) continue;
    stars += e.stars;
    const k = stepKey(s.lv, s.st);
    count[k] = (count[k] || 0) + 1;
    if (e.pass) passed.add(k);
  }
  P = { passed, stars, count };
}
const currentIdx = () => { const i = STEPS.findIndex((s) => !P.passed.has(stepKey(s.lv, s.st))); return i < 0 ? STEPS.length - 1 : i; };
const stepUnlocked = (lv, st) => getS('unlock') || STEPS.findIndex((s) => s.lv === lv && s.st === st) <= currentIdx();
const nextStage = (level) => level.stages.find((st) => !P.passed.has(stepKey(level.id, st))) || level.stages[level.stages.length - 1];

/* ---------- 出題 ---------- */
const itemKey = (q) => q.a + ',' + q.b + ',' + q.m;
const poolOf = (level) => level.nums.flatMap((n) => range(1, n - 1).flatMap((a) => ['w', 'l', 'r'].map((m) => ({ a, b: n - a, m }))));
const median = (xs) => { const s = xs.slice().sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : 0; };
function itemStats() {
  const map = new Map();
  for (const r of attempts) { const k = itemKey(r); if (!map.has(k)) map.set(k, []); map.get(k).push(r); }
  for (const list of map.values()) list.sort((x, y) => x.ts - y.ts);
  return map;
}
function weightOf(q, stats) {
  const hist = (stats.get(itemKey(q)) || []).slice(-4);
  if (!hist.length) return 2;
  const wrong = hist.filter((r) => !r.ok).length / hist.length;
  return 1 + 3 * wrong + (median(hist.map((r) => r.ms)) > getS('fast') ? 1.5 : 0);
}
function sample(pool, n, stats) {
  const out = []; let bag = [];
  while (out.length < n) {
    if (!bag.length) bag = pool.map((q) => ({ q, w: weightOf(q, stats) }));
    let x = Math.random() * bag.reduce((s, e) => s + e.w, 0); let i = 0;
    while (i < bag.length - 1 && (x -= bag[i].w) > 0) i++;
    out.push(Object.assign({}, bag[i].q)); bag.splice(i, 1);
  }
  return out;
}
function buildQueue(level) {
  const stats = itemStats();
  const idx = LEVELS.indexOf(level);
  const older = LEVELS.slice(0, idx).filter((l) => !l.mix && l.stages.some((st) => P.passed.has(stepKey(l.id, st))));
  const nReview = level.mix || !older.length ? 0 : REVIEW_N;
  let list = sample(poolOf(level), LEN - nReview, stats);
  if (nReview) list = list.concat(sample(older.flatMap(poolOf), nReview, stats).map((q) => Object.assign(q, { rv: 1 })));
  for (let tries = 0; tries < 30; tries++) {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    if (!list.some((q, i) => i && itemKey(q) === itemKey(list[i - 1]))) break;
  }
  return list;
}

/* ---------- 雲端同步 ---------- */
let syncing = false; let syncErr = null;
async function sync() {
  if (!code || syncing || !navigator.onLine) return;
  syncing = true;
  try {
    for (let guard = 0; guard < 20; guard++) {
      const pend = attempts.filter((r) => r.u).slice(0, 200);
      const res = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + code },
        body: JSON.stringify({ since: cursor, attempts: pend.map(({ u, ...r }) => r), settings }),
      });
      if (res.status === 401) { syncErr = 'auth'; break; }
      if (!res.ok) throw new Error('http ' + res.status);
      const d = await res.json();
      pend.forEach((r) => { delete r.u; });
      let changed = false;
      for (const r of d.attempts || []) if (!ids.has(r.id)) { ids.add(r.id); attempts.push(r); changed = true; }
      for (const [k, s] of Object.entries(d.settings || {})) if (!settings[k] || s.t > settings[k].t) { settings[k] = s; changed = true; }
      if (changed) attempts.sort((x, y) => x.ts - y.ts);
      cursor = d.cursor; lastSync = Date.now(); syncErr = null;
      saveAttempts(); LS.set('settings', settings); LS.set('cursor', cursor); LS.set('lastSync', lastSync);
      if (changed) { compute(); refresh(); }
      if (!d.more && !attempts.some((r) => r.u)) break;
    }
  } catch (e) { syncErr = 'net'; }
  syncing = false;
  if (view === 'parent') refresh();
}

/* ---------- 音效 ---------- */
let actx = null;
function beep(kind) {
  if (!getS('sound')) return;
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const notes = kind === 'ok' ? [[660, 0], [880, 0.09]] : kind === 'win' ? [[523, 0], [659, 0.12], [784, 0.24], [1047, 0.36]] : [[220, 0]];
    for (const [f, at] of notes) {
      const o = actx.createOscillator(); const g = actx.createGain();
      o.type = kind === 'bad' ? 'triangle' : 'sine'; o.frequency.value = f;
      const t0 = actx.currentTime + at;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.18, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
      o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + 0.25);
    }
  } catch (e) { /* 沒有音效也能用 */ }
}

/* ---------- 畫面 ---------- */
const app = document.getElementById('app');
let view = 'home'; let S = null; let timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function go(name, arg) { clearTimers(); view = name; ({ home: renderHome, play: renderPlay, result: renderResult, pin: renderPin, parent: renderParent, code: renderCode })[name](arg); }
function refresh() { if (view === 'home' || view === 'parent') go(view); }
const stageIcon = (st) => ['', '👀', '⚡', '🔢'][st];

function renderHome() {
  document.documentElement.lang = lang() === 'en' ? 'en' : 'zh-Hant';
  const cur = STEPS[currentIdx()];
  const units = UNITS.map((u) => `
    <section class="unit">
      <h2>${esc(L(u))}</h2>
      <div class="levels">${u.levels.map((l) => {
        const open = stepUnlocked(l.id, l.stages[0]);
        const allDone = l.stages.every((st) => P.passed.has(stepKey(l.id, st)));
        const isCur = cur.lv === l.id && !allDone;
        const pips = l.stages.map((st) => `<i class="${P.passed.has(stepKey(l.id, st)) ? 'on' : ''}"></i>`).join('');
        return `<button class="level ${open ? '' : 'locked'} ${allDone ? 'done' : ''} ${isCur ? 'cur' : ''}" data-lv="${l.id}">
          <b>${open ? esc(L(l)) : '🔒'}</b><span class="pips">${pips}</span></button>`;
      }).join('')}</div>
    </section>`).join('');
  app.innerHTML = `
    <div class="home">
      <header class="bar">
        <div class="starcount">⭐ <b>${P.stars}</b></div>
        <div class="spacer"></div>
        <button class="chip" id="lang">${lang() === 'en' ? '中文' : 'EN'}</button>
        <button class="chip" id="gear" aria-label="${esc(t('parent'))}">⚙️</button>
      </header>
      <button class="bigstart" id="start">▶ ${esc(t('start'))}<small>${esc(L(LEVEL[cur.lv].unit))} · ${esc(L(LEVEL[cur.lv]))} ${stageIcon(cur.st)}</small></button>
      ${units}
      <p class="toast" id="toast" hidden></p>
    </div>`;
  app.querySelector('#lang').onclick = () => { setS('lang', lang() === 'en' ? 'zh' : 'en'); go('home'); };
  app.querySelector('#gear').onclick = () => go(!getS('pin') && !code ? 'code' : 'pin');   // 新裝置先輸入同步碼，家長密碼會跟著同步下來
  app.querySelector('#start').onclick = () => startSession(LEVEL[cur.lv], cur.st);
  app.querySelectorAll('.level').forEach((b) => { b.onclick = () => {
    const l = LEVEL[b.dataset.lv];
    if (!stepUnlocked(l.id, l.stages[0])) { const el = app.querySelector('#toast'); el.textContent = t('locked'); el.hidden = false; later(() => { el.hidden = true; }, 1800); return; }
    startSession(l, nextStage(l));
  }; });
}

/* ----- 作答 ----- */
function startSession(level, st) {
  S = { level, st, sid: uid(), queue: buildQueue(level), i: 0, rows: [], locked: false, t0: 0 };
  go('play');
}
const answerOf = (q) => (q.m === 'w' ? q.a + q.b : q.m === 'l' ? q.a : q.b);
function treeSVG(q, shown) {
  const node = (x, y, val, miss, cls) => miss
    ? `<rect class="box ${shown ? shown.cls : ''}" x="${x - 44}" y="${y - 46}" width="88" height="88" rx="16"/><text class="num ${shown ? shown.cls : 'qm'}" x="${x}" y="${y}">${shown ? shown.val : '?'}</text>`
    : `<text class="num ${cls}" x="${x}" y="${y}">${val}</text>`;
  return `<svg viewBox="0 0 320 250" class="tree" aria-hidden="true">
    <line x1="140" y1="92" x2="92" y2="150"/><line x1="180" y1="92" x2="228" y2="150"/>
    ${node(160, 50, q.a + q.b, q.m === 'w', 'whole')}${node(76, 198, q.a, q.m === 'l', 'pa')}${node(244, 198, q.b, q.m === 'r', 'pb')}
  </svg>`;
}
const frameHTML = (q) => `<div class="frame">${range(1, 10).map((i) => `<span>${i <= q.a ? '<i class="pa"></i>' : i <= q.a + q.b ? '<i class="pb"></i>' : ''}</span>`).join('')}</div>`;

function renderPlay() {
  const done = S.rows.length;
  app.innerHTML = `
    <div class="play">
      <header class="bar">
        <button class="chip" id="quit" aria-label="${esc(t('quit'))}">✕</button>
        <div class="track">${range(1, LEN).map((i) => `<i class="${i <= done ? (S.rows[i - 1].ok ? 'ok' : 'bad') : ''}"></i>`).join('')}</div>
        <div class="stagetag">${stageIcon(S.st)}</div>
      </header>
      <main class="stage"><div id="tree"></div><div id="dots"></div></main>
      <div class="keys" id="keys">${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => `<button class="key k${n}" data-n="${n}">${n}</button>`).join('')}</div>
    </div>`;
  app.querySelector('#quit').onclick = () => go('home');
  app.querySelector('#keys').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.key'); if (!b) return;
    e.preventDefault(); answer(Number(b.dataset.n), b);
  });
  showQuestion();
}
function showQuestion() {
  const q = S.queue[S.i];
  S.locked = false;
  app.querySelector('#tree').innerHTML = treeSVG(q);
  const dots = app.querySelector('#dots');
  dots.innerHTML = frameHTML(q);
  dots.className = S.st === 3 ? 'hide' : '';
  if (S.st === 2) later(() => { dots.className = 'hide'; }, FLASH_MS);
  S.t0 = performance.now();
}
function answer(n, btn) {
  if (S.locked) return;
  S.locked = true; clearTimers();
  const q = S.queue[S.i];
  const ms = Math.min(600000, Math.round(performance.now() - S.t0));
  const ok = n === answerOf(q);
  if (!q.retry) {
    const row = { id: uid(), ts: Date.now(), lv: S.level.id, st: S.st, a: q.a, b: q.b, m: q.m, ok: ok ? 1 : 0, ms, dev: device, sid: S.sid, rv: q.rv ? 1 : 0, u: 1 };
    attempts.push(row); ids.add(row.id); S.rows.push(row); saveAttempts();
    const pip = app.querySelectorAll('.track i')[S.rows.length - 1]; if (pip) pip.className = ok ? 'ok' : 'bad';
  }
  btn.classList.add(ok ? 'hit' : 'miss');
  const tree = app.querySelector('#tree');
  const advance = () => {
    btn.classList.remove('hit', 'miss');
    S.i++;
    if (S.i >= S.queue.length) return finishSession();
    showQuestion();
  };
  if (ok) {
    beep('ok');
    tree.innerHTML = treeSVG(q, { val: n, cls: 'right' });
    later(advance, 650);
  } else {
    beep('bad');
    tree.innerHTML = treeSVG(q, { val: n, cls: 'wrong' });
    tree.classList.add('shake');
    later(() => {
      tree.classList.remove('shake');
      tree.innerHTML = treeSVG(q, { val: answerOf(q), cls: 'teach' });
      app.querySelector('#dots').className = '';   // 答錯時一律把圓點亮出來，讓他看到為什麼
      if (!q.retry) S.queue.push({ a: q.a, b: q.b, m: q.m, retry: true });   // 最後再問一次，不列入計分
      later(advance, 2200);
    }, 700);
  }
}
function finishSession() {
  compute();
  sync();
  go('result');
}
function renderResult() {
  const e = evalSession(S.rows, S.st);
  const nextIdx = STEPS.findIndex((s) => s.lv === S.level.id && s.st === S.st) + 1;
  const nxt = e.pass && nextIdx < STEPS.length ? STEPS[nextIdx] : null;
  if (e.pass) beep('win');
  const tip = e.pass ? '' : e.ok >= NEED_OK ? t('tipSpeed') : t('tipAcc');
  app.innerHTML = `
    <div class="result">
      <div class="bigstars">${[1, 2, 3].map((i) => `<span class="${i <= e.stars ? 'on' : ''}" style="animation-delay:${i * 0.18}s">★</span>`).join('')}</div>
      <h1>${esc(e.pass ? t('pass') : e.stars === 2 ? t('good') : t('done'))}</h1>
      <p class="score">${esc(t('correctN', { n: e.ok + ' / ' + LEN }))}</p>
      ${tip ? `<p class="tip">${esc(tip)}</p>` : ''}
      <div class="actions">
        ${nxt ? `<button class="primary" id="next">${esc(t('next'))} ▶</button>` : ''}
        <button class="${nxt ? '' : 'primary'}" id="again">↻ ${esc(t('again'))}</button>
        <button id="home">🏠 ${esc(t('home'))}</button>
      </div>
    </div>`;
  if (nxt) app.querySelector('#next').onclick = () => startSession(LEVEL[nxt.lv], nxt.st);
  app.querySelector('#again').onclick = () => startSession(S.level, S.st);
  app.querySelector('#home').onclick = () => go('home');
}

/* ----- 家長專區 ----- */
function renderPin(mode) {
  mode = mode || (getS('pin') ? 'enter' : 'set1');
  let buf = ''; let first = '';
  const title = () => (mode === 'enter' ? t('enterPin') : mode === 'set1' ? t('setPin') : t('setPin2'));
  app.innerHTML = `
    <div class="pin">
      <header class="bar"><button class="chip" id="back">← ${esc(t('back'))}</button></header>
      <h1 id="ptitle">${esc(title())}</h1>
      <div class="pindots" id="pd">${'<i></i>'.repeat(4)}</div>
      <p class="err" id="perr"></p>
      <div class="pinpad" id="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((n) => (n === '' ? '<span></span>' : `<button data-n="${n}">${n}</button>`)).join('')}</div>
    </div>`;
  const paint = () => { app.querySelectorAll('#pd i').forEach((d, i) => { d.className = i < buf.length ? 'on' : ''; }); };
  app.querySelector('#back').onclick = () => go('home');
  app.querySelector('#pad').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button'); if (!b) return; e.preventDefault();
    const n = b.dataset.n; const err = app.querySelector('#perr');
    if (n === '⌫') buf = buf.slice(0, -1); else if (buf.length < 4) buf += n;
    paint();
    if (buf.length < 4) return;
    if (mode === 'enter') {
      if (buf === String(getS('pin'))) return go('parent');
      err.textContent = t('pinBad'); buf = ''; later(paint, 250);
    } else if (mode === 'set1') {
      first = buf; buf = ''; mode = 'set2'; err.textContent = ''; app.querySelector('#ptitle').textContent = title(); later(paint, 150);
    } else if (buf === first) { setS('pin', buf); go('parent'); } else {
      err.textContent = t('pinMismatch'); buf = ''; first = ''; mode = 'set1'; app.querySelector('#ptitle').textContent = title(); later(paint, 250);
    }
  });
}
function renderParent() {
  const stats = itemStats();
  const stuck = [];
  for (const [k, list] of stats) {
    const recent = list.filter((r) => r.st >= 2).slice(-3);
    if (!recent.length) continue;
    const wrong = recent.some((r) => !r.ok); const med = median(recent.map((r) => r.ms));
    if (wrong || med > getS('fast')) { const [a, b, m] = k.split(','); stuck.push({ a: +a, b: +b, m, med, wrong }); }
  }
  stuck.sort((x, y) => (x.a + x.b) - (y.a + y.b) || y.med - x.med);
  const show = (q) => (q.m === 'w' ? `${q.a} + ${q.b} = □` : q.m === 'l' ? `□ + ${q.b} = ${q.a + q.b}` : `${q.a} + □ = ${q.a + q.b}`);
  const day = 86400000; const now = Date.now(); const startToday = new Date(); startToday.setHours(0, 0, 0, 0);
  const today = attempts.filter((r) => r.ts >= startToday.getTime()).length;
  const wk = attempts.filter((r) => r.ts >= now - 7 * day);
  const wkDays = new Set(wk.map((r) => new Date(r.ts).toDateString())).size;
  const pend = attempts.filter((r) => r.u).length;
  const syncLine = !code ? t('syncNone')
    : syncErr === 'auth' ? t('syncAuth') : syncErr === 'net' ? t('syncNet')
    : lastSync ? t('syncOk', { t: new Date(lastSync).toLocaleString(lang() === 'en' ? 'en-US' : 'zh-TW') }) : t('syncNever');
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, label]) => `<button class="${getS(key) === v ? 'on' : ''}" data-k="${key}" data-v='${JSON.stringify(v)}'>${esc(label)}</button>`).join('')}</div>`;
  app.innerHTML = `
    <div class="parent">
      <header class="bar"><button class="chip" id="back">← ${esc(t('back'))}</button><h1>${esc(t('parent'))}</h1></header>
      <section><h2>${esc(t('sync'))}</h2>
        <p class="${syncErr ? 'err' : ''}">${esc(syncLine)}${pend ? ' · ' + esc(t('syncPend', { n: pend })) : ''}</p>
        <div class="row"><button id="syncnow" ${code ? '' : 'disabled'}>${esc(t('syncNow'))}</button><button id="setcode">${esc(code ? t('changeCode') : t('setCode'))}</button></div>
      </section>
      <section><h2>${esc(t('volume'))}</h2>
        <div class="cards"><div><b>${today}</b><span>${esc(t('today'))} (${esc(t('q'))})</span></div><div><b>${wk.length}</b><span>${esc(t('week'))} (${esc(t('q'))})</span></div><div><b>${wkDays} / 7</b><span>${esc(t('days'))}</span></div><div><b>${attempts.length}</b><span>${esc(t('total'))} (${esc(t('q'))})</span></div></div>
      </section>
      <section><h2>${esc(t('stuck'))}</h2><p class="hint">${esc(t('stuckHelp'))}</p>
        ${stuck.length ? `<div class="tags">${stuck.map((q) => `<span class="${q.wrong ? 'w' : ''}">${show(q)} <small>${(q.med / 1000).toFixed(1)}${esc(t('sec'))}${q.wrong ? ' · ' + esc(t('wrongTag')) : ''}</small></span>`).join('')}</div>` : `<p>${esc(t('stuckNone'))}</p>`}
      </section>
      <section><h2>${esc(t('progress'))}</h2>
        <table><thead><tr><th>${esc(t('level'))}</th><th>👀 ${esc(t('s1'))}</th><th>⚡ ${esc(t('s2'))}</th><th>🔢 ${esc(t('s3'))}</th><th>${esc(t('times'))}</th></tr></thead><tbody>
        ${UNITS.map((u) => `<tr class="u"><td colspan="5">${esc(L(u))}</td></tr>` + u.levels.map((l) => `<tr><td>${esc(L(l))}</td>${[1, 2, 3].map((st) => `<td>${!l.stages.includes(st) ? '' : P.passed.has(stepKey(l.id, st)) ? '✅' : P.count[stepKey(l.id, st)] ? '…' : '–'}</td>`).join('')}<td>${l.stages.reduce((s, st) => s + (P.count[stepKey(l.id, st)] || 0), 0)}</td></tr>`).join('')).join('')}
        </tbody></table>
      </section>
      <section><h2>${esc(t('settings'))}</h2>
        <div class="set"><span>${esc(t('fast'))}</span>${seg('fast', [[3000, '3 ' + t('sec')], [4000, '4 ' + t('sec')], [5000, '5 ' + t('sec')]])}</div>
        <div class="set"><span>${esc(t('unlock'))}</span>${seg('unlock', [[false, t('off')], [true, t('on')]])}</div>
        <div class="set"><span>${esc(t('sound'))}</span>${seg('sound', [[false, t('off')], [true, t('on')]])}</div>
        <div class="set"><span>中文 / English</span>${seg('lang', [['zh', '中文'], ['en', 'English']])}</div>
        <div class="row"><button id="chpin">${esc(t('changePin'))}</button></div>
      </section>
    </div>`;
  app.querySelector('#back').onclick = () => go('home');
  app.querySelector('#syncnow').onclick = () => sync();
  app.querySelector('#setcode').onclick = () => go('code');
  app.querySelector('#chpin').onclick = () => go('pin', 'set1');
  app.querySelectorAll('.seg button').forEach((b) => { b.onclick = () => { setS(b.dataset.k, JSON.parse(b.dataset.v)); compute(); go('parent'); }; });
}
function renderCode() {
  const firstRun = !getS('pin');
  app.innerHTML = `
    <div class="pin">
      <header class="bar"><button class="chip" id="back">← ${esc(t('back'))}</button></header>
      <h1>${esc(t('setCode'))}</h1>
      <p class="hint">${esc(t('codeHelp'))}</p>
      <input id="codein" type="text" inputmode="text" autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX" value="${esc(code)}">
      <p class="err" id="cerr"></p>
      <div class="row"><button class="primary" id="save">${esc(t('save'))}</button>${firstRun ? `<button id="skip">${esc(t('skip'))}</button>` : ''}</div>
    </div>`;
  app.querySelector('#back').onclick = () => go(firstRun ? 'home' : 'parent');
  if (firstRun) app.querySelector('#skip').onclick = () => go('pin');
  app.querySelector('#save').onclick = async () => {
    setCode(app.querySelector('#codein').value);
    await sync();
    if (syncErr === 'auth') { app.querySelector('#cerr').textContent = t('syncAuth'); return; }
    compute();
    go(firstRun ? 'pin' : 'parent');
  };
}
function setCode(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  code = clean; cursor = 0; syncErr = null;
  attempts.forEach((r) => { r.u = 1; });   // 換同步碼後，把這台裝置的紀錄重新上傳一次
  LS.set('code', code); LS.set('cursor', 0); saveAttempts();
}

/* ---------- 啟動 ---------- */
(function boot() {
  const m = location.hash.match(/code=([A-Za-z0-9-]+)/);   // 設定連結：網址後面帶 #code=同步碼
  if (m) { setCode(m[1]); history.replaceState(null, '', location.pathname + location.search); }
  compute();
  go('home');
  sync();
  window.addEventListener('online', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && view !== 'play') sync(); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
