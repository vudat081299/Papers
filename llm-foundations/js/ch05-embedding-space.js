/* ch05-embedding-space.js — "Không gian embedding 2D và phép tính analogy" (chương 05, mục #embedding). Vector ĐẶT TAY.
   5 điểm trên mặt phẳng [−4, 5] × [−3, 5], kéo-thả được (bắt lưới 0,5; phím mũi tên khi điểm được chọn bằng Tab).
   ★ = v[B] − v[A] + v[C]; mũi tên A→B và mũi tên song song cùng độ dài từ C. Bảng: cosine và khoảng cách Euclid từ ★ tới mọi từ.
   Kiểm (content/verify/bpe-embedding.md): mặc định A = đàn ông, B = vua, C = phụ nữ → ★ = (3, 1);
   cos với nữ hoàng 1,000 · vua 0,894 · phụ nữ 0,894 · đàn ông 0,600 · quả táo −0,990. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-embedding-space');
  if (!fig) return;
  Kit.viz.ui(fig, { "head": [ ["div.k-btns", ["button.k-btn.k-btn--sm", { "type": "button", "data-act": "exclude", "aria-pressed": "true" }, "Exclude inputs"], ["button.k-btn.k-btn--sm.k-btn--ghost", { "type": "button", "data-act": "reset" }, "Reset"] ] ], "ui": [ ["div.k-controls", ["label.k-control", ["span.k-control__label", "A (from)"], ["select.k-select", { "data-role": "a", "aria-label": "Word A", "style": "width:100%" } ] ], ["label.k-control", ["span.k-control__label", "B (to)"], ["select.k-select", { "data-role": "b", "aria-label": "Word B", "style": "width:100%" } ] ], ["label.k-control", ["span.k-control__label", "C (apply to)"], ["select.k-select", { "data-role": "c", "aria-label": "Word C", "style": "width:100%" } ] ] ], ["dl.k-readouts", ["div", ["dt", "★ ="], ["dd", { "data-k": "formula" }, "—"] ], ["div", ["dt", "Target ★"], ["dd", { "data-k": "target" }, "—"] ], ["div", ["dt", "Nearest by cosine"], ["dd", { "data-k": "cos" }, "—"] ], ["div", ["dt", "Nearest by distance"], ["dd", { "data-k": "dist" }, "—"] ] ] ] });
  var V = Kit.viz, h = Kit.h;
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var WORDS = [
    { id: 'vua', en: 'king', v0: [3, 3] },
    { id: 'nữ hoàng', en: 'queen', v0: [3, 1] },
    { id: 'đàn ông', en: 'man', v0: [1, 3] },
    { id: 'phụ nữ', en: 'woman', v0: [1, 1] },
    { id: 'quả táo', en: 'apple', v0: [-2, -1] }
  ];
  var DEF = { a: 2, b: 0, c: 3 };
  var st = { a: DEF.a, b: DEF.b, c: DEF.c, exclude: true, pts: WORDS.map(function (w) { return w.v0.slice(); }) };

  var panels = h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' });
  var plotBox = h('div', { class: 'k-viz__panel' }), tblBox = h('div', { class: 'k-viz__panel' }, h('p', { class: 'k-label' }, 'From ★ to every word'));
  panels.appendChild(plotBox); panels.appendChild(tblBox);
  stage.appendChild(panels);
  var tblHost = h('div');
  tblBox.appendChild(tblHost);

  var U = 44, M = { t: 14, r: 14, b: 26, l: 30 };
  var svg = V.svg(plotBox, { w: M.l + 9 * U + M.r, h: M.t + 8 * U + M.b, label: 'Embedding plane with five words and the analogy arrows' });
  svg.style.maxWidth = '520px'; svg.style.touchAction = 'none';
  var frame = V.frame(svg, { m: M });
  var x = V.linear([-4, 5], [frame.x0, frame.x1]), y = V.linear([-3, 5], [frame.y0, frame.y1]);
  var gAxes = V.el('g', null, svg), gDraw = V.el('g', null, svg), gPts = V.el('g', null, svg), gTop = V.el('g', { 'pointer-events': 'none' }, svg);

  function dot(u, v) { return u[0] * v[0] + u[1] * v[1]; }
  function norm(u) { return Math.sqrt(dot(u, u)); }
  function cos(u, v) { var n = norm(u) * norm(v); return n ? dot(u, v) / n : NaN; }
  function dist(u, v) { return Math.hypot(u[0] - v[0], u[1] - v[1]); }
  function f3(v) { return isFinite(v) ? V.fmt(v, 3) : '—'; }
  function pt(p) { return '(' + V.fmt(p[0]) + ', ' + V.fmt(p[1]) + ')'; }

  function arrow(p, qv, color, o) {
    o = o || {};
    var x1 = x(p[0]), y1 = y(p[1]), x2 = x(qv[0]), y2 = y(qv[1]);
    var L = Math.hypot(x2 - x1, y2 - y1);
    if (L < 2) return;
    var ux = (x2 - x1) / L, uy = (y2 - y1) / L, back = o.gap || 0;
    var ex = x2 - ux * back, ey = y2 - uy * back;
    V.el('line', { x1: x1, y1: y1, x2: ex - ux * 8, y2: ey - uy * 8, stroke: color, 'stroke-width': o.w || 2.2, 'stroke-dasharray': o.dash || null, 'stroke-linecap': 'round' }, gDraw);
    var px = -uy, py = ux;
    V.el('polygon', { points: [ex, ey, ex - ux * 10 + px * 5, ey - uy * 10 + py * 5, ex - ux * 10 - px * 5, ey - uy * 10 - py * 5].join(','), fill: color }, gDraw);
  }

  function drawAxes() {
    V.clear(gAxes);
    V.axes(svg, { x: x, y: y, frame: frame, xTicks: V.range(10).map(function (i) { return i - 4; }), yTicks: V.range(9).map(function (i) { return i - 3; }), grid: 'both' });
    gAxes.appendChild(svg.lastChild);
    var ax = V.el('g', { class: 'k-axis' }, gAxes);
    V.el('line', { x1: x(0), x2: x(0), y1: frame.y0, y2: frame.y1, 'stroke-width': 1.5 }, ax);
    V.el('line', { x1: frame.x0, x2: frame.x1, y1: y(0), y2: y(0), 'stroke-width': 1.5 }, ax);
  }

  var ptEls = [];
  function buildPoints() {
    V.clear(gPts); ptEls = [];
    WORDS.forEach(function (w, i) {
      var g = V.el('g', { class: 'k-hot', tabindex: 0, role: 'button', 'aria-label': w.id + ' (' + w.en + '), drag or use arrow keys to move' }, gPts);
      V.el('circle', { r: 16, fill: 'transparent' }, g);
      var c = V.el('circle', { r: 6.5, class: 'k-node', 'stroke-width': 2 }, g);
      var t = V.text(g, 10, -10, w.id, { class: 'k-t-strong', style: 'font-size:calc(14px * var(--k-fk, 1));paint-order:stroke;stroke:var(--bg);stroke-width:3px' });
      ptEls.push({ g: g, c: c, t: t });
      g.addEventListener('pointerdown', function (e) { e.preventDefault(); drag = i; g.setPointerCapture && g.setPointerCapture(e.pointerId); });
      g.addEventListener('keydown', function (e) {
        var d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key];
        if (!d) return;
        e.preventDefault();
        move(i, st.pts[i][0] + d[0], st.pts[i][1] + d[1]);
      });
    });
  }
  var drag = null;
  function snap(v) { return Math.round(v * 2) / 2; }
  function move(i, px, py) {
    var nx = Kit.clamp(snap(px), -4, 5), ny = Kit.clamp(snap(py), -3, 5);
    if (nx === st.pts[i][0] && ny === st.pts[i][1]) return;
    st.pts[i] = [nx, ny];
    paint();
  }
  svg.addEventListener('pointermove', function (e) {
    if (drag == null) return;
    var p = V.point(svg, e);
    move(drag, x.invert(p.x), y.invert(p.y));
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (ev) { svg.addEventListener(ev, function () { drag = null; }); });

  function paint() {
    var C = V.colors(), P = st.pts;
    var A = P[st.a], Bv = P[st.b], Cv = P[st.c];
    var T = [Bv[0] - A[0] + Cv[0], Bv[1] - A[1] + Cv[1]];
    V.clear(gDraw); V.clear(gTop);
    /* góc: tia từ gốc tới ★ */
    V.el('line', { x1: x(0), y1: y(0), x2: x(T[0]), y2: y(T[1]), stroke: C.ink4, 'stroke-width': 1.2, 'stroke-dasharray': '2 4' }, gDraw);
    arrow(A, Bv, C.c2, { gap: 8 });
    arrow(Cv, T, C.c2, { gap: 10, dash: '6 4' });
    var inView = T[0] >= -4.5 && T[0] <= 5.5 && T[1] >= -3.5 && T[1] <= 5.5;
    if (inView) {
      var tx = x(T[0]), ty = y(T[1]);
      var star = [];
      for (var k = 0; k < 10; k++) { var r = k % 2 ? 2.6 : 6.2, a = -Math.PI / 2 + k * Math.PI / 5; star.push(tx + r * Math.cos(a), ty + r * Math.sin(a)); }
      V.el('circle', { cx: tx, cy: ty, r: 13, fill: 'none', stroke: C.c1, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, gTop);
      V.el('polygon', { points: star.join(','), fill: C.c1 }, gTop);
      V.text(gTop, tx + 14, ty + 22, '★ ' + pt(T), { class: 'k-t-mono', style: 'font-size:calc(13px * var(--k-fk, 1));paint-order:stroke;stroke:var(--bg);stroke-width:3px;fill:var(--c1)' });
    }
    WORDS.forEach(function (w, i) {
      var e = ptEls[i];
      e.g.setAttribute('transform', 'translate(' + x(P[i][0]) + ',' + y(P[i][1]) + ')');
      var role = i === st.a ? 'A' : i === st.b ? 'B' : i === st.c ? 'C' : '';
      e.c.style.stroke = role ? C.c2 : C.ink3;
      e.t.textContent = w.id + (role ? ' · ' + role : '');
    });
    /* bảng */
    var rows = WORDS.map(function (w, i) {
      var isIn = i === st.a || i === st.b || i === st.c;
      return { i: i, w: w, cos: cos(T, P[i]), d: dist(T, P[i]), isIn: isIn, skip: st.exclude && isIn };
    }).sort(function (u, v) { return (v.cos - u.cos) || (u.d - v.d); });
    var cand = rows.filter(function (r) { return !r.skip; });
    var bestCos = cand[0], bestD = cand.slice().sort(function (u, v) { return u.d - v.d; })[0];
    V.clear(tblHost);
    var tbody = h('tbody', null, rows.map(function (r) {
      return h('tr', { class: r === bestCos ? 'is-hl' : null, style: r.skip ? 'opacity:.5' : null }, [
        h('td', null, [h('b', null, r.w.id), h('span', { class: 'k-muted' }, ' ' + r.w.en + (r.isIn ? ' · input' : ''))]),
        h('td', { class: 'num' }, f3(r.cos)), h('td', { class: 'num' }, f3(r.d)), h('td', { class: 'num', style: 'font-family:var(--mono);white-space:nowrap' }, pt(P[r.i]))
      ]);
    }));
    tblHost.appendChild(h('div', { class: 'k-sheet', style: 'margin:0' }, h('div', { class: 'k-sheet__scroll' }, h('table', { class: 'k-table k-table--compact' }, [
      h('thead', null, h('tr', null, [h('th', null, 'Word'), h('th', { class: 'num' }, 'cos(★, w)'), h('th', { class: 'num' }, 'Distance'), h('th', { class: 'num' }, 'Vector')])),
      tbody]))));
    tblHost.appendChild(h('p', { class: 'k-muted', style: 'margin:var(--s2) 0 0;font-size:13px' },
      V.ui.text(fig, st.exclude ? 'note-exclude' : 'note-include')));   // chữ: data/05-tokens-embeddings.json, viz-embedding-space.texts
    out('formula').textContent = WORDS[st.b].id + ' − ' + WORDS[st.a].id + ' + ' + WORDS[st.c].id;
    out('target').textContent = pt(T);
    out('cos').textContent = bestCos ? bestCos.w.id + ' · ' + f3(bestCos.cos) : '—';
    out('dist').textContent = bestD ? bestD.w.id + ' · ' + f3(bestD.d) : '—';
  }

  var sels = { a: q('select[data-role=a]'), b: q('select[data-role=b]'), c: q('select[data-role=c]') };
  Object.keys(sels).forEach(function (k) {
    var s = sels[k];
    WORDS.forEach(function (w, i) { s.appendChild(h('option', { value: String(i) }, w.id + ' (' + w.en + ')')); });
    s.value = String(st[k]);
    s.addEventListener('change', function () { st[k] = +s.value; paint(); });
  });
  var ex = q('[data-act=exclude]');
  ex.addEventListener('click', function () { st.exclude = !st.exclude; ex.setAttribute('aria-pressed', String(st.exclude)); paint(); });
  q('[data-act=reset]').addEventListener('click', function () {
    st.pts = WORDS.map(function (w) { return w.v0.slice(); });
    ['a', 'b', 'c'].forEach(function (k) { st[k] = DEF[k]; sels[k].value = String(DEF[k]); });
    st.exclude = true; ex.setAttribute('aria-pressed', 'true');
    paint();
  });
  drawAxes(); buildPoints(); paint();
  V.onTheme(function () { drawAxes(); paint(); });
});
