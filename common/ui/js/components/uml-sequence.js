/* components/uml-sequence.js — sequence diagram đi từng bước: mỗi máy một cột, mỗi tin một mũi tên; nút Next ở đáy hình luôn thấy. figure.k-viz.k-uml.k-uml-sequence.
   JSON: { "label", "actors": [ { "id", "name", "icon" } ],
           "steps": [ { "title", "text", "rows": [ hàng… ] } ] }
   hàng: { "from", "to", "text", "reply"?: trả lời, "lost"?: tin mất giữa đường } | { "at", "text" }: việc làm tại chỗ
       | { "alt": "[…]" } mở khung rẽ nhánh | { "else": "[…]" } nhánh kế | { "loop": "[…]" } mở khung lặp lại | { "end": true } đóng khung vừa mở. Khung lồng nhau và kéo qua nhiều bước được.
   Bấm một dải, hoặc phím mũi tên trong thanh bước: chọn bước ấy; chấm chạy theo chiều từng tin. */
Kit.define('uml-sequence', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, h = Kit.h;
  return Kit.dataFigure.module('k-uml-sequence', function (f) {
    var d = f.data, n = (d.actors || []).length, known = {}, now = 0, rows = [], bands = [], run = null;
    f.need(n >= 2 && n <= 5, '"actors" cần từ 2 tới 5 máy.');
    f.need(Array.isArray(d.steps) && d.steps.length, '"steps" cần một danh sách.');
    d.actors.forEach(function (a) { f.need(U.TONES[a.icon], 'Máy "' + a.id + '": không có hình "' + a.icon + '".'); known[a.id] = a; });
    d.steps.forEach(function (st, k) { f.need(Array.isArray(st.rows) && st.rows.length, 'Bước ' + (k + 1) + ' thiếu "rows".'); st.rows.forEach(function (r) { [r.from, r.to, r.at].forEach(function (id) { f.need(id == null || known[id], 'Bước ' + (k + 1) + ': không có máy "' + id + '".'); }); }); });
    var steps = h('div', { class: 'k-stepper', 'aria-label': d.label || 'Sequence' }, h('ol', { class: 'k-stepper__steps' }, d.steps.map(function (st) { return h('li', { class: 'k-stepper__step' }, [h('p', { class: 'k-stepper__title' }, st.title), h('p', null, st.text)]); })));
    V.ui(f.fig, { ui: [h('div', { class: 'k-uml__steps' }, steps)] });

    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, svg = s.svg, size = slim ? 12.500 : 13.500, L = slim ? 27 : 34, x0 = slim ? 58 : 104, x1 = W - (slim ? 34 : 72), xs = {}, y = slim ? 74 : 86;
      var back = V.el('g', null, svg), rail = V.el('g', null, svg), frames = V.el('g', null, svg), front = V.el('g', null, svg), open = [];
      rows = []; bands = [];
      d.actors.forEach(function (a, i) {
        var x = xs[a.id] = x0 + (x1 - x0) * i / (n - 1);
        U.tile(front, a.icon, x, slim ? 18 : 22, slim ? 16 : 20);
        U.text(front, x, slim ? 40 : 49, a.name, { size: slim ? 12 : 14, bold: true, anchor: 'middle' });
      });
      function guard(t, at, to) { var x = L + 10 * open.length + 46, o = { size: slim ? 12.500 : 13, bold: true, halo: true, w: W - x - 12 }; U.text(to, x, at + 4, t, o); return U.wrap(t, o.w, o).length; }
      d.steps.forEach(function (st, k) {
        var top = y, g = V.el('g', { class: 'k-uml__row' }, front), b = V.el('g', { class: 'k-uml__band' }, back), first = true;
        st.rows.forEach(function (r) {
          if (r.alt || r.loop) { y += 8; open.push({ y: y, name: r.loop ? 'loop' : 'alt' }); y += 12 + 18 * guard(r.alt || r.loop, y, first ? frames : g); if (first) top = y; return; }
          var side = L + 10 * (open.length - 1), top0 = open.length ? open[open.length - 1] : null;      // khung lồng bên trong thụt vào 10px mỗi bậc
          if (r.else) { y += 2; V.el('path', { d: 'M' + side + ',' + y + 'H' + (W - 2 - (side - L)), class: 'k-uml__rule' }, frames); y += 10 + 18 * guard(r.else, y, first ? frames : g); if (first) top = y; return; }
          if (r.end) {
            y += 2; U.box(frames, side, top0.y, W - 2 - side - (side - L), y - top0.y, { r: 8, cls: 'is-frame' });
            V.el('path', { d: 'M' + side + ',' + (top0.y + 22) + 'h34l8,-8V' + top0.y, class: 'k-uml__line is-thin' }, frames); U.text(frames, side + (top0.name === 'alt' ? 10 : 6), top0.y + 3, top0.name, { size: 12.500, bold: true });
            open.pop(); y += 10; return;
          }
          first = false;
          var m = V.el('g', { 'data-tone': U.TONES[known[r.from || r.at].icon] }, g), o = { size: size, halo: true }, lines, tall, row = { step: k };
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
            if (r.lost) { row.path = U.line(m, [[from, ly], [end, ly]]); V.el('path', { d: 'M' + (end - 5) + ',' + (ly - 5) + 'l10,10m0,-10l-10,10', class: 'k-uml__lost' }, m); } else row.path = U.arrow(m, [[from, ly], [to - dir, ly]], { head: r.reply ? 'open' : null });
            y += tall + 22;
          }
          rows.push(row);
        });
        V.el('rect', { x: 0, y: top, width: W, height: y - top - 2, rx: 10 }, b);
        U.badge(b, slim ? 11.500 : 14, top + 16, k + 1, slim ? 10 : 11);
        b.addEventListener('click', function () { pick(k); }); g.addEventListener('click', function () { pick(k); });
        bands.push([b, g]);
      });
      y += 4;
      d.actors.forEach(function (a) { V.el('path', { d: 'M' + xs[a.id] + ',' + (slim ? 60 : 72) + 'V' + y, class: 'k-uml__life' }, V.el('g', { 'data-tone': U.TONES[a.icon] }, rail)); U.text(front, xs[a.id], y + 3, a.name, { size: slim ? 12 : 13, anchor: 'middle', cls: 'is-soft' }); });
      mark();
      return y + 23;
    });
    function mark() { bands.forEach(function (b, i) { b[0].classList.toggle('is-on', i === now); b[1].classList.toggle('is-on', i === now); }); }
    function pick(k) { Kit.stepper.go(steps, k); }
    /** Chấm chạy lần lượt theo từng tin của bước. */
    function go(k, still) {
      now = k; mark();
      if (run) run();
      run = null;
      if (still || !rows.length) return;
      var mine = rows.filter(function (r) { return r.step === k && r.path; }), svg = mine[0] && mine[0].path.ownerSVGElement, off = false;
      if (bands[k]) { var box = bands[k][1].getBoundingClientRect(), bar = steps.getBoundingClientRect(); if (box.top < 70 || box.bottom > bar.top - 8) window.scrollBy({ top: box.top < 70 ? box.top - 150 : box.bottom - bar.top + 60, behavior: V.reduced ? 'auto' : 'smooth' }); }
      if (V.reduced || !mine.length) return;
      var end = function () {};
      run = function () { off = true; end(); };
      (function next(i) { if (off || !mine[i]) return; end = U.travel(svg, mine[i].path, 600); setTimeout(function () { next(i + 1); }, 640); })(0);
    }
    Kit.on('step', function (e) { if (e.el === steps) go(e.index, e.initial); });
    Kit.stepper.mount(f.fig);
  });
});
