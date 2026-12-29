/* pages/js/tennis-dashboard-swing-versus.js — hai đường cổ tay trung bình đặt trùng nhau ở lúc giật, và khoảng cách giữa chúng theo giờ. Thẻ Compare của trang Swing và trang Questions dùng chung.
   U.swingVersus() → {el, side, update(r, hand, o), draw()}
     r: trả lời của TD.compare.byResult, TD.compare.question… {plot: {a, b, as, bs, apart}, parts, grade, at, group}. Không có plot thì ẩn hình, chỉ còn cột side.
     o, bỏ trống được: {names, n, colors: [màu CSS của a, của b]}. Bỏ trống: In và Missed, màu của nhóm r.group và màu hỏng.
     el: hình hai đường, nút góc nhìn, biểu đồ cm, chú giải. Câu trả lời và chip do nơi gọi viết. side: cột chứa biểu đồ, trang Swing đặt thêm chữ vào đầu cột.
   U.widest(plot, từ, tới) → {k, at, gap}: chỗ hai đường xa nhau nhất, mét. U.gapAt(plot, k) → [phải, trước, lên]: b trừ a.
   Chỉ vẽ đoạn còn tin được, W.INTO tới W.AFTER, và để trống quanh lúc giật vì ở đó hai đường trùng nhau do cách đặt. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, BLIND = .021, CAMS = [['3d', '3D'], ['behind', 'Behind'], ['side', 'Side'], ['above', 'Above']];

  U.gapAt = function (p, k) { return [0, 1, 2].map(function (c) { return p.b.p[3 * k + c] - p.a.p[3 * k + c]; }); };
  U.widest = function (p, from, to) { var a = p.a, best = null, k; for (k = W.index(a, from); k <= W.index(a, to); k++) if (Math.abs(a.from + k * a.step) > BLIND && (!best || p.apart[k] > best.gap)) best = { k: k, at: a.from + k * a.step, gap: p.apart[k] }; return best; };
  /** Góc nhìn thấy hai đường tách nhau rõ nhất. */
  function best(p, hand) {
    var got = ['behind', 'side', 'above'].map(function (n) { var v = W.view.apply(null, W.VIEWS[n](hand)), sum = 0; for (var k = W.index(p.a, W.INTO); k <= W.index(p.a, W.AFTER); k++) { var g = U.gapAt(p, k), q = v(g[0], g[1], g[2]); sum += Math.hypot(q[0], q[1]); } return [n, sum]; });
    return got.sort(function (a, b) { return b[1] - a[1]; })[0][0];
  }

  /** Khoảng cách theo giờ, cm; để trống quanh lúc giật vì ở đó hai đường trùng nhau do cách đặt. */
  function chart(host, onTime) {
    var V = U.V, d = null, frame = null, cur = null, at = 0, box = U.h('div', { class: 'td-plot', tabindex: '0', role: 'slider', 'aria-label': 'Time from the jolt', 'aria-valuemin': W.INTO, 'aria-valuemax': W.AFTER });
    host.append(box); V.onResize(box, draw);
    function value(t) { var a = d.a, q = U.Kit.clamp((t - a.from) / a.step, 0, a.n - 1.001), i = Math.floor(q); return (d.apart[i] * (1 - q + i) + d.apart[i + 1] * (q - i)) * 100; }
    function set(t) { at = U.Kit.clamp(t, W.INTO, W.AFTER); if (cur) cur.set(at, Math.abs(at) < BLIND ? [] : [{ y: frame(value(at)), color: 'ink' }]); box.setAttribute('aria-valuenow', at.toFixed(2)); box.setAttribute('aria-valuetext', at.toFixed(2) + ' s, ' + Math.round(value(at)) + ' cm apart'); }
    function move(t) { set(Math.round(t / .01) * .01); onTime(at); }
    box.addEventListener('keydown', function (e) { var s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s && d) { e.preventDefault(); move(at + s * .02); } });
    function draw() {
      var w = V.innerW(box), svg, f, x, k, top = 0, runs = [[], []];
      if (!d || !(w > 40)) return;
      box.replaceChildren();
      for (k = W.index(d.a, W.INTO); k <= W.index(d.a, W.AFTER); k++) { var t = d.a.from + k * d.a.step; if (Math.abs(t) < BLIND) continue; top = Math.max(top, d.apart[k] * 100); runs[t < 0 ? 0 : 1].push([t, d.apart[k] * 100]); }
      svg = V.svg(box, { w: w, h: 190, label: 'Centimetres between the two paths over time' }); f = V.frame(svg, { m: { t: 10, r: 14, b: 26, l: 46 } });
      x = V.linear([W.INTO, W.AFTER], [f.x0, f.x1]); frame = V.linear([0, Math.max(6, top * 1.12)], [f.y0, f.y1]);
      (d.parts || []).forEach(function (q) { var a = x(Math.max(W.INTO, q.from - .02)), b = x(Math.min(W.AFTER, q.to + .02)); V.el('rect', { x: a, y: f.y1, width: b - a, height: f.h, rx: 4, fill: 'var(--viz-hot)', 'fill-opacity': .2 }, svg); });
      V.axes(svg, { x: null, y: frame, frame: f, yTicks: 3, fmtY: function (v) { return v + ' cm'; } });
      V.el('line', { x1: x(0), x2: x(0), y1: f.y1, y2: f.y0, stroke: 'var(--c2)', 'stroke-dasharray': '3 3' }, svg);
      [-.4, -.2, 0, .2].forEach(function (t) { V.text(svg, U.Kit.clamp(x(t), f.x0 + 12, f.x1 - 14), f.y0 + 17, t ? (t < 0 ? '−' : '+') + Math.abs(t) + ' s' : 'jolt', { 'text-anchor': 'middle', class: 'k-t-muted' }); });
      runs.forEach(function (r) { V.el('path', { d: 'M' + r.map(function (p) { return x(p[0]).toFixed(1) + ' ' + frame(p[1]).toFixed(1); }).join('L'), fill: 'none', stroke: 'var(--ink-2)', 'stroke-width': 2.4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, svg); });
      cur = V.cursor(svg, { x: x, frame: f, onMove: move }); set(at);
    }
    return { el: box, update: function (plot, t) { d = plot; at = t; draw(); }, draw: draw };
  }

  U.swingVersus = function () {
    var h = U.h, V = U.V, now = null, last = null, stage = h('div'), plot = h('div'), key = h('div', { class: 'td-legend', lang: 'en' });
    var cams = U.seg('View of the two paths', CAMS, 'side', function (v) { fig.look(v); }), left = h('div', { class: 'td-versus__fig' }, [stage, h('div', { class: 'td-versus__cams' }, cams)]), graph = h('div', { class: 'td-versus__chart' }, [h('p', { class: 'td-versus__name', lang: 'en' }, 'Centimetres apart'), plot]), side = h('div', { class: 'td-versus__side' }, graph);
    var fig = U.paths(stage, { label: 'Two average wrist paths laid over each other at the jolt. Drag or use the arrow keys to turn them.', h: function (w) { return w < 480 ? 340 : Math.round(U.Kit.clamp(w * .72, 380, 500)); }, onSpin: function () { cams.set('3d'); } });
    var line = chart(plot, point);
    function point(t) { fig.update(Object.assign({}, now.scene, { mark: Math.abs(t) < BLIND ? null : { t: t, text: Math.round(now.plot.apart[W.index(now.plot.a, t)] * 100) + ' cm' } })); }
    return {
      el: h('div', { class: 'td-versus__all' }, [h('div', { class: 'td-versus__body' }, [left, side]), key]), side: side,
      update: function (r, hand, o) {
        var p = r && r.plot, found = r && (r.grade === 'clear' || r.grade === 'hint'), parts, at, lines, v;
        left.hidden = graph.hidden = key.hidden = !p;
        if (!p) return;
        o = Object.assign({ names: ['In', 'Missed'], n: [(p.as || []).length, (p.bs || []).length], colors: [r.group ? U.groupColor(r.group) : 'c1', 'c2'] }, o);
        parts = found ? r.parts : null; at = r.at == null || r.grade && !found ? U.widest(p, W.INTO, 0).at : r.at;
        lines = [p.a, p.b].map(function (path, i) { return { path: path, color: o.colors[i], width: 6, dash: i > 0, arrow: true, parts: i ? null : parts }; });
        now = { plot: p, scene: { hand: hand || 'right', ghosts: [], lines: lines, bounds: U.pathBounds([p.a, p.b]) } };
        line.update(Object.assign({}, p, { parts: parts }), at); point(at);
        if (p !== last) { last = p; v = best(p, hand || 'right'); cams.set(v); fig.look(v); }
        key.replaceChildren();
        V.legend(key, lines.map(function (l, i) { return { label: o.names[i] + (o.n[i] ? ' (' + U.int(o.n[i]) + ')' : ''), kind: i ? 'dash' : 'line', color: l.color }; }).concat(parts && parts.length ? [{ label: 'Clearly different here', kind: 'band', color: 'viz-hot' }] : []));
      },
      draw: function () { fig.draw(); line.draw(); }
    };
  };
})();
