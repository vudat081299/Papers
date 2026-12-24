/* ch05-embedding-space.js — "Không gian embedding 2D và phép tính analogy" (chương 05, mục #embedding). Vector ĐẶT TAY.
   5 điểm trên mặt phẳng [−4, 5] × [−3, 5] vẽ bằng V.scatter: kéo-thả được (bắt lưới 0.5; phím mũi tên khi điểm được chọn bằng Tab),
   nhãn tự tránh nhau và tránh mũi tên. Hình vẽ lại theo bề rộng thật; đơn vị hai trục luôn bằng nhau.
   ★ = v[B] − v[A] + v[C]; mũi tên A→B (ngọc, liền) và mũi tên song song cùng độ dài từ C (chàm, đứt), hình bình hành A·B·★·C tô nhạt. Bảng: cosine và khoảng cách Euclid từ ★ tới mọi từ.
   Kiểm (content/verify/bpe-embedding.md): mặc định A = đàn ông, B = vua, C = phụ nữ → ★ = (3, 1);
   cos với nữ hoàng 1.000 · vua 0.894 · phụ nữ 0.894 · đàn ông 0.600 · quả táo −0.990. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-embedding-space');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Exclude inputs', act: 'exclude', pressed: true }, { label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-controls', ['label.k-control', ['span.k-control__label', 'A (from)'], ['select.k-select', { 'data-role': 'a', 'aria-label': 'Word A' }]],
      ['label.k-control', ['span.k-control__label', 'B (to)'], ['select.k-select', { 'data-role': 'b', 'aria-label': 'Word B' }]],
      ['label.k-control', ['span.k-control__label', 'C (apply to)'], ['select.k-select', { 'data-role': 'c', 'aria-label': 'Word C' }]]],
      V.ui.readouts([['formula', '★ ='], ['target', 'Target ★'], ['cos', 'Nearest by cosine'], ['dist', 'Nearest by distance']])]
  });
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

  var plotBox = h('div', { class: 'k-viz__panel' }), tblHost = h('div'), note = h('p', { class: 'k-muted k-mb-0', style: 'margin-top: var(--s2); font-size: var(--fs-sm)' });
  plotBox.style.flex = '1 1 370px';
  stage.appendChild(h('div', { style: 'display: flex; flex-wrap: wrap; gap: var(--s4) var(--s5)' }, [plotBox,
    h('div', { class: 'k-viz__panel', style: 'flex: 1 1 305px; min-width: 0' }, [h('p', { class: 'k-label' }, 'From ★ to every word'), tblHost, note])]));

  function dot(u, v) { return u[0] * v[0] + u[1] * v[1]; }
  function norm(u) { return Math.sqrt(dot(u, u)); }
  function cos(u, v) { var n = norm(u) * norm(v); return n ? dot(u, v) / n : NaN; }
  function dist(u, v) { return Math.hypot(u[0] - v[0], u[1] - v[1]); }
  function f3(v) { return isFinite(v) ? V.fmt(v, 3) : '—'; }
  function pt(p) { return '(' + V.fmt(p[0]) + ', ' + V.fmt(p[1]) + ')'; }

  var X = [-4, 5], Y = [-3, 5], svg, x, y, under, sc = null;
  function build() {
    V.clear(plotBox);
    var M = { t: 14, r: 14, b: 26, l: 30 }, W = V.innerW(plotBox, 240, 520), u = (W - M.l - M.r) / (X[1] - X[0]);
    svg = V.svg(plotBox, { w: W, h: Math.round(M.t + M.b + u * (Y[1] - Y[0])), minFont: true, label: 'Embedding plane with five words and the analogy arrows' });
    svg.style.maxWidth = W + 'px';
    var f = V.frame(svg, { m: M });
    x = V.linear(X, [f.x0, f.x1]); y = V.linear(Y, [f.y0, f.y1]);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: V.range(10).map(function (i) { return i - 4; }), yTicks: V.range(9).map(function (i) { return i - 3; }), grid: 'both' });
    var ax = V.el('g', { class: 'k-axis' }, svg);
    V.el('line', { x1: x(0), x2: x(0), y1: f.y0, y2: f.y1 }, ax);
    V.el('line', { x1: f.x0, x2: f.x1, y1: y(0), y2: y(0) }, ax);
    under = V.clip(svg, f);   // ★ ra khỏi mặt phẳng thì mũi tên cắt ở mép khung
    sc = null;
    paint();
  }
  function move(id, px, py) { st.pts[+id] = [px, py]; paint(); }

  function paint() {
    var P = st.pts, A = P[st.a], Bv = P[st.b], Cv = P[st.c];
    var T = [Bv[0] - A[0] + Cv[0], Bv[1] - A[1] + Cv[1]];
    var seg = function (p, r) { return [x(p[0]), y(p[1]), x(r[0]), y(r[1])]; }, s0 = seg([0, 0], T), s1 = seg(A, Bv), s2 = seg(Cv, T);
    V.clear(under);
    /* hình bình hành A → B → ★ → C, hai cạnh bên kẻ đứt */
    V.el('path', { d: 'M' + [s1.slice(0, 2), s1.slice(2), s2.slice(2), s2.slice(0, 2)].join('L') + 'Z', fill: V.css('viz-3'), 'fill-opacity': .15 }, under);
    [[s1[0], s1[1], s2[0], s2[1]], [s1[2], s1[3], s2[2], s2[3]]].forEach(function (s) {
      V.el('path', { class: 'k-dash-flow', d: 'M' + s[0] + ',' + s[1] + 'L' + s[2] + ',' + s[3], stroke: V.css('viz-3'), 'stroke-width': 1.25, 'stroke-dasharray': '2 3' }, under);
    });
    /* góc: tia từ gốc tới ★ */
    V.el('line', { x1: s0[0], y1: s0[1], x2: s0[2], y2: s0[3], stroke: V.css('viz-axis'), 'stroke-width': 1.25, 'stroke-dasharray': '2 4' }, under);
    V.vector(under, s1[0], s1[1], s1[2], s1[3], { color: 'c1', width: 2.6, from: 7, to: 8, head: 11 });
    V.vector(under, s2[0], s2[1], s2[2], s2[3], { color: 'c3', width: 2.6, dash: '6 4', from: 7, to: 11, head: 11 });
    var pts = WORDS.map(function (w, i) {
      var role = [i === st.a && 'A', i === st.b && 'B', i === st.c && 'C'].filter(Boolean).join(', ');
      return { id: String(i), x: P[i][0], y: P[i][1], r: 6.5, gap: Math.hypot(x(P[i][0]) - s2[2], y(P[i][1]) - s2[3]) < 10 ? 16.5 : 0, drag: true, color: role ? 'c1' : 'viz-axis', label: w.id + (role ? ' · ' + role : ''),
        aria: w.id + ' (' + w.en + ')', prefer: i === st.a || i === st.c ? ['n', 'ne', 'nw'] : ['e', 'n', 'ne', 'nw'] };
    });
    if (T[0] >= X[0] && T[0] <= X[1] && T[1] >= Y[0] && T[1] <= Y[1]) {
      pts.push({ id: 'star', x: T[0], y: T[1], r: 7.5, mark: 'star', on: true, color: 'c3', label: '★ ' + pt(T), labelColor: V.textColor('c3'), prefer: ['s', 'se', 'sw'] });
    }
    var av = { segs: [[s0[0] + .7 * (s0[2] - s0[0]), s0[1] + .7 * (s0[3] - s0[1]), s0[2], s0[3], 1], s1.concat(3), s2.concat(3), [s1[0], s1[1], s2[0], s2[1], 1], [s1[2], s1[3], s2[2], s2[3], 1], [x(0), y.range[0], x(0), y.range[1], 1], [x.range[0], y(0), x.range[1], y(0), 1]] };   // nhãn tránh cả hai trục, cạnh bên, và phần tia ở gần ★
    if (sc) sc.update(pts, av); else sc = V.scatter(svg, pts, Object.assign({ x: x, y: y, step: 0.5, onMove: move, box: { x0: x.range[0] + 2, y0: 2, x1: svg.W - 2, y1: y.range[0] - 2 } }, av));
    if (pts.length > WORDS.length) sc.el.lastChild.style.pointerEvents = 'none';   // ★ nằm trên một từ thì từ ấy vẫn kéo được
    /* bảng */
    var rows = WORDS.map(function (w, i) {
      var isIn = i === st.a || i === st.b || i === st.c;
      return { i: i, w: w, cos: cos(T, P[i]), d: dist(T, P[i]), isIn: isIn, skip: st.exclude && isIn };
    }).sort(function (u, v) { return (v.cos - u.cos) || (u.d - v.d); });
    var cand = rows.filter(function (r) { return !r.skip; });
    var bestCos = cand[0], bestD = cand.slice().sort(function (u, v) { return u.d - v.d; })[0];
    V.clear(tblHost);
    tblHost.appendChild(h('div', { class: 'k-sheet k-mt-0 k-mb-0' }, h('div', { class: 'k-sheet__scroll' }, h('table', { class: 'k-table k-table--compact k-table--nowrap' }, [
      h('thead', null, h('tr', null, [h('th', null, 'Word'), h('th', { class: 'num' }, 'cos(★, w)'), h('th', { class: 'num' }, 'Distance')])),
      h('tbody', null, rows.map(function (r) {
        return h('tr', { class: r === bestCos ? 'is-hl' : r.skip ? 'is-dim' : null }, [
          h('td', null, [h('b', null, r.w.id), r.isIn ? ' · input' : '', h('br'), r.w.en + ' ' + pt(P[r.i])]),
          h('td', { class: 'num' }, f3(r.cos)), h('td', { class: 'num' }, f3(r.d))]);
      }))]))));
    V.clear(note);
    note.appendChild(V.ui.text(fig, st.exclude ? 'note-exclude' : 'note-include'));   // chữ: data/05-tokens-embeddings.json, viz-embedding-space.texts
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
  build();
  V.onResize(plotBox, build);
  V.hold(q('.k-readouts'), { formula: 'nữ hoàng − đàn ông + nữ hoàng', target: '(−13.5, −10.5)', cos: 'nữ hoàng · −0.999', dist: 'nữ hoàng · 13.123' });
  V.hold(note, function (snap) { ['note-include', 'note-exclude'].forEach(function (k) { V.clear(note).appendChild(V.ui.text(fig, k)); snap(); }); paint(); });
});
