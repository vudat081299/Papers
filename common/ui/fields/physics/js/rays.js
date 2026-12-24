/* fields/physics/js/rays.js — Ray diagram: ảnh qua thấu kính mỏng hoặc gương cầu, dựng bằng ba tia đặc biệt; kéo vật dọc trục chính. figure.k-viz.k-phys-rays.
   JSON: { "type": "converging-lens" | "diverging-lens" | "concave-mirror" | "convex-mirror", "focal": số dương, "object": khoảng cách vật, "height": cao của vật, "unit"?: "cm" }
   Số nào viết {"value", "min", "max"} thì có thanh trượt; "object" có thanh trượt thì kéo được ngay trên hình.
   Quy ước dấu "real is positive": ảnh thật dᵢ > 0, ảnh ảo dᵢ < 0; m < 0 là ảnh ngược chiều. Trục dọc vẽ phóng so với trục ngang. Tính: js/calc.js (image). */
Kit.define('phys-rays', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.phys, H = 340;
  var KIND = { 'converging-lens': 'Converging lens', 'diverging-lens': 'Diverging lens', 'concave-mirror': 'Concave mirror', 'convex-mirror': 'Convex mirror' };

  return Kit.dataFigure.module('k-phys-rays', function (f) {
    var d = f.data, u = d.unit || 'cm', kind = d.type || 'converging-lens';
    f.need(KIND[kind], '"type" là một trong: ' + Object.keys(KIND).join(', ') + '.');
    var list = P.params(d, function (o, k) { return { object: { label: 'Object distance', unit: u }, focal: { label: 'Focal length', unit: u }, height: { label: 'Object height', unit: u } }[k]; });
    d.height = d.height || d.focal * .3;
    f.need(d.focal > 0 && d.object > 0, 'Cần "focal" và "object" dương (loại thấu kính, gương quyết định dấu của f).');
    var move = list.filter(function (p) { return p.key === 'object'; })[0], mirror = /mirror/.test(kind);
    var far = 0, hmax = 0; P.extremes(list, function () { far = Math.max(far, d.object, 2.2 * d.focal); hmax = Math.max(hmax, d.height); });
    var L = far * 1.08, I0 = P.calc.image(kind, d.focal, d.object), Rt = mirror ? Math.max(d.focal * 1.5, L * .45, I0.real || I0.far ? 0 : Math.min(L, -I0.di * 1.15)) : L;      // vùng nhìn hai phía của kính / gương

    var read = V.ui.readouts([['do', 'Object at'], ['di', 'Image at'], ['m', 'Magnification'], ['say', 'The image is']]);
    V.ui(f.fig, { ui: [P.sliders(list, paint), read].filter(Boolean) });
    var svg = V.svg(f.stage, { w: 400, h: H, label: '', minFont: true }), art = V.el('g', null, svg), hold = V.el('g', null, svg), grip;   // chấm kéo nằm ngoài lớp vẽ lại, nên không đứt cú kéo
    function paint() {
      var I = P.calc.image(kind, d.focal, d.object), h = d.height, F = I.F, w = V.innerW(f.stage, 240, 860), yc = H / 2 - 18, k = (w - 20) / (L + Rt), ky = 54 / hmax;
      V.clear(art); V.clear(V.defs(svg)); svg.W = w; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + H); svg.setAttribute('width', w);
      function X(x) { return 10 + (x + L) * k; }
      function Y(y) { return yc - y * ky; }
      var clip = V.clip(svg, { x: 0, y: 0, width: w, height: H - 44 }, art, 0), back = V.el('g', null, clip), rays = V.el('g', null, clip), top = V.el('g', null, art);
      var out = mirror ? -1 : 1, xi = out * I.di, hi = I.m * h, ap = H / 2 - 34;
      V.el('line', { class: 'k-phys-rays__axis', x1: 4, x2: w - 4, y1: yc, y2: yc }, back);

      /* Kính / gương */
      var x0 = X(0), g = V.el('g', { class: 'k-phys-rays__glass' }, back), b = 13;
      if (!mirror) V.el('path', { d: F > 0 ? 'M' + x0 + ',' + (yc - ap) + 'Q' + (x0 + 2 * b) + ',' + yc + ' ' + x0 + ',' + (yc + ap) + 'Q' + (x0 - 2 * b) + ',' + yc + ' ' + x0 + ',' + (yc - ap) + 'Z'
        : 'M' + (x0 - b) + ',' + (yc - ap) + 'H' + (x0 + b) + 'Q' + (x0 - b + 4) + ',' + yc + ' ' + (x0 + b) + ',' + (yc + ap) + 'H' + (x0 - b) + 'Q' + (x0 + b - 4) + ',' + yc + ' ' + (x0 - b) + ',' + (yc - ap) + 'Z' }, g);
      else {
        var q = F > 0 ? -18 : 18, arc = 'M' + (x0 + q) + ',' + (yc - ap) + 'Q' + (x0 - q) + ',' + yc + ' ' + (x0 + q) + ',' + (yc + ap);
        for (var s = -5; s <= 5; s++) { var t = s / 5.4, px = x0 + q * t * t, py = yc + ap * t; V.el('line', { x1: px, y1: py, x2: px + 9, y2: py - 8 }, g); }
        V.el('path', { class: 'k-phys-rays__mirror', d: arc }, g);
      }
      V.el('line', { class: 'k-phys-rays__plane', x1: x0, x2: x0, y1: yc - ap, y2: yc + ap }, back);

      /* Ba tia đặc biệt: song song trục, qua quang tâm (đỉnh gương), qua tiêu điểm (bỏ khi nó gặp kính ngoài khung hình). Sau kính mọi tia đi về ảnh, hoặc như đi ra từ ảnh. */
      var hits = [h, 0].concat(I.far || Y(hi) < 0 || Y(hi) > H - 44 ? [] : [hi]), end = mirror ? -L * 1.1 : Rt * 1.1;
      hits.forEach(function (y, i) {
        var slope = I.far ? -h / d.object * out : (hi - y) / xi, ye = y + slope * end;
        V.el('path', { class: 'k-phys-rays__ray', d: 'M' + X(-d.object) + ',' + Y(h) + 'L' + x0 + ',' + Y(y) + 'L' + X(end) + ',' + Y(ye) }, rays);
        arrow(X(-d.object), Y(h), x0, Y(y), .5); arrow(x0, Y(y), X(end), Y(ye), mirror ? .3 : .34);
        if (!I.real && !I.far) V.el('line', { class: 'k-phys-rays__virtual', x1: x0, y1: Y(y), x2: X(xi), y2: Y(hi) }, rays);
        var Fx = -F;   // tia thứ ba nhắm vào tiêu điểm nhưng gặp kính trước khi tới đó, hoặc tiêu điểm nằm sau vật
        if (i === 2 && (F < 0 || d.object < F)) V.el('line', { class: 'k-phys-rays__virtual', x1: F < 0 ? x0 : X(-d.object), y1: F < 0 ? Y(y) : Y(h), x2: X(Fx), y2: yc }, rays);
      });
      function arrow(xa, ya, xb, yb, at) {
        var n = Math.hypot(xb - xa, yb - ya), x = xa + (xb - xa) * at, y = ya + (yb - ya) * at, a = Math.atan2(yb - ya, xb - xa);
        if (n < 40) return;
        V.el('path', { class: 'k-phys-rays__tip', d: 'M' + [6, -1.5, -1.5].map(function (r, j) { var v = j ? (j === 1 ? 4 : -4) : 0; return (x + r * Math.cos(a) * (j ? 1 : 1) - v * Math.sin(a)).toFixed(1) + ',' + (y + r * Math.sin(a) + v * Math.cos(a)).toFixed(1); }).join('L') + 'Z' }, rays);
      }

      /* Tiêu điểm: thấu kính có hai, F (vật) ở −f và F′ (ảnh) ở +f, nên thấu kính phân kì có F′ cùng phía vật; gương có một, thêm tâm C */
      (mirror ? [[-F, 'F'], [-2 * F, 'C']] : [[-F, 'F'], [F, 'F′']]).forEach(function (p) {
        if (p[0] < -L || p[0] > Rt) return;
        V.el('circle', { class: 'k-phys-rays__f', cx: X(p[0]), cy: yc, r: 3.5 }, top);
        P.sym(top, X(p[0]) + (Math.abs(F) * k < 14 ? Math.sign(p[0]) * 9 : !I.far && hi < 0 && Math.abs(X(p[0]) - X(xi)) < 9 ? 14 : 0), yc + 19, p[1], { 'text-anchor': 'middle', class: 'k-t-halo', style: 'font-size: 15px' });
      });

      /* Ảnh */
      var inside = !I.far && xi > -L && xi < Rt, seen = inside && Math.abs(hi * ky) < ap + 20;
      if (inside && !I.far) {
        V.vector(clip, X(xi), yc, X(xi), Y(hi), { color: 'c2', width: 3.5, head: Math.min(11, Math.abs(hi * ky) * .6), dash: I.real ? null : '5 3' });
        if (seen) V.text(top, X(xi) - (Y(hi) < 20 ? 10 : 0), Math.max(16, Y(hi) + (hi > 0 ? -8 : hi * ky > -8 ? -10 : 17)), 'Image', { 'text-anchor': Y(hi) < 20 ? 'end' : 'middle', class: 'k-t-c k-t-halo k-t-strong', style: '--c: var(--c2)' });
      }
      /* Vật, kéo được */
      V.vector(top, X(-d.object), yc, X(-d.object), Y(h), { color: 'c1', width: 3.5, head: 11 });
      V.text(top, X(-d.object), Y(h) - 8, 'Object', { 'text-anchor': X(-d.object) < 30 ? 'start' : 'middle', class: 'k-t-c k-t-halo k-t-strong', style: '--c: var(--c1)' });
      if (move) {
        var sx = V.linear([-L, Rt], [X(-L), X(Rt)]), sy = V.linear([-1, 1], [yc + 100, yc - 100]);
        var pt = [{ id: 'o', x: -d.object, y: 0, r: 7, color: 'c1', drag: 'x', on: true, aria: 'Object distance ' + P.unit(d.object, u) }];
        if (grip) grip.update(pt, { x: sx, y: sy });
        else grip = V.scatter(hold, pt, { x: sx, y: sy, step: move.step, bounds: [[-move.max, -move.min], [0, 0]], onMove: function (_, x) { move.bind.set(-x); } });
      } else V.marker(top, 'dot', X(-d.object), yc, { r: 4, color: 'c1' });

      /* Kích thước dưới hình */
      dim(-d.object, 0, H - 32, P.unit(d.object, u), 'c1', true);
      if (inside) dim(Math.min(0, xi), Math.max(0, xi), xi < 0 ? H - 13 : H - 32, P.unit(I.di, u), 'c2', xi < 0);
      function dim(a, b, y, s, c, left) {
        P.span(top, X(a), X(b), y, s, { color: c, left: left });
      }
      var say = I.far ? 'at infinity' : (I.real ? 'real, inverted, ' : 'virtual, upright, ') + (Math.abs(Math.abs(I.m) - 1) < .005 ? 'same size' : Math.abs(I.m) > 1 ? 'larger' : 'smaller');
      function put(k, s) { Kit.$('[data-k=' + k + ']', read).textContent = s; }
      put('do', P.unit(d.object, u)); put('di', I.far ? '∞' : P.unit(I.di, u)); put('m', I.far ? '—' : P.num(I.m) + '×'); put('say', say);
      svg.setAttribute('aria-label', KIND[kind] + ', focal length ' + P.unit(d.focal, u) + ', object at ' + P.unit(d.object, u) + ': image ' + (I.far ? '' : 'at ' + P.unit(I.di, u) + ', ') + say);
    }
    paint();
    V.onResize(f.stage, paint);
    V.hold(read, { 'do': '88.8 ' + u, di: '−8,888 ' + u, m: '−88.8×', say: 'virtual, upright, same size' });
  });
});
