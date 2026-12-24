/* ch10-kv-cache-race.js — "Sinh token: không cache vs có cache" (chương 10, mục #kv-cache).
   Bước t (1..T) sinh token thứ t; chuỗi vào có P + t − 1 token.
   Không cache: tính k,v cho cả P + t − 1 token; cộng dồn = t·P + t(t−1)/2.  Có cache: bước 1 (prefill) P, sau đó 1; cộng dồn = P + t − 1.
   Bộ nhớ cache sau bước t = (P + t − 1) × byte/token (= số k,v đã tính; token vừa sinh chưa có k,v), 0 ở t = 0; byte/token = 2 × n_layer × n_kv_head × d_head × 2 byte.
   Kiểm: P=T=10 → 145 vs 19; GPT-3 4,718,592 byte/token; P=4, T=20 → 23 token × 4.718592 MB = 108.5 MB. Mẫu nhìn: hình thu nhỏ
   token-states. Mỗi làn: dãy token hiện có (hết chỗ thì phần đầu gộp thành "+n") rồi bậc thang T hàng × (P + T − 1) cột; số ô san hô = tổng k,v đã tính. Chiều cao cố định. */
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

  /* ---- DOM: hai làn (mỗi làn một svg: dãy token hiện có + bậc thang các bước) + biểu đồ ---- */
  var ROWS = 128, TOP = 58, Hl = TOP + ROWS + 34;      // cao phần bậc thang; đầu bậc thang; cả svg
  function lane(title, key) {
    var box = h('div'), stat = function (name, k) { return h('div', null, [h('dt', null, name), h('dd', { 'data-k': k + key }, '—')]); };
    var dl = h('dl', { class: 'k-readouts', style: 'padding: 0 0 var(--s2); border: 0' }, [stat('k,v computed this step', 'now'), stat('total', 'sum')]);
    return { box: box, stat: dl, el: h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, title), dl, box]) };
  }
  var A = lane('No cache · recompute all', 'A'), B = lane('KV cache · compute new only', 'B');
  stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [A.el, B.el]));
  V.legend(stage, [{ label: 'computing k,v', color: 'c2' }, { label: 'k,v read from cache', color: 'viz-3' }, { label: 'just generated', kind: 'masked', color: 'viz-3' }]);
  var chartBox = h('div', { class: 'k-viz__panel', style: 'margin-top: var(--s4)' }, h('p', { class: 'k-label' }, 'Total k,v computations per layer'));
  stage.appendChild(chartBox);

  function tokLabel(i, P) {
    if (i < P) return i < PROMPT.length ? PROMPT[i] : 'p' + (i + 1);
    var g = i - P;
    return g < GEN.length ? GEN[g] : 't' + (g + 1);
  }
  /** Token i ở bước t: chuỗi vào có P + t − 1 token, token i = P + t − 1 là token vừa sinh. */
  function state(i, mode, P, t) {
    var nIn = P + t - 1;
    return t < 1 ? 'idle' : i === nIn ? 'new' : mode === 'nc' || t === 1 || i === nIn - 1 ? 'now' : 'cached';
  }
  var LOOK = { idle: ['viz-card', 'viz-edge', 'ink'], now: ['viz-hot-soft', 'c2', 'c2'], cached: ['viz-1', 'viz-3', 'viz-4'], 'new': ['viz-card', 'viz-4', 'ink'] };
  /** Dãy token: xếp từ token mới nhất ngược về đầu; hết chỗ thì phần đầu gộp thành một ô "+n". */
  function strip(svg, mode, P, t) {
    var g = V.el('g', null, svg), n = P + t, k = V.fontK(svg), PAD = 7, GAP = 4, items = [], used = 0, i, c;
    function chip(text, s) {
      var e = V.el('g', null, g), tx = V.text(e, 0, 0, text, { 'text-anchor': 'middle', class: 'k-t-mono', style: 'font-weight: 600; fill: ' + (LOOK[s][2] === 'ink' ? 'var(--ink-2)' : V.textColor(LOOK[s][2])) });
      return { g: e, t: tx, s: s, w: Math.max(18, V.textBox(tx).w + 2 * PAD) };
    }
    for (i = n - 1; i >= 0; i--) {
      c = chip(tokLabel(i, P), state(i, mode, P, t));
      if (used + c.w + (i ? 2 * PAD + 8 * k * (String(i).length + 1) + GAP : 0) + 1 > svg.W) { c.g.remove(); break; }
      items.unshift(c); used += c.w + GAP;
    }
    if (i >= 0) items.unshift(chip('+' + (i + 1), state(0, mode, P, t)));
    var x = 0;
    items.forEach(function (c) {
      var L = LOOK[c.s], y = 2, H = 24;
      c.g.insertBefore(V.card(c.g, x + 1, y, c.w - 1, H, { r: 6, shadow: false, fill: L[0], stroke: L[1], width: c.s === 'idle' ? 1 : 1.25, dash: c.s === 'new' ? '4 3' : null, class: c.s === 'new' ? 'k-dash-flow' : null }), c.t);
      c.t.setAttribute('x', x + c.w / 2); c.t.setAttribute('y', y + H / 2 + V.textBox(c.t).dy);
      if (c.s === 'now' || c.s === 'cached') V.el('rect', { x: x + 4, y: y + H + 4, width: c.w - 7, height: 3.5, rx: 1.75, fill: V.css(c.s === 'now' ? 'c2' : 'viz-3') }, c.g);
      x += c.w + GAP;
    });
  }
  /** Bậc thang: cột = token, hàng = bước. San hô: tính k,v ở bước ấy; ngọc: đọc từ cache (càng đậm: đã đọc càng nhiều lần). Ô quá nhỏ thì vẽ cả đoạn liền. */
  function stairs(svg, mode, P, t, T) {
    var g = V.el('g', null, svg), k = V.fontK(svg), L = 8 + 20 * k, n = P + T - 1, W = Math.min(svg.W - L, n * 40), cw = W / n, rh = Math.min(ROWS / T, 18), fine = cw >= 6 && rh >= 4.5 && !!(cw = Kit.px(cw), rh = Kit.px(rh), W = n * cw), gx = fine ? Math.min(3, cw * .16) : 0, gy = fine ? Math.min(3, rh * .2) : -.4;
    var rx = fine ? Math.min(3, cw / 4, rh / 4) : 0, none = { fill: V.tint('viz-grid', 75) }, jade = ['viz-1', 'viz-2', 'viz-3', 'viz-4'];
    function heat(a) { var u = Kit.clamp(a, 0, 1) * 2.2 + .6, i = Math.min(2, Math.floor(u)); return 'color-mix(in oklab, ' + V.css(jade[i + 1]) + ' ' + Math.round((u - i) * 100) + '%, ' + V.css(jade[i]) + ')'; }
    function rect(a, b, r, attrs) { if (b > a) V.el('rect', Object.assign({ x: (L + a * cw).toFixed(2), y: (TOP + r * rh).toFixed(2), width: Math.max(.6, (b - a) * cw - gx).toFixed(2), height: Math.max(.6, rh - gy).toFixed(2), rx: rx }, attrs), g); }
    for (var r = 0; r < T; r++) {      // hàng r = bước r + 1, chuỗi vào có P + r token
      var len = P + r, from = mode === 'nc' || r === 0 ? 0 : len - 1, on = r < t, hot = { fill: V.tint('c2', Math.round(42 + 58 * Math.pow((r + 1) / Math.max(1, t), 2))) };
      if (!fine) {
        if (!on) { rect(0, n, r, none); continue; }
        rect(0, from, r, { fill: V.grad(g, [[0, heat(1)], [1, heat(0)]], [L, 0, L + (P + t) * cw, 0]) }); rect(len, n, r, none); rect(Math.min(from, len - 2 / cw), len, r, hot);
      } else for (var i = 0; i < n; i++) rect(i, i + 1, r, !on || i >= len ? none : i >= from ? hot : { fill: heat((r - Math.max(0, i - P + 1)) / Math.max(4, T - 1)) });
    }
    [1, t > 1 + 11 * k / rh && t < T - 11 * k / rh ? t : 0, T].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).forEach(function (v) {
      V.text(g, L - 6, TOP + (v - .5) * rh + 4 * k, v, { 'text-anchor': 'end', class: 'k-t-mono' + (v === t ? ' k-t-c' : ''), style: v === t ? '--c: var(--c2); font-weight: 650' : null });
    });
    /* Dưới bậc thang: phần nào của chuỗi là prompt, phần nào sinh ra. */
    var yb = TOP + rh * T + 5, xp = L + P * cw - gx / 2;
    [[L, xp - 2, 'prompt'], [xp + 2, L + W - gx, 'generated']].forEach(function (s, j) {
      if (s[1] - s[0] < 3) return;
      V.el('path', { d: 'M' + s[0] + ',' + yb + 'v3H' + s[1] + 'v-3', fill: 'none', stroke: 'var(--viz-axis)' }, g);
      var tx = V.text(g, (s[0] + s[1]) / 2, yb + 7 + 10 * k, s[2], { 'text-anchor': 'middle', class: 'k-t-muted' }), w = V.textBox(tx).w / 2;
      tx.setAttribute('x', Kit.clamp((s[0] + s[1]) / 2, L + w - 14, svg.W - w));
    });
    V.text(g, 0, TOP - 7, 'step', { class: 'k-t-muted' });
  }
  function drawLane(L, mode, P, t) {
    V.clear(L.box);
    var svg = V.svg(L.box, { w: V.innerW(L.box, 250, 720), h: Hl, minFont: true, label: (mode === 'nc' ? 'No cache' : 'KV cache') + ': one row per step, one column per token. ' + (mode === 'nc' ? 'Every row recomputes all its tokens' : 'After the first row only the last token of each row is computed') });
    strip(svg, mode, P, t); stairs(svg, mode, P, t, st.T);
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
    V.line(svg, nc, { x: x, y: y, color: 'c2', width: 2.25, area: 0.2, label: 'no cache' });
    V.line(svg, wc, { x: x, y: y, color: 'c1', width: 2.5, area: 0.36, label: 'cache' });
    var cur = V.cursor(svg, { x: x, frame: f }), dots = [[noCache(st.t, P), 'c2'], [withCache(st.t, P), 'c1']];
    cur.set(st.t, dots.map(function (d) { return { y: y(d[0]), color: d[1], halo: d[1] === 'c2' }; }));
    var at = 0.7 * T;
    V.labels(svg, [{ key: 'nc', x: x(at), y: y(noCache(at, P)), r: 6, text: 'no cache', color: 'c2', prefer: ['nw', 'w', 'n'] },
      { key: 'c', x: x(at), y: y(at < 1 ? at * P : withCache(at, P)), r: 4, text: 'cache', color: 'c1', prefer: ['n', 'ne', 'nw', 's'] }],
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
  V.onResize(chartBox, paint, { min: 8 });
  V.hold([A.stat, B.stat], { nowA: '149', nowB: '50', sumA: '9,950', sumB: '149' });
  V.hold(q(':scope > .k-readouts'), { step: '100 / 100 · decode', read: '149 cached k,v', mem: '703.1 MB = 149 × 4,718,592 B' });      // chữ dài nhất
});
