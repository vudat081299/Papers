/* ch02-gd-ball.js — "Gradient descent trên đường cong loss" (chương 02, mục #learning-rate).
   L(w) = (w − 3)², w_{k+1} = w_k − η·2(w_k − 3) ⇔ w_{k+1} − 3 = (1 − 2η)(w_k − 3). Tối đa 30 bước; |w| > 1e4 → "Diverged".
   Khung nhìn tự co giãn quanh 3: nửa bề rộng r ∈ [4, 15] (tối đa w ∈ [−12, 18]), trục L ∈ [0, min(250, r²)], phần vượt bị cắt.
   Theo hình mini function: vùng tô, vệt bước nét đứt (V.hop), chấm cũ nhạt dần, điểm hiện tại có quầng và tiếp tuyến (V.tangent) cùng màu c2; điểm trượt dọc
   đường cong khi bấm Step. Mở ra ở η = 0.2, đã đi 3 bước (0 → 1.2 → 1.92 → 2.352); Reset và đổi η, w₀ thì về bước 0.
   Bảng lịch sử chừa sẵn 6 hàng rồi cuộn. Trên điện thoại chỉ thanh trượt η dính đáy màn.
   Kiểm (data/02-learning.json, bảng η): w0 = 0, sau 8 bước: η 0.05 → 1.709; 0.4 → 3.000; 0.9 → 2.497; 1.1 → −9.900. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-gd-ball');
  if (!fig) return;
  var V = Kit.viz, ETA0 = 0.2, STEPS0 = 3;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Step', act: 'step', attrs: { class: 'k-btn k-btn--sm k-btn--primary' } },
      { label: 'Play', act: 'play', pressed: false }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [
      ['div.k-viz__dock', ['div.k-controls', V.ui.range({ label: 'Learning rate η', min: 0.01, max: 1.2, step: 0.01, value: ETA0, attrs: { 'data-eta': '' } })]],
      ['div.k-controls',
        ['div.k-control', ['span.k-control__label', 'Learning rate presets'],
          ['div', ['div.k-btn-group', { role: 'group', 'aria-label': 'Learning rate presets' }].concat([0.05, 0.4, 0.9, 1.1].map(function (v) {
            return ['button.k-btn.k-btn--sm', { type: 'button', 'data-preset': v, 'aria-pressed': 'false' }, String(v)];
          }))]],
        V.ui.range({ label: 'Start w₀', min: -5, max: 10, step: 0.5, value: 0, attrs: { 'data-w0': '' } })],
      V.ui.readouts([['k', 'Step k'], ['w', 'wₖ'], ['loss', 'L(wₖ)'], ['grad', 'Gradient 2(wₖ − 3)'], ['factor', 'Factor 1 − 2η'], ['status', 'Behaviour']])
    ]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var MAX = 30, ROWS = 6;
  var L = function (w) { return (w - 3) * (w - 3); };
  var st = { eta: ETA0, w0: 0, trail: [0], diverged: false };

  var plotBox = Kit.h('div'), scroll = Kit.h('div', { class: 'k-sheet__scroll' });
  stage.appendChild(plotBox);
  V.legend(stage, [{ label: 'loss L(w)', kind: 'area', color: 'c1' }, { label: 'current w', kind: 'dot', color: 'c2' }, { label: 'steps', kind: 'dash', color: 'c2' }, { label: 'tangent (slope)', kind: 'line', color: 'c2' }]);
  stage.appendChild(Kit.h('div', { class: 'k-sheet k-mb-0', style: 'margin-top: var(--s3)' }, scroll));

  function fmt(v, d) {
    if (!isFinite(v)) return '∞';
    if (Math.abs(v) >= 1e5) return v.toExponential(2).replace('e+', 'e').replace('-', '−');
    var s = Math.abs(v) < 0.5 * Math.pow(10, -d) ? 0 : v;
    return (s < 0 ? '−' : '') + Math.abs(s).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }

  function sub(n) { return String(n).replace(/\d/g, function (d) { return '₀₁₂₃₄₅₆₇₈₉'[d]; }); }

  /** Hình. at: chỗ đang vẽ điểm hiện tại, khi nó còn trượt từ bước trước tới wₖ. */
  function plot(at) {
    var tr = st.trail, wk = tr[tr.length - 1], moving = at !== wk;
    var far = tr.reduce(function (m, w) { return isFinite(w) ? Math.max(m, Math.abs(w - 3)) : m; }, 0);
    var r = Kit.clamp(far * 1.25, 4, 15), ymax = Math.min(250, r * r);
    /* viewBox theo bề rộng thật để chữ không bé trên điện thoại. */
    var W = V.innerW(plotBox, 280, 740), svg = V.svg(V.clear(plotBox), { w: W, h: W < 480 ? 260 : 300, minFont: true, label: 'Parabola L(w) = (w − 3) squared with gradient descent steps' });
    var fr = V.frame(svg, { m: { l: 50, b: 36, t: 14, r: 14 } });
    /* Đáy khung thấp hơn L = 0 một chút: đáy đường cong không nằm bẹp trên trục, vạch cực tiểu có chỗ. */
    var x = V.linear([3 - r, 3 + r], [fr.x0, fr.x1]), y = V.linear([-0.08 * ymax, ymax], [fr.y0, fr.y1]);
    V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'w', yLabel: 'L(w)', yTicks: V.ticks(0, ymax, 5) });
    var g = V.clip(svg, fr), curve = V.fn(L, [3 - r, 3 + r], 200), segs = V.segs(curve, x, y, 2);
    V.line(g, curve, { x: x, y: y, area: true });
    var vis = function (w) { return isFinite(w) && w >= 3 - r && w <= 3 + r && L(w) <= ymax; }, off = !vis(wk);
    V.el('line', { x1: x(3), x2: x(3), y1: y(0) + 2, y2: fr.y0, stroke: 'var(--c1)', 'stroke-width': 1.25, 'stroke-dasharray': '2 2' }, g);
    segs.push([x(3), y(0) + 2, x(3), fr.y0, 1.25]);
    var n = tr.length, boxes = [], half = W < 480 ? 40 : 60;   // half: nửa dài của tiếp tuyến
    for (var i = 1; i < n - (moving ? 1 : 0); i++) {
      var a = tr[i - 1], b = tr[i];
      if (!vis(a) || !vis(b)) continue;
      var h = [x(a), y(L(a)), x(b), y(L(b))];
      if (Math.hypot(h[2] - h[0], h[3] - h[1]) < 5) continue;
      V.hop(g, h[0], h[1], h[2], h[3]).style.opacity = 0.45 + 0.55 * i / n;
      segs.push(h.concat(1.5));
    }
    if (!off || moving) V.tangent(g, L, at, { x: x, y: y, frame: fr, slope: 2 * (at - 3), len: 2 * half, color: 'c2', width: 2.25, point: false });
    tr.forEach(function (w, i) {
      if (!vis(w) || i === n - 1) return;
      V.el('circle', { cx: x(w), cy: y(L(w)), r: 4.25, style: { fill: V.tint('c2', 25 + 50 * i / n), stroke: 'var(--c2)', strokeWidth: 1.25 } }, g);
      boxes.push({ x: x(w), y: y(L(w)), r: 5 });
    });
    if (vis(at)) { V.marker(g, 'dot', x(at), y(L(at)), { r: 7, color: 'c2', halo: true }); boxes.push({ x: x(at), y: y(L(at)), r: 13 }); }
    if (off && !moving) V.text(svg, (fr.x0 + fr.x1) / 2, fr.y1 + 28, st.diverged ? 'Diverged: w ran off to ' + fmt(wk, 0) : 'Off the chart (w = ' + fmt(wk, 2) + ')', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' });
    var tg = V.clipSeg((function () { var dx = x(at + 1) - x(at), dy = y(L(at) + 2 * (at - 3)) - y(L(at)), k = half / Math.hypot(dx, dy); return [x(at) - dx * k, y(L(at)) - dy * k, x(at) + dx * k, y(L(at)) + dy * k]; })(), fr);
    if (tg) segs.push(tg.concat(2.25));
    V.labels(svg, [
      { key: 'w', x: x(at), y: y(L(at)), r: 13, text: off || moving ? '' : 'w' + sub(n - 1) + ' = ' + fmt(wk, 3), color: 'c2', prefer: wk <= 3 ? ['ne', 'e', 'n'] : ['nw', 'w', 'n'] },
      { key: 'min', x: x(3), y: y(0), r: 3, text: 'min at w = 3', class: 'k-t-muted', prefer: wk <= 3 ? ['n', 'ne'] : ['n', 'nw'] }
    ], { box: fr, segs: segs, boxes: boxes });
  }

  function draw() {
    var tr = st.trail, wk = tr[tr.length - 1];
    run++; plot(wk);
    // bảng: chừa sẵn ROWS hàng, dài hơn thì cuộn trong đúng chiều cao ấy → nút không bị đẩy xuống khi bấm Step
    var row = function (cells, a) { return Kit.h('tr', a, cells.map(function (t) { return Kit.h('td', { class: 'num' }, String(t)); })); };
    var rows = tr.map(function (w, k) { return row([k, fmt(w, 3), fmt(L(w), 3), fmt(2 * (w - 3), 3)], { class: k === tr.length - 1 ? 'is-hl' : null }); });
    while (rows.length < ROWS) rows.push(row([rows.length, '—', '—', '—'], { class: 'is-dim', 'aria-hidden': 'true' }));   // bước chưa đi
    var table = Kit.h('table', { class: 'k-table k-table--compact' }, [
      Kit.h('thead', null, Kit.h('tr', null, ['k', 'wₖ', 'L(wₖ)', 'Gradient'].map(function (t) { return Kit.h('th', { class: 'num' }, t); }))),
      Kit.h('tbody', null, rows)
    ]);
    V.clear(scroll).appendChild(table);
    var last = rows[ROWS - 1];
    scroll.style.height = rows.length > ROWS ? last.offsetTop + last.firstChild.clientHeight + scroll.offsetHeight - scroll.clientHeight + 'px' : '';
    scroll.scrollTop = scroll.scrollHeight;
    // readouts
    var f = 1 - 2 * st.eta;
    out('k').textContent = (tr.length - 1) + ' / ' + MAX;
    out('w').textContent = fmt(wk, 3);
    out('loss').textContent = fmt(L(wk), 3);
    out('grad').textContent = fmt(2 * (wk - 3), 3);
    out('factor').textContent = fmt(f, 2);
    var status = tr[0] === 3 ? 'Already at the minimum' : st.diverged ? 'Diverged' : Math.abs(f) < 1e-9 ? 'Lands on 3 in one step' : Math.abs(f) > 1 + 1e-9 ? 'Diverging (|factor| > 1)'
      : Math.abs(Math.abs(f) - 1) < 1e-9 ? (f < 0 ? 'Bouncing forever (factor −1)' : 'Not moving') : f < 0 ? 'Oscillating, converging' : 'Converging one-sided';
    V.clear(out('status'));
    out('status').style.display = 'grid';   // chuỗi dài nhất nằm ẩn cùng ô: hàng số đọc không đổi bề rộng
    [status, 'Bouncing forever (factor −1)'].forEach(function (s, i) { out('status').appendChild(Kit.h('span', { style: 'grid-area: 1 / 1' + (i ? '; visibility: hidden' : ''), 'aria-hidden': i ? 'true' : null }, s)); });
    stepBtn.disabled = tr.length - 1 >= MAX || st.diverged;
  }

  function step() {
    var tr = st.trail;
    if (tr.length - 1 >= MAX || st.diverged) return false;
    var w = tr[tr.length - 1], nw = w - st.eta * 2 * (w - 3);
    tr.push(nw);
    if (Math.abs(nw) > 1e4) st.diverged = true;
    draw();
    var id = run;   // số đọc và bảng đã đổi; chỉ điểm trên hình còn trượt tới chỗ mới
    if (!V.reduced && isFinite(nw)) V.tween(0, 1, 280, function (t) { if (id === run) plot(t === 1 ? nw : w + (nw - w) * t); });
    return tr.length - 1 < MAX && !st.diverged;
  }
  function reset() { stop(); st.trail = [st.w0]; st.diverged = false; draw(); }

  var stepBtn = q('[data-act=step]'), playBtn = q('[data-act=play]');
  var acc = 0, run = 0;   // run: đổi trạng thái giữa chừng thì chuyển động cũ dừng
  var loop = V.loop(function (dt) { acc += dt; if (acc < 0.5) return; acc = 0; if (!step()) { stop(); return false; } }, fig);
  function stop() { loop.stop(); playBtn.setAttribute('aria-pressed', 'false'); playBtn.textContent = 'Play'; }
  playBtn.addEventListener('click', function () {
    if (loop.running) { stop(); return; }
    if (st.trail.length - 1 >= MAX || st.diverged) reset();
    acc = 0.5; loop.start(); playBtn.setAttribute('aria-pressed', 'true'); playBtn.textContent = 'Pause';
  });
  stepBtn.addEventListener('click', function () { stop(); step(); });
  q('[data-act=reset]').addEventListener('click', reset);

  var presets = Kit.$$('[data-preset]', fig);
  var ready = false;
  var etaCtl = V.bind(q('input[data-eta]'), function (v) {
    st.eta = Math.round(v * 100) / 100;
    presets.forEach(function (b) { b.setAttribute('aria-pressed', String(+b.getAttribute('data-preset') === st.eta)); });
    if (ready) reset();
  }, { fmt: function (v) { return v.toFixed(2); } });
  presets.forEach(function (b) { b.addEventListener('click', function () { etaCtl.set(+b.getAttribute('data-preset')); }); });
  V.bind(q('input[data-w0]'), function (v) { st.w0 = v; if (ready) reset(); }, { fmt: function (v) { return v.toFixed(1); } });
  ready = true;
  reset();
  for (var i0 = 0; i0 < STEPS0; i0++) st.trail.push(st.trail[i0] - 2 * st.eta * (st.trail[i0] - 3));
  draw();
  V.onResize(plotBox, draw, { measure: function () { return V.innerW(plotBox, 280, 740); } });
  V.hold(q('.k-readouts'), { k: '30 / 30', w: '−14,000.000', loss: '1.96e8', grad: '−28,000.000', factor: '−1.40' });   // chữ dài nhất, để kéo w₀ hay phân kỳ thì hình không đổi chiều cao
});
