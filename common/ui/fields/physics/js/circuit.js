/* fields/physics/js/circuit.js — Circuit diagram: mạch một chiều nối tiếp / song song từ dữ liệu, ký hiệu IEC 60617, dòng và áp tính theo định luật Ohm. figure.k-viz.k-phys-circuit.
   JSON: { "battery": {"emf": V, "internal"?: Ω}, "circuit": [ phần tử nối tiếp… ] }
     phần tử: {"name": "R_1", "R": Ω}, {"type": "lamp", "R"}, {"type": "switch", "closed"}, {"type": "ammeter"}, {"type": "voltmeter"}, {"parallel": [nhánh…]}; nhánh: một phần tử hoặc mảng nối tiếp.
   Số nào viết {"value", "min", "max"} thì có thanh trượt; bấm khoá để đóng / mở. Mũi tên chỉ chiều dòng quy ước, từ cực + về cực −; bấm Play thì chấm chạy theo chiều ấy, nhanh theo dòng. Tính: js/calc.js (circuit). */
Kit.define('phys-circuit', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, ROW = 86;

  return Kit.dataFigure.module('k-phys-circuit', function (f) {
    var d = f.data, count = {}, leaves = [], view = 'current', on = null, R;
    f.need(d.battery && d.circuit, 'Cần "battery" và "circuit".');
    f.need(d.battery.emf > 0 || d.battery.emf && d.battery.emf.value > 0, '"battery" cần "emf" (V) lớn hơn 0.');
    function norm(n) {   // mảng → nối tiếp; đặt tên cho phần tử chưa có tên
      f.need(n && (!Array.isArray(n.series || n.parallel || n) || (n.series || n.parallel || n).length), 'Mạch, hoặc một nhánh của "parallel", đang trống: cần ít nhất một phần tử.');
      if (Array.isArray(n)) return n.length === 1 ? norm(n[0]) : { series: n.map(norm) };
      if (n.series) return norm(n.series);
      if (n.parallel) return { parallel: n.parallel.map(norm) };
      n.type = n.type || 'resistor';
      f.need(['resistor', 'lamp', 'switch', 'ammeter', 'voltmeter'].indexOf(n.type) >= 0, 'Không có loại phần tử "' + n.type + '".');
      f.need(!/resistor|lamp/.test(n.type) || (n.R && (n.R > 0 || n.R.value > 0)), 'Điện trở, bóng đèn cần "R" lớn hơn 0.');
      var k = { resistor: 'R', lamp: 'L', 'switch': 'S', ammeter: 'A', voltmeter: 'V' }[n.type]; count[k] = (count[k] || 0) + 1;
      n.name = n.name || (k + (/[AVS]/.test(k) && count[k] === 1 ? '' : '_' + count[k]));
      leaves.push(n);
      return n;
    }
    d.circuit = norm(d.circuit);
    var list = P.params(d, function (o, k) { return { emf: { label: 'Battery', unit: 'V' }, internal: { label: 'Internal resistance', unit: 'Ω' }, R: { label: o.name, unit: 'Ω' } }[k]; });
    R = P.calc.circuit(d);
    var I0 = isFinite(R.I) && R.I ? R.I : d.battery.emf / 10;
    P.extremes(list, function () { var r = P.calc.circuit(d); if (isFinite(r.I)) I0 = Math.max(I0, r.I); });
    /* Đèn sáng nhất: công suất lớn nhất của một bóng ở mọi trạng thái khoá (tới 5 khoá) và mọi đầu mút thanh trượt. */
    var P0 = 0, keys = leaves.filter(function (n) { return n.type === 'switch'; }).slice(0, 5), lamps = leaves.filter(function (n) { return n.type === 'lamp'; });
    if (lamps.length) P.extremes(list, function () {
      var was = keys.map(function (n) { return n.closed; });
      for (var m = 0; m < 1 << keys.length; m++) {
        keys.forEach(function (n, i) { n.closed = !!(m >> i & 1); });
        P.calc.circuit(d); lamps.forEach(function (n) { if (isFinite(n.P)) P0 = Math.max(P0, n.P); });
      }
      keys.forEach(function (n, i) { n.closed = was[i]; });
    });

    var CW = Math.min(200, Math.max.apply(null, [66].concat(leaves.map(function (n) {   // ô đủ rộng cho "tên trị số" của mọi phần tử, ở mọi vị trí thanh trượt
      var p = list.filter(function (q) { return q.host === n; })[0], v = (p ? [p.min, p.max, p.value] : n.R ? [n.R] : []).map(function (r) { return P.si(r, 'Ω').length; });
      return n.name.replace('_', '').length * 8 + (v.length ? Math.max.apply(null, v) * 7 : 0) + 14;
    }))));
    var box = Kit.h('div', { class: 'k-phys-circuit__pic', 'data-k-scroll-x': '' }), tab = P.table(['Element', 'V (V)', 'I (A)', 'P (W)'], 'Voltage, current and power of every element');
    f.stage.appendChild(box); f.stage.appendChild(tab);
    var read = V.ui.readouts([['R', d.battery.internal ? 'External resistance' : 'Total resistance'], ['I', 'Battery current'], ['U', 'Terminal voltage'], ['P', 'Battery power']]);
    var run = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-act': 'play', onclick: function () { play(!f.fig.classList.contains('is-running')); } }, 'Play');
    function play(v) { f.fig.classList.toggle('is-running', v); run.textContent = v ? 'Pause' : 'Play'; }
    document.addEventListener('visibilitychange', function () { if (document.hidden) play(false); });
    V.ui(f.fig, { head: [run, f.choice({ label: 'Show', value: view, options: [['current', 'Current'], ['potential', 'Potential']], onChange: function (v) { view = v; run.disabled = v !== 'current'; paint(); } })], ui: [P.sliders(list, paint), read].filter(Boolean) });

    /* Cỡ theo ô: phần tử 1 ô; nối tiếp cộng ngang; song song chồng dọc, thêm nửa ô cho hai nút. */
    function size(n) {
      if (n.series) { n.w = P.calc.sum(n.series.map(function (c) { return size(c).w; })); n.h = Math.max.apply(null, n.series.map(function (c) { return c.h; })); }
      else if (n.parallel) { n.w = .56 + Math.max.apply(null, n.parallel.map(function (c) { return size(c).w; })); n.h = P.calc.sum(n.parallel.map(function (c) { return c.h; })); }
      else { n.w = 1; n.h = 1; }
      return n;
    }
    var svg;
    function paint() {
      R = P.calc.circuit(d); size(d.circuit);
      var W = V.innerW(f.stage, 240, 860), side = W < 520 ? 16 : 40, cw = Math.max(CW, Math.min(150, (W - 2 * side) / d.circuit.w)), w = Math.max(W, cw * d.circuit.w + 2 * side);
      var had = svg && svg.contains(document.activeElement) ? document.activeElement.getAttribute('data-i') : null;
      if (svg) svg.remove();
      var top = 40, bot = top + d.circuit.h * ROW + 12, H = bot + (d.battery.internal != null ? 50 : 40), x0 = (w - cw * d.circuit.w) / 2, x1 = w - x0;
      if (d.circuit.w * cw < w * .62) { x0 = w * .19; x1 = w - x0; cw = (x1 - x0) / d.circuit.w; }
      x0 = Math.max(x0 - (side - 12), 10); x1 = w - x0; var pad = (x1 - x0 - cw * d.circuit.w) / 2;
      svg = V.svg(box, { w: w, h: H, label: 'Circuit diagram' });
      svg.style.width = w > W ? w + 'px' : '100%'; svg.style.maxWidth = 'none';
      var wires = V.el('g', null, svg), flow = V.el('g', null, svg), parts = V.el('g', null, svg), text = V.el('g', null, svg);
      function hue(v) { return 'color-mix(in oklab, ' + V.css('c2') + ' ' + Math.round(100 * Kit.clamp(v / (R.U || d.battery.emf), 0, 1)) + '%, ' + V.css('c1') + ')'; }
      /** Dây qua các điểm, dòng I theo chiều vẽ, điện thế v. Chấm chạy nhanh theo dòng. */
      function wire(pts, I, v) {
        var p = 'M' + pts.map(function (q) { return q.join(','); }).join('L');
        V.el('path', { class: 'k-phys-circuit__wire', d: p, style: view === 'potential' && v != null ? 'stroke: ' + hue(v) + '; stroke-width: 3.5' : null }, wires);
        if (view === 'current' && I > 1e-9 && isFinite(I)) {
          var e = V.el('path', { class: 'k-phys-circuit__flow', d: p }, flow);
          e.style.setProperty('animation-duration', Kit.clamp(22 / (70 * I / I0), .15, 90) + 's', 'important');   // chỉ chạy khi bấm Play, nên thắng cả luật giảm chuyển động
        }
      }
      /** Mũi tên chỉ chiều dòng tại (x, y): sang phải (dir 1) hoặc sang trái (dir −1). */
      function arrow(x, y, I, dir) { if (view === 'current' && I > 1e-9 && isFinite(I)) V.el('path', { class: 'k-phys-circuit__dir', d: 'M' + (x + 6 * dir) + ',' + y + 'l' + -11 * dir + ',-6v12Z' }, flow); }
      function node(x, y) { V.el('circle', { class: 'k-phys-circuit__node', cx: x, cy: y, r: 3.6 }, parts); }
      function volt(x, y, v) { if (view === 'potential' && v != null) V.chip(text, x, y, P.unit(v, 'V'), { color: 'c1', solid: true }); }

      function leaf(n, x, y, v) {
        var cx = x + cw / 2, h = /resistor/.test(n.type) ? 20 : 15, sel = leaves[on] === n, i = leaves.indexOf(n);
        wire([[x, y], [cx - h, y]], n.I, v); wire([[cx + h, y], [x + cw, y]], n.I, n.V == null ? null : v - n.V);
        arrow((x + cx - h) / 2, y, n.I, 1);
        var g = V.el('g', { class: 'k-phys-circuit__part' + (sel ? ' is-on' : ''), 'data-i': i }, parts);
        if (n.type === 'resistor') V.el('rect', { x: cx - 20, y: y - 8.5, width: 40, height: 17 }, g);
        else if (n.type === 'switch') {
          V.el('rect', { x: cx - 17, y: y - 20, width: 34, height: 28, class: 'k-phys-circuit__void' }, g);
          V.el('path', { d: 'M' + (cx - 15) + ',' + y + 'L' + (n.closed === false ? (cx + 11) + ',' + (y - 17) : (cx + 15) + ',' + y) }, g);
          V.el('circle', { cx: cx - 15, cy: y, r: 2.6, class: 'k-phys-circuit__pin' }, g); V.el('circle', { cx: cx + 15, cy: y, r: 2.6, class: 'k-phys-circuit__pin' }, g);
        } else {
          if (n.type === 'lamp' && n.P > 0) V.el('circle', { class: 'k-phys-circuit__glow', cx: cx, cy: y, r: (17 + 7 * Math.min(1, n.P / P0)).toFixed(1), 'fill-opacity': (.62 * Math.min(1, n.P / P0)).toFixed(3) }, wires);
          V.el('circle', { cx: cx, cy: y, r: 15 }, g);
          if (n.type === 'lamp') V.el('path', { d: 'M' + (cx - 10.6) + ',' + (y - 10.6) + 'l21.2,21.2m0,-21.2l-21.2,21.2' }, g);
          else V.text(g, cx, y + 5, n.type === 'ammeter' ? 'A' : 'V', { 'text-anchor': 'middle', class: 'k-t-strong', style: 'font-size: 15px' });
        }
        if (!/meter/.test(n.type) || /_/.test(n.name) || n.name.length > 1) {
          var nm = P.sym(text, cx, y - (n.type === 'lamp' ? 29 : 24), n.name, { 'text-anchor': 'middle', class: 'k-t-strong', style: 'font-size: 14px' });
          if (n.R) V.el('tspan', { dy: /_/.test(n.name) ? '-.22em' : null, class: 'k-phys-circuit__val', text: '\u00a0' + P.si(n.R, 'Ω') }, nm);
        }
        var say = n.type === 'ammeter' ? P.si(n.I, 'A') : n.type === 'voltmeter' ? P.si(n.V, 'V') : n.type === 'switch' ? (n.closed === false ? 'open' : 'closed') : view === 'current' ? P.si(n.I, 'A') : P.si(n.V, 'V');
        V.text(text, cx, y + 33, say, { 'text-anchor': 'middle', class: 'k-t-c k-t-mono', style: '--c: ' + V.css(/meter/.test(n.type) ? 'c2' : 'c1') + '; font-size: 12.5px; font-weight: 600' });
        var press = n.type === 'switch' ? function () { n.closed = n.closed === false; paint(); } : function () { pick(i); };
        f.hot(g, { label: n.type + ' ' + n.name.replace('_', ' ') + ': ' + P.unit(n.V, 'V') + ', ' + P.unit(n.I, 'A') + (n.type === 'switch' ? (n.closed === false ? ', open. Press to close' : ', closed. Press to open') : ''), pressed: n.type === 'switch' ? n.closed !== false : sel, on: press, x: cx, y: y, w: 44, h: 40 });
      }
      function net(n, x, y, v, width) {
        if (n.series) { var u = v; n.series.forEach(function (c) { var k = c.w / n.w * width; net(c, x, y, u, k); if (c !== n.series[n.series.length - 1] && c.V && k > 40) volt(x + k, y - 0, c.V == null ? null : u - c.V); u = c.V == null ? null : u - c.V; x += k; }); return; }
        if (n.parallel) {
          var a = x + .16 * cw, b = x + width - .16 * cw, yy = y, rest = P.calc.sum(n.parallel.map(function (c) { return c.I; })), lo = n.V == null || v == null ? null : v - n.V;
          wire([[x, y], [a, y]], n.I, v); wire([[b, y], [x + width, y]], n.I, lo);
          n.parallel.forEach(function (c, i) {
            var inner = c.w * cw, room = b - a, gap = (room - inner) / 2;
            wire([[a, yy], [a + gap, yy]], c.I, v); wire([[b - gap, yy], [b, yy]], c.I, lo);
            net(c, a + gap, yy, v, inner);
            rest -= c.I;
            if (i < n.parallel.length - 1) { var y2 = yy + c.h * ROW; wire([[a, yy], [a, y2]], rest, v); wire([[b, y2], [b, yy]], rest, lo); node(a, yy); node(b, yy); yy = y2; }
          });
          return;
        }
        var s = (width - cw) / 2;   // phần tử rộng đúng một ô, phần thừa là dây
        if (s > .5) { wire([[x, y], [x + s, y]], n.I, v); wire([[x + s + cw, y], [x + width, y]], n.I, n.V == null ? null : v - n.V); }
        leaf(n, x + s, y, v);
      }
      var cx = w / 2, r = d.battery.internal, I = isFinite(R.I) ? R.I : 0, bx = r != null ? cx - 26 : cx, end = r != null ? bx + 64 : bx + 6;
      wire([[bx - 6, bot], [x0, bot], [x0, top], [x0 + pad, top]], I, R.U); wire([[x1 - pad, top], [x1, top], [x1, bot], [end, bot]], I, 0);
      arrow((x0 + bx) / 2, bot, I, -1); arrow((x1 + end) / 2, bot, I, -1);
      net(d.circuit, x0 + pad, top, R.U, cw * d.circuit.w);
      /* Pin: vạch dài là cực + (bên trái), vạch ngắn là cực − */
      var bat = V.el('g', { class: 'k-phys-circuit__part' }, parts);
      if (r != null) {
        V.el('rect', { class: 'k-phys-circuit__real', x: bx - 22, y: bot - 26, width: 100, height: 52, rx: 8 }, wires);
        wire([[bx + 24 + 40, bot], [bx + 6, bot]], I, null);
        V.el('rect', { x: bx + 24, y: bot - 8.5, width: 40, height: 17 }, bat);
        var t = P.sym(text, bx + 25, bot - 13, 'r'); V.el('tspan', { class: 'k-phys-circuit__val', text: '\u00a0' + P.si(r, 'Ω') }, t);
      }
      V.el('path', { d: 'M' + (bx - 6) + ',' + (bot - 17) + 'v34', class: 'k-phys-circuit__plus' }, bat); V.el('path', { d: 'M' + (bx + 6) + ',' + (bot - 8.5) + 'v17', class: 'k-phys-circuit__minus' }, bat);
      V.text(text, bx - (r != null ? 14 : 17), bot - 10, '+', { 'text-anchor': 'middle', class: 'k-t-strong', style: 'font-size: 15px' }); V.text(text, bx + (r != null ? 14 : 17), bot - 10, '−', { 'text-anchor': 'middle', class: 'k-t-strong', style: 'font-size: 15px' });
      V.text(text, bx, bot + (r != null ? 40 : 34), P.unit(d.battery.emf, 'V'), { 'text-anchor': 'middle', class: 'k-t-strong', style: 'font-size: 14px' });
      var tw = P.unit(R.U, 'V').length * 3.7 + 11;      // nửa bề rộng viên: khung hẹp thì đẩy vào trong, không để mép cắt
      volt(Math.max(x0, tw), (top + bot) / 2, R.U); volt(Math.min(x1, w - tw), (top + bot) / 2, 0);

      tab.fill(R.leaves.map(function (n) { return [[P.symH(n.name), n.R ? Kit.h('span', { class: 'k-muted' }, ' ' + P.si(n.R, 'Ω')) : Kit.h('span', { class: 'k-muted' }, ' ' + n.type)], P.num(n.V, 3, 0), P.num(n.I, 3, 0), P.num(n.P, 3, 0)]; }), { on: on == null ? null : R.leaves.indexOf(leaves[on]), pick: function (i) { pick(leaves.indexOf(R.leaves[i])); } });
      function put(k, s) { Kit.$('[data-k=' + k + ']', read).textContent = s; }
      put('R', R.R === Infinity ? 'open circuit' : P.si(R.R, 'Ω')); put('I', R.short ? 'short circuit' : P.si(R.I, 'A')); put('U', P.unit(R.U, 'V')); put('P', R.short ? '—' : P.si(R.P, 'W'));
      svg.setAttribute('aria-label', 'Circuit: ' + P.unit(d.battery.emf, 'V') + ' battery, ' + (r ? 'external' : 'total') + ' resistance ' + P.unit(R.R, 'Ω') + ', current ' + P.unit(R.I, 'A'));
      if (had != null) { var again = svg.querySelector('[data-i="' + had + '"]'); if (again) again.focus(); }
      if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(f.stage);
    }
    function pick(i) { on = on === i ? null : i; paint(); }
    paint();
    V.onResize(f.stage, paint);
    var sw = leaves.some(function (n) { return n.type === 'switch'; });
    V.hold(read, { R: sw ? 'open circuit' : '0.888 Ω', I: '0.888 A', U: '0.888 V', P: '0.888 W' });
  });
});
