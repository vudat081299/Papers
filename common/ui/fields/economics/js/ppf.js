/* fields/economics/js/ppf.js — Production possibilities: đường giới hạn khả năng sản xuất của một hoặc hai nền kinh tế, chi phí cơ hội, lợi thế so sánh. figure.k-viz.k-econ-ppf.
   JSON: { "goods": ["Butter", "Guns"], "units"?: ["million kg", "thousand"], "economies": [ {"name"?, "max": [X, Y], "bow"?: 1…4} | {"name"?, "points": [[x, y]…]} ], "at"?: [x hoặc [x, y]…], "growth"?: bool }
   goods[0] ở trục ngang. bow 1: đường thẳng (chi phí không đổi), lớn hơn 1: đường cong lồi ra ngoài (chi phí tăng dần). Cách tính: js/calc.js (frontier, standing, specialise). */
Kit.define('econ-ppf', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ, COL = ['c1', 'c2'], SAY = { on: 'Efficient', in: 'Idle resources', out: 'Beyond reach' }, BRIEF = { on: 'Efficient', in: 'Idle', out: 'Beyond' };

  return Kit.dataFigure.module('k-econ-ppf', function (f) {
    var d = f.data, G = d.goods, U = d.units || [], list = d.economies;
    f.need(Array.isArray(G) && G.length === 2, '"goods" cần đúng hai mặt hàng, ví dụ ["Cloth", "Wine"].');
    f.need(Array.isArray(list) && (list.length === 1 || list.length === 2), '"economies" cần một hoặc hai nền kinh tế.');
    list.forEach(function (e) { f.need(Array.isArray(e.max) && e.max.length === 2 && e.max[0] > 0 && e.max[1] > 0 && e.max.every(E.isNum) && !(e.bow < 1) || Array.isArray(e.points) && e.points.length > 1, 'Mỗi nền kinh tế cần "max": [X, Y] (kèm "bow" ≥ 1) hoặc "points": [[x, y], …].');
      var p = e.points && e.points.slice().sort(function (a, b) { return a[0] - b[0]; });
      f.need(!p || p.every(function (q, i) { return Array.isArray(q) && q.length === 2 && q.every(E.isNum) && q[1] >= 0 && (i ? q[0] > p[i - 1][0] && q[1] < p[i - 1][1] : q[0] === 0); }), '"points" phải bắt đầu ở x = 0; x tăng thì y giảm, không hai điểm nào cùng x.');
    });
    f.need((d.at || []).every(function (a) { return a == null || (Array.isArray(a) ? a.length === 2 && a.every(function (v) { return E.isNum(v) && v >= 0; }) : E.isNum(a) && a >= 0); }), '"at": mỗi nền kinh tế một số x, hoặc [x, y].');
    var two = list.length === 2, grow = [1, 1], growth = d.growth == null ? !two : d.growth, last = 0;
    function lower(s) { return /^\p{Lu}\p{Ll}/u.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s; }
    function build() { return list.map(function (e) { return E.calc.frontier(e, grow); }); }
    var F = build(), Xm = Math.max.apply(null, F.map(function (q) { return q.X; })) * (growth ? 1.32 : 1.12), Ym = Math.max.apply(null, F.map(function (q) { return q.Y; })) * (growth ? 1.32 : 1.12);
    var P = F.map(function (q, i) {
      var a = (d.at || [])[i], x = Array.isArray(a) ? Math.min(a[0], Xm) : a != null ? Math.min(a, q.X) : q.pts ? q.pts[Math.floor(q.pts.length / 2)][0] : q.X / 2;
      return Array.isArray(a) ? { x: x, y: Math.min(a[1], Ym), on: E.calc.standing(q, x, a[1]) === 'on' } : { x: x, y: q.y(x), on: true };
    });
    var first = P.map(function (p) { return Object.assign({}, p); });

    var box = E.split(f.stage), tab = E.table([''].concat(two ? list.map(function (e, i) { return e.name || 'Economy ' + (i + 1); }).concat('Total') : ['At the point']), 'Production and opportunity cost');
    box.side.appendChild(tab); tab.classList.toggle('is-one', !two);
    var along = P.map(function (p, i) {
      return E.slider({ label: two ? list[i].name : 'Along the frontier', min: 0, max: 100, step: F[i].pts && F[i].pts.length < 21 ? 100 / (F[i].pts.length - 1) / 10 : 1, value: p.x / F[i].X * 100, fmt: function (v) { return E.num(v * F[i].X / 100, F[i].X < 20 ? 1 : 0) + (G[0].length > 9 ? '' : ' ' + lower(G[0])); }, on: function (v) { last = i; P[i] = { x: v / 100 * F[i].X, y: F[i].y(v / 100 * F[i].X), on: true }; board.paint(); } });
    });
    var cap = !growth ? [] : [0, 1].map(function (k) {
      return E.slider({ label: 'Capacity: ' + lower(G[k]), min: 70, max: 130, step: 5, value: 100, fmt: function (v) { return v + '%'; }, on: function (v) {
        var old = F; grow[k] = v / 100; F = build();
        P.forEach(function (p, i) { if (p.on) { p.x = p.x / old[i].X * F[i].X; p.y = F[i].y(p.x); } });
        sync(); board.paint();
      } });
    });
    var straight = two && F.every(function (q, i) { return !q.pts && (list[i].bow || 1) === 1; });
    var btns = V.ui.btns((straight ? [{ label: 'Specialise', act: 'spec' }] : []).concat({ label: 'Reset', act: 'reset', ghost: true }));
    btns.addEventListener('click', function (e) {
      var a = e.target.closest('[data-act]');
      if (!a) return;
      if (a.dataset.act === 'spec') E.calc.specialise(F, P[0].x + P[1].x).forEach(function (x, i) { P[i] = { x: x, y: F[i].y(x), on: true }; });
      else { grow = [1, 1]; F = build(); cap.forEach(function (c) { c.set(100); }); P = first.map(function (p) { return Object.assign({}, p); }); }
      sync(); board.paint();
    });
    V.ui(f.fig, { head: btns, ui: [V.ui.controls(along.concat(cap).map(function (s) { return s.el; }))] });
    function sync() { along.forEach(function (s, i) { s.set(P[i].x / F[i].X * 100); }); }

    var X, Y, from;
    function near(i, x, y) {   // gần đường thì hít vào đường
      x = Kit.clamp(x, 0, Xm); y = Kit.clamp(y, 0, Ym);
      var on = x <= F[i].X && Math.abs(y - F[i].y(x)) < Ym * .035;
      if (!on && x > F[i].X && x < F[i].X + Xm * .02 && y < F[i].Y * .1) { x = F[i].X; on = true; }
      P[i] = { x: x, y: on ? F[i].y(x) : y, on: on };
    }
    var board = E.board(f, box.pic, { h: function (w) { return w < 420 ? 320 : 380; }, label: 'Production possibilities', paint: paint, drag: {
      start: function (k) { last = +k; from = P[+k]; },
      move: function (k, p, p0) { near(+k, from.x + X.invert(p.x) - X.invert(p0.x), from.y + Y.invert(p.y) - Y.invert(p0.y)); sync(); board.paint(); },
      key: function (k, dx, dy) {
        var i = +k, p = P[i]; last = i;
        if (dx && p.on) { p.x = Kit.clamp(p.x + dx * F[i].X / 50, 0, F[i].X); p.y = F[i].y(p.x); }
        else { p.x = Kit.clamp(p.x + dx * Xm / 50, 0, Xm); p.y = Kit.clamp(p.y + dy * Ym / 50, 0, Ym); p.on = E.calc.standing(F[i], p.x, p.y, .01) === 'on'; if (p.on) p.y = F[i].y(p.x); }
        sync(); board.paint();
      }
    } });

    function paint(svg, w, h) {
      var fr = V.frame(svg, { m: { t: 32, r: 14, b: 40, l: 46 } });
      X = V.linear([0, Xm], [fr.x0, fr.x1]); Y = V.linear([0, Ym], [fr.y0, fr.y1]);
      V.axes(svg, { x: X, y: Y, frame: fr, grid: 'both', xTicks: w < 420 ? 4 : 6, fmtX: E.ticks(Xm), fmtY: E.ticks(Ym), xLabel: E.axisName(G[0], U[0], w) });
      V.text(svg, 0, 12, E.axisName(G[1], U[1], w), { class: 'k-t-muted' });
      var g = V.clip(svg, fr), labels = [], segs = [];
      function pts(q) { return q.pts || V.fn(function (t) { return t; }, [0, 1], 90).map(function (t) { var a = t[0] * Math.PI / 2, x = q.X * Math.sin(a); return [x, q.y(x)]; }); }
      if (grow[0] !== 1 || grow[1] !== 1) list.forEach(function (e, i) { V.line(g, pts(E.calc.frontier(e)), { x: X, y: Y, color: COL[i], width: 1.5, dash: '5 4' }).setAttribute('stroke-opacity', .6); });
      F.forEach(function (q, i) {
        var c = pts(q), dd = V.path(c, X, Y);
        V.el('path', { d: dd + 'L' + X(0) + ',' + Y(0) + 'Z', fill: V.fade(g, COL[i], .2, .04) }, g);
        V.line(g, c, { x: X, y: Y, color: COL[i], width: 2.5, halo: true });
        segs = segs.concat(V.segs(c, X, Y, 3));
        if (q.pts && q.pts.length < 13) q.pts.forEach(function (p) { V.marker(g, 'dot', X(p[0]), Y(p[1]), { r: 3.2, color: COL[i] }); });
        if (two) labels.push({ x: X(q.X * .2), y: Y(q.y(q.X * .2)), r: 5, text: list[i].name, color: COL[i], prefer: ['ne', 'n'] });
      });
      /* Bậc thang chi phí cơ hội từ điểm đang nói tới: thêm một đoạn X, bỏ một đoạn Y */
      var p = P[last], q = F[last];
      if (p.on && p.x < q.X * .985) {
        var nx = q.pts ? q.pts.filter(function (a) { return a[0] > p.x + 1e-9; })[0][0] : Math.min(q.X, p.x + E.step(q.X, 8)), dx = nx - p.x, dy = p.y - q.y(nx);
        if (X(nx) - X(p.x) > 14) {
          V.vector(g, X(p.x), Y(p.y), X(p.x), Y(q.y(nx)), { color: 'viz-ink', width: 1.6, head: 6, from: 8 });
          V.vector(g, X(p.x), Y(q.y(nx)), X(nx), Y(q.y(nx)), { color: 'viz-ink', width: 1.6, head: 6 });
          labels.push({ key: 'dy', x: X(p.x), y: (Y(p.y) + Y(q.y(nx))) / 2, r: 4, text: '−' + E.num(dy, 2) + ' ' + (G[1].length > 12 ? '' : lower(G[1])), class: 'k-t-strong', prefer: ['w', 'sw'] }, { key: 'dx', x: (X(p.x) + X(nx)) / 2, y: Y(q.y(nx)), r: 3, text: '+' + E.num(dx, 2) + ' ' + (G[0].length > 12 ? '' : lower(G[0])), class: 'k-t-strong', prefer: ['s', 'se'] });
          segs.push([X(p.x), Y(p.y), X(p.x), Y(q.y(nx)), 2], [X(p.x), Y(q.y(nx)), X(nx), Y(q.y(nx)), 2]);
        }
      }
      P.forEach(function (p, i) {
        var a = X(p.x), b = Y(p.y), st = E.calc.standing(F[i], p.x, p.y);
        [[fr.x0, b, a, b], [a, b, a, fr.y0]].forEach(function (s) { V.el('line', { class: 'k-econ-guide', x1: s[0], y1: s[1], x2: s[2], y2: s[3] }, g); });
        var hot = V.el('g', { 'data-drag': i, tabindex: 0, role: 'button', 'aria-roledescription': 'draggable point', 'aria-label': (list[i].name ? list[i].name + ': ' : '') + E.num(p.x) + ' ' + G[0] + ', ' + E.num(p.y) + ' ' + G[1] + ', ' + SAY[st] + '. Arrow keys move it', style: '--c: ' + V.css(COL[i]) }, svg);
        if (i === last) V.halo(hot, a, b, { r: 6.5, color: COL[i] });
        V.marker(hot, st === 'out' ? 'ring' : 'dot', a, b, { r: 6.5, color: COL[i] });
        V.el('circle', { class: 'k-svg-ring', cx: a, cy: b, r: 11 }, hot); V.el('circle', { cx: a, cy: b, r: 22, fill: 'transparent' }, hot);
      });
      svg.setAttribute('role', 'group');
      V.labels(svg, labels, { box: { x0: fr.x0 + 2, x1: fr.x1, y0: fr.y1, y1: fr.y0 - 2 }, segs: segs, boxes: P.map(function (p) { return { x: X(p.x), y: Y(p.y), r: 9 }; }) });

      var st = P.map(function (p, i) { return E.calc.standing(F[i], p.x, p.y); }), cost = tally('cost'), back = tally('back');
      function tally(k) { return P.map(function (p, i) { return st[i] === 'on' ? F[i][k](p.x) : st[i] === 'in' ? 0 : NaN; }); }
      function show(c) { return isFinite(c) ? E.num(c, 2) : '—'; }
      function sums(a) { return two ? a.concat(E.num(P.reduce(function (s, p) { return s + p[a.k]; }, 0), 2)) : a; }
      function prod(k) { var a = P.map(function (p) { return E.num(p[k], 2); }); a.k = k; return sums(a); }
      var rows = [{ cells: [G[0]].concat(prod('x')) }, { cells: [G[1]].concat(prod('y')) },
        { cells: [G[0] + ': cost in ' + lower(G[1])].concat(cost.map(show), two ? '' : []) }, { cells: [G[1] + ': cost in ' + lower(G[0])].concat(back.map(show), two ? '' : []) }];
      if (two) {
        var eq = !cost.every(isFinite) || !cost[0] || !cost[1] || Math.abs(cost[0] - cost[1]) < 1e-9;
        rows.push({ cells: ['Lower cost in'].concat(eq ? ['—', '—'] : cost[0] < cost[1] ? [G[0], G[1]] : [G[1], G[0]], '') });
      }
      rows.push({ cells: ['Status'].concat(st.map(function (s) { return (two ? BRIEF : SAY)[s]; }), two ? '' : []) });
      tab.fill(rows);
    }
  });
});
