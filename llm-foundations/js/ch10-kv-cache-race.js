/* ch10-kv-cache-race.js — "Sinh token: không cache vs có cache" (chương 10, mục #kv-cache).
   Bước t (1..T) sinh token thứ t; chuỗi vào có P + t − 1 token.
   Không cache: tính k,v cho cả P + t − 1 token; cộng dồn = t·P + t(t−1)/2.  Có cache: bước 1 (prefill) P, sau đó 1; cộng dồn = P + t − 1.
   Bộ nhớ cache sau bước t = (P + t − 1) × byte/token (= số k,v đã tính; token vừa sinh chưa có k,v), 0 ở t = 0; byte/token = 2 × n_layer × n_kv_head × d_head × 2 byte.
   Kiểm: P=T=10 → 145 vs 19; GPT-3 4,718,592 byte/token; P=4, T=20 → 23 token × 4.718592 MB = 108.5 MB. Làn dài hơn 24 token thì gộp phần giữa thành
   một ô "+n"; chiều cao làn giữ theo cấu hình mặc định nên bấm Step hay kéo thanh không làm biểu đồ nhảy. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-kv-cache-race');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Step', act: 'step' }, { label: 'Play', act: 'play', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [V.ui.controls([
      V.ui.range({ label: 'Prompt tokens P', min: 1, max: 50, step: 1, value: 4, attrs: { 'data-in': 'p' } }),
      V.ui.range({ label: 'New tokens T', min: 1, max: 100, step: 1, value: 20, attrs: { 'data-in': 't' } }),
      ['label.k-control', ['span.k-control__label', 'Bytes per token (FP16)'], ['select.k-select', { 'data-in': 'cfg' },
        ['option', { value: '4718592' }, 'GPT-3 175B · 4.72 MB'], ['option', { value: '327680' }, '80L GQA-8 · 0.328 MB'], ['option', { value: '2621440' }, '80L MHA-64 · 2.62 MB']]]]),
    V.ui.readouts([['step', 'Step'], ['read', 'Attention reads this step'], ['mem', 'Cache memory']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var PROMPT = ['Hà', 'Nội', 'là', 'thủ'];
  var GEN = ['đô', ',', 'một', 'thành', 'phố', 'cổ', 'bên', 'sông', 'Hồng', ',', 'có', 'gần', 'nghìn', 'năm', 'lịch', 'sử', 'và', 'nhiều', 'hồ', 'đẹp', '.'];
  var st = { P: 4, T: 20, t: 20, bpt: 4718592 };

  function noCache(t, P) { return t * P + t * (t - 1) / 2; }
  function withCache(t, P) { return t < 1 ? 0 : P + t - 1; }
  function bytes(n) {
    if (n >= 1e9) return V.fmt(n / 1e9, 2) + ' GB';
    if (n >= 1e6) return V.fmt(n / 1e6, 1) + ' MB';
    if (n <= 0) return '0 B';
    return V.fmt(n / 1e3, 0) + ' kB';
  }
  function num(n) { return n.toLocaleString('en-US'); }

  /* ---- DOM: hai làn + biểu đồ ---- */
  var SHOW = 24, CUT = 20, HEAD = 6;      // số ô tối đa của một làn; số ô còn lại khi phải gộp (nhãn p34, t100 rộng hơn chữ thật); số ô đầu giữ lại
  function lane(title, key) {
    var cells = h('div', { class: 'k-tokens k-mt-0 k-mb-0', style: 'align-content: flex-start' });
    var stat = function (name, k) { return h('div', null, [h('dt', null, name), h('dd', { 'data-k': k + key }, '—')]); };
    var dl = h('dl', { class: 'k-readouts', style: 'padding: 0 0 var(--s2); border: 0' }, [stat('k,v computed this step', 'now'), stat('total', 'sum')]);
    return { cells: cells, stat: dl, box: h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, title), dl, cells]) };
  }
  var A = lane('No cache · recompute all', 'A'), B = lane('KV cache · compute new only', 'B');
  stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [A.box, B.box]));
  V.legend(stage, [{ label: 'prompt', color: 'ink-4' }, { label: 'generated', color: 'c1' }, { label: 'computing k,v now', color: 'c2' },
    { label: 'k,v read from cache', kind: 'line', color: 'c3' }, { label: 'just generated', kind: 'masked', color: 'c1' }]);
  var chartBox = h('div', { class: 'k-viz__panel', style: 'margin-top: var(--s4)' }, h('p', { class: 'k-label' }, 'Total k,v computations per layer'));
  stage.appendChild(chartBox);

  function tokLabel(i, P) {
    if (i < P) return i < PROMPT.length ? PROMPT[i] : 'p' + (i + 1);
    var g = i - P;
    return g < GEN.length ? GEN[g] : 't' + (g + 1);
  }
  function cell(i, mode, P, t) {
    /* i: chỉ số token; chuỗi vào có P + t − 1 token, token i = P + t − 1 là token vừa sinh. */
    var nIn = P + t - 1, isNew = t >= 1 && i === nIn;
    var computing = !isNew && t >= 1 && (mode === 'nc' || t === 1 || i === nIn - 1);
    var cached = mode === 'c' && t >= 1 && !isNew && !computing;
    var c = computing ? 'c2' : i < P ? 'ink-4' : 'c1';
    return h('span', { class: 'k-token' + (isNew ? ' is-new' : computing ? ' is-active' : cached ? ' is-cached' : ''), style: '--c: var(--' + c + ')',
      title: computing ? 'computing k,v' : cached ? 'k,v read from cache' : isNew ? 'just generated' : null }, tokLabel(i, P));
  }
  function drawLane(L, mode, P, t) {
    V.clear(L.cells);
    var n = P + t, cut = n > SHOW ? n - CUT + 1 : 0;       // số token gộp lại
    for (var i = 0; i < n; i++) {
      var c = cell(i, mode, P, t);
      if (cut && i === HEAD) { c.textContent = '+' + cut + ' more'; c.style.setProperty('--c', c.classList.contains('is-active') ? 'var(--c2)' : 'var(--ink-4)'); i += cut - 1; }
      L.cells.appendChild(c);
    }
  }
  /** Giữ chỗ: làn luôn cao ít nhất bằng cấu hình mặc định (24 ô, chữ dài nhất). */
  function reserve() {
    V.hold([A.cells, B.cells], function (snap) {
      drawLane(A, 'nc', 4, SHOW - 4); drawLane(B, 'nc', 4, SHOW - 4); snap();
      drawLane(A, 'nc', st.P, st.t); drawLane(B, 'c', st.P, st.t);
    });
  }

  var svg = null;
  function drawChart() {
    if (svg) svg.remove();
    var W = V.innerW(chartBox, 250, 720), P = st.P, T = st.T;
    svg = V.svg(chartBox, { w: W, h: W < 480 ? 200 : 220, minFont: true, label: 'Cumulative k,v computations: no cache curves upward, cache is a straight line' });
    var f = V.frame(svg, { m: { t: 14, r: 14, b: 36, l: 44 } });
    var x = V.linear([0, T], [f.x0, f.x1]), y = V.linear([0, noCache(T, P)], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'step t', fmtY: function (v) { return v >= 1e4 ? V.fmt(v / 1e3, 0) + 'k' : V.fmt(v); }, xTicks: Math.min(T, W < 480 ? 4 : 6), yTicks: 4 });
    var nc = [], wc = [];
    for (var t = 0; t <= T; t++) { nc.push([t, noCache(t, P)]); wc.push([t, withCache(t, P)]); }
    V.line(svg, nc, { x: x, y: y, color: 'var(--c2)', width: 2.5, label: 'no cache' });
    V.line(svg, wc, { x: x, y: y, color: 'var(--c3)', width: 2.5, label: 'cache' });
    var cur = V.cursor(svg, { x: x, frame: f }), dots = [[noCache(st.t, P), 'var(--c2)'], [withCache(st.t, P), 'var(--c3)']];
    cur.set(st.t, dots.map(function (d) { return { y: y(d[0]), color: d[1] }; }));
    var at = 0.7 * T;
    V.labels(svg, [{ key: 'nc', x: x(at), y: y(noCache(at, P)), r: 6, text: 'no cache', color: 'var(--c2)', prefer: ['nw', 'w', 'n'] },
      { key: 'c', x: x(at), y: y(at < 1 ? at * P : withCache(at, P)), r: 4, text: 'cache', color: 'var(--c3)', prefer: ['n', 'ne', 'nw', 's'] }],
      { box: f, segs: V.segs(nc, x, y, 2.5).concat(V.segs(wc, x, y, 2.5), [cur.seg()]), boxes: dots.map(function (d) { return { x: x(st.t), y: y(d[0]), r: 7 }; }) });
  }

  function paint() {
    var P = st.P, t = st.t, stepNC = t >= 1 ? P + t - 1 : 0, stepC = t < 1 ? 0 : t === 1 ? P : 1;
    drawLane(A, 'nc', P, t); drawLane(B, 'c', P, t);
    out('nowA').textContent = stepNC; out('sumA').textContent = num(noCache(t, P));
    out('nowB').textContent = stepC; out('sumB').textContent = num(withCache(t, P));
    out('step').textContent = t + ' / ' + st.T + (t === 1 ? ' · prefill' : t > 1 ? ' · decode' : '');
    out('read').textContent = stepNC + ' cached k,v';
    out('mem').textContent = bytes(withCache(t, P) * st.bpt) + ' = ' + num(withCache(t, P)) + ' × ' + num(st.bpt) + ' B';
    drawChart();
  }

  /* ---- điều khiển ---- */
  var playBtn = q('[data-act=play]');
  var acc = 0;
  var loop = V.loop(function (dt) {
    acc += dt;
    if (acc < 0.35) return;
    acc = 0;
    if (st.t >= st.T) { setPlay(false); return false; }
    st.t++; paint();
  });
  function setPlay(on) {
    playBtn.setAttribute('aria-pressed', String(on));
    playBtn.textContent = on ? 'Pause' : 'Play';
    if (on) loop.start(); else loop.stop();
  }
  playBtn.addEventListener('click', function () {
    if (loop.running) { setPlay(false); return; }
    if (st.t >= st.T) st.t = 0;
    acc = 0.35; setPlay(true);
  });
  q('[data-act=step]').addEventListener('click', function () {
    setPlay(false);
    st.t = st.t >= st.T ? 1 : st.t + 1;
    paint();
  });
  var pIn = V.bind(q('[data-in=p]'), function (v) { st.P = v; paint(); });
  var tIn = V.bind(q('[data-in=t]'), function (v) { st.T = v; st.t = Math.min(st.t, v); if (!loop.running) st.t = v; paint(); });
  var cfg = q('[data-in=cfg]');
  cfg.addEventListener('change', function () { st.bpt = +cfg.value; paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    setPlay(false);
    cfg.value = '4718592'; st.bpt = 4718592;
    st.P = 4; pIn.set(4); tIn.set(20); st.t = 20; paint();
  });
  paint();
  V.onResize(chartBox, function () { drawChart(); }, { min: 8 });
  reserve();
  V.hold([A.stat, B.stat], { nowA: '149', nowB: '50', sumA: '9,950', sumB: '149' });
  V.hold(q(':scope > .k-readouts'), { step: '100 / 100 · decode', read: '149 cached k,v', mem: '703.1 MB = 149 × 4,718,592 B' });      // chữ dài nhất
});
