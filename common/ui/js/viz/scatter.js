/* viz/scatter.js — chấm có tên trên mặt phẳng 2-D hoặc trên trục số; chấm nào có drag thì kéo được bằng chuột, chạm, phím mũi tên.
   const s = V.scatter(parent, points, {x, y, step, bounds, onMove, onEnd, box, segs, boxes, format});
     points: [{id, x, y, label, color, r, gap, mark, drag, aria, prefer, dim, on}] theo toạ độ dữ liệu; mark: tên trong V.marker (mặc định 'dot').
       on: điểm đang nói tới, có quầng. gap: khoảng nhãn chừa quanh tâm (mặc định r; điểm on: bằng quầng). drag: true (cả hai chiều) | 'x' | 'y' (một chiều, ví dụ trục số).
     x, y: thang V.linear / V.log. step: bắt lưới và bước của phím mũi tên (số hoặc [dx, dy]; mặc định 1/50 miền; Shift = 5 bước).
     bounds: [[x0, x1], [y0, y1]] (mặc định miền của thang).
     onMove(id, x, y): trang đổi dữ liệu của mình rồi gọi s.update(points, {segs, x, y}) — helper không tự giữ toạ độ. onEnd(id): thả tay.
     segs, boxes: vật nhãn phải tránh (toạ độ viewBox), ví dụ vector đang vẽ. Nhãn: V.labels (không đè nhau, không ra khỏi box — mặc định vùng của hai thang).
   Vòng focus nằm trên chính chấm. Chỉ chấm chặn cuộn trang khi chạm, phần còn lại của hình vẫn cuộn được. CSS: viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.scatter = function (parent, points, o) {
    var svg = parent.ownerSVGElement || parent, root = V.el('g', { class: 'k-scatter' }, parent), els = {}, cur = {}, drag = null, labels = null;
    var fmt = o.format || function (a, b) { return '(' + V.fmt(a) + ', ' + V.fmt(b) + ')'; };
    function steps() { return o.step == null ? [Math.abs(o.x.domain[1] - o.x.domain[0]) / 50, Math.abs(o.y.domain[1] - o.y.domain[0]) / 50] : [].concat(o.step, o.step).slice(0, 2); }
    function lim(i) { var b = (o.bounds || [o.x.domain, o.y.domain])[i]; return [Math.min(b[0], b[1]), Math.max(b[0], b[1])]; }
    function snap(v, i) { var s = steps()[i], b = lim(i); return +Kit.clamp(Math.round(v / s) * s, b[0], b[1]).toFixed(10); }
    function move(id, nx, ny) {
      var c = cur[id];
      nx = c.drag === 'y' ? c.x : snap(nx, 0); ny = c.drag === 'x' ? c.y : snap(ny, 1);
      if (nx !== c.x || ny !== c.y) o.onMove(id, nx, ny);
    }
    function make(p) {
      var g = V.el('g', { class: 'k-pt' }, root), r = p.r || 6.5, e = { g: g };
      V.el('circle', { class: 'k-svg-ring', r: r + 4.5 }, g);
      V.el('circle', { class: 'k-halo k-pt__halo', r: r * 2.2 }, g);
      if (p.drag != null && o.onMove) {
        e.hit = V.el('circle', { r: 22, fill: 'transparent' }, g);
        g.addEventListener('pointerdown', function (ev) {
          var c = cur[p.id];
          if (ev.button || !c.drag) return;
          var q = V.point(svg, ev);
          drag = { id: p.id, dx: q.x - o.x(c.x), dy: q.y - o.y(c.y) };
          ev.preventDefault(); g.focus({ preventScroll: true }); g.setPointerCapture(ev.pointerId); g.classList.add('is-drag');
        });
        g.addEventListener('touchstart', function (ev) { if (cur[p.id].drag && ev.cancelable) ev.preventDefault(); }, { passive: false });   // Chromium bỏ qua touch-action trên phần tử con của SVG
        g.addEventListener('pointermove', function (ev) {
          if (!drag || drag.id !== p.id) return;
          var q = V.point(svg, ev);
          move(p.id, o.x.invert(q.x - drag.dx), o.y.invert(q.y - drag.dy));
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { g.addEventListener(n, function () { if (!drag) return; drag = null; g.classList.remove('is-drag'); if (o.onEnd) o.onEnd(p.id); }); });
        g.addEventListener('keydown', function (ev) {
          var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[ev.key], c = cur[p.id], s = steps(), k = ev.shiftKey ? 5 : 1;
          if (!d || !c.drag || ev.ctrlKey || ev.metaKey || ev.altKey) return;
          ev.preventDefault();
          if (c.drag === 'x' && d[1]) d = [d[1], 0]; else if (c.drag === 'y' && d[0]) d = [0, d[0]];   // một chiều: ↑ → tăng, ↓ ← giảm
          move(p.id, c.x + d[0] * s[0] * k, c.y + d[1] * s[1] * k);
        });
      }
      V.marker(g, p.mark || 'dot', 0, 0, { r: r, color: 'inherit' }).style.removeProperty('--c');
      return e;
    }
    function a11y(e, p) {
      var on = !!(p.drag && e.hit), one = p.drag === 'x' || p.drag === 'y', i = p.drag === 'y' ? 1 : 0, v = i ? p.y : p.x, b = lim(i);
      e.g.classList.toggle('k-pt--drag', on);
      var a = on ? { tabindex: 0, role: one ? 'slider' : 'button', 'aria-roledescription': one ? null : 'draggable point',
        'aria-label': (p.aria || p.label || p.id) + (one ? '' : ' ' + fmt(p.x, p.y) + ', arrow keys move it'),
        'aria-valuenow': one ? v : null, 'aria-valuemin': one ? b[0] : null, 'aria-valuemax': one ? b[1] : null, 'aria-valuetext': one ? V.fmt(v) : null } : { tabindex: null, role: null, 'aria-roledescription': null, 'aria-label': null, 'aria-valuenow': null, 'aria-valuemin': null, 'aria-valuemax': null, 'aria-valuetext': null };
      Object.keys(a).forEach(function (k) { if (a[k] == null) e.g.removeAttribute(k); else e.g.setAttribute(k, a[k]); });
      if (on) V.live(e.g);
    }
    function update(list, a) {
      if (list) points = list;
      if (a) o = Object.assign({}, o, a);
      var seen = {}, x = o.x, y = o.y;
      points.forEach(function (p) {
        seen[p.id] = 1; cur[p.id] = p;
        var e = els[p.id] || (els[p.id] = make(p));
        e.g.setAttribute('transform', 'translate(' + x(p.x).toFixed(2) + ',' + y(p.y).toFixed(2) + ')');
        e.g.style.setProperty('--c', V.css(p.color || 'c1'));
        e.g.classList.toggle('is-on', !!p.on);
        e.g.classList.toggle('is-dim', !!p.dim);
        a11y(e, p);
      });
      Object.keys(els).forEach(function (k) { if (!seen[k]) { els[k].g.remove(); delete els[k]; delete cur[k]; } });
      var items = points.map(function (p) { return { key: p.id, x: x(p.x), y: y(p.y), r: p.gap || (p.r || 6.5) * (p.on ? 2.2 : 1), text: p.label, prefer: p.prefer, dim: p.dim, class: p.labelClass, color: p.labelColor && V.css(p.labelColor) }; });
      var av = { box: o.box || { x0: x.range[0], x1: x.range[1], y0: y.range[0], y1: y.range[1] }, segs: o.segs,
        boxes: (o.boxes || []).concat(items.map(function (i) { return { x: i.x, y: i.y, r: i.r + 1 }; })) };
      if (labels) labels.update(items, av); else labels = V.labels(parent, items, av);
    }
    update();
    return { el: root, update: update };
  };
})(window.Kit);
