/* rubik-playground-ui.js — giao diện của thí nghiệm thủ công: ma trận, thống kê, nút, bảng 18 phương án, biểu đồ, lịch sử, cài đặt.
   Không có phép tính của thuật toán ở đây: mọi số lấy từ RubikLab.Experiment (biến exp). Mỗi thay đổi gọi render() vẽ lại từ exp, nên các phần luôn khớp nhau.
   Chạy tự động: một đối tượng run và một hẹn giờ duy nhất; đang chạy thì các nút khác khoá, nên bấm liên tục không tạo hai lượt chạy.
   Lời tiếng Việt: data/rubik-playground.json và rubik-playground-glossary.js. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var Lab = window.RubikLab, E = Lab.engine, V = Kit.viz, $ = Kit.$, $$ = Kit.$$, h = Kit.h, cube = $('#cube');
  if (!cube) return;
  var exp = new Lab.Experiment(), run = null, delay = 250, span = 0, page = 0, flash = [], hoverStep = null;
  /* Đang xem gì: step = null là hiện tại, số là một mục lịch sử. pin, hover: tên phương án đang xem trước. */
  var view = { step: null, pin: null, hover: null };
  Lab.app = { exp: exp, running: function () { return !!run; } };              // để kiểm và để thử trong console
  function signed(v) { return v > 0 ? '+' + v : v < 0 ? '−' + -v : '0'; }
  function put(node, text) { if (node.textContent !== String(text)) node.textContent = text; }
  function hint(key) { return Kit.glossary.get(key).short; }
  function button(act, label, extra, cls) { return h('button', Object.assign({ class: 'k-btn k-btn--sm' + (cls ? ' ' + cls : ''), type: 'button', 'data-act': act }, extra), label); }
  function chip(label, term, tone) { return h('span', { class: 'k-chip' + (tone ? ' k-chip--' + tone : ''), 'data-term': term }, label); }

  /* ---- Dựng khung một lần ---- */
  var cells = [], faces = [], grid = h('div', { class: 'rk-cube' });
  E.FACES.forEach(function (f, i) {
    var box = h('div', { class: 'rk-face__grid', role: 'img' });
    for (var k = 0; k < 9; k++) { var c = h('span', { class: 'rk-cell' + (k === 4 ? ' rk-cell--center' : '') }); cells.push(c); box.appendChild(c); }
    var score = h('output'), state = h('span'), face = h('div', { class: 'rk-face', 'data-face': f.id }, [box, h('div', { class: 'rk-face__info', lang: 'en' }, [h('span', null, [h('b', null, String(i + 1)), ' ' + f.id + ' · ' + f.name]), score, state])]);
    faces.push({ el: face, box: box, score: score, state: state }); grid.appendChild(face);
  });
  var status = h('div', { class: 'rk-status', lang: 'en' }), note = h('div', { class: 'rk-note', lang: 'en', tabindex: '0', 'aria-label': 'Loop report' }), scramble = h('div', { class: 'rk-note is-quiet', lang: 'en', tabindex: '0', 'aria-label': 'Shuffle sequence' });
  var preset = h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': 'Steps to run' }, ['10', '20', '50', '100', '1000', 'custom'].map(function (v) { return h('option', { value: v, selected: v === '100' }, v === 'custom' ? 'Custom' : (+v).toLocaleString('en-US') + ' steps'); }));
  var custom = h('input', { class: 'k-input k-input--sm', type: 'number', min: 1, max: 100000, value: 100, disabled: true, 'aria-label': 'Custom number of steps' });
  var speed = h('select', { class: 'k-select', 'data-k-size': 'sm', 'aria-label': 'Animation speed' }, [[0, 'Instant'], [60, '60 ms'], [120, '120 ms'], [250, '250 ms'], [500, '500 ms'], [1000, '1 s']].map(function (o) { return h('option', { value: o[0], selected: o[0] === 250 }, o[1]); }));
  function dd(sel, cls) { return h('span', { class: 'rk-dd' + (cls || '') }, sel); }
  function gap() { return h('span', { class: 'rk-controls__gap' }); }
  var controls = h('div', { class: 'k-btns rk-controls', lang: 'en', role: 'group', 'aria-label': 'Experiment controls' }, [
    button('next', 'Next step', null, 'k-btn--primary'), button('run20', 'Run 20 steps'), gap(),
    dd(preset, ' rk-dd-steps'), custom, button('run', 'Run'), button('pause', 'Pause'), button('stop', 'Stop'), gap(),
    button('undo', 'Undo'), button('redo', 'Redo'), gap(), button('restart', 'Restart'), button('reset', 'Reset'), gap(), dd(speed)
  ]);
  /* Hàng xáo: nút, số bước (Enter cũng xáo), chuỗi vừa xáo. */
  var steps = h('input', { class: 'k-input k-input--sm', type: 'number', min: 1, max: 1000, value: 25, 'aria-label': 'Shuffle steps' });
  var mixer = h('div', { class: 'rk-shuffle', lang: 'en' }, [button('shuffle', 'Shuffle'), h('label', { class: 'rk-shuffle__steps' }, [steps, 'steps']), scramble]);
  $('[data-stage]', cube).appendChild(grid);
  V.ui(cube, { head: h('div', { class: 'rk-head' }, [status, h('button', { class: 'k-btn k-btn--sm', type: 'button', lang: 'en', 'data-k-open': 'turns' }, 'Moves in 3D')]), ui: [note, mixer, controls] });
  var act = {}; $$('[data-act]', cube).forEach(function (b) { act[b.dataset.act] = b; });

  var candFig = $('#candidates'), cands = {}, candBody = h('tbody'), candTitle = candFig.querySelector('.k-viz__title').lastChild;
  E.FACES.forEach(function (f, i) {
    candBody.appendChild(h('tr', null, [h('th', { scope: 'row' }, [h('small', null, i + 1), ' ' + f.id])].concat(E.MOVES.slice(i * 3, i * 3 + 3).map(function (m) {
      var b = h('button', { class: 'k-btn k-btn--sm rk-cand', type: 'button', 'data-move': m.name }, [h('span', null, m.name), h('span'), h('span')]);
      cands[m.name] = b; return h('td', null, b);
    }))));
  });
  $('[data-stage]', candFig).appendChild(h('table', { class: 'k-table rk-cands', lang: 'en' }, [h('thead', null, h('tr', null, ['Face', '90°', '−90°', '180°'].map(function (t) { return h('th', { scope: 'col' }, t); }))), candBody]));
  $('[data-stage]', candFig).appendChild(h('ul', { class: 'k-legend k-legend--stage', lang: 'en' }, [['chosen', 'chosen'], ['best', 'tied for best'], ['up', 'gains'], ['same', 'no change'], ['down', 'loses']].map(function (o) { return h('li', null, [h('span', { class: 'rk-swatch rk-swatch--' + o[0], 'aria-hidden': 'true' }), ' ' + o[1]]); })));

  var chartFig = $('#score-chart'), chartStage = $('[data-stage]', chartFig), plotBox = h('div'), plot = null;
  var spans = h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Steps shown' }, [[0, 'All'], [200, 'Last 200'], [50, 'Last 50']].map(function (o) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(o[0] === 0), 'data-span': o[0] }, o[1]); }));
  chartStage.appendChild(plotBox);
  V.legend(chartStage, [{ label: 'Score', kind: 'line', color: 'c1' }, { label: 'Best so far', kind: 'dash', color: 'c3' }, { label: 'Maximum', kind: 'dash', color: 'c2' }]);
  V.ui(chartFig, { head: spans, ui: V.ui.readouts([['step', 'Step'], ['move', 'Move'], ['score', 'Score'], ['delta', 'Delta'], ['faces', 'Full faces']]) });

  var histFig = $('#history'), ROWS = 50, histBody = h('tbody'), histBox = h('div', { class: 'rk-history', tabindex: '0', role: 'region', 'aria-label': 'Move history' }, [
    h('table', { class: 'k-table k-table--compact', lang: 'en' }, [h('thead', null, h('tr', null, ['Step', 'Move', 'Before', 'After', 'Delta', 'Best', 'Full faces', 'Repeated', 'Path chosen'].map(function (t, i) { return h('th', { scope: 'col', class: i > 1 && i < 7 ? 'num' : null }, t); }))), histBody])]);
  var histEmpty = h('p', { class: 'rk-history__empty' }, V.ui.text(histFig, 'empty')), range = h('span', { class: 'rk-status__text' });
  histBox.appendChild(histEmpty);
  $('[data-stage]', histFig).appendChild(histBox);
  V.ui(histFig, { head: h('div', { class: 'k-btns', lang: 'en' }, [range, button('newer', 'Newer'), button('older', 'Older')]) });
  var newer = $('[data-act=newer]', histFig), older = $('[data-act=older]', histFig);

  /* ---- Cài đặt ---- */
  var RULES = [['diagonal', 'include-diagonal'], ['allowSameFace', 'allow-same-face'], ['allowRepeat', 'allow-repeat'], ['allowDecrease', 'allow-decrease']];
  function field(key, input) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label', lang: 'en' }, Kit.glossary.get(key).en), input, h('span', { class: 'k-control__hint' }, hint(key))]); }
  function toggle(key, input) { return h('label', { class: 'k-choice' }, [input, h('span', null, [h('span', { lang: 'en' }, Kit.glossary.get(key).en), h('small', null, hint(key))])]); }
  function sw(checked) { return h('input', { type: 'checkbox', role: 'switch', checked: checked }); }
  function options(list) { return list.map(function (o) { return h('option', { value: o[0] }, o[1]); }); }
  var set = {
    seed: h('input', { class: 'k-input', type: 'text', value: newSeed(), autocomplete: 'off', spellcheck: 'false' }), keep: sw(false), ties: sw(false),
    tie: h('select', { class: 'k-select' }, options([['random', 'Random'], ['first', 'First in fixed order']])), stop: h('select', { class: 'k-select' }, options([['all-faces', 'All 6 faces full'], ['any-face', 'Any 1 face full']])),
    depth: h('select', { class: 'k-select' }, options([['3', '3 moves: A0 → A3'], ['2', '2 moves: A0 → A2'], ['1', '1 move: A0 → A1']])), commit: h('select', { class: 'k-select' }, options([['first', '1 move, then look again'], ['path', 'The whole path']]))
  };
  RULES.forEach(function (r) { set[r[0]] = sw(exp.rules[r[0]]); });
  var mode = $('#settings > summary .k-chip'), restore = button('defaults', 'Restore defaults');
  $('[data-lab=settings]').append(
    h('div', { class: 'rk-settings' }, [field('seed', set.seed), field('tie-breaking', set.tie), field('stop-condition', set.stop), field('lookahead-depth', set.depth), field('moves-per-look', set.commit), toggle('keep-seed', set.keep), toggle('new-ties', set.ties)]),
    h('div', { class: 'rk-settings' }, RULES.map(function (r) { return toggle(r[1], set[r[0]]); })), h('div', { class: 'k-btns' }, restore));
  function newSeed() { return String(100000 + Math.floor(Math.random() * 900000)); }
  function number(input) { var n = Math.round(Number(input.value)); n = Kit.clamp(n || 1, +input.min, +input.max); input.value = n; return n; }
  function applyRules() {
    var r = { tie: set.tie.value, stop: set.stop.value, depth: +set.depth.value, commit: set.commit.value };
    RULES.forEach(function (x) { r[x[0]] = set[x[0]].checked; });
    halt();
    if (exp.setRules(r)) { live(); flash = []; }
    render();
  }
  RULES.forEach(function (r) { set[r[0]].addEventListener('change', applyRules); });
  ['tie', 'stop', 'depth', 'commit'].forEach(function (k) { set[k].addEventListener('change', applyRules); });
  set.seed.addEventListener('input', function () { set.keep.checked = true; });
  steps.addEventListener('change', function () { number(steps); });
  steps.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !act.shuffle.disabled) act.shuffle.click(); });
  restore.addEventListener('click', function () {
    var d = Lab.decision.DEFAULT_RULES;
    ['tie', 'stop', 'depth', 'commit'].forEach(function (k) { set[k].value = d[k]; }); set.keep.checked = set.ties.checked = false;
    RULES.forEach(function (r) { set[r[0]].checked = d[r[0]]; });
    applyRules();
  });

  /* ---- Hành động ---- */
  function live() { view.step = view.pin = view.hover = null; page = 0; }
  function diff(a, b) { var out = []; for (var i = 0; i < 54; i++) if (a[i] !== b[i]) out.push(i); return out; }
  /** Dời khối thật: đổi trạng thái, nhớ các ô vừa đổi giá trị để tô, về chế độ xem hiện tại. */
  function go(fn) { var a = exp.current().state, ok = fn(); if (ok) flash = diff(a, exp.current().state); live(); return ok; }
  function pulse(ms) {
    if (V.reduced) return;
    flash.forEach(function (i) { cells[i].animate([{ transform: 'scale(.72)', opacity: .35 }, { transform: 'scale(1)', opacity: 1 }], { duration: ms, easing: 'cubic-bezier(.2,.7,.2,1)' }); });
  }
  function step() { return go(function () { return exp.step(); }); }
  function start(n) { if (run || !exp.next()) return; run = { left: n, total: n, paused: false, timer: 0 }; tick(); }
  function halt() { if (run) clearTimeout(run.timer); run = null; }
  function tick() {
    if (!run || run.paused) return;
    var t = performance.now(), ok = true;
    if (delay) { ok = step(); run.left--; }
    else {                                                      // tức thời: từng đợt ngắn, giữa hai đợt trình duyệt vẽ và nhận bấm
      var a = exp.current().state;
      while (ok && run.left > 0 && performance.now() - t < 14) { ok = exp.step(); if (ok) run.left--; }
      flash = diff(a, exp.current().state); live();
    }
    if (!ok || run.left <= 0 || !exp.next()) halt(); else run.timer = setTimeout(tick, delay);
    render(); if (delay) pulse(Math.min(300, delay * .8));
  }
  var DO = {
    shuffle: function () { if (!set.keep.checked && exp.last) set.seed.value = newSeed(); if (!set.seed.value.trim()) set.seed.value = newSeed(); exp.shuffle(set.seed.value.trim(), number(steps)); flash = []; live(); },
    next: function () { if (run && !run.paused) return; if (step() && run && (--run.left <= 0 || !exp.next())) halt(); render(); pulse(260); return true; },
    run20: function () { start(20); return true; },
    run: function () { start(preset.value === 'custom' ? number(custom) : +preset.value); return true; },
    pause: function () { if (!run) return; run.paused = !run.paused; clearTimeout(run.timer); if (!run.paused) { tick(); return true; } },
    stop: halt,
    undo: function () { go(function () { return exp.undo(); }); }, redo: function () { go(function () { return exp.redo(); }); },
    restart: function () { exp.restart(set.ties.checked); flash = []; live(); }, reset: function () { exp.reset(); flash = []; live(); },
    live: live
  };
  cube.addEventListener('click', function (e) { var b = e.target.closest('[data-act]'); if (b && !b.disabled && !DO[b.dataset.act]()) render(); });
  preset.addEventListener('change', function () { custom.disabled = preset.value !== 'custom'; if (!custom.disabled) custom.focus(); else custom.value = preset.value; });
  speed.addEventListener('change', function () { delay = +speed.value; });

  /* Xem trước một phương án: rê hoặc Tab tới để xem, bấm để giữ, bấm lần nữa hoặc Esc để bỏ. */
  function busy() { return run && !run.paused; }
  function peek(name) { if (busy() || view.hover === name) return; view.hover = name; render(); }
  candBody.addEventListener('pointerover', function (e) { if (e.pointerType === 'touch') return; var b = e.target.closest('.rk-cand'); peek(b ? b.dataset.move : null); });
  candBody.addEventListener('pointerleave', function () { peek(null); });
  candBody.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) peek(e.target.dataset.move || null); });
  candBody.addEventListener('focusout', function () { peek(null); });
  candBody.addEventListener('click', function (e) { var b = e.target.closest('.rk-cand'); if (!b || busy()) return; view.pin = view.pin === b.dataset.move ? null : b.dataset.move; view.hover = null; render(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]') && (view.pin || view.step != null)) { live(); render(); } });
  function look(i) { if (busy()) return; view.step = i === view.step || i === exp.cursor ? null : i; view.pin = view.hover = null; render(); }
  histBody.addEventListener('click', function (e) { var r = e.target.closest('tr'); if (r) look(+r.dataset.step); });
  newer.addEventListener('click', function () { page--; render(); histBox.scrollTop = 0; });
  older.addEventListener('click', function () { page++; render(); histBox.scrollTop = 0; });
  spans.addEventListener('click', function (e) { var b = e.target.closest('[data-span]'); if (!b) return; span = +b.dataset.span; $$('[data-span]', spans).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); drawChart(); });

  /* ---- Vẽ ---- */
  /** Gom một chỗ thứ đang hiện trên ma trận và bảng phương án. */
  function scene() {
    var past = view.step != null, i = past ? view.step : exp.cursor, from = past ? Math.max(0, i - 1) : i, d = exp.decisionAt(from), name = view.hover || view.pin;
    var cand = name && d.candidates.filter(function (c) { return c.move === name; })[0], e = exp.entries[i];
    var chosen = past && i > 0 ? e.move : past ? (exp.entries[1] || {}).move : (exp.next() || {}).move;
    return { past: past, i: i, from: from, d: d, cand: cand, entry: e, chosen: chosen, state: cand ? cand.state : e.state, changed: cand ? diff(exp.entries[from].state, cand.state) : past ? (i ? diff(exp.entries[i - 1].state, e.state) : []) : flash };
  }
  function drawCube(s) {
    var mark = {}, max = exp.scorer.maxFace;
    s.changed.forEach(function (i) { mark[i] = 1; });
    cells.forEach(function (c, i) { put(c, s.state[i]); c.classList.toggle('is-changed', !!mark[i]); });
    faces.forEach(function (f, i) {
      var done = E.isFaceFull(s.state, i), row = function (r) { return Array.from(s.state.slice(i * 9 + r * 3, i * 9 + r * 3 + 3)).join(' '); };
      put(f.score, exp.scorer.face(s.state, i) + '/' + max); put(f.state, done ? '✓ full' : 'not full'); f.el.classList.toggle('is-full', done);
      f.box.setAttribute('aria-label', E.FACES[i].name + ' face: ' + [0, 1, 2].map(row).join(' / '));
    });
    cube.classList.toggle('is-preview', !!(s.cand || s.past));
  }
  /** "R2 U F' · scores 22 → 20 → 24 → 31 (+9)": điểm thật ở từng chặng của một đường đi từ mục đang xem. */
  function route(s, path) {
    var state = exp.entries[s.from].state, a = exp.entries[s.from].score, all = [a];
    path.forEach(function (m) { state = E.applyMove(state, m); all.push(exp.scorer.total(state)); });
    return path.join(' ') + ' · scores ' + all.join(' → ') + ' (' + signed(all[all.length - 1] - a) + ')';
  }
  function drawStatus(s) {
    var e = s.entry, stop = exp.stop(), out = [], text, g = exp.diagnose(s.i);
    if (s.cand) text = 'Preview ' + s.cand.move + ' · after this move ' + s.cand.score + ' (' + signed(s.cand.delta) + ')';
    else text = (s.past ? 'Viewing step ' : 'Step ') + s.i + (e.move ? ' · last move ' + e.move : '');
    if (!s.cand) {
      if (g.terrain && g.terrain.near) out.push(g.terrain.near === 'peak' ? chip('Strict local maximum', 'strict-local-maximum', 'warn') : chip('Plateau', 'plateau', 'warn'));
      if (g.terrain && g.terrain.noGain && exp.rules.depth > 1) out.push(chip('No gain ahead', 'no-gain-ahead', 'warn'));
      if (g.cycle) out.push(chip('Confirmed cycle', 'confirmed-cycle', 'danger')); else if (g.repeat) out.push(chip('Repeated state', 'repeated-state', 'warn'));
    }
    if (!s.past && !s.cand) {
      if (run) out.push(h('span', { class: 'k-chip k-chip--accent' }, (run.paused ? 'Paused' : 'Running') + ' · ' + (run.total - run.left) + ' / ' + run.total));
      else if (stop) out.push(h('span', { class: 'k-chip k-chip--ok' }, stop === 'all-faces' ? 'All 6 faces full · ' + exp.cursor + (exp.cursor === 1 ? ' step' : ' steps') : 'Stopped · ' + 'one face full · step ' + exp.cursor));
      else if (!exp.next()) out.push(h('span', { class: 'k-chip k-chip--danger' }, 'Stopped · no allowed move'));
    }
    var back = view.pin || s.past ? button('live', 'Back to live', null, 'k-btn--ghost') : null;
    status.replaceChildren.apply(status, [h('span', { class: 'rk-status__text' }, text)].concat(out, back || []));
    var r = !s.cand && (g.cycle || g.repeat);
    note.classList.toggle('is-quiet', !r);
    if (!r) { put(note, s.cand ? 'Not applied. Best path ' + route(s, s.cand.path) : s.past || !s.chosen ? 'No repeated state at this step.' : (s.d.following ? 'Rest of the chosen path ' : 'Chosen path ') + route(s, s.d.following ? [s.chosen].concat(s.d.plan) : s.d.chosen.path)); return; }
    var from = g.cycle ? g.cycle.from : g.repeat.step, moves = g.cycle ? g.cycle.moves : g.repeat.moves;
    note.replaceChildren(h('b', null, g.cycle ? 'Period ' + g.cycle.period : 'Gap ' + g.repeat.gap), ' · seen at step ' + from + (g.repeat.first !== from ? ', first at step ' + g.repeat.first : '') + ' · visit ' + g.repeat.count + ' · moves between: ' + moves.slice(0, 40).join(' ') + (moves.length > 40 ? ' … +' + (moves.length - 40) : ''));
  }
  var stat = {}; $$('[data-stat]').forEach(function (d) { stat[d.dataset.stat] = d; });
  function over(node, v, max) { node.replaceChildren(String(v), h('small', null, '/' + max)); }
  function drawStats() {
    var e = exp.current(), z = exp.entries[0], max = exp.scorer.max;
    put(stat['current-step'], e.step.toLocaleString('en-US')); over(stat['current-score'], e.score, max); over(stat['initial-score'], z.score, max); over(stat['best-score'], e.best, max); put(stat['score-delta'], e.step ? signed(e.delta) : '—'); over(stat['full-faces'], e.fullFaces, 6);
    [['unique-states', 'unique'], ['repeated-states', 'repeated'], ['improving-moves', 'up'], ['neutral-moves', 'same'], ['worsening-moves', 'down']].forEach(function (k) { put(stat[k[0]], e[k[1]].toLocaleString('en-US')); });
  }
  function drawCandidates(s) {
    candTitle.textContent = s.past && s.i ? 'Candidates at step ' + s.from + ', before move ' + s.i : 'Candidates at step ' + s.from;
    s.d.candidates.forEach(function (c) {
      var b = cands[c.move], k = b.children, best = s.d.best.indexOf(c) >= 0, on = c.move === s.chosen, dir = c.gain > 0 ? 'up' : c.gain < 0 ? 'down' : 'same';
      put(k[1], c.reach); put(k[2], '(' + signed(c.gain) + ')');
      b.className = 'k-btn k-btn--sm rk-cand is-' + dir + (best ? ' is-best' : '') + (on ? ' is-chosen' : '') + (c.blocked ? ' is-blocked' : '');
      b.setAttribute('aria-pressed', String(view.pin === c.move));
      b.setAttribute('aria-label', c.move + ', best score in ' + c.path.length + ' moves ' + c.reach + ', ' + signed(c.gain) + (on ? ', chosen' : best ? ', tied for best' : '') + (c.blocked ? ', not allowed: ' + c.blocked : ''));
    });
  }
  function drawReadout() {
    var i = hoverStep != null && hoverStep <= exp.cursor ? hoverStep : view.step != null ? view.step : exp.cursor, e = exp.entries[i], p = exp.entries[i - 1], q = function (k) { return $('[data-k=' + k + ']', chartFig); };
    put(q('step'), i); put(q('move'), e.move || '—'); put(q('score'), p ? p.score + ' → ' + e.score : e.score); put(q('delta'), p ? signed(e.delta) : '—'); put(q('faces'), e.fullFaces + '/6');
  }
  function drawChart() {
    var to = exp.cursor;
    plot = Lab.charts.history(V, plotBox, { entries: exp.entries, from: span ? Math.max(0, to - span) : 0, to: to, max: exp.scorer.max, mark: view.step != null ? view.step : to, onHover: function (i) { hoverStep = i; drawReadout(); }, onPick: look });
    if (hoverStep != null && hoverStep <= to && hoverStep >= (span ? to - span : 0)) plot.show(hoverStep);
    drawReadout();
  }
  function drawHistory() {
    var n = exp.cursor, pages = Math.max(1, Math.ceil(n / ROWS)), had = document.activeElement && histBody.contains(document.activeElement) && document.activeElement.closest('tr').dataset.step;
    page = Kit.clamp(page, 0, pages - 1);
    var hi = n - page * ROWS, lo = Math.max(1, hi - ROWS + 1), rows = [];
    for (var i = hi; i >= lo && n; i--) {
      var e = exp.entries[i], p = exp.entries[i - 1], seen = null;
      if (e.isRepeat) { var v = exp.visits.get(e.key); seen = v[v.indexOf(i) - 1]; }
      rows.push(h('tr', { 'data-step': i, class: (view.step != null ? view.step : n) === i ? 'is-hl' : null }, [h('td', null, h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', 'aria-label': 'View step ' + i }, String(i))), h('td', null, h('b', null, e.move)),
        h('td', { class: 'num' }, p.score), h('td', { class: 'num' }, e.score), h('td', { class: 'num' }, signed(e.delta)), h('td', { class: 'num' }, e.best), h('td', { class: 'num' }, e.fullFaces + '/6'), h('td', null, seen == null ? '' : 'step ' + seen + ', ' + (i - seen) + ' back'), h('td', null, (e.following ? '↳ ' : '') + e.path.join(' ') + ' → ' + e.reach)]));
    }
    histBody.replaceChildren.apply(histBody, rows);
    histEmpty.hidden = n > 0;
    if (had) { var b = $('tr[data-step="' + had + '"] button', histBody); if (b) b.focus({ preventScroll: true }); }
    put(range, n ? 'Steps ' + lo + '–' + hi + ' of ' + n : ''); newer.disabled = page === 0; older.disabled = page >= pages - 1;
  }
  function drawControls() {
    var on = busy(), can = !!exp.next();
    act.next.disabled = on || !can; act.run20.disabled = act.run.disabled = !!run || !can;
    set.commit.disabled = exp.rules.depth === 1;
    act.shuffle.disabled = act.reset.disabled = !!run; act.restart.disabled = !!run || !exp.last; act.undo.disabled = !!run || !exp.canUndo(); act.redo.disabled = !!run || !exp.canRedo();
    act.pause.disabled = act.stop.disabled = !run; put(act.pause, run && run.paused ? 'Resume' : 'Pause');
    var fresh = !can && !run; act.shuffle.classList.toggle('k-btn--primary', fresh); act.next.classList.toggle('k-btn--primary', !fresh);
    status.setAttribute('role', on ? 'presentation' : 'status');
    var L = exp.last; put(scramble, exp.origin === 'shuffle' ? 'Shuffle · seed ' + L.seed + (exp.tieRun ? ' · tie draw ' + (exp.tieRun + 1) : '') + ' · ' + L.moves.length + (L.moves.length === 1 ? ' move: ' : ' moves: ') + L.moves.join(' ') : 'Not shuffled. All 6 faces are full.');
    var d = Lab.decision.DEFAULT_RULES, same = Object.keys(d).every(function (k) { return k === 'stop' || exp.rules[k] === d[k]; });
    put(mode, same ? 'Default algorithm' : 'Modified algorithm'); mode.classList.toggle('k-chip--warn', !same);
  }
  function render() { var s = scene(); drawCube(s); drawStatus(s); drawStats(); drawCandidates(s); drawChart(); drawHistory(); drawControls(); }
  V.onResize(plotBox, drawChart);
  render();
  cube.closest('.k-wait').classList.remove('k-wait');           // khung HTML ẩn bài tới lúc này, để trang không nhảy khi các phần được dựng
});
