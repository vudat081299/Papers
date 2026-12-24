/* fields/cryptography/js/curve.js — Elliptic curve: cộng điểm trên y² = x³ + ax + b, trên số thực và trên trường hữu hạn 𝔽p, và dãy bội P, 2P, 3P… figure.k-viz.k-crypto-curve.
   JSON: { "a": -2, "b": 2, "p": 97, "P": [x, y], "Q": [x, y], "k"?: 5, "real"?: { "P": x hoặc [x, −1], "Q": … }, "view"?: "real" | "field" | "multiples", "views"?: [...] }
   P, Q: điểm trên 𝔽p. real: hoành độ trên số thực, kèm −1 để lấy nửa dưới. p: số nguyên tố từ 5 tới 199. Kéo điểm, hoặc dùng phím mũi tên. */
Kit.define('crypto-curve', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, NAME = { real: 'Real', field: 'Mod p', multiples: 'Multiples' }, LONG = { real: 'Over the real numbers', field: 'Over the finite field', multiples: 'Multiples of P' };
  var SAY = {
    real: 'Kẻ đường thẳng qua P và Q, nó cắt đường cong ở điểm thứ ba; lật điểm ấy qua trục ngang là P + Q. P trùng Q thì dùng tiếp tuyến.',
    field: 'Vẫn công thức ấy, tính mod p. Đường thẳng ra khỏi mép này thì vào lại ở mép kia, và đường cong chỉ còn là các chấm rời, đối xứng qua giữa.',
    multiples: 'Cộng P với chính nó k lần. Điểm nhảy khắp nơi: biết k thì tính kP nhanh, biết kP mà tìm k thì chưa có cách nhanh. Đó là nền của ECDH và ECDSA.'
  };

  return Kit.dataFigure.module('k-crypto-curve', function (f) {
    var d = f.data, a = d.a, b = d.b, views = [].concat(d.views || (d.p ? ['real', 'field', 'multiples'] : ['real']));
    f.need(Number.isInteger(a) && Number.isInteger(b), '"a" và "b" cần số nguyên.');
    f.need(Math.abs(a) <= 200 && Math.abs(b) <= 200, '"a" và "b" từ −200 tới 200: hình này dành cho số nhỏ.');
    var EQ = 'y² = x³' + (a ? (a < 0 ? ' − ' : ' + ') + (Math.abs(a) === 1 ? '' : Math.abs(a)) + 'x' : '') + (b ? (b < 0 ? ' − ' : ' + ') + Math.abs(b) : '');
    f.need(views.length && views.every(function (v) { return NAME[v]; }), '"views" chỉ gồm real, field, multiples.');
    var F = views.some(function (v) { return v !== 'real'; }) ? { p: C.int(f, d.p, 'p') } : null, pts, P, Q, view = views.indexOf(d.view) >= 0 ? d.view : views[0], dbl = !!d.double;
    if (F) {
      f.need(F.p >= 5n && F.p <= 199n && X.isPrime(F.p), '"p" cần số nguyên tố từ 5 tới 199.');
      F.a = X.mod(BigInt(a), F.p); F.b = X.mod(BigInt(b), F.p);
      f.need(X.mod(4n * F.a * F.a * F.a + 27n * F.b * F.b, F.p) !== 0n, 'Đường cong suy biến mod ' + F.p + ' (4a³ + 27b² = 0): đổi a, b hoặc p.');
      pts = X.ecPoints(F);
      var get = function (v, name, i) {
        if (v == null) return pts[i];
        f.need(Array.isArray(v) && v.length === 2, '"' + name + '" cần dạng [x, y].');
        var q = [X.mod(C.int(f, v[0], name), F.p), X.mod(C.int(f, v[1], name), F.p)];
        f.need(X.ecOn(q, F), name + ' = (' + v + ') không nằm trên đường cong mod ' + F.p + '. Vài điểm có thật: ' + pts.slice(0, 4).map(function (z) { return '(' + z + ')'; }).join(', ') + '.');
        return q;
      };
      f.need(pts.length >= 2, 'Đường cong này có quá ít điểm mod ' + F.p + '; đổi a, b hoặc p.');
      P = get(d.P, 'P', 0); Q = get(d.Q, 'Q', Math.floor(pts.length / 2));
    }
    /* Số thực */
    function rhs(x) { return x * x * x + a * x + b; }
    var RP, RQ, roots = [], XM = 4, YM = 3;
    if (views.indexOf('real') >= 0) {
      f.need(4 * a * a * a + 27 * b * b !== 0, 'Đường cong suy biến (4a³ + 27b² = 0): đổi a hoặc b.');
      var step = .01, R0 = 2 + Math.abs(a) + Math.abs(b);
      for (var x = -R0; x < R0; x += step) if (rhs(x) * rhs(x + step) <= 0) { var lo = x, hi = x + step; for (var i = 0; i < 50; i++) { var m = (lo + hi) / 2; if (rhs(lo) * rhs(m) <= 0) hi = m; else lo = m; } if (!roots.length || hi - roots[roots.length - 1] > 1e-6) roots.push(hi); }
      XM = Math.max(3, Math.ceil(roots[roots.length - 1] + 2), Math.ceil(-roots[0] + 1));
      var on = function (v, name, def) {
        var w = v == null ? def : [].concat(v), y2 = rhs(+w[0]);
        f.need(isFinite(w[0]) && y2 >= -1e-9 && Math.abs(w[0]) <= XM, name + ': x = ' + w[0] + ' không có điểm trên đường cong trong hình; cần x từ ' + (roots.length === 3 ? V.fmt(roots[0], 2) + ' tới ' + V.fmt(roots[1], 2) + ', hoặc từ ' + V.fmt(roots[2], 2) : V.fmt(roots[0], 2)) + ' tới ' + XM + '.');
        return [+w[0], (w[1] < 0 ? -1 : 1) * Math.sqrt(Math.max(0, y2))];
      };
      var re = d.real || {}; RP = on(re.P, 'real.P', [roots[0] + .35]); RQ = on(re.Q, 'real.Q', [roots[roots.length - 1] + .5]);
      YM = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(rhs(XM)) * .72)), roots.length === 3 ? Math.ceil(Math.sqrt(rhs(-Math.sqrt(-a / 3))) * 1.15) : 0, Math.ceil(Math.max(Math.abs(RP[1]), Math.abs(RQ[1])) * 1.1));      // P, Q luôn nằm trong hình
    }
    /** Điểm của đường cong gần (px, py) nhất. */
    function snap(px, py) {
      var best = null, bd = 1e9;
      function t(x, s) { var r = rhs(x); if (r < 0 || r > YM * YM) return; var y = s * Math.sqrt(r), e = (x - px) * (x - px) + (y - py) * (y - py) * .35; if (e < bd) { bd = e; best = [x, y]; } }
      for (var x = -XM; x <= XM; x += .01) { t(x, 1); t(x, -1); }
      roots.forEach(function (r) { t(r + 1e-9, 1); });
      return best;
    }

    var kmax = 1, k = d.k == null ? 5 : Math.max(1, Math.round(+d.k || 1)), seq = [];
    function chain() { seq = [P]; var R = P; for (;;) { R = X.ecAdd(R, P, F); seq.push(R); if (!R) break; } kmax = seq.length; }
    if (F) { chain(); k = Math.min(k, kmax); }

    var info = f.info(views.map(function (v) { return { title: LONG[v], text: SAY[v] }; }), '');
    var ro = V.ui.readouts([['p', 'P'], ['q', 'Q'], ['s', 'Slope'], ['r', 'P + Q']]), dd = {}, dt = Kit.$$('dt', ro); Kit.$$('dd', ro).forEach(function (n) { dd[n.dataset.k] = n; });
    var tog = f.toggle({ label: 'Double P', on: dbl, onChange: function (v) { dbl = v; paint(); } }), head = [];
    if (views.length > 1) head.push(f.choice({ label: 'View', options: views.map(function (v) { return [v, NAME[v]]; }), value: view, onChange: function (v) { view = v; paint(); } }));
    var ctl = F && views.indexOf('multiples') >= 0 ? V.ui.controls([V.ui.range({ label: 'k', min: 1, max: kmax, step: 1, value: k })]) : null, box = h('div', { class: 'k-crypto-curve__in' });
    f.stage.append(box);
    V.ui(f.fig, { head: head, ui: [h('div', { class: 'k-crypto-curve__bar' }, [tog, ctl]), ro, info] });
    var bk, W = 0, svg, moved = false;

    function pt(q) { return q ? '(' + q[0] + ', ' + q[1] + ')' : 'O, the point at infinity'; }
    function rp(q) { return V.minus('(' + V.fmt(q[0], 2) + ', ' + V.fmt(q[1], 2) + ')'); }
    function put(p, q, s, r, name) { dd.p.textContent = p; dd.q.textContent = q; dd.s.textContent = s; dd.r.textContent = r; dt[3].textContent = name; }
    function drag(items, x, y, move, step) { return V.scatter(svg, items, { x: x, y: y, step: step, onMove: move }); }

    function paint() {
      if (!W) return;
      var w = Math.min(W, 620), H = Math.round(Kit.clamp(w * .78, 280, 430)), act = document.activeElement, had = svg && svg.contains(act) ? Kit.$$('[tabindex]', svg).indexOf(act) : -1;
      box.replaceChildren();
      svg = V.svg(box, { w: w, h: H, label: 'Elliptic curve ' + EQ + (view === 'real' ? ' over the real numbers' : ' mod ' + F.p) });
      svg.style.width = w + 'px'; svg.style.margin = '0 auto';
      tog.style.visibility = view === 'multiples' ? 'hidden' : ''; if (ctl) ctl.style.visibility = view === 'multiples' ? '' : 'hidden';
      (view === 'real' ? real : finite)(w, H);
      info.show(views.indexOf(view));
      if (had >= 0) { var again = Kit.$$('[tabindex]', svg)[had]; if (again) again.focus({ preventScroll: true }); }
    }
    function real(w, H) {
      var fr = V.frame(svg, { m: { t: 10, r: 10, b: 24, l: 30 } }), x = V.linear([-XM, XM], [fr.x0, fr.x1]), y = V.linear([-YM, YM], [fr.y0, fr.y1]);
      V.axes(svg, { x: x, y: y, frame: fr, grid: 'both' });
      var g = V.clip(svg, fr);
      V.el('path', { d: 'M' + fr.x0 + ',' + y(0) + 'H' + fr.x1, style: { stroke: 'var(--viz-axis)' }, 'stroke-width': 1 }, g);
      (roots.length === 3 ? [[roots[0], roots[1], true], [roots[2], XM + .5]] : [[roots[0], XM + .5]]).forEach(function (r) {
        var up = V.range(141).map(function (i) { var t = i / 140, u = r[2] ? (1 - Math.cos(Math.PI * t)) / 2 : t * t, z = r[0] + (r[1] - r[0]) * u; return [z, Math.sqrt(Math.max(0, rhs(z)))]; });
        V.line(g, up.slice().reverse().concat(up.map(function (p) { return [p[0], -p[1]]; })).concat(r[2] ? [up[up.length - 1]] : []), { x: x, y: y, color: 'c1', width: 2.5 });
      });
      var same = dbl || Math.abs(RP[0] - RQ[0]) < 1e-9 && Math.abs(RP[1] - RQ[1]) < 1e-6, B = same ? RP : RQ, r = X.ecReal(RP, B, a, same), lab = [];      // Q kéo trúng P: tiếp tuyến
      if (r.O) V.el('path', { d: 'M' + x(RP[0]) + ',' + fr.y0 + 'V' + fr.y1, style: { stroke: 'var(--c3)' }, 'stroke-width': 1.75 }, g);
      else {
        var ln = function (z) { return RP[1] + r.s * (z - RP[0]); };
        V.el('path', { d: 'M' + x(-XM) + ',' + y(ln(-XM)) + 'L' + x(XM) + ',' + y(ln(XM)), style: { stroke: 'var(--c3)' }, 'stroke-width': 1.75 }, g);
        V.el('path', { d: 'M' + x(r.R[0]) + ',' + y(r.R[1]) + 'V' + y(r.S[1]), class: 'k-dash-flow', 'stroke-dasharray': '4 3', style: { stroke: 'var(--c2)' }, 'stroke-width': 1.5 }, g);
        if (Math.abs(r.S[0]) <= XM && Math.abs(r.S[1]) <= YM) {
          V.marker(svg, 'ring', x(r.R[0]), y(r.R[1]), { r: 5, color: 'c3' });
          V.halo(svg, x(r.S[0]), y(r.S[1]), { r: 6, color: 'c2' }); V.marker(svg, 'dot', x(r.S[0]), y(r.S[1]), { r: 6, color: 'c2' });
          lab.push({ key: 's', x: x(r.S[0]), y: y(r.S[1]), r: 14, text: dbl ? '2P' : 'P + Q', color: 'c2', prefer: ['e', 'w', 's'] });
        } else V.text(svg, fr.x1 - 6, fr.y0 - 8, (dbl ? '2P' : 'P + Q') + ' lies outside the picture', { 'text-anchor': 'end', class: 'k-t-muted k-t-halo' });
      }
      var items = [{ id: 'P', x: RP[0], y: RP[1], label: 'P', on: true, color: 'c1', drag: true }].concat(dbl ? [] : [{ id: 'Q', x: RQ[0], y: RQ[1], label: 'Q', on: true, color: 'c1', drag: true }]);
      V.labels(svg, lab.concat(items.map(function (q) { return { key: q.id, x: x(q.x), y: y(q.y), r: 10, text: q.id, prefer: ['n', 'nw', 'ne', 'w'] }; })), { box: fr });
      dragger(items, x, y, fr, function (id, px, py) { var q = snap(px, py); if (id === 'P') RP = q; else RQ = q; }, function (id, dx, dy) {
        var q = id === 'P' ? RP : RQ, nx = q[0] + dx * .05, r2 = rhs(nx), s = dy ? (dy > 0 ? 1 : -1) : q[1] < 0 ? -1 : 1; if (dy) { nx = q[0]; r2 = rhs(nx); }
        if (r2 >= 0 && r2 <= YM * YM && Math.abs(nx) <= XM) { q = [nx, s * Math.sqrt(r2)]; if (id === 'P') RP = q; else RQ = q; } });
      put(rp(RP), dbl ? '= P' : rp(RQ), r.O ? 'vertical' : V.minus(V.fmt(r.s, 2)), r.O ? 'O, the point at infinity' : rp(r.S), dbl ? '2P' : 'P + Q');
    }
    function finite(w, H) {
      var n = Number(F.p), fr = V.frame(svg, { m: { t: 10, r: 10, b: 24, l: 30 } }), x = V.linear([-1, n], [fr.x0, fr.x1]), y = V.linear([-1, n], [fr.y0, fr.y1]), r = Kit.clamp(230 / n, 2.2, 5);
      V.axes(svg, { x: x, y: y, frame: fr, grid: 'both' });
      var g = V.clip(svg, fr), S, name, mult = view === 'multiples';
      V.el('path', { d: 'M' + fr.x0 + ',' + y(n / 2) + 'H' + fr.x1, 'stroke-dasharray': '2 4', style: { stroke: 'var(--viz-axis)' }, 'stroke-width': 1 }, g);
      function at(q) { return [x(Number(q[0])), y(Number(q[1]))]; }
      if (mult) {
        V.range(Math.min(k, kmax) - 1).forEach(function (i) { var u = seq[i], v = seq[i + 1]; if (!v) return; var p = at(u), q = at(v), last = i === k - 2; V.el('path', { d: 'M' + p + 'L' + q, fill: 'none', class: last && moved ? 'k-crypto-draw' : null, pathLength: last && moved ? 1 : null, style: { stroke: last ? 'var(--c2)' : 'var(--viz-4)' }, 'stroke-width': last ? 2 : 1.25, 'stroke-opacity': last ? 1 : Kit.clamp(1 - (k - i) / 8, .14, .8) }, g); });
        S = seq[k - 1]; name = k + 'P';
      } else {
        var B = dbl ? P : Q; S = X.ecAdd(P, B, F); name = dbl ? '2P' : 'P + Q';
        if (!S) V.el('path', { d: 'M' + x(Number(P[0])) + ',' + y(0) + 'V' + y(n), style: { stroke: 'var(--c3)' }, 'stroke-width': 1.75 }, g);      // đường thẳng đứng: tổng là O
        if (S) {      // đường thẳng quấn quanh 𝔽p, theo hệ số góc có trị tuyệt đối nhỏ nhất
          var s = Number(X.ecSlope(P, B, F)), sl = s > n / 2 ? s - n : s, c0 = Number(P[1]) - sl * Number(P[0]), path = '';
          var y0 = Math.min(c0, c0 + sl * n), y1 = Math.max(c0, c0 + sl * n);
          for (var t = Math.floor(y0 / n); t <= Math.floor(y1 / n); t++) path += 'M' + x(0) + ',' + y(c0 - t * n) + 'L' + x(n) + ',' + y(c0 + sl * n - t * n);
          V.el('path', { d: path, style: { stroke: 'var(--c3)' }, 'stroke-width': 1.1, 'stroke-opacity': .55 }, V.clip(svg, { x: x(0), y: y(n), width: x(n) - x(0), height: y(0) - y(n) }));
          var R = [S[0], X.mod(-S[1], F.p)], q0 = at(R), q1 = at(S);
          V.el('path', { d: 'M' + q0 + 'L' + q1, class: 'k-dash-flow', 'stroke-dasharray': '4 3', style: { stroke: 'var(--c2)' }, 'stroke-width': 1.5 }, g);
        }
      }
      var seen = {}; if (mult) seq.slice(0, k).forEach(function (q) { if (q) seen[q] = 1; });
      pts.forEach(function (q) { var p = at(q); V.marker(svg, 'dot', p[0], p[1], { r: r, color: seen[q] ? 'c1' : 'viz-3' }); });
      if (!mult && S) V.marker(svg, 'ring', q0[0], q0[1], { r: r + 1.5, color: 'c3' });
      var lab = [];
      if (S && !(mult && k === 1)) { var e = at(S); V.halo(svg, e[0], e[1], { r: r + 2, color: 'c2' }); V.marker(svg, 'dot', e[0], e[1], { r: r + 2, color: 'c2' }); lab.push({ key: 's', x: e[0], y: e[1], r: r + 5, text: name, color: 'c2' }); }
      var items = [{ id: 'P', x: Number(P[0]), y: Number(P[1]) }].concat(dbl || mult ? [] : [{ id: 'Q', x: Number(Q[0]), y: Number(Q[1]) }]);
      V.labels(svg, lab.concat(items.map(function (q) { return { key: q.id, x: x(q.x), y: y(q.y), r: r + 6, text: q.id }; })), { box: fr });
      dragger(items, x, y, fr, function (id, px, py) {
        var best = null, bd = 1e9; pts.forEach(function (q) { var e = Math.hypot(Number(q[0]) - px, Number(q[1]) - py); if (e < bd) { bd = e; best = q; } }); set(id, best);
      }, function (id, dx, dy) { var i = pts.indexOf(pts.filter(function (z) { var q = id === 'P' ? P : Q; return z[0] === q[0] && z[1] === q[1]; })[0]); set(id, pts[(i + (dx || dy) + pts.length) % pts.length]); });
      var B2 = dbl || mult ? null : Q;
      put(pt(P), mult ? '—' : B2 ? pt(Q) : '= P', mult ? '—' : S ? String(X.ecSlope(P, dbl ? P : Q, F)) + ' mod ' + n : 'vertical', pt(S), name);
      dd.q.parentNode.style.visibility = dd.s.parentNode.style.visibility = '';
      if (mult) { dt[1].textContent = 'Order of P'; dd.q.textContent = String(kmax); dt[2].textContent = 'Points on the curve'; dd.s.textContent = pts.length + 1 + ' with O'; }
    }
    function set(id, q) { if (id === 'P') { P = q; chain(); if (bk) { ctl.querySelector('input').max = kmax; k = Math.min(k, kmax); bk.set(k); } } else Q = q; }
    /** Điểm kéo được: chuột, ngón tay, phím mũi tên. Hình vẽ lại hết nên theo dõi con trỏ ở document. */
    function dragger(items, x, y, fr, move, key) {
      items.forEach(function (it) {
        var g = V.el('g', { class: 'k-crypto-curve__pt', tabindex: '0', role: 'button', 'aria-label': it.id + ', drag or use the arrow keys' }, svg);
        V.halo(g, x(it.x), y(it.y), { r: 6.5, color: 'c1' }); V.marker(g, 'dot', x(it.x), y(it.y), { r: 6.5, color: 'c1' });
        V.el('circle', { cx: x(it.x), cy: y(it.y), r: 22, fill: 'transparent' }, g);
        g.addEventListener('keydown', function (e) { var m = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key]; if (!m) return; e.preventDefault(); key(it.id, m[0], m[1]); paint(); });
        g.addEventListener('touchstart', function (e) { if (e.cancelable) e.preventDefault(); }, { passive: false });   // Chromium bỏ qua touch-action trên phần tử con của SVG
        g.addEventListener('pointerdown', function (e) {
          e.preventDefault(); g.focus({ preventScroll: true });
          function mv(ev) { var p = V.point(svg, ev); move(it.id, x.invert(Kit.clamp(p.x, fr.x0, fr.x1)), y.invert(Kit.clamp(p.y, fr.y1, fr.y0))); paint(); }
          function up() { document.removeEventListener('pointermove', mv); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up); }
          document.addEventListener('pointermove', mv); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
        });
      });
    }
    var tx = dt.map(function (n) { return n.textContent; });
    var draw = paint; paint = function () { dt.forEach(function (n, i) { n.textContent = tx[i]; }); draw(); };
    f.draw(function (w) { W = w; paint(); });
    if (ctl) bk = V.bind(Kit.$('input', ctl), function (v) { k = v; moved = true; paint(); moved = false; }, { fmt: function (v) { return v + ' of ' + kmax; } });
    V.hold(ro, { p: '(−1.00, −1.00)', q: '(−1.00, −1.00)', s: '199 with O', r: 'O, the point at infinity' });
  });
});
