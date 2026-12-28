/* fields/cryptography/js/shamir.js — Shamir secret sharing: đa thức bậc k − 1 đi qua bí mật ở x = 0, mỗi người giữ một điểm; đủ k điểm thì dựng lại được. figure.k-viz.k-crypto-shamir.
   JSON: { "secret": 42, "k": 3, "n": 5, "p": 97, "coefficients"?: [7, 3], "use"?: [1, 3, 5], "names"?: ["Ann", …], "view"?: "picture" | "field" }
   coefficients: a₁ … a₍k₋₁₎; bỏ trống thì chọn ngẫu nhiên, có nút New polynomial. use: mảnh đang góp (từ 1). p: số nguyên tố lớn hơn secret và n, tối đa 997. */
Kit.define('crypto-shamir', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X;

  return Kit.dataFigure.module('k-crypto-shamir', function (f) {
    var d = f.data, p = C.int(f, d.p, 'p'), sec = C.int(f, d.secret, 'secret'), k = d.k, n = d.n, view = d.view === 'field' ? 'field' : 'picture';
    f.need(p <= 997n && X.isPrime(p), '"p" cần số nguyên tố, tối đa 997.');
    f.need(sec < p, '"secret" phải nhỏ hơn p = ' + p + '.');
    f.need(Number.isInteger(n) && Number.isInteger(k) && k >= 2 && k <= n && n <= 8 && BigInt(n) < p, 'Cần 2 ≤ k ≤ n ≤ 8 và n nhỏ hơn p.');
    f.need(d.coefficients == null || Array.isArray(d.coefficients) && d.coefficients.length === k - 1, '"coefficients" cần đúng k − 1 = ' + (k - 1) + ' số.');
    f.need(d.use == null || Array.isArray(d.use) && d.use.every(function (u) { return Number.isInteger(u) && u >= 1 && u <= n; }), '"use" gồm các số từ 1 tới n = ' + n + '.');
    var co, names = V.range(n).map(function (i) { return d.names && d.names[i] ? String(d.names[i]) : 'Share ' + (i + 1); });
    function roll() { co = [sec].concat(V.range(k - 1).map(function () { return BigInt(crypto.getRandomValues(new Uint32Array(1))[0]) % p; })); }
    if (d.coefficients) co = [sec].concat(d.coefficients.map(function (c, i) { return X.mod(C.int(f, c, 'coefficients[' + i + ']'), p); })); else roll();
    var use = V.range(n).map(function (i) { return Array.isArray(d.use) ? d.use.indexOf(i + 1) >= 0 : i < k; }), y;
    function deal() { y = V.range(n).map(function (i) { return X.poly(co, BigInt(i + 1), p); }); }
    deal();
    function real(x) { return co.reduceRight(function (s, c) { return s * x + Number(c); }, 0); }
    /** Đa thức bậc k − 1 qua (0, s) và các mảnh cho trước, trên số thực. */
    function through(pts) { return function (x) { return pts.reduce(function (s, a) { return s + pts.reduce(function (m, b) { return b === a ? m : m * (x - b[0]) / (a[0] - b[0]); }, a[1]); }, 0); }; }

    var head = [f.choice({ label: 'View', options: [['picture', 'As a curve'], ['field', 'Mod ' + p]], value: view, onChange: function (v) { view = v; paint(); } })];
    if (!d.coefficients) head.unshift(h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { roll(); deal(); paint(); } }, 'New polynomial'));
    var info = f.info([
      { title: 'Not enough shares', text: 'Thiếu dù chỉ một mảnh thì mọi giá trị bí mật vẫn còn khả năng như nhau. Không loại được giá trị nào, nên không lộ gì cả.' },
      { title: 'Enough shares', text: 'Qua ' + k + ' điểm chỉ có một đa thức bậc không quá ' + (k - 1) + '. Nội suy Lagrange tính thẳng giá trị của nó ở x = 0.' }], '');
    var checks = names.map(function (nm, i) { return h('label', { class: 'k-choice' }, [h('input', { type: 'checkbox', checked: use[i], onchange: function (e) { use[i] = e.target.checked; paint(); } }), h('span', null, nm)]); });
    var set = h('div', { class: 'k-crypto-shamir__use' }, h('fieldset', { class: 'k-choices k-choices--row' }, [h('legend', null, 'Shares brought together, ' + k + ' needed')].concat(checks)));
    var pic = h('div'), tab = h('div', { class: 'k-crypto-shamir__tab' }), note = h('p', { class: 'k-crypto-shamir__sum', role: 'status' });
    f.stage.append(h('div', { class: 'k-crypto-shamir__in' }, [pic, h('div', null, [tab, note])]));
    V.ui(f.fig, { head: head, ui: [set, info] });

    var W = 0;
    function paint() {
      if (!W) return;
      var on = V.range(n).filter(function (i) { return use[i]; }), ok = on.length >= k;
      plot(on, ok);
      var L = ok ? X.lagrange(on.map(function (i) { return [BigInt(i + 1), y[i]]; }), p) : null;
      tab.replaceChildren(h('table', { class: 'k-table k-table--compact' }, [h('thead', null, h('tr', null, ['x', 'Share y', 'Weight λ', 'y · λ mod ' + p].map(function (t) { return h('th', { class: 'num' }, t); }))),
        h('tbody', null, V.range(n).map(function (i) { var t = L && L.terms[on.indexOf(i)]; return h('tr', { class: use[i] ? 'is-hl' : null }, [String(i + 1), String(y[i]), t ? String(t.l) : '·', t ? String(X.mod(t.y * t.l, p)) : '·'].map(function (c) { return h('td', { class: 'num' }, c); })); }))]));
      note.replaceChildren(h('span', null, ok ? 'Sum mod ' + p : 'Possible secrets'), h('b', null, ok ? String(L.secret) : p + ' of ' + p));
      note.classList.toggle('is-ok', ok);
      info.show(ok ? 1 : 0);
    }
    function plot(on, ok) {
      pic.replaceChildren();
      var w = V.innerW(pic, 240, 620), H = Math.round(Kit.clamp(w * .72, 260, 350)), P = Number(p), svg = V.svg(pic, { w: w, h: H, label: ok ? 'The curve through ' + on.length + ' shares meets the secret ' + sec + ' at x = 0' : 'Several curves fit the ' + on.length + ' shares, each with another secret' });
      var fr = V.frame(svg, { m: { t: 22, r: 12, b: 36, l: 44 } }), field = view === 'field', xm = field ? P - 1 + P * .03 : n + .5, ys = V.range(n + 1).map(real), top = field ? P : Math.max.apply(null, ys) * 1.08, lab = [];
      var x = V.linear([field ? -P * .03 : -.35, xm], [fr.x0, fr.x1]), Y = V.linear([0, top], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: Y, frame: fr, xLabel: 'x', yLabel: null, xTicks: field ? undefined : V.range(n + 1) });
      V.text(svg, fr.x0 - 34, 12, field ? 'f(x) mod ' + p : 'f(x), before taking mod ' + p, { class: 'k-t-strong' });
      var g = V.clip(svg, { x: fr.x0, y: fr.y1 - 8, width: fr.x1 - fr.x0, height: fr.y0 - fr.y1 + 8 });
      function yv(i) { return field ? Number(y[i]) : real(i + 1); }
      V.el('path', { d: 'M' + x(0) + ',' + fr.y0 + 'V' + fr.y1, 'stroke-dasharray': '3 3', style: { stroke: 'var(--viz-axis)' }, 'stroke-width': 1.25 }, g);
      if (field) {
        V.range(P).forEach(function (i) { if (i) V.marker(g, 'dot', x(i), Y(Number(X.poly(co, BigInt(i), p))), { r: Kit.clamp(260 / P, 1.6, 4), color: ok ? 'viz-3' : 'viz-mute' }); });
        if (!ok) V.el('rect', { x: x(0) - 4, y: Y(P - 1), width: 8, height: Y(0) - Y(P - 1), rx: 4, style: { fill: 'var(--c2)', opacity: .28 } }, g);
      } else if (ok) V.line(g, V.fn(real, [-.35, xm], 90), { x: x, y: Y, color: 'c1', width: 2.5, area: true });
      else {      // các đa thức khác cũng qua những mảnh đang có, mỗi cái một bí mật
        var held = on.map(function (i) { return [i + 1, real(i + 1)]; }), free = V.range(n).filter(function (i) { return !use[i]; }).reverse().slice(0, k - 1 - on.length);      // còn thiếu điểm thì tự đặt, lệch hẳn mảnh thật: hình không được lộ mảnh chưa góp
        [[.12, 1.6], [.3, 1.35], [.48, .6], [.66, .5], [.84, .3]].forEach(function (q) { var s = Math.round(q[0] * Math.min(top, P - 1)), fn = through([[0, s]].concat(held, free.map(function (i) { return [i + 1, real(i + 1) * q[1]]; }))); V.line(g, V.fn(fn, [-.35, xm], 90), { x: x, y: Y, color: 'viz-3', width: 1.5, dash: '5 4' }); V.marker(g, 'ring', x(0), Y(s), { r: 4, color: 'c2' }); });
      }
      if (ok) { var s0 = Y(Number(sec)); V.halo(svg, x(0), s0, { r: 7, color: 'c2' }); V.marker(svg, 'dot', x(0), s0, { r: 7, color: 'c2' }); lab.push({ key: 's', x: x(0), y: s0, r: 11, text: 'secret ' + sec, color: 'c2', prefer: field ? ['ne', 'e', 'se'] : ['se', 'ne', 'n'] }); }
      else V.text(svg, x(0) + 10, fr.y1 + 10, '?', { class: 'k-t-c', style: '--c: var(--c2); font-size: 18px; font-weight: 700' });
      V.range(n).forEach(function (i) { var cx = x(i + 1), cy = Y(yv(i)); if (field && P > 40 && !use[i]) { V.marker(svg, 'ring', cx, cy, { r: 4, color: 'viz-axis' }); return; } if (use[i]) V.halo(svg, cx, cy, { r: 6, color: 'c1' }); V.marker(svg, use[i] ? 'dot' : 'ring', cx, cy, { r: use[i] ? 6 : 5, color: use[i] ? 'c1' : 'viz-axis' }); if (!field) lab.push({ key: 'k' + i, x: cx, y: cy, r: 9, text: (yv(i) >= 1e5 ? V.compact(yv(i)) : String(yv(i))) + (yv(i) >= P ? ' → ' + y[i] : ''), prefer: ['n', 'nw', 'ne', 's'] }); });
      V.labels(svg, lab, { box: fr });
    }
    f.draw(function (w) { W = w; paint(); });
  });
});
