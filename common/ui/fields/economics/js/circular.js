/* fields/economics/js/circular.js — Circular flow: 2 tới 5 khu vực, dòng tiền và dòng hàng hoá, lao động giữa chúng; kiểm tiền vào bằng tiền ra. figure.k-viz.k-econ-circular.
   JSON: { "sectors": ["Households", "Firms", …] hoặc [{"name", "at": "left" | "right" | "top" | "bottom" | "center"}], "flows": [{"from", "to", "label", "value"?, "kind"?: "money" | "real"}], "currency"?, "unit"? }
   Bỏ "at" thì xếp lần lượt: trái, phải, trên, dưới, giữa. Cách tính: js/calc.js (circular). */
Kit.define('econ-circular', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ, SPOT = ['left', 'right', 'top', 'bottom', 'center'];
  return Kit.dataFigure.module('k-econ-circular', function (f) {
    var d = f.data, list = Array.isArray(d.sectors) ? d.sectors : [], N = list.map(function (s, i) { return typeof s === 'string' ? { name: s, at: SPOT[i] } : { name: s.name, at: s.at || SPOT[i] }; }), L = Array.isArray(d.flows) ? d.flows : [], names = N.map(function (s) { return s.name; });
    f.need(N.length > 1 && N.length < 6, '"sectors" cần 2 tới 5 khu vực.');
    f.need(names.every(function (s, i) { return s && names.indexOf(s) === i; }), 'Mỗi khu vực cần một tên riêng.');
    f.need(N.every(function (s, i) { return SPOT.indexOf(s.at) >= 0 && N.findIndex(function (q) { return q.at === s.at; }) === i; }), 'Mỗi khu vực một chỗ khác nhau: left, right, top, bottom, center.');
    f.need(L.length > 0, '"flows" cần ít nhất một dòng.');
    L.forEach(function (q, i) { f.need(q.label, 'Dòng thứ ' + (i + 1) + ' trong "flows" thiếu "label".'); f.need(q.value == null || E.isNum(q.value) && q.value >= 0, 'Dòng "' + q.label + '": "value" phải là số không âm; tiền chảy ngược thì đổi "from" và "to".'); f.need(names.indexOf(q.from) >= 0 && names.indexOf(q.to) >= 0 && q.from !== q.to, 'Dòng "' + q.label + '": "from" và "to" phải là hai khu vực khác nhau trong "sectors".'); });
    var money = L.filter(function (q) { return q.kind !== 'real'; }), real = L.filter(function (q) { return q.kind === 'real'; }), valued = money.some(function (q) { return typeof q.value === 'number'; });
    var sum = E.calc.circular(names, money), show = 'all', pick = null;   // pick: {flow: i} | {node: tên}
    function amt(v) { return E.money(v, d.currency); }

    var box = E.split(f.stage), tab = E.table(['Flow', valued ? d.unit || '' : ''], 'Flows between sectors');
    box.side.appendChild(tab);
    var info = Kit.h('div', { class: 'k-viz__info', role: 'status' });
    V.ui(f.fig, { head: real.length && money.length ? f.choice({ label: 'Show', value: 'all', options: [['all', 'Both'], ['money', 'Money'], ['real', 'Goods and work']], onChange: function (v) { show = v; if (pick && pick.flow != null && !seen(L[pick.flow])) pick = null; board.paint(); } }) : [], ui: [info] });
    function seen(q) { return show === 'all' || (q.kind === 'real') === (show === 'real'); }
    function on(q, i) { return seen(q) && (!pick || pick.flow === i || pick.node === q.from || pick.node === q.to); }
    function toggle(p) { pick = pick && pick.flow === p.flow && pick.node === p.node ? null : p; board.paint(); }

    var flat = N.every(function (s) { return s.at !== 'top' && s.at !== 'bottom'; });
    function has(p) { return N.some(function (s) { return s.at === p; }); }
    var lean0 = has('top') === has('bottom') ? 0 : has('top') ? 1 : -1;   // chỉ có trên hoặc chỉ có dưới: hàng ngang lệch về phía trống
    var board = E.board(f, box.pic, { h: function (w) { return flat ? 236 : lean0 ? 300 : w < 420 ? 350 : 390; }, label: 'Circular flow', paint: paint });
    function text() {
      if (!pick) return Kit.t('Choose a sector to see what flows in and out.');
      if (pick.flow != null) { var q = L[pick.flow]; return q.from + ' → ' + q.to + ': ' + q.label + (typeof q.value === 'number' ? ', ' + amt(q.value) : ''); }
      var s = sum[pick.node];
      return !valued ? pick.node + ': ' + money.filter(function (q) { return q.to === pick.node; }).length + ' money flows in, ' + money.filter(function (q) { return q.from === pick.node; }).length + ' out'
        : pick.node + ': ' + amt(s.in) + ' in, ' + amt(s.out) + ' out' + (Math.abs(s.net) < 1e-6 ? ', balanced' : ', ' + amt(Math.abs(s.net)) + (s.net > 0 ? ' more in than out' : ' more out than in'));
    }

    function paint(svg, w, h) {
      var nw = w < 330 && has('center') ? 66 : w < 420 ? 86 : 104, nh = 46, mx = nw / 2 + (nw < 70 ? 1 : 4), my = nh / 2 + 8, mid0 = lean0 ? h * (.5 + .17 * lean0) : h / 2, C = { left: [mx, mid0], right: [w - mx, mid0], top: [w / 2, my], bottom: [w / 2, h - my], center: [w / 2, mid0] }, at = {};
      N.forEach(function (s) { at[s.name] = C[s.at]; });
      svg.setAttribute('role', 'group');
      var groups = {};
      L.forEach(function (q, i) { var k = [q.from, q.to].sort().join('|'); (groups[k] = groups[k] || []).push(i); });
      var chips = [];
      Object.keys(groups).forEach(function (k) {
        var ids = groups[k], a0 = at[k.split('|')[0]], b0 = at[k.split('|')[1]], mid = [(a0[0] + b0[0]) / 2, (a0[1] + b0[1]) / 2], len = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
        var nx = -(b0[1] - a0[1]) / len, ny = (b0[0] - a0[0]) / len, out = [mid[0] - w / 2, mid[1] - mid0], lean = out[0] * nx + out[1] * ny, side = Math.abs(lean) > 12 ? Math.sign(lean) : 0, over = !side && Math.hypot(out[0], out[1]) < 12 && N.some(function (s) { return s.at === 'center'; });
        /* Dòng tiền ở vòng ngoài, dòng hàng ở vòng trong */
        ids.sort(function (p, q) { return (L[q].kind === 'real') - (L[p].kind === 'real'); });
        ids.forEach(function (i, j) {
          var q = L[i], a = at[q.from], b = at[q.to], gap = side ? 62 : over ? nh + 74 : Math.min(70, (h - 120) / Math.max(1, ids.length)), off = (over ? (j % 2 ? 1 : -1) * (.5 + .3 * (j >> 1)) : j - (ids.length - 1) / 2) * gap   /* đi vòng qua ô ở giữa */ + (side ? 34 : 0), s = side || 1, e = off * .34;
          var A = [a[0] + nx * s * e, a[1] + ny * s * e], B = [b[0] + nx * s * e, b[1] + ny * s * e], Q = [mid[0] + nx * s * off * 1.7, mid[1] + ny * s * off * 1.7], pts = [];
          for (var t = 0; t <= 80; t++) { var u = t / 80; pts.push([(1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * Q[0] + u * u * B[0], (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * Q[1] + u * u * B[1]]); }
          function inside(p, c) { return Math.abs(p[0] - c[0]) < nw / 2 + 5 && Math.abs(p[1] - c[1]) < nh / 2 + 5; }
          pts = pts.filter(function (p) { return !inside(p, a) && !inside(p, b); });
          if (pts.length < 6) return;
          var n = pts.length, tail = n - 2; while (tail > 1 && Math.hypot(pts[n - 1][0] - pts[tail][0], pts[n - 1][1] - pts[tail][1]) < 14) tail--;
          var col = q.kind === 'real' ? 'c2' : 'c1', lit = on(q, i), path = 'M' + pts.slice(0, tail + 1).map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join('L');
          var g = V.el('g', { class: 'k-econ-circular__flow' + (lit ? '' : ' is-off'), 'data-key': 'f' + i }, svg), strong = pick && lit;
          var P = V.el('path', { d: path, fill: 'none', stroke: V.css(col), 'stroke-width': strong ? 3 : 2.1, 'stroke-linecap': 'round', class: q.kind === 'real' ? 'k-dash-flow' : null, 'stroke-dasharray': q.kind === 'real' ? '6 5' : null }, g);
          V.vector(g, pts[tail][0], pts[tail][1], pts[n - 1][0], pts[n - 1][1], { color: col, width: strong ? 3 : 2.1, head: 10, dash: null });
          V.el('path', { class: 'k-econ-hit', d: path }, g);
          f.hot(g, { label: q.from + ' to ' + q.to + ': ' + q.label + (typeof q.value === 'number' ? ' ' + amt(q.value) : ''), pressed: !!pick && pick.flow === i, on: function () { toggle({ flow: i }); } });
          if (!seen(q)) { g.setAttribute('tabindex', '-1'); g.setAttribute('aria-hidden', 'true'); }
          var run = Math.hypot(pts[n - 1][0] - pts[0][0], pts[n - 1][1] - pts[0][1]), m = pts[Math.round(n * (!over ? (w < 330 && Math.abs(b0[0] - a0[0]) < 1 && has('center') ? (Math.abs(a[1] - mid0) > 1 ? .22 : .78) : .5) : A[0] + A[1] < B[0] + B[1] ? .27 : .73))];
          if (run < 62) m = Math.abs(b0[0] - a0[0]) > Math.abs(b0[1] - a0[1]) ? [m[0], m[1] - 17] : [m[0] + 24, m[1]];   // đoạn quá ngắn: số đứng cạnh, không che mũi tên
          chips.push([m, typeof q.value === 'number' ? E.num(q.value) : String(i + 1), col, lit]);
        });
      });
      chips.forEach(function (c) { var g = V.chip(svg, c[0][0], c[0][1], c[1], { color: c[2] }); g.setAttribute('pointer-events', 'none'); if (!c[3]) g.setAttribute('opacity', '.3'); });
      N.forEach(function (s) {
        var c = at[s.name], g = V.el('g', { 'data-key': 'n' + s.name }, svg), sel = pick && pick.node === s.name;
        V.card(g, c[0] - nw / 2, c[1] - nh / 2, nw, nh, { r: 9, fill: sel ? V.tint('c3', 16) : null, stroke: sel ? 'c3' : 'viz-3', width: sel ? 2 : 1.4 });
        var words = s.name.split(' '), rows = s.name.length > (nw < 100 ? 11 : 14) && words.length > 1 ? [words.slice(0, Math.ceil(words.length / 2)).join(' '), words.slice(Math.ceil(words.length / 2)).join(' ')] : [s.name], lh = nw < 70 ? 13 : 15;
        if (nw < 70) rows = words.reduce(function (a, t) { var l = a.length - 1; if (l >= 0 && (a[l] + ' ' + t).length < 12) a[l] += ' ' + t; else a.push(t); return a; }, []);   // ô hẹp: tối đa 11 chữ mỗi dòng
        rows.forEach(function (t, i) { V.text(g, c[0], c[1] + 4 + (i - (rows.length - 1) / 2) * lh, t, { 'text-anchor': 'middle', class: 'k-t-strong', style: nw < 70 ? 'font-size: 11px' : null }); });
        f.hot(g, { label: s.name, pressed: !!sel, on: function () { toggle({ node: s.name }); }, x: c[0], y: c[1], w: nw, h: nh });
      });
      tab.fill(L.map(function (q, i) { return { cells: [q.label, typeof q.value === 'number' ? amt(q.value) : String(i + 1)], color: q.kind === 'real' ? 'c2' : 'c1', kind: q.kind === 'real' ? 'dash' : 'line', on: !!pick && pick.flow === i, dim: !on(q, i), pick: function () { if (!seen(q)) return; toggle({ flow: i }); }, label: q.label + ', ' + q.from + ' to ' + q.to }; }));
      info.replaceChildren(Kit.h('p', { class: 'k-viz__fact is-on' }, text()));
    }
    V.hold(info, function (snap) { var p = pick; names.forEach(function (n) { pick = { node: n }; info.firstChild.textContent = text(); snap(); }); L.forEach(function (q, i) { pick = { flow: i }; info.firstChild.textContent = text(); snap(); }); pick = p; info.firstChild.textContent = text(); });
  });
});
