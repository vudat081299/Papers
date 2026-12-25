/* pages/js/thesis-compass.js — năm hình tương tác của page Thesis Compass (pages/thesis-compass.html).
   Chỉ hành vi: nhãn nút / thanh trượt / readout tiếng Anh dựng bằng Kit.viz.ui; lời giải thích nằm ở data/thesis-compass.json.
   Số liệu của từng hình khai báo ở đầu khối của hình; mọi số hiện ra tính từ các bảng này.
   Mỗi hình cập nhật "Text version" (bản chữ có số đang hiện) và aria-label của SVG mỗi lần vẽ lại.
   Kiểm tay:
   - viz-gate-check: mặc định → Continue; σ_seed 2.21 → Stop by (d); gap 0.30 → ≈ 678 (≈ 52.0 years); gap 1.00 → ≈ 61.
   - viz-decision-gates: mặc định → RQ 4/4, deadline 31/01/2027; start 04/01/2027 → 21/02/2027.
   - viz-roadmap: start 21/12/2026 → work week 2 ends 03/01/2027, switch 31/01/2027, Tết 06/02/2027 (calendar week 7), end 20/06/2027.
   - viz-compute: mặc định → ARIMA 2.30–7.59 h, ETS 0.17 h, Prophet 0.38–0.49 h, LSTM 1.19–2.38 h, total 4.0–10.6 h.
   - viz-agreement: Trio + Mean MASE → 0.429, +0.084; Five + Mean MASE → 0.972, +0.740. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h;

  /* ---------- helpers ---------- */
  function num(x, d) { return Number(x).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function pct(x, d) { return num(x, d == null ? 0 : d) + '%'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  var DAY = 864e5;
  function iso(s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]); }
  function dmy(t) { var d = new Date(t); return pad(d.getUTCDate()) + '/' + pad(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); }
  /* Nhóm nút chọn một: div.k-control[role=group] > span nhãn + div.k-btn-group > button[aria-pressed]. */
  function seg(label, key, opts, val) {
    return ['div.k-control', { role: 'group', 'aria-label': label }, ['span.k-control__label', label],
      ['div.k-btn-group'].concat(opts.map(function (o) {
        return ['button.k-btn.k-btn--sm', { type: 'button', 'data-seg': key, 'data-v': o[0], 'aria-pressed': String(o[0] === val) }, o[1]];
      }))];
  }
  /* Bấm nút trong nhóm: đổi aria-pressed trong cùng nhóm, gọi fn(key, value). */
  function onSeg(fig, fn) {
    fig.addEventListener('click', function (e) {
      var b = e.target.closest('[data-seg]');
      if (!b || b.disabled || !fig.contains(b)) return;
      var k = b.getAttribute('data-seg');
      Kit.$$('[data-seg="' + k + '"]', fig).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      fn(k, b.getAttribute('data-v'));
    });
  }
  function setSeg(fig, key, v) {
    Kit.$$('[data-seg="' + key + '"]', fig).forEach(function (x) { x.setAttribute('aria-pressed', String(x.getAttribute('data-v') === v)); });
  }
  function out(fig, k, txt) { var n = fig.querySelector('[data-k="' + k + '"]'); if (n) n.textContent = txt; }
  /* Bảng trong hình. o.num: chỉ số cột số; o.cls: class thêm cho table; o.flow: .k-sheet--flow (không khung cuộn lồng);
     o.stack: ≤ 640px mỗi hàng thành thẻ, ô từ cột 2 mang data-label = tiêu đề cột. Luôn không giới hạn chiều cao. */
  function sheet(head, rows, o) {
    o = o || {};
    var numCols = o.num || [];
    var cls = 'k-table k-table--compact' + (o.stack ? ' k-table--stack' : '') + (o.cls ? ' ' + o.cls : '');
    return h('div', { class: 'k-sheet' + (o.flow ? ' k-sheet--flow' : ''), style: '--k-sheet-max: none' }, [o.caption ? h('p', { class: 'k-muted' }, h('small', null, o.caption)) : null, h('div', { class: 'k-sheet__scroll' }, h('table', { class: cls }, [
      h('thead', null, h('tr', null, head.map(function (t, i) { return h('th', { class: numCols.indexOf(i) >= 0 ? 'num' : null }, t); }))),
      h('tbody', null, rows.map(function (r) {
        return h('tr', { class: r.hl ? 'is-hl' : null }, (r.cells || r).map(function (c, i) {
          return h('td', { class: numCols.indexOf(i) >= 0 ? 'num' : null, 'data-label': o.stack && i > 0 ? head[i] : null }, c);
        }));
      }))
    ]))]);
  }
  /* "Text version" trong figcaption: thay khối [data-tc-text] bằng bản chữ có số đang hiện. */
  function textVersion(fig, nodes) {
    var d = fig.querySelector('figcaption details');
    if (!d) return;
    var body = d.querySelector('.k-details__body') || d, box = body.querySelector('[data-tc-text]');
    if (!box) { box = h('div', { 'data-tc-text': '' }); body.appendChild(box); }
    V.clear(box);
    [].concat(nodes).forEach(function (n) { if (n) box.appendChild(typeof n === 'string' ? h('p', null, n) : n); });
  }
  var X = '\u00a0×\u00a0';   // "n × m" không ngắt dòng
  function stageOf(fig) { return fig.querySelector('[data-stage]'); }

  /* ---------- shared start date (roadmap → decision explorer) ---------- */
  var TET = [iso('2027-02-06'), iso('2028-01-26')];   // mùng 1 Tết, trăng mới theo giờ UTC+7
  var PHASES = [
    { n: 2, short: 'Pilot', name: 'Pilot', ms: 'Provisional decision; reading gate final' },
    { n: 4, short: 'Learning & tuning', name: 'Learning + LSTM tuning + confirmatory run', ms: 'Final decision — last day to switch' },
    { n: 5, short: 'Analysis RQ1–RQ3', name: 'Analysis RQ1–RQ3 + methods draft', ms: 'RQ1–RQ3 results; coding locked' },
    { n: 4, short: 'RQ4 & tune branch', name: 'RQ4 + tune branch + methods chapter', ms: 'Papers placed on the map' },
    { n: 2, short: 'Robustness', name: 'Robustness + clean rerun', ms: 'One-command rebuild' },
    { n: 4, short: 'Writing', name: 'Writing', ms: 'Full draft' },
    { n: 0, short: 'Buffer', name: 'Buffer', ms: '', buffer: true },
    { n: 2, short: 'Self-review', name: 'Self-review', ms: 'Submission version' },
    { n: 1, short: 'Slides & Q&A', name: 'Slides + Q&A practice', ms: 'Ready to defend' }
  ];
  /* Lịch 26 tuần lịch. Tuần lịch k: start + 7(k−1) … start + 7(k−1) + 6. Tết (toggle on) chiếm đúng tuần lịch chứa mùng 1. */
  function plan(start, tetOn) {
    var tet = null, tetWeek = null;
    TET.forEach(function (t) { var d = Math.round((t - start) / DAY); if (d >= 0 && d < 182 && tet == null) { tet = t; tetWeek = Math.floor(d / 7) + 1; } });
    var useTet = tetOn && tetWeek != null, B = useTet ? 1 : 2;
    var work = [];
    PHASES.forEach(function (p, i) { var n = p.buffer ? B : p.n; for (var j = 0; j < n; j++) work.push(i); });
    var cal = [], wk = 0, workCal = [];
    for (var k = 1; k <= 26; k++) {
      if (useTet && k === tetWeek) cal.push(-1);
      else { cal.push(work[wk]); workCal.push(k); wk++; }
    }
    function wStart(k) { return start + 7 * (k - 1) * DAY; }
    function wEnd(k) { return start + (7 * k - 1) * DAY; }
    var phases = PHASES.map(function (p, i) {
      var weeks = []; cal.forEach(function (c, j) { if (c === i) weeks.push(j + 1); });
      return { p: p, weeks: weeks, end: weeks.length ? wEnd(weeks[weeks.length - 1]) : null };
    });
    return { start: start, cal: cal, phases: phases, tet: tet, tetWeek: tetWeek, useTet: useTet, B: B,
      wStart: wStart, wEnd: wEnd, workEnd: function (n) { return wEnd(workCal[n - 1]); }, end: wEnd(26) };
  }
  var shared = { start: iso('2026-12-21'), tet: true, valid: true, subs: [] };
  function emitShared() { shared.subs.forEach(function (f) { f(); }); }

  /* =====================================================================
     Hình 5 — viz-agreement. Tab A: tỉ lệ hai nghiên cứu nhỏ rút từ cùng lần chạy thử chọn cùng người đứng đầu (4,000 lần rút mỗi ô).
     Tab B: tỉ lệ nghiên cứu nhỏ chọn ARIMA, người dẫn đầu theo ước lượng điểm của tham chiếu 300 × 16. */
  (function () {
    var fig = document.getElementById('viz-agreement');
    if (!fig) return;
    var DES = ['1 × 1', '20 × 4', '100 × 4', '300 × 4'];
    var A = {
      'trio|mean': { v: [0.345, 0.460, 0.455, 0.429], win: 'ARIMA 52%, LSTM 48%' },
      'trio|median': { v: [0.344, 0.514, 0.753, 0.844], win: 'LSTM 87%' },
      'trio|rmsse': { v: [0.338, 0.437, 0.529, 0.575], win: 'ARIMA 69%, LSTM 30%' },
      'five|mean': { v: [0.232, 0.596, 0.886, 0.972], win: 'ETS 94%' },
      'five|median': { v: [0.228, 0.405, 0.499, 0.519], win: 'ETS 64%, LSTM 35%' }
    };
    var B = [
      { d: '1 series × 1 period', v: 28.2, ref: 100 / 3, refL: '1 in 3', share: 'one cell of the reference', src: 'Count of cells in the trial run.' },
      { d: '300 series × 1 period', v: 43.8, ref: 50, refL: '1 in 2', share: 'all series', src: 'ARIMA led 7 of 16 periods; a 4,000-draw resample gave 45%.' },
      { d: '50 series × 16 periods', v: 53, ref: 50, refL: '1 in 2', share: 'all periods', src: '4,000-draw resample.' },
      { d: '300 series × 4 periods', v: 58.5, ref: 50, refL: '1 in 2', share: 'all series', src: 'Trial-run count; a 4,000-draw resample gave 56%.' }
    ];
    var CELL = [['ARIMA', 28.2, 'var(--c1)'], ['Prophet', 33.4, 'var(--c4)'], ['LSTM', 38.4, 'var(--c2)']];
    var st = { tab: 'a', set: 'trio', agg: 'mean' };
    var SETN = { trio: 'Trio', five: 'Five models' }, AGGN = { mean: 'mean MASE', median: 'median MASE', rmsse: 'mean RMSSE' };
    V.ui(fig, {
      head: [['div.k-btn-group', { role: 'group', 'aria-label': 'View' },
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-seg': 'tab', 'data-v': 'a', 'aria-pressed': 'true' }, 'Two studies'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-seg': 'tab', 'data-v': 'b', 'aria-pressed': 'false' }, 'Vs. reference leader']]],
      ui: [
        ['div.k-controls', { 'data-pane': 'a' },
          seg('Model set', 'set', [['trio', 'Trio'], ['five', 'Five models']], 'trio'),
          seg('Aggregation', 'agg', [['mean', 'Mean MASE'], ['median', 'Median MASE'], ['rmsse', 'Mean RMSSE']], 'mean')],
        ['dl.k-readouts', { 'data-pane': 'a' },
          ['div', ['dt', 'Agreement at 300' + X + '4'], ['dd', { 'data-k': 'agree' }, '—']],
          ['div', ['dt', 'Gain over 1' + X + '1'], ['dd', { 'data-k': 'gain' }, '—']],
          ['div', ['dt', 'Winner at 100' + X + '4'], ['dd', { 'data-k': 'win' }, '—']]],
        ['dl.k-readouts', { 'data-pane': 'b', hidden: '' },
          ['div', ['dt', '1' + X + '1'], ['dd', 'ARIMA wins about 28% of cells, Prophet 33%, LSTM 38%']],
          ['div', ['dt', 'Selected'], ['dd', { 'data-k': 'sel' }, 'Tap or hover a bar']]]
      ]
    });
    var stage = stageOf(fig);
    var paneA = h('div', { 'data-pane': 'a' }), paneB = h('div', { 'data-pane': 'b', hidden: '' });
    stage.appendChild(paneA); stage.appendChild(paneB);

    function drawA() {
      var key = st.set + '|' + st.agg, row = A[key];
      var w = Math.max(220, Math.round(paneA.clientWidth || 600));
      var lab = 'Winner at 100 × 4: ' + row.win, two = lab.length * 6.6 > w - 24, H = two ? 264 : 250;
      var m = { l: 40, r: 16, t: 14, b: two ? 70 : 56 };
      V.clear(paneA);
      var svg = V.svg(paneA, { w: w, h: H, label: 'Share of times two small studies from the same trial run pick the same leader, ' + SETN[st.set] + ', ' + AGGN[st.agg] + ': ' +
        DES.map(function (d, i) { return d + ' ' + num(row.v[i], 3); }).join(', ') + '. Winner at 100 × 4: ' + row.win + '.' });
      var x = function (i) { return m.l + (i + 0.5) * (w - m.l - m.r) / 4; };
      var y = V.linear([0, 1], [H - m.b, m.t]);
      var g = V.el('g', { class: 'k-grid' }, svg);
      [0, 0.25, 0.5, 0.75, 1].forEach(function (t) {
        V.el('line', { x1: m.l, x2: w - m.r, y1: y(t), y2: y(t) }, g);
        V.text(svg, m.l - 6, y(t) + 4, num(t, 2), { class: 'k-t-mono k-t-muted', 'text-anchor': 'end' });
      });
      DES.forEach(function (d, i) { V.text(svg, x(i), H - m.b + 18, d, { class: 'k-t-mono', 'text-anchor': 'middle' }); });
      var base = row.v[0];
      V.el('line', { x1: m.l, x2: w - m.r, y1: y(base), y2: y(base), style: { stroke: 'var(--ink-3)', strokeDasharray: '5 4', strokeWidth: '1.5' } }, svg);
      V.text(svg, w - m.r, y(base) + 15, '1 × 1 level', { class: 'k-t-muted k-t-halo', 'text-anchor': 'end' });
      var C = V.colors();
      V.line(svg, row.v.map(function (v, i) { return [i, v]; }), { x: x, y: y, color: C.c1, width: 2.5 });
      row.v.forEach(function (v, i) {
        V.circle(svg, x(i), y(v), { r: 4.5, color: C.c1, ring: C.bg });
        V.text(svg, x(i), y(v) - 10, num(v, 3), { class: 'k-t-mono k-t-strong k-t-halo', 'text-anchor': 'middle' });
      });
      if (two) {
        V.text(svg, m.l, H - 24, 'Winner at 100 × 4:', { class: 'k-t-muted' });
        V.text(svg, m.l, H - 8, row.win, { class: 'k-t-muted' });
      } else {
        var lw = lab.length * 6.4, cx = Math.min(Math.max(x(2), m.l + lw / 2), w - m.r - lw / 2);
        V.text(svg, cx, H - 12, lab, { class: 'k-t-muted', 'text-anchor': 'middle' });
      }
      out(fig, 'agree', num(row.v[3], 3));
      var gain = row.v[3] - row.v[0];
      out(fig, 'gain', (gain >= 0 ? '+' : '−') + num(Math.abs(gain), 3));
      out(fig, 'win', row.win);
      Kit.$$('[data-seg="agg"][data-v="rmsse"]', fig).forEach(function (b) { b.disabled = st.set === 'five'; });
      text();
    }
    function drawB() {
      var w = Math.max(220, Math.round(paneB.clientWidth || 600));
      var m = { l: 8, r: 52 }, rowH = 58, top = 6;
      var tight = w < 420, H = top + rowH * (B.length + 1) + (tight ? 64 : 36);
      V.clear(paneB);
      var svg = V.svg(paneB, { w: w, h: H, label: 'Share of small studies that pick ARIMA: ' + B.map(function (r) { return r.d + ' ' + pct(r.v, 1); }).join(', ') +
        '. Cell wins at 1 × 1: ' + CELL.map(function (c) { return c[0] + ' ' + pct(c[1], 1); }).join(', ') + '.' });
      var x = V.linear([0, 100], [m.l, w - m.r]);
      function bar(yy, label, v, ref, refL, info) {
        var gr = V.el('g', { class: 'k-hot', tabindex: '0', role: 'button', 'aria-label': label + ': ' + pct(v, 1) + ' picks ARIMA' }, svg);
        V.text(gr, m.l, yy + 12, label, { class: 'k-t-strong' });
        V.el('rect', { x: x(0), y: yy + 20, width: x(100) - x(0), height: 18, rx: 3, style: { fill: 'var(--chip)' } }, gr);
        V.el('rect', { x: x(0), y: yy + 20, width: x(v) - x(0), height: 18, rx: 3, style: { fill: 'var(--c1)' } }, gr);
        V.text(gr, w - m.r + 6, yy + 34, pct(v, 1), { class: 'k-t-mono k-t-strong' });
        V.el('line', { x1: x(ref), x2: x(ref), y1: yy + 16, y2: yy + 42, style: { stroke: 'var(--ink)', strokeWidth: '2', strokeDasharray: '3 2' } }, gr);
        V.text(gr, x(ref), yy + 52, refL, { class: 'k-t-muted', 'text-anchor': 'middle' });
        function pick() { out(fig, 'sel', label + ' — ' + pct(v, 1) + ' picks ARIMA. ' + info); }
        gr.addEventListener('pointerenter', pick); gr.addEventListener('focus', pick); gr.addEventListener('click', pick);
      }
      B.forEach(function (r, i) {
        bar(top + rowH * i, r.d, r.v, r.ref, r.refL, 'Shares data with the reference: ' + r.share + '. ' + r.src);
      });
      /* hàng phụ: tỉ lệ thắng ô của cả ba mô hình ở 1 × 1 */
      var yy = top + rowH * B.length;
      V.text(svg, m.l, yy + 12, '1 × 1, cell wins of all three', { class: 'k-t-strong' });
      var x0 = x(0);
      CELL.forEach(function (c) {
        var ww = x(c[1]) - x(0);
        V.el('rect', { x: x0, y: yy + 20, width: ww, height: 18, style: { fill: c[2] } }, svg);
        if (tight) { V.text(svg, x0 + ww / 2, yy + 52, c[0], { class: 'k-t-mono', 'text-anchor': 'middle' }); V.text(svg, x0 + ww / 2, yy + 66, pct(c[1], 1), { class: 'k-t-mono', 'text-anchor': 'middle' }); }
        else V.text(svg, x0 + ww / 2, yy + 52, c[0] + ' ' + pct(c[1], 1), { class: 'k-t-mono', 'text-anchor': 'middle' });
        x0 += ww;
      });
      if (tight) { V.text(svg, m.l, H - 22, 'At these sizes almost only ARIMA', { class: 'k-t-muted' }); V.text(svg, m.l, H - 8, 'and LSTM lead (rows 2–4).', { class: 'k-t-muted' }); }
      else V.text(svg, m.l, H - 8, 'At these sizes almost only ARIMA and LSTM lead (rows 2–4).', { class: 'k-t-muted' });
      text();
    }
    function text() {
      var row = A[st.set + '|' + st.agg];
      textVersion(fig, [
        st.tab === 'a' ? 'Showing: ' + SETN[st.set] + ', ' + AGGN[st.agg] + '. Agreement ' + DES.map(function (d, i) { return d + ' ' + num(row.v[i], 3); }).join('; ') +
          '. Winner at 100 × 4: ' + row.win + '.' : 'Showing: small study vs. the reference leader (ARIMA, point estimate).',
        sheet(['Set, aggregation'].concat(DES, ['Winner at 100 × 4']), Object.keys(A).map(function (k) {
          var p = k.split('|');
          return [SETN[p[0]] + ', ' + AGGN[p[1]]].concat(A[k].v.map(function (v) { return num(v, 3); }), [A[k].win]);
        }), { num: [1, 2, 3, 4], caption: 'Share of times two small studies (n series × m periods) from the same trial run pick the same leader.' }),
        sheet(['Design', 'Picks ARIMA', 'Chance line', 'Shares data with the reference'], B.map(function (r) { return [r.d, pct(r.v, 1), r.refL, r.share]; }),
          { num: [1], caption: 'Small study vs. the reference leader. Cell wins at 1 × 1: ' + CELL.map(function (c) { return c[0] + ' ' + pct(c[1], 1); }).join(', ') + '.' })
      ]);
    }
    function draw() { if (st.tab === 'a') drawA(); else drawB(); }
    onSeg(fig, function (k, v) {
      st[k] = v;
      if (k === 'set' && v === 'five' && st.agg === 'rmsse') { st.agg = 'mean'; setSeg(fig, 'agg', 'mean'); }
      if (k === 'tab') {
        Kit.$$('[data-pane]', fig).forEach(function (n) { n.hidden = n.getAttribute('data-pane') !== v; });
        if (V.dock) V.dock(fig);
      }
      draw();
    });
    V.onResize(stage, draw, { min: 8 });
    V.onTheme(draw);
    draw();
  })();

  /* =====================================================================
     Hình 1 — viz-gate-check. Tab A: lần chạy thử 300 chuỗi × 16 giai đoạn. Tab B: mô phỏng quy tắc dừng, 7 kịch bản. */
  (function () {
    var fig = document.getElementById('viz-gate-check');
    if (!fig) return;
    var PAIRS = [
      { name: 'ARIMA–LSTM', dbar: -0.30, s: 2.79, so: 2.21, r: 0.14, pAll: 0.0005, pTrim: 0.0005, lstm: true, gapFromSlider: true },
      { name: 'ARIMA–Prophet', dbar: -5.36, s: 3.11, so: 2.35, r: 2.28, pAll: 0.0025, pTrim: 0.0170, lstm: false },
      { name: 'Prophet–LSTM', dbar: 5.06, s: 2.04, so: 1.67, r: 3.03, pAll: 0.0005, pTrim: 0.0005, lstm: true }
    ];
    var SIM = [
      { real: 0.0, seed: 0.00, reps: 100, wo: [97, 1, 2], w: [97, 1, 2] },
      { real: 0.0, seed: 0.88, reps: 100, wo: [83, 4, 13], w: [88, 4, 8] },
      { real: 0.0, seed: 1.50, reps: 100, wo: [51, 5, 44], w: [99, 0, 1] },
      { real: 0.0, seed: 2.00, reps: 100, wo: [22, 8, 70], w: [99, 0, 1] },
      { real: 1.5, seed: 0.88, reps: 60, wo: [5, 0, 95], w: [7, 0, 93] },
      { real: 2.0, seed: 0.88, reps: 60, wo: [0, 0, 100], w: [2, 0, 98] },
      { real: 2.0, seed: 1.50, reps: 60, wo: [0, 0, 100], w: [3, 0, 97] }
    ];
    var DEF = { seed: 0.88, alpha: '0.05', gap: 0.30 };
    var st = { tab: 'a', seed: DEF.seed, alpha: DEF.alpha, gap: DEF.gap, rule: 'with' };
    V.ui(fig, {
      head: [['div.k-btn-group', { role: 'group', 'aria-label': 'View' },
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-seg': 'tab', 'data-v': 'a', 'aria-pressed': 'true' }, 'Trial run'],
        ['button.k-btn.k-btn--sm', { type: 'button', 'data-seg': 'tab', 'data-v': 'b', 'aria-pressed': 'false' }, 'Simulation']],
        V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }])],
      ui: [
        ['div.k-controls', { 'data-pane': 'a' },
          V.ui.range({ label: 'Seed noise σ_seed (%)', output: '0.88', min: 0, max: 3, step: 0.01, value: DEF.seed, attrs: { 'data-in': 'seed' } }),
          seg('Significance level α', 'alpha', [['0.05', '0.05'], ['0.0167', '0.05/3 ≈ 0.017']], DEF.alpha),
          V.ui.range({ label: 'Assumed true gap, ARIMA–LSTM (%)', output: '0.30', min: 0.1, max: 3, step: 0.05, value: DEF.gap, attrs: { 'data-in': 'gap' } })],
        ['dl.k-readouts', { 'data-pane': 'a' },
          ['div', ['dt', 'Verdict'], ['dd', { 'data-k': 'verdict' }, '—']],
          ['div', ['dt', 'Passing pairs'], ['dd', { 'data-k': 'pass' }, '—']],
          ['div', ['dt', 'Stop reason'], ['dd', { 'data-k': 'reason' }, '—']],
          ['div', ['dt', 'σ_seed at which verdict changes'], ['dd', { 'data-k': 'flip' }, '—']]],
        ['div.k-controls', { 'data-pane': 'b', hidden: '' },
          seg('Rule', 'rule', [['with', 'With condition (d)'], ['without', 'Without (d)']], 'with')],
        ['dl.k-readouts', { 'data-pane': 'b', hidden: '' },
          ['div', ['dt', 'False "continue" when no real variation'], ['dd', { 'data-k': 'b1' }, '—']],
          ['div', ['dt', '"Stop" when no real variation'], ['dd', { 'data-k': 'b2' }, '—']],
          ['div', ['dt', 'Correct "continue" when variation is real'], ['dd', { 'data-k': 'b3' }, '—']],
          ['div', ['dt', '"Stop" when variation is real'], ['dd', { 'data-k': 'b4' }, '—']],
          ['div', ['dt', 'Independent check, same kind of design, with (d)'], ['dd', '13%, 5%, 2% false "continue"']]]
      ]
    });
    var stage = stageOf(fig);
    var paneA = h('div', { 'data-pane': 'a' }), paneB = h('div', { 'data-pane': 'b', hidden: '' });
    var tbl = h('div'), axis = h('div', { style: 'margin-top: var(--s3)' });
    paneA.appendChild(tbl); paneA.appendChild(axis);
    stage.appendChild(paneA); stage.appendChild(paneB);
    var inSeed = fig.querySelector('[data-in=seed]'), inGap = fig.querySelector('[data-in=gap]');

    function judge(p, seed, alpha) {
      var c = { a: p.pAll < alpha, b: p.pTrim < alpha, c: p.r < 2, d: p.lstm ? p.so > seed : null };
      var fails = ['a', 'b', 'c', 'd'].filter(function (k) { return c[k] === false; });
      return { c: c, fails: fails, pass: fails.length === 0, onlyB: fails.length === 1 && fails[0] === 'b' };
    }
    function verdict(seed, alpha) {
      var js = PAIRS.map(function (p) { return judge(p, seed, alpha); });
      var v = js.some(function (j) { return j.pass; }) ? 'Continue' : js.some(function (j) { return j.onlyB; }) ? 'Middle' : 'Stop';
      return { v: v, js: js };
    }
    function periods(s, gap) {
      var m = Math.pow(2.80 * s / gap, 2);
      var n = m < 10 ? Math.ceil(m) : Math.round(m);
      return '≈ ' + num(n, 0) + ' (≈ ' + num(m * 28 / 365.25, 1) + ' years)';
    }
    function drawA() {
      var alpha = +st.alpha, aTxt = st.alpha === '0.05' ? '0.05' : '0.0167';
      var R = verdict(st.seed, alpha);
      var mark = function (ok) { return ok === null ? 'n/a' : ok ? '✓ ' : '✗ '; };
      var rows = PAIRS.map(function (p, i) {
        var j = R.js[i], c = j.c;
        var gap = p.gapFromSlider ? st.gap : Math.abs(p.dbar);
        return { hl: j.pass, cells: [
          h('span', null, [h('b', null, p.name), h('br'), j.pass ? 'pass' : 'fail']),
          mark(c.a) + num(p.pAll, 4),
          mark(c.b) + num(p.pTrim, 4),
          mark(c.c) + num(p.r, 2),
          c.d === null ? 'n/a' : mark(c.d) + num(p.so, 2) + (c.d ? ' > ' : ' ≤ ') + num(st.seed, 2),
          periods(p.s, gap)
        ] };
      });
      V.clear(tbl);
      tbl.appendChild(sheet(['Pair', '(a)', '(b)', '(c)', '(d)', 'Periods needed'], rows, { stack: true, cls: 'k-table--nowrap' }));
      tbl.appendChild(h('p', { class: 'k-muted' }, h('small', null, '(a) p, all periods < ' + aTxt + ' · (b) p, most outlying period dropped < ' + aTxt +
        ' · (c) |mean gap| / σ_origin < 2 · (d) σ_origin > σ_seed (pairs with LSTM). Periods needed: two-sided, α 0.05, power 80%.')));
      /* thanh σ_seed: vạch ở σ_origin của hai cặp có LSTM */
      var w = Math.max(220, Math.round(axis.clientWidth || 600)), H = 74, m = { l: 14, r: 14 };
      V.clear(axis);
      var svg = V.svg(axis, { w: w, h: H, label: 'Seed noise σ_seed set to ' + num(st.seed, 2) + '% on a 0–3% scale; period-to-period variation σ_origin is 1.67% for Prophet–LSTM and 2.21% for ARIMA–LSTM. Verdict: ' + R.v + '.' });
      var x = V.linear([0, 3], [m.l, w - m.r]);
      V.el('rect', { x: x(0), y: 30, width: x(3) - x(0), height: 6, rx: 3, style: { fill: 'var(--line)' } }, svg);
      V.el('rect', { x: x(0), y: 30, width: x(st.seed) - x(0), height: 6, rx: 3, style: { fill: 'var(--accent-strong)' } }, svg);
      [[1.67, 'Prophet–LSTM 1.67', 'end'], [2.21, 'ARIMA–LSTM 2.21', 'start']].forEach(function (t) {
        V.el('line', { x1: x(t[0]), x2: x(t[0]), y1: 22, y2: 44, style: { stroke: 'var(--ink-2)', strokeWidth: '2' } }, svg);
        var fits = t[2] === 'end' || x(t[0]) + 4 + t[1].length * 7 <= w;
        V.text(svg, fits ? x(t[0]) + (t[2] === 'start' ? 4 : -4) : w - m.r, 16, t[1], { class: 'k-t-mono', 'text-anchor': fits ? t[2] : 'end' });
      });
      V.circle(svg, x(st.seed), 33, { r: 7, color: V.colors().accentStrong, ring: V.colors().bg });
      [0, 1, 2, 3].forEach(function (t) { V.text(svg, x(t), 62, num(t, 0) + '%', { class: 'k-t-mono k-t-muted', 'text-anchor': t === 0 ? 'start' : t === 3 ? 'end' : 'middle' }); });
      V.text(svg, x(1.5), 62, 'σ_seed', { class: 'k-t-muted', 'text-anchor': 'middle' });

      out(fig, 'verdict', R.v);
      var pass = PAIRS.filter(function (p, i) { return R.js[i].pass; }).map(function (p) { return p.name; });
      out(fig, 'pass', pass.length ? pass.join(', ') : 'none');
      if (R.v === 'Stop') {
        out(fig, 'reason', PAIRS.map(function (p, i) {
          var j = R.js[i];
          if (j.c.d === false && j.c.a && j.c.c) return p.name + ': Stopped by (d): seed noise exceeds period-to-period variation';
          var ac = j.fails.filter(function (f) { return f === 'a' || f === 'c'; }).map(function (f) { return '(' + f + ')'; });
          var more = j.fails.filter(function (f) { return f === 'b' || f === 'd'; }).map(function (f) { return '(' + f + ')'; });
          return p.name + ': Stopped by ' + ac.join('/') + (more.length ? '; ' + more.join(', ') + ' also fails' : '');
        }).join('; '));
      } else out(fig, 'reason', '—');
      /* quét σ_seed 0.00 → 3.00 ở α hiện tại: lần đầu kết luận khác kết luận ở σ_seed = 0 */
      var v0 = verdict(0, alpha).v, flip = null;
      for (var i = 1; i <= 300 && flip == null; i++) if (verdict(i / 100, alpha).v !== v0) flip = i / 100;
      out(fig, 'flip', flip == null ? 'none up to 3.00%' : num(flip, 2) + '%');
      textA(R, aTxt);
    }
    function textA(R, aTxt) {
      textVersion(fig, [
        'Trial run. Settings: σ_seed ' + num(st.seed, 2) + '%, α ' + aTxt + ', assumed ARIMA–LSTM gap ' + num(st.gap, 2) + '%. Verdict: ' + R.v + '.',
        sheet(['Pair', 'Mean gap', 'SD across periods', 'σ_origin', '|gap| / σ_origin', 'p, all', 'p, trimmed', 'Result'], PAIRS.map(function (p, i) {
          return [p.name, (p.dbar < 0 ? '−' : '') + num(Math.abs(p.dbar), 2) + '%', num(p.s, 2) + '%', num(p.so, 2) + '%', num(p.r, 2), num(p.pAll, 4), num(p.pTrim, 4),
            R.js[i].pass ? 'pass' : 'fail: ' + R.js[i].fails.join(', ')];
        }), { num: [1, 2, 3, 4, 5, 6], stack: true })
      ]);
    }
    function drawB() {
      var key = st.rule === 'with' ? 'w' : 'wo';
      var w = Math.max(220, Math.round(paneB.clientWidth || 600)), narrow = w < 480;
      var rowH = narrow ? 56 : 40, m = { l: 4, r: 4 };
      var groups = [[0, 4, 'No real variation'], [4, 7, 'Real variation']];
      var H = 34 + groups.length * 24 + SIM.length * rowH + 6;
      V.clear(paneB);
      paneB.appendChild(h('ul', { class: 'k-legend' }, [['Stop', 'var(--ink-4)'], ['Middle', 'var(--warn)'], ['Continue', 'var(--accent-strong)']].map(function (l) {
        return h('li', null, [h('span', { class: 'k-swatch', style: '--c: ' + l[1] }), l[0]]);
      })));
      var svg = V.svg(paneB, { w: w, h: H, label: 'Simulated verdicts, ' + (key === 'w' ? 'with' : 'without') + ' condition (d), stop / middle / continue in percent: ' +
        SIM.map(function (r, i) { return 'scenario ' + (i + 1) + ' ' + r[key].join(' / '); }).join('; ') + '.' });
      var x = V.linear([0, 100], [m.l, w - m.r]);
      var y = 22;
      var COLS = ['var(--ink-4)', 'var(--warn)', 'var(--accent-strong)'];
      groups.forEach(function (g) {
        V.text(svg, m.l, y + 6, g[2], { class: 'k-t-strong' });
        y += 24;
        for (var i = g[0]; i < g[1]; i++) {
          var s = SIM[i], v = s[key];
          var lab = '#' + (i + 1) + ' · true variation ' + num(s.real, 1) + '% · σ_seed ' + num(s.seed, 2) + '% · ' + s.reps + ' reps';
          var trip = 'stop ' + v[0] + ' / mid ' + v[1] + ' / cont ' + v[2];
          V.text(svg, m.l, y, narrow ? '#' + (i + 1) + ' · var ' + num(s.real, 1) + '% · seed ' + num(s.seed, 2) + '%' : lab, { class: 'k-t-muted' });
          if (!narrow) V.text(svg, w - m.r, y, trip, { class: 'k-t-mono', 'text-anchor': 'end' });
          var x0 = x(0);
          v.forEach(function (p, k) {
            var ww = x(p) - x(0);
            if (ww > 0) V.el('rect', { x: x0, y: y + 6, width: ww, height: 14, style: { fill: COLS[k] } }, svg);
            x0 += ww;
          });
          if (narrow) V.text(svg, m.l, y + 36, trip, { class: 'k-t-mono' });
          y += rowH;
        }
      });
      function range(rows, col) {
        var vals = rows.map(function (r) { return SIM[r][key][col]; });
        var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
        return lo === hi ? lo + '%' : lo + '–' + hi + '%';
      }
      out(fig, 'b1', range([0, 1, 2, 3], 2));
      out(fig, 'b2', range([0, 1, 2, 3], 0));
      out(fig, 'b3', range([4, 5, 6], 2));
      out(fig, 'b4', range([4, 5, 6], 0));
      textVersion(fig, [
        'Simulation, rule ' + (key === 'w' ? 'with' : 'without') + ' condition (d). Percent of runs ending in stop / middle / continue.',
        sheet(['Scenario', 'True variation', 'σ_seed', 'Runs', 'Without (d)', 'With (d)'], SIM.map(function (r, i) {
          return [String(i + 1), num(r.real, 1) + '%', num(r.seed, 2) + '%', String(r.reps), r.wo.join(' / '), r.w.join(' / ')];
        }), { stack: true })
      ]);
    }
    function draw() { if (st.tab === 'a') drawA(); else drawB(); }
    var bSeed = V.bind(inSeed, function (v) { st.seed = Math.round(v * 100) / 100; draw(); }, { fmt: function (v) { return num(v, 2); } });
    var bGap = V.bind(inGap, function (v) { st.gap = Math.round(v * 100) / 100; draw(); }, { fmt: function (v) { return num(v, 2); } });
    onSeg(fig, function (k, v) {
      st[k] = v;
      if (k === 'tab') {
        Kit.$$('[data-pane]', fig).forEach(function (n) { n.hidden = n.getAttribute('data-pane') !== v; });
        if (V.dock) V.dock(fig);
      }
      draw();
    });
    fig.querySelector('[data-act=reset]').addEventListener('click', function () {
      st.alpha = DEF.alpha; setSeg(fig, 'alpha', DEF.alpha);
      st.rule = 'with'; setSeg(fig, 'rule', 'with');
      bSeed.set(DEF.seed); bGap.set(DEF.gap); draw();
    });
    V.onResize(stage, draw, { min: 8 });
    V.onTheme(draw);
    draw();
  })();

  /* =====================================================================
     Hình 2 — viz-decision-gates. Logic của bảng quyết định; hạn đọc từ ngày bắt đầu của hình lộ trình. */
  (function () {
    var fig = document.getElementById('viz-decision-gates');
    if (!fig) return;
    var st = { g1: 'continue', rg: 'pass', g3: 'continue', b1: 'yes', b2: 'yes', mach: false };
    var EXP = [['continue', 'Continue'], ['middle', 'Middle'], ['stop', 'Stop']];
    V.ui(fig, {
      ui: [
        ['div.k-controls',
          seg('Week 2 – experiment gate (exploratory)', 'g1', EXP, 'continue'),
          seg('Week 2 – reading gate (final)', 'rg', [['pass', 'Pass'], ['fail', 'Fail']], 'pass'),
          seg('Week 6 – experiment gate (confirmatory)', 'g3', EXP, 'continue'),
          seg('Backup check: no prior work on the core question', 'b1', [['yes', 'Yes'], ['no', 'No']], 'yes'),
          seg('Backup check: simulated true demand accepted (decision 5)', 'b2', [['yes', 'Yes'], ['no', 'No']], 'yes'),
          ['div.k-control', { role: 'group', 'aria-label': 'Machine' }, ['span.k-control__label', 'Machine'],
            ['div.k-btns', ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'mach', 'aria-pressed': 'false' }, "Machine can't cope"]]]],
        ['div.k-viz__dock', V.ui.readouts([['action', 'Final action'], ['rq', 'Research questions kept'], ['dl', 'Deadline']])]
      ]
    });
    var stage = stageOf(fig);
    function chip(text, state) {   // state: on | off | dim
      var cls = state === 'on' ? 'k-chip k-chip--accent' : 'k-chip k-chip--outline' + (state === 'dim' ? ' is-dim' : '');
      var sr = state === 'on' ? null : h('span', { class: 'k-sr' }, state === 'dim' ? ' (dimmed)' : ' (dropped)');
      return state === 'off' ? h('span', { class: cls + ' is-dim' }, [h('s', null, text), sr]) : h('span', { class: cls }, [text, sr]);
    }
    function draw() {
      var dl = shared.valid ? dmy(plan(shared.start, shared.tet).workEnd(6)) : 'end of work week 6';
      var backupOn = st.g3 === 'stop' && st.rg === 'fail';
      Kit.$$('[data-seg="b1"], [data-seg="b2"]', fig).forEach(function (b) { b.disabled = !backupOn; });
      /* tuần 3–6 */
      var w36 = [];
      if (st.g1 === 'stop' && st.rg === 'fail') w36.push('Keep running the main plan; at most one day per week preparing the backup.');
      else if (st.g1 === 'stop') w36.push('Run the main plan. No backup preparation: the worst case is the narrowed plan.');
      else w36.push('Run the main plan.');
      if (st.rg === 'fail') w36.push('Drop RQ4 now; move reading hours to model study and LSTM tuning.');
      /* kế hoạch cuối */
      var rq = { RQ1: 'off', RQ2: 'off', RQ3: 'off', RQ4: 'off' }, tune = 'optional', extra = [], notes = [], action, rqLab = { RQ2: 'RQ2' };
      if (st.g3 !== 'stop' && st.rg === 'pass') {
        rq = { RQ1: 'on', RQ2: 'on', RQ3: 'on', RQ4: 'on' }; action = 'Full plan: RQ1–RQ4; tune branch optional.';
        if (st.g3 === 'middle') notes.push('Report that the result hinges on one outlying period.');
      } else if (st.g3 !== 'stop') {
        rq = { RQ1: 'on', RQ2: 'on', RQ3: 'on', RQ4: 'off' }; action = 'Drop RQ4; keep RQ1–RQ3; tune branch optional.';
        if (st.g3 === 'middle') notes.push('Report that the result hinges on one outlying period.');
      } else if (st.rg === 'pass') {
        rq = { RQ1: 'dim', RQ2: 'on', RQ3: 'dim', RQ4: 'on' }; rqLab.RQ2 = 'RQ2 (small-n region)'; tune = 'mandatory';
        action = 'Narrow: RQ2 in the small-n region, RQ4, mandatory tune branch.';
        notes.push('Weaker scenario — say so in the thesis.');
      } else if (st.b1 === 'yes' && st.b2 === 'yes') {
        tune = null; extra.push(['Backup: stockout-censored comparison', 'on']);
        action = 'Switch to the backup: stockout-censored comparison.';
      } else {
        rq.RQ2 = 'on'; rqLab.RQ2 = 'RQ2 (small-n region)'; tune = 'mandatory'; extra.push(['Floor', 'on']);
        action = 'Narrow: RQ2 in the small-n region, mandatory tune branch, floor.';
        notes.push('Do not switch.');
      }
      if (st.g3 === 'stop') notes.push('Read the stop by its failed condition (see the gate figure): (d) means single-seed comparisons are unreliable.');
      if (st.g1 !== st.g3) notes.push('Week 2 and week 6 differ: week 6 decides.');
      if (st.mach) notes.push('Shrink (fewer series, fewer seeds); never switch — the backup also needs Prophet and LSTM.');
      var chips = ['RQ1', 'RQ2', 'RQ3', 'RQ4'].map(function (k) { return chip(rqLab[k] || k, rq[k]); });
      chips.push(chip('Tune branch: ' + (tune || 'n/a'), tune ? (tune === 'mandatory' ? 'on' : 'dim') : 'off'));
      extra.forEach(function (e) { chips.push(chip(e[0], e[1])); });
      var cut = [tune === 'mandatory' ? h('s', null, 'tune branch') : 'tune branch', ' → detailed allocation rule → RQ4 → 600→300 series'];
      V.clear(stage);
      stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [
        h('div', { class: 'k-viz__panel k-viz__card' }, [h('p', { class: 'k-label' }, 'Weeks 3–6'), h('ul', null, w36.map(function (t) { return h('li', null, t); }))]),
        h('div', { class: 'k-viz__panel k-viz__card' }, [h('p', { class: 'k-label' }, 'Final plan (' + dl + ')'),
          h('div', { class: 'k-chips' }, chips),
          notes.length ? h('ul', null, notes.map(function (t) { return h('li', null, t); })) : null])
      ]));
      stage.appendChild(h('div', { class: 'k-viz__panels' }, h('p', { class: 'k-muted k-mb-0' }, ['After ' + dl + ': shrink only. Use the buffer week first, then cut: '].concat(cut, ['. Never fewer periods.']))));
      out(fig, 'action', action);
      var kept = ['RQ1', 'RQ2', 'RQ3', 'RQ4'].filter(function (k) { return rq[k] === 'on'; }).length;
      out(fig, 'rq', kept + '/4');
      out(fig, 'dl', shared.valid ? dl + ' (end of work week 6)' : 'Enter a valid start date in the roadmap figure');
      var stateOf = function (k) { return rq[k] === 'on' ? 'kept' : rq[k] === 'dim' ? 'dimmed' : 'dropped'; };
      textVersion(fig, [
        'Selected: week 2 experiment gate ' + st.g1 + '; reading gate ' + st.rg + '; week 6 experiment gate ' + st.g3 +
          (backupOn ? '; backup checks ' + st.b1 + ' / ' + st.b2 : '') + (st.mach ? '; machine cannot cope' : '') + '.',
        'Weeks 3–6: ' + w36.join(' ') + ' Final action: ' + action + ' Research questions kept: ' + kept + '/4 (' +
          ['RQ1', 'RQ2', 'RQ3', 'RQ4'].map(function (k) { return k + ' ' + stateOf(k); }).join(', ') + '). Tune branch: ' + (tune || 'n/a') + '.' +
          (notes.length ? ' Notes: ' + notes.join(' ') : ''),
        'Deadline: ' + dl + '.'
      ]);
    }
    onSeg(fig, function (k, v) { st[k] = v; draw(); });
    var mb = fig.querySelector('[data-act=mach]');
    mb.addEventListener('click', function () { st.mach = !st.mach; mb.setAttribute('aria-pressed', String(st.mach)); draw(); });
    shared.subs.push(draw);
    draw();
  })();

  /* =====================================================================
     Hình 3 — viz-roadmap. Giai đoạn theo tuần làm việc; Tết tính theo trăng mới (giờ UTC+7). */
  (function () {
    var fig = document.getElementById('viz-roadmap');
    if (!fig) return;
    V.ui(fig, {
      ui: [
        ['div.k-controls',
          ['label.k-control', ['span.k-control__label', 'Start date'],
            ['input.k-input', { type: 'date', value: '2026-12-21', min: '2026-11-01', max: '2027-06-30', 'data-in': 'start' }]],
          ['div.k-control', { role: 'group', 'aria-label': 'Tết' }, ['span.k-control__label', 'Tết'],
            ['div.k-btns', ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 'tet', 'aria-pressed': 'true' }, 'Tết break: on']]]],
        V.ui.readouts([['start', 'Start (dd/mm/yyyy)'], ['w2', 'End of work week 2'], ['sw', 'Last day to switch (end of work week 6)'], ['tet', 'Tết (day 1)'], ['buf', 'Buffer weeks'], ['end', 'End of calendar week 26']]),
        ['div.k-viz__body', ['p.k-muted', ['small', 'Official holidays may spill into the next week; the buffer week absorbs it.']]]
      ]
    });
    var stage = stageOf(fig);
    var inStart = fig.querySelector('[data-in=start]'), tb = fig.querySelector('[data-act=tet]');
    function weeksTxt(ws) {
      var parts = [], a = ws[0], b = ws[0];
      for (var i = 1; i <= ws.length; i++) {
        if (i < ws.length && ws[i] === b + 1) { b = ws[i]; continue; }
        parts.push(a === b ? String(a) : a + '–' + b);
        if (i < ws.length) { a = b = ws[i]; }
      }
      return parts.join(', ');
    }
    var PAL = ['var(--c1)', 'var(--c2)', 'var(--c3)', 'var(--c4)', 'var(--c5)', 'var(--c6)', null, 'var(--warn)', 'var(--ink-3)'];
    function drawGantt(P, w) {
      var labW = 150, m = { r: 10, t: 26 }, rowH = 28;
      var rows = P.phases.filter(function (r) { return r.weeks.length; });
      var nRows = rows.length + (P.useTet ? 1 : 0);
      var H = m.t + nRows * rowH + 8;
      var svg = V.svg(stage, { w: w, h: H, label: '26-week Gantt chart starting ' + dmy(P.start) + (P.useTet ? ', with a Tết break in calendar week ' + P.tetWeek : '') + '. Milestones: ' +
        rows.filter(function (r) { return r.p.ms; }).map(function (r) { return r.p.ms + ' ' + dmy(r.end); }).join('; ') + '.' });
      var colW = (w - labW - m.r) / 26, X = function (k) { return labW + (k - 1) * colW; };
      var pid = 'tc-stripes-' + Kit.uid();
      var pat = V.el('pattern', { id: pid, patternUnits: 'userSpaceOnUse', width: 6, height: 6, patternTransform: 'rotate(45)' }, V.defs(svg));
      V.el('line', { x1: 0, y1: 0, x2: 0, y2: 6, style: { stroke: 'var(--ink-4)', strokeWidth: '2.5' } }, pat);
      for (var k = 1; k <= 26; k++) {
        if (colW >= 18 || k % 2 === 1) V.text(svg, X(k) + colW / 2, 14, String(k), { class: 'k-t-mono k-t-muted', 'text-anchor': 'middle' });
        V.el('line', { x1: X(k), x2: X(k), y1: m.t - 4, y2: H - 6, style: { stroke: 'var(--c-grid)' } }, svg);
      }
      if (P.useTet) V.el('rect', { x: X(P.tetWeek), y: m.t - 4, width: colW, height: H - m.t - 2, style: { fill: 'url(#' + pid + ')', opacity: '0.45' } }, svg);
      rows.forEach(function (r, i) {
        var y = m.t + i * rowH, col = r.p.buffer ? null : PAL[PHASES.indexOf(r.p) % PAL.length];
        V.text(svg, 0, y + 17, r.p.short, { class: r.p.buffer ? 'k-t-muted' : 'k-t-strong' });
        var g = V.el('g', null, svg);
        V.el('title', { text: r.p.name + (r.p.ms ? ' — ' + r.p.ms + ': ' + dmy(r.end) : '') + ' (' + (r.weeks.length > 1 ? 'weeks ' : 'week ') + weeksTxt(r.weeks) + ')' }, g);
        r.weeks.forEach(function (k) {
          V.el('rect', { x: X(k) + 1, y: y + 6, width: colW - 2, height: rowH - 12, rx: 3,
            style: col ? { fill: col } : { fill: 'none', stroke: 'var(--ink-3)', strokeDasharray: '4 3', strokeWidth: '1.5' } }, g);
        });
        if (r.p.ms) {
          var last = r.weeks[r.weeks.length - 1], cx = X(last) + colW, cy = y + rowH / 2, d = 6;
          V.el('path', { d: 'M' + cx + ' ' + (cy - d) + 'L' + (cx + d) + ' ' + cy + 'L' + cx + ' ' + (cy + d) + 'L' + (cx - d) + ' ' + cy + 'Z',
            style: { fill: 'var(--ink)', stroke: 'var(--bg)', strokeWidth: '1.5' } }, g);
          var txt = dmy(r.end), tw = 70;
          if (cx + 10 + tw <= w) V.text(svg, cx + 10, cy + 4, txt, { class: 'k-t-mono k-t-halo' });
          else V.text(svg, X(r.weeks[0]) - 4, cy + 4, txt, { class: 'k-t-mono k-t-halo', 'text-anchor': 'end' });
        }
      });
      if (P.useTet) {
        var y = m.t + rows.length * rowH;
        V.text(svg, 0, y + 17, 'Tết break', { class: 'k-t-strong' });
        V.el('rect', { x: X(P.tetWeek) + 1, y: y + 6, width: colW - 2, height: rowH - 12, rx: 3, style: { fill: 'url(#' + pid + ')', stroke: 'var(--ink-3)' } }, svg);
        var tx = X(P.tetWeek) + colW + 6;
        V.text(svg, tx, y + 18, dmy(P.tet), { class: 'k-t-mono k-t-halo', 'text-anchor': tx + 70 > w ? 'end' : 'start', x: tx + 70 > w ? X(P.tetWeek) - 6 : tx });
      }
    }
    function listRows(P) {
      var items = [];
      P.phases.forEach(function (r, i) { if (r.weeks.length) items.push({ k: r.weeks[0], r: r }); });
      if (P.useTet) items.push({ k: P.tetWeek, tet: true });
      items.sort(function (a, b) { return a.k - b.k; });
      var rows = items.map(function (it) {
        var ws = it.tet ? [P.tetWeek] : it.r.weeks;
        var when = h('span', null, [h('b', null, 'Week ' + weeksTxt(ws)), h('br'), h('small', null, dmy(P.wStart(ws[0])) + '–' + dmy(P.wEnd(ws[ws.length - 1])))]);
        if (it.tet) return { cells: [when, h('span', null, [h('b', null, 'Tết break'), h('br'), 'Tết (day 1): ' + dmy(P.tet)])] };
        var r = it.r;
        return { hl: r.p.ms === PHASES[1].ms, cells: [when, h('span', null, [h('b', null, r.p.name), r.p.ms ? h('br') : null, r.p.ms ? r.p.ms + ': ' + dmy(r.end) : null])] };
      });
      return rows;
    }
    function invalid() {
      shared.valid = false;
      inStart.setAttribute('aria-invalid', 'true');
      V.clear(stage);
      stage.appendChild(h('p', { role: 'status' }, 'Enter a valid start date between 01/11/2026 and 30/06/2027.'));
      out(fig, 'start', 'Enter a valid start date');
      ['w2', 'sw', 'tet', 'buf', 'end'].forEach(function (k) { out(fig, k, '—'); });
      textVersion(fig, 'No valid start date entered.');
      emitShared();
    }
    function draw() {
      var v = inStart.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return invalid();
      var t = iso(v), lo = iso(inStart.min), hi = iso(inStart.max);
      if (!isFinite(t) || t < lo || t > hi || dmy(t).split('/').reverse().join('-') !== v) return invalid();
      inStart.removeAttribute('aria-invalid');
      shared.valid = true;
      shared.start = t; shared.tet = tb.getAttribute('aria-pressed') === 'true';
      var P = plan(shared.start, shared.tet);
      var w = Math.round(stage.clientWidth || 600) - 24;
      V.clear(stage);
      if (w >= 560) drawGantt(P, w);
      else stage.appendChild(sheet(['Weeks', 'Work and milestone'], listRows(P), { flow: true }));
      out(fig, 'start', dmy(P.start));
      out(fig, 'w2', dmy(P.workEnd(2)));
      out(fig, 'sw', dmy(P.workEnd(6)));
      out(fig, 'tet', P.tet == null ? 'not within the 26 weeks' : dmy(P.tet) + ', calendar week ' + P.tetWeek + (P.useTet ? '' : ' (no break inserted)'));
      out(fig, 'buf', String(P.B));
      out(fig, 'end', dmy(P.end));
      textVersion(fig, ['Start ' + dmy(P.start) + '; Tết break ' + (P.useTet ? 'in calendar week ' + P.tetWeek : 'not inserted') + '; buffer weeks ' + P.B +
        '; last day to switch ' + dmy(P.workEnd(6)) + '; end of calendar week 26 ' + dmy(P.end) + '.', sheet(['Weeks', 'Work and milestone'], listRows(P), { flow: true })]);
      emitShared();
    }
    inStart.addEventListener('change', draw);
    inStart.addEventListener('input', draw);
    tb.addEventListener('click', function () {
      var on = tb.getAttribute('aria-pressed') !== 'true';
      tb.setAttribute('aria-pressed', String(on)); tb.textContent = 'Tết break: ' + (on ? 'on' : 'off'); draw();
    });
    V.onResize(stage, draw, { min: 8 });
    draw();
  })();

  /* =====================================================================
     Hình 4 — viz-compute. Số đo mỗi giai đoạn của lần chạy thử, 300 chuỗi, máy 4 lõi, ngoại suy tuyến tính. */
  (function () {
    var fig = document.getElementById('viz-compute');
    if (!fig) return;
    var DEF = { n: 600, m: 34, s: 3, f: 1 };
    V.ui(fig, {
      ui: [
        V.ui.controls([
          V.ui.range({ label: 'Series', output: '600', min: 100, max: 1000, step: 50, value: DEF.n, attrs: { 'data-in': 'n' } }),
          V.ui.range({ label: 'Periods (dev + eval)', output: '34', min: 4, max: 40, step: 1, value: DEF.m, attrs: { 'data-in': 'm' } }),
          V.ui.range({ label: 'LSTM seeds', output: '3', min: 1, max: 5, step: 1, value: DEF.s, attrs: { 'data-in': 's' } }),
          V.ui.range({ label: 'LSTM full-training factor (unmeasured; 1 = short training measured in the trial)', output: '1.0', min: 1, max: 10, step: 0.5, value: DEF.f, attrs: { 'data-in': 'f' } }),
          ['div.k-control', { role: 'group', 'aria-label': 'Tier 3' }, ['span.k-control__label', 'Tier 3'],
            ['div.k-btns', ['button.k-btn.k-btn--sm', { type: 'button', 'data-act': 't3', 'aria-pressed': 'false' }, 'Include tier 3 (per-series LSTM)']]]
        ]),
        V.ui.readouts([['arima', 'ARIMA'], ['ets', 'ETS'], ['prophet', 'Prophet'], ['lstm', 'LSTM'], ['tot', 'Tier 1 total'], ['t3', 'Tier 3'], ['un', 'Unmeasured share']])
      ]
    });
    var stage = stageOf(fig), t3b = fig.querySelector('[data-act=t3]');
    var st = { n: DEF.n, m: DEF.m, s: DEF.s, f: DEF.f, t3: false };
    function hrs(lo, hi, d) { return Math.abs(hi - lo) < 0.005 ? num(lo, d) + ' h' : num(lo, d) + '–' + num(hi, d) + ' h'; }
    function draw() {
      var n = st.n, m = st.m, S = st.s, F = st.f, k = n / 300;
      var rows = [
        { name: 'ARIMA', lo: 122 * k * m / 3600, hi: 402 * k * m / 3600 },
        { name: 'ETS', lo: 9 * k * m / 3600, hi: 9 * k * m / 3600 },
        { name: 'Prophet', lo: 20 * k * m / 3600, hi: 26 * k * m / 3600 }
      ];
      var a = 42 * S * m * F / 3600, b = 42 * k * S * m * F / 3600;
      var lstm = { name: 'LSTM', lo: Math.min(a, b), hi: Math.max(a, b) };
      rows.push(lstm);
      var tot = { name: 'Tier 1 total', lo: 0, hi: 0, total: true };
      rows.forEach(function (r) { tot.lo += r.lo; tot.hi += r.hi; });
      var t3 = { name: 'Tier 3', lo: 33150 * 5 / 4 / 3600, hi: 33150 * 10 / 4 / 3600 };
      var all = { lo: tot.lo + (st.t3 ? t3.lo : 0), hi: tot.hi + (st.t3 ? t3.hi : 0) };
      var unLo = lstm.lo * (F - 1) / F + (st.t3 ? t3.lo : 0), unHi = lstm.hi * (F - 1) / F + (st.t3 ? t3.hi : 0);
      var list = rows.concat(st.t3 ? [t3] : [], [st.t3 ? { name: 'Total (tier 1 + 3)', lo: all.lo, hi: all.hi, total: true } : tot]);
      /* vẽ: thanh 0 → thấp đặc, thấp → cao nhạt */
      var w = Math.max(220, Math.round(stage.clientWidth || 600) - 24), narrow = w < 480;
      var labW = narrow ? 0 : 130, m2 = { r: 8, t: 8 }, rowH = narrow ? 44 : 30;
      var H = m2.t + list.length * rowH + 48;
      V.clear(stage);
      var dig = function (r) { return r.total || r.name === 'Tier 3' ? 1 : 2; };
      var svg = V.svg(stage, { w: w, h: H, label: 'Wall-clock hours on a 4-core machine, low to high: ' +
        list.map(function (r) { return r.name + ' ' + hrs(r.lo, r.hi, dig(r)); }).join(', ') + '.' });
      var max = Math.max.apply(null, list.map(function (r) { return r.hi; }));
      var x = V.linear([0, max * 1.02], [labW, w - m2.r - (narrow ? 0 : 96)]);
      var tk = V.ticks(0, max, 5), g = V.el('g', { class: 'k-grid' }, svg);
      tk.forEach(function (t) {
        V.el('line', { x1: x(t), x2: x(t), y1: m2.t, y2: H - 42 }, g);
        V.text(svg, x(t), H - 26, num(t, t % 1 ? 1 : 0), { class: 'k-t-mono k-t-muted', 'text-anchor': 'middle' });
      });
      V.text(svg, labW, H - 6, 'Wall-clock hours on a 4-core machine', { class: 'k-t-muted' });
      list.forEach(function (r, i) {
        var y = m2.t + i * rowH, by = narrow ? y + 18 : y + 6, bh = narrow ? 14 : 16;
        var col = r.total ? 'var(--ink-2)' : r.name === 'Tier 3' ? 'var(--c2)' : 'var(--c1)';
        var lab = r.name + (narrow ? ': ' + hrs(r.lo, r.hi, r.total || r.name === 'Tier 3' ? 1 : 2) : '');
        V.text(svg, narrow ? 0 : 0, narrow ? y + 12 : y + 18, lab, { class: r.total ? 'k-t-strong' : '' });
        V.el('rect', { x: x(0), y: by, width: Math.max(1, x(r.lo) - x(0)), height: bh, style: { fill: col } }, svg);
        if (r.hi > r.lo) V.el('rect', { x: x(r.lo), y: by, width: x(r.hi) - x(r.lo), height: bh, style: { fill: col, opacity: '0.35' } }, svg);
        if (!narrow) V.text(svg, x(r.hi) + 6, y + 18, hrs(r.lo, r.hi, r.total || r.name === 'Tier 3' ? 1 : 2), { class: 'k-t-mono' });
      });
      out(fig, 'arima', hrs(rows[0].lo, rows[0].hi, 2));
      out(fig, 'ets', hrs(rows[1].lo, rows[1].hi, 2));
      out(fig, 'prophet', hrs(rows[2].lo, rows[2].hi, 2));
      out(fig, 'lstm', hrs(lstm.lo, lstm.hi, 2));
      out(fig, 'tot', hrs(tot.lo, tot.hi, 1) + (st.t3 ? '; with tier 3: ' + hrs(all.lo, all.hi, 1) : ''));
      out(fig, 't3', st.t3 ? hrs(t3.lo, t3.hi, 1) + ' (' + num(33150 * 5 / 3600, 1) + '–' + num(33150 * 10 / 3600, 1) + ' core-hours ÷ 4 cores)' : 'off');
      var u1 = 100 * unLo / all.lo, u2 = 100 * unHi / all.hi;
      out(fig, 'un', unHi === 0 ? '0%' : Math.round(Math.min(u1, u2)) === Math.round(Math.max(u1, u2)) ? pct(u1) : num(Math.min(u1, u2), 0) + '–' + pct(Math.max(u1, u2)));
      textVersion(fig, ['Settings: ' + num(n, 0) + ' series, ' + num(m, 0) + ' periods, ' + S + ' LSTM seeds, LSTM factor ' + num(F, 1) + ', tier 3 ' + (st.t3 ? 'on' : 'off') + '.',
        sheet(['Item', 'Low (h)', 'High (h)'], list.map(function (r) { return [r.name, num(r.lo, dig(r)), num(r.hi, dig(r))]; }), { num: [1, 2] })]);
    }
    ['n', 'm', 's', 'f'].forEach(function (key) {
      V.bind(fig.querySelector('[data-in=' + key + ']'), function (v) { st[key] = +v; draw(); },
        { fmt: function (v) { return key === 'f' ? num(v, 1) : num(v, 0); } });
    });
    t3b.addEventListener('click', function () { st.t3 = !st.t3; t3b.setAttribute('aria-pressed', String(st.t3)); draw(); });
    V.onResize(stage, draw, { min: 8 });
    draw();
  })();
});
