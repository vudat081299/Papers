/* ch10-kv-cache-race.js — "Sinh token: không cache vs có cache" (chương 10, mục #kv-cache).
   Bước t (1..T) sinh token thứ t; chuỗi vào có P + t − 1 token.
   Không cache: tính k,v cho cả P + t − 1 token; cộng dồn = t·P + t(t−1)/2.  Có cache: bước 1 (prefill) P, sau đó 1; cộng dồn = P + t − 1.
   Bộ nhớ cache sau bước t = (P + t − 1) × byte/token (= số k,v đã tính; token vừa sinh chưa có k,v), 0 ở t = 0; byte/token = 2 × n_layer × n_kv_head × d_head × 2 byte.
   Kiểm: P=T=10 → 145 vs 19; GPT-3 4,718,592 byte/token; P=4, T=20 → 23 token × 4.718592 MB = 108.5 MB. Dùng Kit.viz: svg, axes, line, loop. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-kv-cache-race');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "step" }, "Step"], ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "play", "aria-pressed": "false" }, "Play"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "Prompt tokens P ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "50", "step": "1", "value": "4", "data-in": "p" } ] ], ["label.k-control", ["span.k-control__label", "Generated tokens T ", ["output"] ], ["input.k-range", { "type": "range", "min": "1", "max": "100", "step": "1", "value": "20", "data-in": "t" } ] ], ["label.k-control", ["span.k-control__label", "Bytes per token (FP16)"], ["select.k-select", { "style": "width:100%;min-width:0", "data-in": "cfg" }, ["option", { "value": "4718592" }, "GPT-3 175B · 4.72 MB"], ["option", { "value": "327680" }, "80L GQA-8 · 0.328 MB"], ["option", { "value": "2621440" }, "80L MHA-64 · 2.62 MB"] ] ] ], ["dl.k-readouts", ["div", ["dt", "Step"], ["dd", { "data-k": "step" }, "—"] ], ["div", ["dt", "k,v computed · no cache"], ["dd", { "data-k": "nc" }, "—"] ], ["div", ["dt", "k,v computed · cache"], ["dd", { "data-k": "c" }, "—"] ], ["div", ["dt", "This step"], ["dd", { "data-k": "now" }, "—"] ], ["div", ["dt", "Attention reads this step"], ["dd", { "data-k": "read" }, "—"] ], ["div", ["dt", "Cache memory"], ["dd", { "data-k": "mem" }, "—"] ] ] ] });
  var V = Kit.viz, h = Kit.h;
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
  function lane(title) {
    var box = h('div', { class: 'k-viz__panel' });
    var head = h('p', { class: 'k-label' }, title);
    var meta = h('p', { style: 'margin:0 0 6px;font:500 12px/1.5 var(--mono);color:var(--ink-2)' });
    var cells = h('div', { class: 'k-tokens', style: 'margin:0;gap:3px' });
    box.appendChild(head); box.appendChild(meta); box.appendChild(cells);
    return { box: box, meta: meta, cells: cells };
  }
  var lanes = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var A = lane('No cache · recompute k,v for every token');
  var B = lane('KV cache · compute k,v for the new token only');
  lanes.appendChild(A.box); lanes.appendChild(B.box);
  var legend = h('ul', { class: 'k-legend', style: 'margin-top:10px !important' }, [
    h('li', null, [h('span', { class: 'k-swatch', style: '--c: var(--ink-4)' }), 'prompt']),
    h('li', null, [h('span', { class: 'k-swatch', style: '--c: var(--c1)' }), 'generated']),
    h('li', null, [h('span', { class: 'k-swatch', style: '--c: var(--c2)' }), 'computing k,v now']),
    h('li', null, [h('span', { class: 'k-swatch', style: 'background:none;border-bottom:3px solid var(--c3);height:8px' }), 'k,v in cache'])
  ]);
  var chartBox = h('div', { class: 'k-viz__panel', style: 'margin-top:14px' }, h('p', { class: 'k-label' }, 'Cumulative k,v computations per layer'));
  stage.appendChild(lanes); stage.appendChild(legend); stage.appendChild(chartBox);

  function tokLabel(i, P) {
    if (i < P) return i < PROMPT.length ? PROMPT[i] : 'p' + (i + 1);
    var g = i - P;
    return g < GEN.length ? GEN[g] : 't' + (g + 1);
  }
  function cell(i, mode, P, t) {
    /* i: chỉ số token; chuỗi vào có P + t − 1 token, token i = P + t − 1 là token vừa sinh. */
    var nIn = P + t - 1, isNew = i === nIn, isPrompt = i < P;
    var c = isPrompt ? 'var(--ink-4)' : 'var(--c1)';
    var computing = !isNew && t >= 1 && (mode === 'nc' || (t === 1 ? true : i === nIn - 1));
    var cached = mode === 'c' && !isNew && !computing;
    if (computing) c = 'var(--c2)';
    var style = '--c:' + c + ';height:24px;padding:0 6px;font-size:12px';
    if (cached) style += ';box-shadow: inset 0 -3px 0 var(--c3)';
    if (isNew) style += ';border-style:dashed;background:var(--surface)';
    if (computing) style += ';font-weight:700';
    return h('span', { class: 'k-token', style: style, title: computing ? 'computing k,v' : cached ? 'k,v read from cache' : isNew ? 'just generated' : '' }, tokLabel(i, P));
  }
  function drawLane(L, mode) {
    V.clear(L.cells);
    var P = st.P, t = st.t, n = t >= 1 ? P + t : P;
    var frag = document.createDocumentFragment();
    for (var i = 0; i < n; i++) frag.appendChild(cell(i, mode, P, t));
    L.cells.appendChild(frag);
  }

  var svg = null;
  function drawChart() {
    if (svg) svg.remove();
    var cw = Math.max(320, Math.min(600, Math.round(chartBox.clientWidth || 600)));
    svg = V.svg(chartBox, { w: cw, h: cw < 480 ? 200 : 220, label: 'Cumulative k,v computations: no cache curves upward, cache is a straight line' });
    var c = V.colors(), P = st.P, T = st.T;
    var f = V.frame(svg, { m: { t: 14, r: 20, b: 36, l: 58 } });
    var x = V.linear([0, T], [f.x0, f.x1]);
    var y = V.linear([0, noCache(T, P)], [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xLabel: 'step t', fmtY: function (v) { return v >= 1e4 ? V.fmt(v / 1e3, 0) + 'k' : V.fmt(v); }, xTicks: Math.min(T, cw < 480 ? 4 : 6), yTicks: 4 });
    var nc = [], wc = [];
    for (var t = 0; t <= T; t++) { nc.push([t, noCache(t, P)]); wc.push([t, withCache(t, P)]); }
    V.line(svg, nc, { x: x, y: y, color: c.c2, width: 2.5, label: 'no cache' });
    V.line(svg, wc, { x: x, y: y, color: c.c3, width: 2.5, label: 'cache' });
    V.el('line', { x1: x(st.t), x2: x(st.t), y1: f.y0, y2: f.y1, stroke: c.ink4, 'stroke-dasharray': '3 3' }, svg);
    V.el('circle', { cx: x(st.t), cy: y(noCache(st.t, P)), r: 5, fill: c.c2, stroke: c.surface, 'stroke-width': 2 }, svg);
    V.el('circle', { cx: x(st.t), cy: y(withCache(st.t, P)), r: 5, fill: c.c3, stroke: c.surface, 'stroke-width': 2 }, svg);
    V.text(svg, f.x0 + 8, f.y1 + 12, 'no cache', { style: { fill: c.c2 }, class: 'k-t-strong' });
    V.text(svg, f.x1 - 4, y(withCache(T, P)) - 8, 'cache', { style: { fill: c.c3 }, class: 'k-t-strong', 'text-anchor': 'end' });
  }

  function paint() {
    var P = st.P, t = st.t;
    drawLane(A, 'nc'); drawLane(B, 'c');
    var stepNC = t >= 1 ? P + t - 1 : 0, stepC = t < 1 ? 0 : t === 1 ? P : 1;
    A.meta.textContent = 'this step: ' + stepNC + ' · total: ' + num(noCache(t, P));
    B.meta.textContent = 'this step: ' + stepC + (t === 1 ? ' (prefill)' : '') + ' · total: ' + num(withCache(t, P)) + ' · cache: ' + bytes(withCache(t, P) * st.bpt);
    out('step').textContent = t + ' / ' + st.T + (t === 1 ? ' · prefill' : t > 1 ? ' · decode' : '');
    out('nc').textContent = num(noCache(t, P));
    out('c').textContent = num(withCache(t, P));
    out('now').textContent = stepNC + ' vs ' + stepC;
    out('read').textContent = (t >= 1 ? P + t - 1 : 0) + ' cached k,v';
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
  V.onTheme(drawChart);
  V.onResize(chartBox, function () { drawChart(); }, { min: 8 });
  paint();
});
