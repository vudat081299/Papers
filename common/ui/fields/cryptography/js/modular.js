/* fields/cryptography/js/modular.js — Modular arithmetic: mặt đồng hồ n số và đường đi của phép cộng, nhân, luỹ thừa theo mod n; bên phải là dãy giá trị theo k. figure.k-viz.k-crypto-modular.
   JSON: { "n": 17 | [12, 13, 17], "a": 3, "k": 5, "op"?: "add" | "multiply" | "power", "ops"?: ["add", "multiply", "power"] }
   n từ 2 tới 101. add: a + k; multiply: k · a (cộng a k lần); power: a^k. Nhiều n thì có nhóm nút chọn. */
Kit.define('crypto-modular', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, OPS = { add: 'a + k', multiply: 'k · a', power: 'aᵏ' };

  return Kit.dataFigure.module('k-crypto-modular', function (f) {
    var d = f.data, ns = [].concat(d.n), ops = [].concat(d.ops || Object.keys(OPS));
    f.need(ns.length && ns.every(function (n) { return Number.isInteger(n) && n >= 2 && n <= 101; }), '"n" cần số nguyên từ 2 tới 101, hoặc một danh sách như thế.');
    f.need(ops.length && ops.every(function (o) { return OPS[o]; }), '"ops" chỉ gồm add, multiply, power.');
    f.need(d.op == null || OPS[d.op], '"op" là add, multiply hoặc power.');
    [['a', d.a], ['k', d.k]].forEach(function (p) { f.need(p[1] == null || Number.isInteger(p[1]) && p[1] >= 0, '"' + p[0] + '" cần số nguyên không âm.'); });
    function wrapTo(v, m) { return (v % m + m) % m; }
    var n = ns[0], op = d.op && ops.indexOf(d.op) >= 0 ? d.op : ops[ops.length - 1], a = wrapTo(d.a == null ? 3 : d.a, n), k = d.k == null ? 4 : d.k;
    function val(i) { return op === 'add' ? (a + i) % n : op === 'multiply' ? a * i % n : Number(X.pow(BigInt(a), BigInt(i), BigInt(n))); }

    var ctl = V.ui.controls([V.ui.range({ label: 'a', min: 0, max: n - 1, step: 1, value: a }), V.ui.range({ label: 'k', min: 0, max: n, step: 1, value: Math.min(k, n) })]), inp = Kit.$$('input', ctl), bind = [];
    ctl.classList.add('k-controls--2');
    var ro = V.ui.readouts([['r', 'Result'], ['s', 'Pattern'], ['i', 'a⁻¹ mod n']]), dd = {};
    Kit.$$('dd', ro).forEach(function (x) { dd[x.dataset.k] = x; });
    var pic = [h('div'), h('div')], wrap = h('div', { class: 'k-crypto-modular__in' }, pic);
    f.stage.append(wrap);
    var head = [];
    if (ns.length > 1) head.push(f.choice({ label: 'Modulus', options: ns.map(function (x) { return [x, 'mod ' + x]; }), value: n, onChange: function (v) { n = v; inp[0].max = n - 1; inp[1].max = n; a = Math.min(a, n - 1); k = Math.min(k, n); bind[0].set(a); bind[1].set(k); paint(); } }));
    var opc = ops.length > 1 ? f.choice({ label: 'Operation', options: ops.map(function (o) { return [o, OPS[o]]; }), value: op, onChange: function (v) { op = v; paint(); } }) : null;
    if (opc) head.push(opc);
    V.ui(f.fig, { head: head, ui: [ctl, ro] });

    function clock(w) {
      var s = Math.min(w, 380), c = s / 2, R = c - 30, svg = V.svg(pic[0], { w: s, h: s, label: 'Numbers 0 to ' + (n - 1) + ' on a circle; path of ' + OPS[op] + ' mod ' + n + ', ending at ' + val(k) });
      svg.style.width = s + 'px'; svg.style.margin = '0 auto';
      function at(v, r) { var t = v / n * 2 * Math.PI - Math.PI / 2; return [c + r * Math.cos(t), c + r * Math.sin(t)]; }
      V.el('circle', { cx: c, cy: c, r: R, style: { fill: 'var(--viz-card)', stroke: 'var(--viz-edge)' }, 'stroke-width': 1.5 }, svg);
      var seen = {}, start = op === 'add' ? a : val(0), end = val(k), every = Math.ceil(n / 34), rr = n > 60 ? 3 : n > 34 ? 4 : n > 20 ? 5 : 6;
      V.range(k + 1).forEach(function (i) { seen[val(i)] = 1; });
      for (var i = 1; i <= k; i++) {
        var p = at(val(i - 1), R), q = at(val(i), R), last = i === k, old = Kit.clamp(1 - (k - i) / 9, .22, .9);
        if (p[0] === q[0] && p[1] === q[1]) continue;
        var bend = .30, mx = (p[0] + q[0]) / 2 + (c - (p[0] + q[0]) / 2) * bend, my = (p[1] + q[1]) / 2 + (c - (p[1] + q[1]) / 2) * bend, an = Math.atan2(q[1] - my, q[0] - mx), g = rr + 2;
        q = [q[0] - g * Math.cos(an), q[1] - g * Math.sin(an)];
        V.el('path', { d: 'M' + p + 'Q' + mx + ',' + my + ' ' + q[0] + ',' + q[1], fill: 'none', style: { stroke: last ? 'var(--c2)' : 'var(--viz-4)' }, 'stroke-width': last ? 2.5 : 1.5, 'stroke-opacity': last ? 1 : old, 'stroke-linecap': 'round' }, svg);
        if (last && moved) { var arc = svg.lastChild; arc.setAttribute('pathLength', 1); arc.classList.add('k-crypto-draw'); }
        if (last) V.el('path', { d: 'M' + q + 'L' + [q[0] - 9 * Math.cos(an - .45), q[1] - 9 * Math.sin(an - .45)] + 'L' + [q[0] - 9 * Math.cos(an + .45), q[1] - 9 * Math.sin(an + .45)] + 'Z', style: { fill: 'var(--c2)' } }, svg);
      }
      V.range(n).forEach(function (v) {
        var p = at(v, R), t = at(v, R + 15 + (v > 9 ? 5 * Math.abs(Math.cos(v / n * 2 * Math.PI - Math.PI / 2)) : 0)), hot = v === end;
        if (hot) V.halo(svg, p[0], p[1], { r: rr, color: 'c2' });
        V.marker(svg, seen[v] ? 'dot' : 'ring', p[0], p[1], { r: hot ? rr + .5 : seen[v] ? rr : rr - 1.5, color: hot ? 'c2' : seen[v] ? 'c1' : 'viz-mute' });
        if (hot || v % every === 0 && (n - v >= every || !v) && !(every > 1 && Math.min(Math.abs(v - end), n - Math.abs(v - end)) < every)) V.text(svg, t[0], t[1] + 4, String(v), { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed' + (hot ? ' k-t-c' : ''), style: (hot ? '--c: var(--c2); font-weight: 700; ' : '') + 'font-size: 12px' });
      });
      if (k && start !== end) { var st = at(start, R - 17 - 10 * Math.abs(Math.sin(start / n * 2 * Math.PI))); V.text(svg, st[0], st[1] + 4, 'start', { 'text-anchor': 'middle', class: 'k-t-muted k-t-fixed k-t-halo' }); }
      V.text(svg, c, c + 5, String(end), { 'text-anchor': 'middle', class: 'k-t-strong k-t-fixed k-t-halo', style: 'font-size: 26px; stroke: var(--viz-card)' });
      V.text(svg, c, c + 24, 'mod ' + n, { 'text-anchor': 'middle', class: 'k-t-muted k-t-fixed k-t-halo', style: 'font-size: 12px; stroke: var(--viz-card)' });
    }
    function graph(w, ht) {
      var svg = V.svg(pic[1], { w: w, h: ht, label: 'Value of ' + OPS[op] + ' mod ' + n + ' for each k from 0 to ' + n }), fr = V.frame(svg, { m: { t: 24, r: 12, b: 38, l: 36 } }), x = V.linear([0, n], [fr.x0 + 6, fr.x1 - 4]), y = V.linear([0, n], [fr.y0 - 4, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, xLabel: 'k', yLabel: null, fmtX: String, fmtY: String, xTicks: n < 8 ? V.range(n + 1) : undefined, yTicks: n < 8 ? V.range(n + 1) : undefined });
      V.text(svg, fr.x0, 13, OPS[op] + ' mod ' + n, { class: 'k-t-strong' });
      var pts = V.range(n + 1).map(function (i) { return [i, val(i)]; }), g = V.el('g', null, svg), r = Kit.clamp(150 / n, 2.4, 5);
      V.el('path', { d: 'M' + pts.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join('L'), fill: 'none', style: { stroke: 'var(--viz-2)' }, 'stroke-width': 1.25 }, g);
      V.el('path', { d: 'M' + x(k) + ',' + fr.y0 + 'V' + y(val(k)) + 'H' + fr.x0, fill: 'none', 'stroke-dasharray': '3 3', style: { stroke: 'var(--c2)' }, 'stroke-width': 1.25 }, g);
      V.halo(g, x(k), y(val(k)), { r: r + 1, color: 'c2' });
      pts.forEach(function (p) { V.marker(g, 'dot', x(p[0]), y(p[1]), { r: p[0] === k ? r + 1 : r, color: p[0] === k ? 'c2' : p[0] < k ? 'c1' : 'viz-3' }); });
    }
    var W = 0, moved = false;
    function paint() {
      if (!W || bind.length < 2) return;
      pic.forEach(function (p) { p.replaceChildren(); });
      var two = W >= 620, cw = two ? Math.round((W - 20) * .47) : W; wrap.style.gridTemplateColumns = two ? cw + 'px minmax(0, 1fr)' : 'minmax(0, 1fr)';
      clock(cw); graph(two ? W - 20 - cw : W, two ? Math.min(cw, 380) : 230);
      var N = BigInt(n), A = BigInt(a), g = Number(X.gcd(A, N)), inv = X.inv(A, N), ord = op === 'power' ? X.order(A, N) : null, prime = X.isPrime(N);
      dd.r.replaceChildren(C.rich((op === 'add' ? a + ' + ' + k : op === 'multiply' ? k + ' · ' + a : a + '^' + k) + ' mod ' + n + ' = ' + val(k)));
      dd.s.textContent = op === 'add' ? 'one step per k' : op === 'multiply' ? (a ? 'repeats after ' + n / g + (g === 1 ? ', visits every number' : '') : 'stays at 0') : ord == null ? 'never back to 1' : 'repeats after ' + ord + (prime && Number(ord) === n - 1 ? ', a generator' : '');
      dd.i.textContent = inv == null ? 'none, gcd = ' + g : String(inv);
    }
    f.draw(function (w) { W = w; paint(); });
    bind[0] = V.bind(inp[0], function (v) { a = v; paint(); }); bind[1] = V.bind(inp[1], function (v) { k = v; moved = true; paint(); moved = false; });
    paint();
    V.hold(ro, { r: '100^101 mod 101 = 100', s: 'repeats after 100, visits every number', i: 'none, gcd = 50' });
  });
});
