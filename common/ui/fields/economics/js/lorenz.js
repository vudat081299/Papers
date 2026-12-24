/* fields/economics/js/lorenz.js — Lorenz curve: phần thu nhập cộng dồn của nhóm nghèo nhất p %, hệ số Gini tính từ dữ liệu. figure.k-viz.k-econ-lorenz.
   JSON: { "series": [ {"name", "shares": [phần của từng nhóm bằng nhau]} hoặc {"name", "values": [thu nhập từng người, hộ]} ] (1 tới 3), "of"?: "income", "people"?: "households", "at"?: 0.4, "tax"?: bool }
   Thanh Tax: thu cùng một tỉ lệ t rồi chia đều; khi ấy Gini mới = (1 − t) × Gini cũ. Cách tính: js/calc.js (lorenz). */
Kit.define('econ-lorenz', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ, COL = ['c1', 'c2', 'c3'];
  return Kit.dataFigure.module('k-econ-lorenz', function (f) {
    var d = f.data, S = d.series || [], of = d.of || 'income', who = d.people || 'households', one = S.length === 1, at = d.at == null ? .4 : d.at, tax = 0;
    f.need(S.length > 0 && S.length < 4, '"series" cần một tới ba phân phối.');
    S.forEach(function (s) { var v = s.shares || s.values; f.need(Array.isArray(v) && v.length > 1 && v.every(E.isNum), 'Phân phối "' + (s.name || '') + '" cần "shares" hoặc "values": ít nhất hai số.');
      f.need(v.every(function (x) { return x >= 0; }) && E.calc.sum(v) > 0, 'Phân phối "' + (s.name || '') + '" có số âm hoặc tổng bằng 0: đường Lorenz và Gini (0 tới 1) không còn nghĩa. Thu nhập âm thì đổi thành 0, và ghi lại ở chú thích.'); });
    var base = S.map(function (s) { return E.calc.lorenz(s); });
    var box = E.split(f.stage), tab = E.table([''].concat(S.map(function (s, i) { return s.name || 'Group ' + (i + 1); })), 'Shares and Gini coefficient');
    tab.classList.toggle('is-one', one); box.side.appendChild(tab);
    var sA = E.slider({ label: 'Poorest share of ' + who, min: 0, max: 100, step: 1, value: at * 100, fmt: function (v) { return v + '%'; }, on: function (v) { at = v / 100; board.paint(); } });
    var sT = d.tax === false ? null : E.slider({ label: 'Tax, shared out equally', min: 0, max: 100, step: 1, value: 0, fmt: function (v) { return v + '%'; }, on: function (v) { tax = v / 100; board.paint(); } });
    V.ui(f.fig, { ui: [V.ui.controls([sA.el, sT && sT.el].filter(Boolean))] });
    var x, from = 0;
    function put(v) { at = Kit.clamp(Math.round(v * 100) / 100, 0, 1); sA.set(at * 100); board.paint(); }
    var board = E.board(f, box.pic, { h: function (w) { return Math.min(w - 4, 400); }, label: 'Lorenz curve', paint: paint, drag: {
      start: function () { from = at; }, move: function (k, p, p0) { put(from + x.invert(p.x) - x.invert(p0.x)); }, key: function (k, dx, dy) { put(at + (dx || dy) / 100); }
    } });
    function paint(svg, w, h) {
      var fr = V.frame(svg, { m: { t: 30, r: 14, b: 40, l: 46 } }), y = V.linear([0, 1], [fr.y0, fr.y1]), L = S.map(function (s) { return E.calc.lorenz(s, tax); });
      x = V.linear([0, 1], [fr.x0, fr.x1]);
      function pc(v) { return Math.round(v * 100) + '%'; }
      V.axes(svg, { x: x, y: y, frame: fr, grid: 'both', xTicks: [0, .2, .4, .6, .8, 1], yTicks: [0, .2, .4, .6, .8, 1], fmtX: pc, fmtY: pc, xLabel: E.axisName('Share of ' + who + ', poorest first', w < 420 && who.length > 24 ? who + ', poorest first' : '', w) });
      V.text(svg, 0, 12, E.axisName('Share of ' + of, '', w), { class: 'k-t-muted' });
      if (one) {
        V.el('path', { d: V.path([[0, 0], [1, 1]].concat(L[0].pts.slice().reverse()), x, y) + 'Z', fill: V.tint('c1', 20) }, svg);
      }
      V.line(svg, [[0, 0], [1, 1]], { x: x, y: y, color: 'viz-ink', width: 1.5, dash: '5 4' });
      var labels = [{ key: 'eq', x: x(.7), y: y(.7), r: 4, text: 'Equality', class: 'k-t-muted', prefer: ['nw', 'n', 'w'] }], segs = [[x(0), y(0), x(1), y(1), 2]];
      L.forEach(function (l, i) {
        if (tax) V.line(svg, base[i].pts, { x: x, y: y, color: COL[i], width: 1.4, dash: '4 4' }).setAttribute('stroke-opacity', .6);
        V.line(svg, l.pts, { x: x, y: y, color: COL[i], width: 2.5, halo: !one });
        if (l.n <= 12) l.pts.slice(1, -1).forEach(function (p) { V.marker(svg, 'dot', x(p[0]), y(p[1]), { r: 3.4, color: COL[i] }); });
        segs = segs.concat(V.segs(l.pts, x, y, 3));
        if (!one) labels.push({ key: i, x: x(.8), y: y(l.at(.8)), r: 5, text: S[i].name, color: COL[i], prefer: ['se', 'e', 's', 'nw'] });
      });
      var X = x(at), hot = V.el('g', { 'data-drag': 'p', tabindex: 0, role: 'slider', 'aria-label': 'Poorest share of ' + who + ', arrow keys change it', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(at * 100), 'aria-valuetext': pc(at), style: '--c: ' + V.css('ink') }, svg), ln = 'M' + X + ',' + fr.y0 + 'V' + fr.y1;
      V.el('path', { class: 'k-econ-glow', d: ln }, hot); V.el('line', { x1: X, x2: X, y1: fr.y0, y2: fr.y1, class: 'k-cursor__line' }, hot); V.el('path', { class: 'k-econ-hit', d: ln }, hot);
      L.forEach(function (l, i) {
        var Y = y(l.at(at));
        V.el('line', { class: 'k-econ-guide', x1: fr.x0, y1: Y, x2: X, y2: Y }, svg);
        V.marker(svg, 'dot', X, Y, { r: 5.5, color: COL[i], halo: true }).setAttribute('pointer-events', 'none');
        labels.push({ key: 'v' + i, x: X, y: Y, r: 11, text: E.pct(l.at(at)), class: 'k-t-strong', prefer: i ? ['se', 'e'] : one ? ['se', 'e', 's'] : ['nw', 'w', 'n'] });
      });
      svg.setAttribute('role', 'group');
      V.labels(svg, labels, { box: { x0: fr.x0 + 3, x1: fr.x1 - 2, y0: fr.y1, y1: fr.y0 - 3 }, segs: segs });
      E.chip(svg, X, fr.y0 + 13, pc(at), { color: 'ink' });
      if (one && L[0].gini > .16) V.text(svg, x(.62), y((.62 + L[0].at(.62)) / 2) + 4, 'A', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' }), V.text(svg, x(.88), y(L[0].at(.88) * .35) + 4, 'B', { 'text-anchor': 'middle', class: 'k-t-strong k-t-halo' });

      function row(name, fn, o) { return Object.assign({ cells: [name].concat(L.map(fn)) }, o); }
      function ratio(l) { var a = l.shares[0], b = l.shares[l.n - 1]; return a > 1e-9 ? E.num(b / a, 1) + '×' : '—'; }
      var group = L.every(function (l) { return l.n === L[0].n; }) ? L[0].n : 0;
      tab.fill([row('Poorest ' + pc(at) + ' hold', function (l) { return E.pct(l.at(at)); }), row('Richest ' + pc(1 - at) + ' hold', function (l) { return E.pct(1 - l.at(at)); }),
        group && group <= 10 ? row(group === 5 && S[0].shares ? 'Top fifth ÷ bottom fifth' : 'Richest ÷ poorest', ratio) : null,
        row('Gini before tax', function (l, i) { return E.fix(base[i].gini, 3); }), row(one ? 'Gini now = A ÷ (A + B)' : 'Gini now', function (l) { return E.fix(l.gini, 3); }, { sum: true })].filter(Boolean));
      svg.setAttribute('aria-label', 'Lorenz curve: ' + L.map(function (l, i) { return (S[i].name || '') + ' Gini ' + E.fix(l.gini, 3); }).join(', '));
    }
  });
});
