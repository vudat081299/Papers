/* Hình lab-stroop — 12 lượt: 6 lượt từ và màu khớp, 6 lượt xung đột; so thời gian trung bình của các lượt đúng. Bấm nút hoặc phím 1–4. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, fig = document.getElementById('lab-stroop');
  if (!fig) return;
  var INK = ['c2', 'c1', 'c3', 'c6'], WORDS = ['CAM', 'XANH', 'TÍM', 'HỒNG'], T = function (k) { return V.ui.text(fig, k).textContent; };
  var trials = [], idx = -1, t0 = 0, data = [];
  var word = h('p', { class: 'k-mb-0', style: 'font-size: var(--fs-h2); font-weight: 700; line-height: 1.3; min-height: 1.3em', 'aria-live': 'assertive' }), prog = h('p', { class: 'k-control__hint' });
  var note = h('p', { class: 'k-viz__body k-mb-0', 'aria-live': 'polite' });
  var keys = WORDS.map(function (w, i) { return h('button', { class: 'k-btn', type: 'button', disabled: true, onclick: function () { answer(i); } }, (i + 1) + ' · ' + w); });
  var stage = fig.querySelector('[data-stage]');
  stage.append(h('div', { style: 'text-align: center' }, [prog, word]), h('div', { class: 'k-btns', style: 'justify-content: center; margin-top: var(--s4)' }, keys));
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Start', act: 'start' }]),
    ui: [V.ui.readouts([['same', 'Khớp'], ['clash', 'Xung đột'], ['diff', 'Chênh lệch'], ['err', 'Sai']]), note]
  });
  function put(k, s) { fig.querySelector('dd[data-k="' + k + '"]').textContent = s; }
  function say(k) { V.clear(note).appendChild(V.ui.text(fig, k)); }
  function show(text, color) { word.textContent = text; word.style.color = color == null ? '' : V.css(INK[color]); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), s = a[i]; a[i] = a[j]; a[j] = s; } return a; }
  function next() {
    idx++;
    if (idx === trials.length) return finish();
    show(WORDS[trials[idx].w], trials[idx].c);
    prog.textContent = (idx + 1) + ' / ' + trials.length;
    t0 = performance.now();
  }
  function answer(i) {
    if (idx < 0 || idx >= trials.length) return;
    data.push({ same: trials[idx].w === trials[idx].c, ms: performance.now() - t0, ok: i === trials[idx].c });
    next();
  }
  function avg(same) { var a = data.filter(function (d) { return d.ok && d.same === same; }); return a.length ? V.sum(a.map(function (d) { return d.ms; })) / a.length : NaN; }
  function finish() {
    keys.forEach(function (b) { b.disabled = true; });
    show(T('done')); prog.textContent = '\u00a0';
    var a = avg(true), b = avg(false), d = b - a;
    put('same', isNaN(a) ? '—' : Math.round(a) + ' ms'); put('clash', isNaN(b) ? '—' : Math.round(b) + ' ms');
    put('diff', isNaN(d) ? '—' : V.minus((d > 0 ? '+' : '') + Math.round(d)) + ' ms'); put('err', data.filter(function (x) { return !x.ok; }).length + ' / ' + data.length);
    say(isNaN(d) ? 'few' : d > 40 ? 'slower' : 'small');
  }
  fig.querySelector('[data-act="start"]').addEventListener('click', function () {
    trials = shuffle(V.range(12).map(function (i) { var w = i % 4; return { w: w, c: i < 6 ? w : (w + 1 + i % 3) % 4 }; }));
    idx = -1; data = [];
    ['same', 'clash', 'diff', 'err'].forEach(function (k) { put(k, '—'); });
    keys.forEach(function (b) { b.disabled = false; });
    say('running'); next();
  });
  fig.addEventListener('keydown', function (e) { if (/^[1-4]$/.test(e.key) && !e.repeat) { answer(+e.key - 1); e.preventDefault(); } });
  show(T('ready')); prog.textContent = '\u00a0'; say('idle');
  V.hold(note, function (snap) { ['running', 'few', 'slower', 'small', 'idle'].forEach(function (k) { say(k); snap(); }); });
});
