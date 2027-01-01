/* components/uml-sequence.js — sequence diagram đi từng bước: mỗi máy một cột, mỗi tin một mũi tên, lời của bước đứng ngang hàng với bước. figure.k-viz.k-uml.k-uml-sequence.
   JSON: { "label", "actors": [ { "id", "name", "icon" } ],
           "steps": [ { "title", "text", "rows": [ hàng… ] } ] }
   hàng: { "from", "to", "text", "reply"?: trả lời, "lost"?: tin mất giữa đường } | { "at", "text" }: việc làm tại chỗ
       | { "alt": "[…]" } mở khung rẽ nhánh | { "else": "[…]" } nhánh kế | { "loop": "[…]" } mở khung lặp lại | { "end": true } đóng khung vừa mở. Khung lồng nhau và kéo qua nhiều bước được.
   Bấm một bước, nút Previous / Next, hoặc phím mũi tên trong thanh bước: các tin của bước được vẽ lần lượt rồi chảy nhẹ. Khung hẹp: lời của bước nằm trong thanh dính đáy màn hình. */
Kit.define('uml-sequence', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, D = Kit.umlDevices, h = Kit.h, DRAW = .42;      // giây vẽ một tin, khớp với k-uml-draw trong uml.css
  return Kit.dataFigure.module('k-uml-sequence', function (f) {
    var d = f.data, n = (d.actors || []).length, known = {}, now = 0, rows = [], bands = [];
    f.need(n >= 2 && n <= 5, '"actors" cần từ 2 tới 5 máy.');
    f.need(Array.isArray(d.steps) && d.steps.length, '"steps" cần một danh sách.');
    d.actors.forEach(function (a) { f.need(D.SIZE[a.icon], 'Máy "' + a.id + '": không có hình "' + a.icon + '".'); known[a.id] = a; });
    d.steps.forEach(function (st, k) { f.need(Array.isArray(st.rows) && st.rows.length, 'Bước ' + (k + 1) + ' thiếu "rows".'); st.rows.forEach(function (r) { [r.from, r.to, r.at].forEach(function (id) { f.need(id == null || known[id], 'Bước ' + (k + 1) + ': không có máy "' + id + '".'); }); }); });
    var steps = h('div', { class: 'k-stepper', 'aria-label': d.label || 'Sequence' }, h('ol', { class: 'k-stepper__steps' }, d.steps.map(function (st) { return h('li', { class: 'k-stepper__step' }, [h('p', { class: 'k-stepper__title' }, st.title), h('p', null, st.text)]); })));
    V.ui(f.fig, { ui: [h('div', { class: 'k-uml__steps' }, steps)] });

    U.scene(f, function (s) {
      var slim = s.slim, wide = s.W >= U.WIDE - 2, W = wide ? s.W - 352 : s.W, note = W + 64, svg = s.svg, size = slim ? 12.500 : 13.500, L = wide ? 12 : slim ? 24 : 26, x0 = slim ? 52 : 74, x1 = W - (slim ? 34 : 70), xs = {}, y = slim ? 66 : 74;
      var back = V.el('g', null, svg), rail = V.el('g', null, svg), frames = V.el('g', null, svg), front = V.el('g', null, svg), open = [];
      rows = []; bands = [];
      d.actors.forEach(function (a, i) {
        var x = xs[a.id] = x0 + (x1 - x0) * i / (n - 1);
        D.icon(front, a.icon, x, 17, slim ? 1 : 1.25);
        U.text(front, x, slim ? 33 : 37, a.name, { size: slim ? 12 : 14, bold: true, anchor: 'middle' });
      });
      function guard(t, at, to) { var x = L + 10 * open.length + 46, o = { size: slim ? 12.500 : 13, bold: true, halo: true, w: W - x - 12 }; U.text(to, x, at + 4, t, o); return U.wrap(t, o.w, o).length; }
      d.steps.forEach(function (st, k) {
        var top = y, g = V.el('g', { class: 'k-uml__row' }, front), b = V.el('g', { class: 'k-uml__band' }, back), first = true;
        st.rows.forEach(function (r) {
          if (r.alt || r.loop) { y += 8; open.push({ y: y, name: r.loop ? 'loop' : 'alt' }); y += 12 + 18 * guard(r.alt || r.loop, y, first ? frames : g); if (first) top = y; return; }
          var side = L + 10 * (open.length - 1), top0 = open.length ? open[open.length - 1] : null;      // khung lồng bên trong thụt vào 10px mỗi bậc
          if (r.else) { y += 2; V.el('path', { d: 'M' + side + ',' + y + 'H' + (W - 2 - (side - L)), class: 'k-uml__rule' }, frames); y += 10 + 18 * guard(r.else, y, first ? frames : g); if (first) top = y; return; }
          if (r.end) {
            y += 2; U.box(frames, side, top0.y, W - 2 - side - (side - L), y - top0.y, { r: 12, cls: 'is-frame' });
            V.el('path', { d: 'M' + side + ',' + (top0.y + 22) + 'h34l8,-8V' + top0.y, class: 'k-uml__line is-thin' }, frames); U.text(frames, side + (top0.name === 'alt' ? 10 : 6), top0.y + 3, top0.name, { size: 12.500, bold: true });
            open.pop(); y += 10; return;
          }
          first = false;
          var m = V.el('g', null, g), o = { size: size, halo: true }, lines, tall, row = { step: k };
          if (r.at) {
            var x = xs[r.at], last = r.at === d.actors[n - 1].id && n > 1, free = Math.min.apply(null, d.actors.map(function (o) { return last ? x - xs[o.id] : xs[o.id] - x; }).filter(function (v) { return v > 0; }).concat(last ? x - L : W - x)) - 44, room = free >= 96 ? free : last ? x - L - 50 : Math.min(W - x - 42, 300)      /* đủ chỗ thì chữ dừng trước cột kế bên */, q = last ? -1 : 1;
            lines = U.wrap(r.text, room, o); tall = Math.max(24, lines.length * U.lh(o));
            var mid = y + 6 + tall / 2;
            U.line(m, [[x, mid - 9], [x + 24 * q, mid - 9], [x + 24 * q, mid + 9], [x + 4 * q, mid + 9]], { r: 6 }); U.head(m, x + 1.500 * q, mid + 9, -q, 0);
            U.text(m, x + 34 * q, mid - lines.length * U.lh(o) / 2, lines, { size: size, halo: true, anchor: last ? 'end' : 'start' });
            y += tall + 12;
          } else {
            var from = xs[r.from], to = xs[r.to], dir = to > from ? 1 : -1, span = Math.abs(to - from), end = r.lost ? from + dir * span * .62 : to;
            lines = U.wrap(r.text, slim ? Math.max(span - 10, 190) : Math.max(span - 24, 150), o); tall = lines.length * U.lh(o);
            var tw = Math.max.apply(null, lines.map(function (l) { return U.width(l, o); })), cx = Kit.clamp((from + to) / 2, L + 8 + tw / 2, W - 6 - tw / 2), ly = y + 6 + tall + 7;
            U.text(m, cx, y + 5, lines, { size: size, halo: true, anchor: 'middle' });
            if (r.lost) { row.path = U.line(m, [[from, ly], [end, ly]], { flow: true }); V.el('path', { d: 'M' + (end - 5) + ',' + (ly - 5) + 'l10,10m0,-10l-10,10', class: 'k-uml__lost' }, m); } else row.path = U.arrow(m, [[from, ly], [to - dir, ly]], { head: r.reply ? 'open' : null, flow: true });
            y += tall + 22;
          }
          rows.push(row);
        });
        if (wide) {
          var t = U.text(g, note, top + 6, st.title, { size: 15, bold: true, w: s.W - note - 12 }), p = U.text(g, note, top + 8 + t.h, st.text, { size: 13.500, w: s.W - note - 12, cls: 'is-soft' });
          y = Math.max(y, top + t.h + p.h + 20);
        }
        V.el('rect', { x: 0, y: top, width: s.W, height: y - top - 2, rx: 12 }, b);
        U.badge(b, wide ? note - 24 : 11, top + 16, k + 1, slim ? 10 : 11);
        b.addEventListener('click', function () { pick(k); }); g.addEventListener('click', function () { pick(k); });
        bands.push([b, g]);
      });
      y += 4;
      d.actors.forEach(function (a) { V.el('path', { d: 'M' + xs[a.id] + ',' + (slim ? 54 : 62) + 'V' + y, class: 'k-uml__life' }, rail); });
      mark();
      return y + 4;
    });
    function mark() { bands.forEach(function (b, i) { b[0].classList.toggle('is-on', i === now); b[1].classList.toggle('is-on', i === now); }); }
    function pick(k) { Kit.stepper.go(steps, k); }
    /** Sang bước k: các tin của nó được vẽ lần lượt. still: lúc mới mở trang, đứng sẵn đủ hình. */
    function go(k, still) {
      now = k; mark();
      if (still || !bands[k]) return;
      var box = bands[k][1].getBoundingClientRect(), bar = steps.getBoundingClientRect();
      if (box.top < 70 || box.bottom > bar.top - 8) window.scrollBy({ top: box.top < 70 ? box.top - 150 : box.bottom - bar.top + 60, behavior: V.reduced ? 'auto' : 'smooth' });
      if (V.reduced) return;
      rows.filter(function (r) { return r.step === k && r.path; }).forEach(function (r, i) {
        r.path.style.setProperty('--len', r.path.getTotalLength()); r.path.style.setProperty('--wait', i * DRAW + 's');
        r.path.classList.add('is-draw');
        r.path.addEventListener('animationend', function () { r.path.classList.remove('is-draw'); }, { once: true });
      });
    }
    Kit.on('step', function (e) { if (e.el === steps) go(e.index, e.initial); });
    Kit.stepper.mount(f.fig);
  });
});
