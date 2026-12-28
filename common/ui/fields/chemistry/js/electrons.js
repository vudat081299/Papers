/* fields/chemistry/js/electrons.js — Electron configuration: ô orbital xếp theo mức năng lượng, điền đúng cấu hình thật (NIST), kể cả ngoại lệ. figure.k-viz.k-chem-electrons.
   JSON: { "element"?: "Fe", "range"?: [1, 36] } → thanh trượt Z; hoặc { "species": ["Fe", "Fe^2+", "Fe^3+"] } → nút chọn; "notes"?: { "Fe^2+": "…" }.
   Mỗi hàng một chu kì (4s, 3d, 4p cùng hàng, cao dần theo thứ tự điền), mỗi cột một loại s p d f. Electron độc thân màu nhấn. Ion: số cấu hình suy từ nguyên tử, bỏ n lớn nhất trước. */
Kit.define('chem-electrons', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.chemCore, E = Kit.chemElements, h = Kit.h;
  var ROWS = [[[1, 0]], [[2, 0], [2, 1]], [[3, 0], [3, 1]], [[4, 0], [3, 2], [4, 1]], [[5, 0], [4, 2], [5, 1]], [[6, 0], [4, 3], [5, 2], [6, 1]], [[7, 0], [5, 3], [6, 2], [7, 1]]];
  var SUP = function (n) { return String(n).replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]; }); };

  function core(a) {                                   // lõi khí hiếm lớn nhất nằm trọn trong cấu hình, và phần còn lại
    var best = null;
    E.list.forEach(function (e) {
      if (e.group !== 18) return;
      var c = C.shells(e.z), ok = c.every(function (x) { return a.some(function (y) { return y[0] === x[0] && y[1] === x[1] && y[2] === x[2]; }); });
      if (ok && c.length < a.length) best = [e, c];
    });
    return best ? { sym: best[0].sym, rest: a.filter(function (y) { return !best[1].some(function (x) { return x[0] === y[0] && x[1] === y[1]; }); }) } : { sym: null, rest: a };
  }
  function txt(x) { return x[0] + C.L[x[1]] + SUP(x[2]); }
  /** Lệch quy tắc n + ℓ: trả về [dự đoán, thật] của các phân lớp khác nhau. */
  function odd(z) {
    var m = C.madelung(z), r = C.shells(z), d = [[], []];
    function at(a, n, l) { var x = a.filter(function (y) { return y[0] === n && y[1] === l; })[0]; return x ? x[2] : 0; }
    C.byShell(C.ORDER).forEach(function (o) { var p = at(m, o[0], o[1]), q = at(r, o[0], o[1]); if (p !== q) { d[0].push([o[0], o[1], p]); d[1].push([o[0], o[1], q]); } });
    return d[0].length ? d.map(function (a) { return a.filter(function (x) { return x[2]; }).map(txt).join(' '); }) : null;
  }

  return Kit.dataFigure.module('k-chem-electrons', function (f) {
    var d = f.data, notes = d.notes || {}, list, at = 0, full = false;
    if (d.species) {
      list = d.species.map(function (s) {
        var p = C.parse(s), k = Object.keys(p.counts);
        f.need(k.length === 1 && p.counts[k[0]] === 1, '"species": mỗi mục là một nguyên tố, có thể kèm điện tích: "Fe", "Fe^2+".');
        return { z: E.by[k[0]].z, q: p.charge, key: s, f: p };
      });
    } else {
      var el = d.element ? E.get(d.element) : null, rg = d.range || [1, Math.max(36, el ? E.list.filter(function (e) { return e.period === el.period; }).pop().z : 0)];
      f.need(!d.element || el, 'Không có nguyên tố "' + d.element + '".');
      f.need(rg[0] >= 1 && rg[1] <= 118 && rg[0] < rg[1], '"range": [Z đầu, Z cuối], trong 1 tới 118.');
      f.need(!el || (el.z >= rg[0] && el.z <= rg[1]), '"element": ' + d.element + ' (Z = ' + (el && el.z) + ') nằm ngoài "range".');
      list = V.range(rg[1] - rg[0] + 1).map(function (i) { return { z: rg[0] + i, q: 0, key: E.list[rg[0] + i - 1].sym }; });
      at = el ? el.z - rg[0] : 0;
    }
    var rows = 1, cols = 3, facts = [];
    list.forEach(function (s) {
      var e = E.list[s.z - 1];
      s.e = e; s.n = s.z - s.q; s.a = C.byShell(s.q ? C.ion(s.z, s.q) : C.shells(s.z)); s.core = core(s.a); s.un = C.unpaired(s.a);
      s.a.forEach(function (x) { ROWS.forEach(function (r, i) { if (r.some(function (y) { return y[0] === x[0] && y[1] === x[1]; })) rows = Math.max(rows, i + 1); }); if (x[1] === 3) cols = 4; });
      var o = !s.q && odd(s.z), text = notes[s.key];
      if (!text && o) text = 'Quy tắc n + ℓ đoán ' + o[0] + '; thực tế là ' + o[1] + '.';
      if (!text && s.q > 0 && (e.block === 'd' || e.block === 'f') && C.shells(s.z).some(function (x) { return x[0] === e.period; })) text = 'Tạo ion dương thì mất electron ' + e.period + 's trước, dù phân lớp này được điền trước ' + (e.block === 'd' ? (e.period - 1) + 'd' : (e.period - 2) + 'f') + '.';
      s.info = text ? facts.push({ title: o ? 'Exception to the filling rule' : e.name, text: text }) - 1 : null;
    });
    if (cols === 4) rows = Math.max(rows, 6);

    var info = f.info(facts, d.hint || 'Điền từ dưới lên. Trong một phân lớp, mỗi ô nhận một electron trước rồi mới ghép đôi.');
    var line = h('p', { class: 'k-chem-electrons__conf' }), out = V.ui.readouts([['e', 'Electrons'], ['u', 'Unpaired'], ['m', 'Magnetism, free atom']]), dd = {};
    Kit.$$('dd', out).forEach(function (n) { dd[n.dataset.k] = n; });
    var form = f.choice({ label: 'Notation', options: [[false, 'Short'], [true, 'Full']], value: false, onChange: function (v) { full = v; write(list[at]); } }), ctl, input;
    if (d.species) ctl = h('div', { class: 'k-chem-electrons__pick' }, f.choice({ label: 'Species', options: list.map(function (s, i) { return [i, C.html(s.f)]; }), value: 0, onChange: go }));
    else { ctl = V.ui.controls([V.ui.range({ label: 'Atomic number Z', min: list[0].z, max: list[list.length - 1].z, step: 1, value: list[at].z })]); input = Kit.$('input', ctl); }
    V.ui(f.fig, { head: [form], ui: [line, ctl, info, out] });
    var wrap = h('div', { 'data-k-scroll-x': '' }), svg, g, G;
    f.stage.append(wrap);

    function write(s) {
      var c = full ? C.conf(s.a) : C.conf((s.core.sym ? ['[' + s.core.sym + ']'] : []).concat(s.core.rest.map(function (x) { return x[0] + C.L[x[1]] + x[2]; })).join(' ') || '1s0');
      line.replaceChildren(h('b', null, s.f ? C.html(s.f) : s.e.sym), c);
      dd.e.textContent = s.n; dd.u.textContent = s.un; dd.m.textContent = s.un ? 'paramagnetic' : 'diamagnetic';
      dd.m.previousSibling.textContent = 'Magnetism, free ' + (s.q ? 'ion' : 'atom');   // từ tính của kim loại, hợp chất là chuyện khác: sắt khối sắt từ
    }
    function go(i) { at = i; if (G) paint(); }
    function paint() {
      var s = list[at], q = G.q, bh = G.bh;
      V.clear(g);
      G.cell.forEach(function (o) {
        var x = s.a.filter(function (y) { return y[0] === o.n && y[1] === o.l; })[0], k = x ? x[2] : 0, m = 2 * o.l + 1, cy = o.y + bh / 2;
        function spin(px, dir, one) {
          var t = Math.min(8, bh * .33), hd = Math.min(3.4, q * .16), tip = (cy - dir * t).toFixed(1), y2 = (cy - dir * (t - hd * 1.2)).toFixed(1);
          V.el('path', { d: 'M' + px.toFixed(1) + ' ' + (cy + dir * t).toFixed(1) + 'V' + tip + 'M' + (px - hd).toFixed(1) + ' ' + y2 + 'L' + px.toFixed(1) + ' ' + tip + 'L' + (px + hd).toFixed(1) + ' ' + y2, class: 'k-chem-electrons__e' + (one ? ' is-one' : '') }, g);
        }
        V.text(g, o.x - 6, cy + 4, o.n + C.L[o.l], { 'text-anchor': 'end', class: k ? 'k-chem-electrons__s is-on' : 'k-chem-electrons__s' });
        for (var i = 0; i < m; i++) {
          var up = k > i, down = k > m + i, bx = o.x + i * q;
          V.el('rect', { x: bx + 1, y: o.y + .5, width: q - 2, height: bh - 1, rx: 4, class: 'k-chem-electrons__box' + (k ? ' is-on' : '') }, g);
          if (up) spin(bx + q * (down ? .34 : .5), 1, !down);
          if (down) spin(bx + q * .66, -1);
        }
      });
      /* Thẻ nguyên tố ở khoảng trống dưới cột d */
      var c = G.card;
      V.card(g, c.x, c.y, c.w, c.h, { r: 10 });
      V.text(g, c.x + 12, c.y + 18, 'Z = ' + s.z, { class: 'k-t-muted', style: 'font-size: 11.5px' });
      var sy = V.el('text', { x: c.x + 12, y: c.y + c.h - 11, class: 'k-chem-electrons__sym' }, g);
      if (s.f) C.svg(sy, s.f, 22); else sy.textContent = s.e.sym;
      V.text(g, c.x + c.w - 12, c.y + c.h - 12, s.e.name, { 'text-anchor': 'end', class: 'k-t-muted', style: 'font-size: 12px' });
      svg.setAttribute('aria-label', 'Orbital diagram of ' + s.key + ', ' + s.un + ' unpaired');
      write(s); info.show(s.info);
    }
    f.draw(function (w) {
      var W = Math.max(w, cols === 4 ? 520 : 0), n = cols === 4 ? 16 : 9, ax = 26, lab = 24, gap = W < 420 ? 4 : 14;
      var q = Kit.px(Math.min(34, (W - ax - lab * cols - gap * (cols - 1)) / n)), bh = Math.min(28, Math.max(22, q)), step = 7, pitch = bh + (cols === 4 ? 26 : 22), H = rows * pitch + 22;
      var x0 = ax + (W - ax - (q * n + lab * cols + gap * (cols - 1))) / 2, xs = [], x = x0;
      for (var l = 0; l < cols; l++) { xs.push(x + lab); x += lab + (2 * l + 1) * q + gap; }
      var cells = [];
      ROWS.slice(0, rows).forEach(function (r, i) { r.forEach(function (o, j) { if (o[1] < cols) cells.push({ n: o[0], l: o[1], x: xs[o[1]], y: H - 8 - i * pitch - bh - j * step }); }); });
      var cw = Math.min(170, 5 * q + lab);
      G = { q: q, bh: bh, cell: cells, card: { x: xs[2] + 5 * q - cw, y: H - 8 - 62, w: cw, h: 58 } };
      svg = V.svg(wrap, { w: W, h: H, label: 'Orbital diagram' });
      if (W > w) { svg.style.width = W + 'px'; svg.style.maxWidth = 'none'; }
      wrap.replaceChildren(svg);
      Kit.snap(svg, q);
      var a = V.el('g', null, svg);
      V.vector(a, x0 - 6, H - 8, x0 - 6, 14, { color: 'viz-axis' });
      if (H > 96) V.text(a, x0 - 12, H / 2, 'Filling order', { 'text-anchor': 'middle', class: 'k-t-muted', transform: 'rotate(-90 ' + (x0 - 12) + ' ' + H / 2 + ')', style: 'font-size: 11.5px' });
      g = V.el('g', null, svg);
      paint();
    });
    var big = list.reduce(function (m, s) { return s.a.length > m.a.length ? s : m; });
    V.hold(line, function (snap) { var was = full; full = true; write(big); snap(); full = was; write(list[at]); });
    if (input) V.bind(input, function (v) { go(v - list[0].z); }, { fmt: function (v) { return v + ' · ' + E.list[v - 1].name; } });
  });
});
