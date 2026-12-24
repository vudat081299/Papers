/* viz/label.js — đặt nhãn chữ trong SVG: có viền nền, không đè nhau, không đè chấm / cạnh / đường, không tràn khung.
   const L = V.labels(parent, items, {box, boxes, segs});  L.update(items, {boxes, segs});  L.el
     items: [{key, x, y, r, text, prefer, class, color, dim, cands}] — (x, y) là tâm chấm, r bán kính phải chừa; prefer: 'ne' | 'n' | 'e'…
       (hướng muốn đặt trước, một hoặc mảng). text rỗng = bỏ. Hết chỗ sát chấm thì nhãn lùi ra xa và có vạch dẫn mảnh.
     box: {x0, y0, x1, y1} vùng được đặt (mặc định cả viewBox; frame của V.frame dùng thẳng được). Nhãn luôn bị kẹp vào vùng này.
     boxes: hình phải tránh, [{x0, y0, x1, y1}] hoặc hình tròn [{x, y, r}]; segs: đoạn thẳng phải tránh, [[x1, y1, x2, y2, độ dày]].
     Một hình nên gọi một V.labels cho mọi nhãn, thì chúng mới tránh được nhau. Nhãn giữ chỗ cũ khi còn tốt (kéo điểm không nhảy loạn),
     tự xếp lại khi V.minFont đổi cỡ chữ.
   color: màu của thứ được ghi tên; chữ tự đậm lên cho đủ tương phản (V.textColor).
   V.label(parent, x, y, text, {r, prefer, class, color, box, boxes, segs}) — một nhãn quanh một điểm; trả như V.labels.
   V.segs(points, x, y, width) → segs của một đường cong đã vẽ bằng V.line, để nhãn tránh nó.
   V.place(items, {box, boxes, segs}) → [{x, y, id, far}] — phần tính, cho helper khác: item {w, h, cands: [{x, y, cost, id, far, ax, ay}]}, (x, y) là tâm hộp chữ.
   V.textBox(textNode) → {w, h, dy} — cỡ chữ thật (dy: từ tâm hộp tới chân chữ); chữ đang ẩn thì ước lượng. */
(function (Kit) {
  'use strict';
  var V = Kit.viz, PAD = 2;

  V.textBox = function (t) {
    var b = null;
    try { b = t.getBBox(); } catch (e) { /* Firefox: phần tử đang ẩn */ }
    if (b && b.width) return { w: b.width, h: b.height, dy: (+t.getAttribute('y') || 0) - b.y - b.height / 2 };
    var k = V.fontK(t.ownerSVGElement);
    return { w: t.textContent.length * 6.7 * k, h: 14 * k, dy: 4 * k };
  };
  V.segs = function (pts, x, y, w) {
    var step = Math.max(1, Math.ceil(pts.length / 80)), out = [], last = null;
    pts.forEach(function (p, i) {
      if (i % step && i !== pts.length - 1) return;
      var q = Array.isArray(p) ? p : [p.x, p.y], n = [x(q[0]), y(q[1])];
      if (!isFinite(n[0]) || !isFinite(n[1])) { last = null; return; }
      if (last) out.push([last[0], last[1], n[0], n[1], w || 2]);
      last = n;
    });
    return out;
  };

  function hit(a, b) {   // độ lấn của hai hộp (0 = rời nhau)
    var w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) + PAD, h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) + PAD;
    return w > 0 && h > 0 ? 200 + w * h : 0;
  }
  function hitCircle(a, c) {
    var dx = c.x - Kit.clamp(c.x, a.x0, a.x1), dy = c.y - Kit.clamp(c.y, a.y0, a.y1), d = c.r + 1 - Math.hypot(dx, dy);
    return d > 0 ? 200 + 20 * d : 0;
  }
  function hitSeg(a, s) {
    var e = (s[4] || 1) / 2 + 1, c = V.clipSeg(s, { x: a.x0 - e, y: a.y0 - e, width: a.x1 - a.x0 + 2 * e, height: a.y1 - a.y0 + 2 * e });
    return c ? 70 + 3 * Math.hypot(c[2] - c[0], c[3] - c[1]) : 0;
  }
  V.place = function (items, o) {
    var B = o.box, boxes = o.boxes || [], segs = o.segs || [], sol = [];
    var opts = items.map(function (it) {
      return it.cands.map(function (c) {
        var x = Kit.clamp(c.x, B.x0 + it.w / 2, Math.max(B.x0 + it.w / 2, B.x1 - it.w / 2)), y = Kit.clamp(c.y, B.y0 + it.h / 2, Math.max(B.y0 + it.h / 2, B.y1 - it.h / 2));
        var r = { x: x, y: y, id: c.id, far: c.far, ax: c.ax, ay: c.ay, x0: x - it.w / 2, x1: x + it.w / 2, y0: y - it.h / 2, y1: y + it.h / 2 };
        if (c.far && c.ax != null) r.lead = [c.ax, c.ay, Kit.clamp(c.ax, r.x0, r.x1), Kit.clamp(c.ay, r.y0, r.y1), 1];   // vạch dẫn cũng không gạch qua nhãn khác
        r.s = c.cost + 1.5 * Math.hypot(x - c.x, y - c.y);
        boxes.forEach(function (b) { r.s += b.r != null ? hitCircle(r, b) : hit(r, b); });
        segs.forEach(function (s) { r.s += hitSeg(r, s); });
        return r;
      });
    });
    /* Tham lam, rồi vài lượt xếp lại từng nhãn khi đã biết chỗ các nhãn khác. */
    for (var pass = 0, moved = true; pass < 5 && moved; pass++) {
      moved = false;
      opts.forEach(function (list, i) {
        var best = null, bs = Infinity;
        list.forEach(function (r) {
          var s = r.s;
          for (var j = 0; j < items.length && s < bs; j++) if (j !== i && sol[j]) s += hit(r, sol[j]) + (r.lead ? hitSeg(sol[j], r.lead) : 0) + (sol[j].lead ? hitSeg(r, sol[j].lead) : 0);
          if (s < bs) { bs = s; best = r; }
        });
        if (best !== sol[i]) { sol[i] = best; moved = true; }
      });
    }
    return sol;
  };

  var DIR = { ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1], e: [1, 0], w: [-1, 0], n: [0, -1], s: [0, 1] };
  /** Tám hướng quanh chấm, năm vòng từ sát ra xa. */
  function around(it, w, h) {
    var r = (it.r == null ? 6 : it.r) + 3, out = [], pref = [].concat(it.prefer || []);
    [0, 14, 30, 50, 75].forEach(function (ext, ring) {
      Object.keys(DIR).forEach(function (d, i) {
        var u = DIR[d], q = u[0] && u[1] ? 0.72 : 1, p = pref.indexOf(d);
        out.push({ id: d + ring, far: ring > 0, cost: (p >= 0 ? p * 0.5 : 2 + i) + ext * 1.6,
          x: it.x + u[0] * ((r + ext) * q + w / 2), y: it.y + u[1] * ((r + ext) * q + h / 2 - (q < 1 ? h * 0.2 : 0)) });
      });
    });
    return out;
  }
  V.labels = function (parent, items, o) {
    o = o || {};
    var svg = parent.ownerSVGElement || parent, g = V.el('g', { class: 'k-labels', 'pointer-events': 'none' }, parent), memo = {}, pool = {};
    function update(list, a) {
      if (list) items = list;
      if (a) o = Object.assign({}, o, a);
      var b = o.box || { x0: 1, y0: 1, x1: svg.W - 1, y1: svg.H - 1 }, seen = {};
      b = { x0: Math.min(b.x0, b.x1), x1: Math.max(b.x0, b.x1), y0: Math.min(b.y0, b.y1), y1: Math.max(b.y0, b.y1) };
      var use = items.filter(function (it) { return it.text != null && it.text !== ''; }).map(function (it, i) {
        var key = it.key == null ? i : it.key, p = pool[key];
        if (!p) p = pool[key] = { line: V.el('line', { class: 'k-leader', visibility: 'hidden' }, g), t: V.text(g, 0, 0, '', { 'text-anchor': 'middle' }) };
        seen[key] = 1;
        p.t.setAttribute('class', (it.class || 'k-t-strong') + ' k-t-halo' + (it.dim ? ' is-dim' : ''));
        p.t.style.fill = it.color ? V.textColor(it.color) : '';
        var txt = V.minus(it.text);
        if (p.t.textContent !== txt) p.t.textContent = txt;
        p.b = V.textBox(p.t);
        var c = (it.cands || around)(it, p.b.w, p.b.h);
        c.forEach(function (x) { if (x.id === memo[key]) x.cost -= 6; });   // giữ chỗ cũ khi các chỗ ngang nhau
        return { key: key, it: it, p: p, w: p.b.w, h: p.b.h, cands: c };
      });
      Object.keys(pool).forEach(function (k) { if (!seen[k]) { pool[k].t.remove(); pool[k].line.remove(); delete pool[k]; delete memo[k]; } });
      V.place(use, { box: b, boxes: o.boxes, segs: o.segs }).forEach(function (s, i) {
        var u = use[i], x = +s.x.toFixed(1), y = +s.y.toFixed(1);
        memo[u.key] = s.id;
        u.p.t.setAttribute('x', x); u.p.t.setAttribute('y', +(y + u.p.b.dy).toFixed(1));
        u.p.line.setAttribute('visibility', s.far ? 'visible' : 'hidden');
        var ax = s.ax == null ? u.it.x : s.ax, ay = s.ay == null ? u.it.y : s.ay;   // gốc vạch dẫn: chấm, hoặc điểm trên cạnh
        if (s.far) [['x1', ax], ['y1', ay], ['x2', Kit.clamp(ax, s.x0, s.x1)], ['y2', Kit.clamp(ay, s.y0, s.y1)]].forEach(function (q) { u.p.line.setAttribute(q[0], q[1].toFixed(1)); });
      });
    }
    update();
    V.onFontK(svg, g, function () { update(); });
    return { el: g, update: update };
  };
  V.label = function (parent, x, y, text, o) { return V.labels(parent, [Object.assign({ key: 0 }, o, { x: x, y: y, text: text })], o); };
})(window.Kit);
