/* fields/physics/js/forces.js — Free-body diagram: lực lên một vật, thành phần theo hai trục, hợp lực. figure.k-viz.k-phys-forces.
   JSON: { "mass": kg, "g"?: 9.8, "incline"?: độ, "body"?: "block" | "ball" | "point", "surface"?: bool,
           "forces": [ {"name", "symbol", "kind": "weight" | "normal" | "friction"} | {"name", "symbol", "magnitude": N | "?", "angle": độ} ] }
   Số nào viết {"value", "min", "max"} thì có thanh trượt. Quy ước, cách tính: js/calc.js (forces). Trục x song song mặt đỡ, chỉ lên dốc. */
Kit.define('phys-forces', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, RAD = Math.PI / 180;
  var FAT = window.matchMedia && matchMedia('(pointer: coarse)').matches ? 44 : 26;   // bề rộng vùng bấm của mũi tên
  var NAME = { weight: ['Weight', 'W'], normal: ['Normal force', 'N'], friction: ['Friction', 'f'] };

  return Kit.dataFigure.module('k-phys-forces', function (f) {
    var d = f.data, H = 330;
    f.need(Array.isArray(d.forces) && d.forces.length, '"forces" cần một danh sách lực.');
    var list = P.params(d, function (o, k) {
      if (k === 'incline') return { label: 'Incline', unit: '°' };
      if (k === 'mass') return { label: 'Mass', unit: 'kg' };
      if (k === 'g') return { label: 'g', unit: 'm/s²' };
      if (k === 'magnitude') return { label: o.symbol || o.name, unit: 'N' };
      if (k === 'angle') return { label: 'Angle of ' + (o.symbol || o.name), unit: '°' };
      return { label: { mu: 'Friction coefficient', static: 'Static coefficient', kinetic: 'Kinetic coefficient' }[k] };
    });
    d.forces.forEach(function (o, i) {
      var n = NAME[o.kind] || [];
      o.symbol = o.symbol || n[1] || 'F_' + (i + 1); o.name = o.name || n[0] || o.symbol;
      f.need(!o.kind || n.length, '"kind" là "weight", "normal" hoặc "friction", đang là "' + o.kind + '".');
      f.need(o.kind || o.magnitude === '?' || typeof o.magnitude === 'number', 'Lực "' + o.name + '" cần "magnitude" (số N, hoặc "?" để giải từ cân bằng) và "angle".');
      if (o.kind === 'weight') f.need(typeof d.mass === 'number' || typeof o.magnitude === 'number', 'Trọng lực cần "mass" của vật.');
    });
    function has(k) { return d.forces.some(function (o) { return o.kind === k; }); }
    var asked = d.forces.filter(function (o) { return o.magnitude === '?'; }).length;
    f.need(asked <= (has('normal') ? 1 : 2), 'Tối đa hai lực chưa biết ("?"); đã có "normal" thì một.');
    f.need(!asked || !has('friction'), 'Lực "?" không dùng cùng "friction": ma sát nghỉ cũng là một ẩn.');
    f.need(!asked || P.calc.forces(d).solved, 'Lực "?" ở góc này không cân bằng được các lực còn lại. Đổi "angle", hoặc thêm một lực "?" thứ hai.');
    var surface = d.surface == null ? d.incline != null || has('normal') : d.surface, body = d.body || (surface ? 'block' : 'ball');
    var on = d.select == null ? Math.max(0, d.forces.findIndex(function (o) { return o.kind === 'weight'; })) : d.select, parts = d.components !== false, sumOn = true, R, reach = 0;
    P.extremes(list, function () { var r = P.calc.forces(d); reach = Math.max.apply(null, [reach, r.net.mag].concat(r.forces.map(function (o) { return Math.abs(o.mag) || 0; }))); });
    reach = reach || 1;

    var pic = Kit.h('div'), tab = P.table(['Force (N)', 'Size', 'x', 'y'], 'Forces in newtons and their components');
    f.stage.appendChild(Kit.h('div', { class: 'k-phys-split' }, [pic, tab]));
    var read = V.ui.readouts([['net', 'Net force'], ['a', 'Acceleration'], ['say', 'State']].filter(function (r) { return r[0] !== 'a' || d.mass; }));
    V.ui(f.fig, {
      head: V.ui.btns([]),
      ui: [P.sliders(list, paint), read].filter(Boolean)
    });
    var btns = Kit.$('.k-viz__head .k-btns', f.fig);
    btns.appendChild(f.toggle({ label: 'Components', on: parts, onChange: function (v) { parts = v; paint(); } }));
    btns.appendChild(f.toggle({ label: 'Net force', on: sumOn, onChange: function (v) { sumOn = v; paint(); } }));

    var svg = V.svg(pic, { w: 400, h: H, label: 'Free-body diagram', minFont: true });
    function pick(i) { on = i; paint(); }
    var shafts = [];   // thân các mũi tên lực đang vẽ: [i, x, y ở ngọn]
    function dist(p, x1, y1, x2, y2) { var u = x2 - x1, v = y2 - y1, t = Kit.clamp(((p[0] - x1) * u + (p[1] - y1) * v) / (u * u + v * v || 1), 0, 1); return Math.hypot(p[0] - x1 - t * u, p[1] - y1 - t * v); }
    /** Vùng bấm rộng nên chồng nhau ở gốc: lấy mũi tên gần chỗ bấm nhất. */
    function nearest(e, i, cx, cy) {
      if (e.clientX == null) return i;
      var q = V.point(svg, e);
      return shafts.slice().sort(function (a, b) { return dist([q.x, q.y], cx, cy, a[1], a[2]) - dist([q.x, q.y], cx, cy, b[1], b[2]); })[0][0];
    }

    function paint() {
      R = P.calc.forces(d);
      var w = V.innerW(pic, 240, 620), th = d.incline || 0, cx = w / 2, cy = H / 2 + (surface ? -6 : 0), k = Math.min(w / 2 - 34, H / 2 - 34) / reach, hb = 24;
      var had = svg.contains(document.activeElement) ? document.activeElement.getAttribute('data-i') : null;
      V.clear(svg); svg.W = w; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('width', w);
      function u(a) { return [Math.cos((a + th) * RAD), -Math.sin((a + th) * RAD)]; }   // góc trong hệ trục của mặt đỡ → hướng trên màn hình
      var ux = u(0), uy = u(90);
      function at(x, y) { return [cx + k * (x * ux[0] + y * uy[0]), cy + k * (x * ux[1] + y * uy[1])]; }

      if (surface) {
        var g = V.clip(svg, { x: 0, y: 0, width: w, height: H }, svg, 8), s = [cx - uy[0] * hb, cy - uy[1] * hb], far = w;
        var a = [s[0] - ux[0] * far, s[1] - ux[1] * far], b = [s[0] + ux[0] * far, s[1] + ux[1] * far];
        V.el('path', { class: 'k-phys-forces__ground', d: 'M' + a + 'L' + b + 'L' + [b[0], H + far] + 'L' + [a[0], H + far] + 'Z' }, g);
        V.el('line', { class: 'k-phys-forces__face', x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, g);
        if (th > 1) {   // góc nghiêng, đo tại mép trái của mặt dốc
          var x0 = 16, y0 = s[1] + (x0 - s[0]) * Math.tan(-th * RAD);
          if (y0 > H - 16) { y0 = H - 16; x0 = s[0] + (y0 - s[1]) / Math.tan(-th * RAD); }
          var r = 46, e = [x0 + r * Math.cos(th * RAD), y0 - r * Math.sin(th * RAD)];
          V.el('line', { class: 'k-phys-forces__part', x1: x0, y1: y0, x2: x0 + r + 26, y2: y0 }, g);
          V.el('path', { d: 'M' + (x0 + r) + ',' + y0 + 'A' + r + ',' + r + ' 0 0 0 ' + e, fill: 'none', stroke: V.css('viz-ink'), 'stroke-width': 1.25 }, g);
          if (th > 35) V.text(g, x0 + (r + 6) * Math.cos(th * RAD / 2), y0 - (r + 6) * Math.sin(th * RAD / 2) + 4, P.num(th) + '°', { class: 'k-t-mono' });
          else V.text(g, x0 > 60 ? x0 - 9 : x0 + r + 6, y0 - 7, P.num(th) + '°', { class: 'k-t-mono', 'text-anchor': x0 > 60 ? 'end' : 'start' });
        }
      }
      var bg = V.el('g', { transform: 'rotate(' + -th + ' ' + cx + ' ' + cy + ')' }, svg);
      if (body === 'block') V.el('rect', { class: 'k-phys-forces__body', x: cx - hb * 1.35, y: cy - hb, width: hb * 2.7, height: hb * 2, rx: 5 }, bg);
      else if (body === 'ball') V.el('circle', { class: 'k-phys-forces__body', cx: cx, cy: cy, r: hb }, bg);

      /* Hệ trục nhỏ ở góc trên trái */
      var ax = V.el('g', null, svg), ox = 20 + 40 * Math.sin(th * RAD), oy = 56;
      [[ux, 'x'], [uy, 'y']].forEach(function (q) {
        V.vector(ax, ox, oy, ox + 32 * q[0][0], oy + 32 * q[0][1], { color: 'viz-axis', width: 1.25, head: 7 });
        V.text(ax, ox + 42 * q[0][0], oy + 42 * q[0][1] + 4, q[1], { class: 'k-t-muted', 'text-anchor': 'middle', 'font-style': 'italic' });
      });

      var labels = [], segs = [];
      function tag(tip, dir, s, c, strong) { labels.push({ tip: tip, dir: dir, s: s, c: c, strong: strong }); }
      function shaft(tip) { segs.push([cx, cy, tip[0], tip[1]]); }
      function over(tip, o) { var g = V.vector(svg, cx, cy, tip[0], tip[1], o); if (g) g.setAttribute('pointer-events', 'none'); shaft(tip); }   // vẽ đè lên mũi tên lực mà không chắn chỗ bấm; quá ngắn thì V.vector không vẽ
      /** Chữ đứng trước ngọn; chỗ ấy vướng chữ hay mũi tên khác thì sang bên nào của thân mũi tên trống hơn. */
      function place() {
        var put = [];
        labels.forEach(function (l) {
          var t = l.tip, u = l.dir, best = [[t[0] + u[0] * 15, t[1] + u[1] * 13], [t[0] - u[0] * 4 - u[1] * 19, t[1] - u[1] * 4 + u[0] * 19], [t[0] - u[0] * 4 + u[1] * 19, t[1] - u[1] * 4 - u[0] * 19]].map(function (p, i) {
            var bad = i * 4;
            put.forEach(function (q) { bad += 2 * Math.max(0, 26 - Math.hypot(q[0] - p[0], q[1] - p[1])); });
            segs.forEach(function (q) { bad += 2 * Math.max(0, 12 - dist(p, q[0], q[1], q[2], q[3])); });
            return [bad, p];
          }).sort(function (p, q) { return p[0] - q[0]; })[0][1];
          put.push(best);
          P.sym(svg, Kit.clamp(best[0], 12, w - 14), Kit.clamp(best[1] + 4, 12, H - 6), l.s, { class: 'k-t-c k-t-halo' + (l.strong ? ' k-t-strong' : ''), style: '--c: ' + V.css(l.c) + '; font-size: 16px', 'text-anchor': 'middle', 'pointer-events': 'none' });
        });
      }
      shafts = [];
      R.forces.forEach(function (o, i) {
        var tip = at(o.x, o.y), dir = u(o.ang), sel = i === on, long = Math.hypot(tip[0] - cx, tip[1] - cy);
        if (o.mag < 0) dir = [-dir[0], -dir[1]];
        if (!(long >= 10)) return;
        shafts.push([i, tip[0], tip[1]]); shaft(tip);
        if (parts && sel && o.x && o.y) [[o.x, 0], [0, o.y]].forEach(function (c, j) {
          var q = at(c[0], c[1]), n = [Math.sign(c[0]) * ux[0] + Math.sign(c[1]) * uy[0], Math.sign(c[0]) * ux[1] + Math.sign(c[1]) * uy[1]];
          V.el('line', { class: 'k-phys-forces__part', x1: q[0], y1: q[1], x2: tip[0], y2: tip[1] }, svg);
          over(q, { color: 'c3', width: 1.75, head: 8 });
          if (Math.hypot(q[0] - cx, q[1] - cy) > 30) tag(q, n, o.symbol + (/_/.test(o.symbol) ? '' : '_') + 'xy'.charAt(j), 'c3', false);
        });
        var gr = V.el('g', { 'data-i': i }, svg);
        if (sel) V.el('line', { x1: cx, y1: cy, x2: tip[0], y2: tip[1], stroke: V.css('c1'), 'stroke-opacity': .16, 'stroke-width': 11, 'stroke-linecap': 'round' }, gr);
        V.vector(gr, cx, cy, tip[0], tip[1], { color: 'c1', width: sel ? 3 : 2.25, head: 10 });
        f.hot(gr, { label: o.name + ', ' + P.unit(o.mag, 'N'), pressed: sel, on: function (e) { pick(nearest(e, i, cx, cy)); } });
        V.el('line', { class: 'k-hit', x1: cx + dir[0] * hb, y1: cy + dir[1] * hb, x2: tip[0], y2: tip[1], stroke: 'transparent', 'stroke-width': FAT }, gr);
        tag(tip, dir, o.symbol, 'c1', sel);
      });
      if (sumOn && R.net.mag * k > 10) {
        var t = at(R.net.x, R.net.y);
        over(t, { color: 'c2', width: 4, head: 12 });
        tag(t, u(R.net.ang), 'ΣF', 'c2', true);
      }
      V.marker(svg, 'dot', cx, cy, { r: 4.5, color: 'ink' });
      place();

      tab.fill(R.forces.map(function (o) { return [[P.symH(o.symbol), o.name === o.symbol ? null : ' ', o.name === o.symbol ? null : Kit.h('span', { class: 'k-muted' }, o.name)].filter(Boolean), P.num(o.mag, 3, 0), P.num(o.x, 3, 0), P.num(o.y, 3, 0)]; }).concat([['Net force', P.num(R.net.mag, 3, 0), P.num(R.net.x, 3, 0), P.num(R.net.y, 3, 0)]]), { on: on, last: true, pick: pick });
      var say = !R.solved ? 'No equilibrium' : !R.net.mag ? (R.state === 'slides' ? 'Constant velocity' : 'Balanced') : R.state === 'lifts' ? 'Lifts off the surface'
        : R.state === 'slides' ? 'Slides' + (th ? (R.dir < 0 ? ' down the slope' : ' up the slope') : '') + (R.dir * R.net.x < 0 ? ', slowing' : '') : 'Accelerates';
      Kit.$('[data-k=net]', read).textContent = P.unit(R.net.mag, 'N', 3, 0);
      if (d.mass) Kit.$('[data-k=a]', read).textContent = P.unit(R.a, 'm/s²', 3, 0);
      Kit.$('[data-k=say]', read).textContent = say;
      svg.setAttribute('aria-label', 'Free-body diagram: ' + R.forces.map(function (o) { return o.name + ' ' + P.unit(o.mag, 'N'); }).join(', ') + '; net force ' + P.unit(R.net.mag, 'N'));
      if (had != null) { var again = svg.querySelector('[data-i="' + had + '"]'); if (again) again.focus(); }
    }
    paint();
    V.onResize(pic, paint);
    V.hold(read, { net: '−8,888 N', a: '88.88 m/s²', say: 'Slides down the slope' + (d.forces.some(function (o) { return o.moving; }) ? ', slowing' : '') });
  });
});
