/* english/js/plan-sprint-log.js — nhật ký năm mốc đo của lịch 30 ngày (viz-sprint-log).
   Dữ liệu: localStorage 'english-sprint-log' = {"1": {w, p, e, d, rw, rs, ru, tw, te}, "8": …}; khoá ngày 1, 8, 15, 22, 29.
     Khoá và bốn trường w p e d có từ trang cũ, người học đang có dữ liệu: không đổi tên, không đổi nghĩa; trường lạ thì giữ nguyên khi ghi.
     w số từ nói trong 2 phút · p số lần ngập từ 1 giây · e lỗi lặp trong bản nói · d từ chép sai trong 1 phút
     rw số từ của đoạn đọc · rs số giây đọc · ru số từ lạ trong đoạn · tw số từ viết trong 20 phút · te lỗi lặp trong bài viết
   Lời đọc kết quả: trường texts trong data/plan.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById('viz-sprint-log');
  if (!fig) return;
  var KEY = 'english-sprint-log', DAYS = [1, 8, 15, 22, 29];
  var READ = [['rw', 'Words in the passage'], ['rs', 'Reading time (seconds)'], ['ru', 'Unknown words'], ['tw', 'Words written in 20 min'], ['te', 'Repeated errors (writing)']];
  var SPEAK = [['w', 'Words spoken in 2 min'], ['p', 'Pauses of 1 s or more'], ['e', 'Repeated errors (speech)'], ['d', 'Dictation errors in 1 min']];
  var COLS = [
    [['speed', 'Words per min', 0], ['known', 'Known words', 1, '%'], ['written', 'Words in 20 min', 0], ['rate', 'Errors per 100 words', 1]],
    [['spoken', 'Words per min', 1], ['pauses', 'Pauses per min', 1], ['srate', 'Errors per 100 words', 1], ['dict', 'Dictation errors', 0]]
  ];
  var plain = function (o) { return !!o && typeof o === 'object' && !Array.isArray(o); };
  var memory = {}, stored = true;                                    // memory: bản đang dùng; stored: trình duyệt có cho lưu không
  function load() {
    if (!stored) return memory;
    try { var o = JSON.parse(localStorage.getItem(KEY) || '{}'); return plain(o) ? o : {}; } catch (e) { return {}; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(memory)); stored = true; } catch (e) { stored = false; } }
  function num(v) { var n = v === null || v === '' || typeof v === 'boolean' ? NaN : Number(v); return isFinite(n) && n >= 0 ? n : null; }
  function per(a, b, k) { return a === null || !b ? null : a / b * k; }

  function field(f) { return ['label.k-control', ['span.k-control__label', f[1]], ['input.k-input', { type: 'number', min: 0, step: 'any', inputmode: 'decimal', 'data-f': f[0] }]]; }
  function group(name, list, attrs) { return ['div', Object.assign({ role: 'group', 'aria-label': name }, attrs), ['p.k-label', { style: 'margin: var(--s3) var(--s4) 0' }, name], ['div.k-controls', { style: '--k-control-min: 170px; border-top: 0' }].concat(list.map(field))]; }
  V.ui(fig, {
    ui: [
      ['div.k-btns', ['div.k-btn-group', { role: 'group', 'aria-label': 'Day' }].concat(DAYS.map(function (d, i) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-day': d, 'aria-pressed': String(!i) }, 'Day ' + d]; }))],
      group('Reading and writing', READ),
      group('Speaking and listening', SPEAK, { 'data-speak': '', hidden: '' }),
      ['div.k-btns', ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'speak', 'aria-expanded': 'false' }, 'Show speaking'],
        ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'clear' }, 'Clear log'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'yes', hidden: '' }, 'Yes, clear'], ['button.k-btn.k-btn--sm.k-btn--ghost', { type: 'button', 'data-act': 'no', hidden: '' }, 'Cancel']],
      ['p.k-viz__goal', { 'data-msg': '', role: 'status' }]
    ]
  });
  var $ = function (s) { return fig.querySelector(s); }, all = function (s) { return Array.from(fig.querySelectorAll(s)); };
  var stage = $('[data-stage]'), msg = $('[data-msg]'), speak = $('[data-speak]'), day = 1;
  var tables = Kit.h('div'), verdict = Kit.h('div', { 'aria-live': 'polite', style: 'margin-top: var(--s3); font-size: var(--fs-sm)' });
  stage.append(tables, verdict);
  function say(key) { msg.replaceChildren(V.ui.text(fig, key)); }

  function rows() {
    return DAYS.map(function (d) {
      var r = plain(memory[d]) ? memory[d] : {}, n = {};
      READ.concat(SPEAK).forEach(function (f) { n[f[0]] = num(r[f[0]]); });
      return { day: d, speed: per(n.rw, n.rs, 60), known: n.ru === null || !n.rw || n.ru > n.rw ? null : 100 - n.ru / n.rw * 100, written: n.tw, rate: per(n.te, n.tw, 100),
        spoken: n.w === null ? null : n.w / 2, pauses: n.p === null ? null : n.p / 2, srate: per(n.e, n.w, 100), dict: n.d };
    });
  }
  function hasSpeech() { return DAYS.some(function (d) { return plain(memory[d]) && SPEAK.some(function (f) { return num(memory[d][f[0]]) !== null; }); }); }
  function table(R, cols, name) {
    return ['div.k-viz__panel', { style: 'margin-bottom: var(--s3)' }, ['p.k-label', name], ['table.k-viz-table', { 'aria-label': name, style: '--k-name: 18%' }, ['thead', ['tr', ['th', { scope: 'col' }, 'Day']].concat(cols.map(function (c) { return ['th', { scope: 'col' }, c[1]]; }))],
      ['tbody'].concat(R.map(function (r) {
        return ['tr' + (r.day === day ? '.is-on' : ''), ['th', { scope: 'row' }, 'Day ' + r.day]].concat(cols.map(function (c) { return ['td', r[c[0]] === null ? '—' : r[c[0]].toFixed(c[2]) + (c[3] || '')]; }));
      }))]];
  }
  /* So mốc đầu với mốc cuối có đủ số. Tăng, giảm dưới 5% coi như không đổi. */
  function change(a, b) { return a ? (b - a) / a * 100 : 0; }
  var GROUPS = [
    ['Reading', ['speed', 'known'], function (a, b) { var s = change(a.speed, b.speed); return s >= 5 ? (a.known - b.known > 1 ? 'read-risk' : 'read-up') : s <= -5 ? 'read-slow' : 'read-flat'; }],
    ['Writing', ['written', 'rate'], function (a, b) { return b.rate < a.rate ? 'write-up' : b.rate > a.rate ? (change(a.written, b.written) >= 5 ? 'write-trade' : 'write-down') : 'write-flat'; }],
    ['Speaking', ['spoken'], function (a, b) {
      var s = change(a.spoken, b.spoken), both = a.srate !== null && b.srate !== null;
      if (s >= 5) return !both ? 'speak-need' : b.srate > a.srate ? 'speak-trade' : 'speak-up';
      if (s <= -5) return 'speak-slow';
      return a.pauses !== null && b.pauses !== null && b.pauses < a.pauses ? 'speak-calm' : 'speak-flat';
    }]
  ];
  function render() {
    var R = rows(), some = false, lines = [];
    tables.replaceChildren.apply(tables, COLS.slice(0, speak.hidden ? 1 : 2).map(function (c, i) { return V.ui.lit(table(R, c, i ? 'Speaking and listening' : 'Reading and writing')); }));
    GROUPS.forEach(function (g) {
      var F = R.filter(function (r) { return g[1].every(function (k) { return r[k] !== null; }) && r[g[1][0]] > 0; });
      if (F.length) some = true;
      if (F.length < 2) return;
      var a = F[0], b = F[F.length - 1];
      lines.push(Kit.h('p', { style: 'margin: 0 0 var(--s1)' }, [Kit.h('b', null, g[0] + ', day ' + a.day + ' → ' + b.day + ': '), V.ui.text(fig, g[2](a, b))]));
    });
    if (!lines.length) lines.push(Kit.h('p', { style: 'margin: 0' }, [V.ui.text(fig, some ? 'one' : 'none')]));
    verdict.replaceChildren.apply(verdict, lines);
  }
  function fill() {
    var r = plain(memory[day]) ? memory[day] : {};
    all('[data-f]').forEach(function (i) { var v = num(r[i.dataset.f]); i.value = v === null ? '' : v; i.removeAttribute('aria-invalid'); });
    all('[data-day]').forEach(function (b) { b.setAttribute('aria-pressed', String(+b.dataset.day === day)); });
  }
  function show(on) {
    speak.hidden = !on;
    var b = $('[data-act=speak]');
    b.textContent = on ? 'Hide speaking' : 'Show speaking';
    b.setAttribute('aria-expanded', String(on));
  }
  function ask(on) {
    all('[data-act=yes], [data-act=no]').forEach(function (b) { b.hidden = !on; });
    $('[data-act=clear]').hidden = on;
    say(on ? 'clear' : 'saved');
  }
  all('[data-f]').forEach(function (i) {
    i.addEventListener('input', function () {
      var v = num(i.value), empty = i.value === '' && !i.validity.badInput, bad = v === null && !empty;
      if (bad) { i.setAttribute('aria-invalid', 'true'); say('invalid'); return; }
      i.removeAttribute('aria-invalid');
      memory = load();                                               // đọc lại: tab khác có thể vừa ghi
      if (!plain(memory[day])) { if (empty) return; memory[day] = {}; }
      if (empty) delete memory[day][i.dataset.f]; else memory[day][i.dataset.f] = v;
      save(); say(stored ? 'saved' : 'nosave'); render();
    });
  });
  all('[data-day]').forEach(function (b) { b.addEventListener('click', function () { day = +b.dataset.day; fill(); render(); }); });
  $('[data-act=speak]').addEventListener('click', function () { show(speak.hidden); render(); });
  $('[data-act=clear]').addEventListener('click', function () { ask(true); $('[data-act=no]').focus(); });
  $('[data-act=no]').addEventListener('click', function () { ask(false); $('[data-act=clear]').focus(); });
  $('[data-act=yes]').addEventListener('click', function () {
    memory = {};
    try { localStorage.removeItem(KEY); } catch (e) { /* không lưu được thì cũng không có gì để xoá */ }
    ask(false); fill(); render(); $('[data-act=clear]').focus();
  });
  memory = load();
  show(hasSpeech()); fill(); render(); say('saved');
  V.hold(msg, ['invalid', 'saved', 'clear', 'nosave'].map(function (k) { return V.ui.text(fig, k).textContent; }));
});
