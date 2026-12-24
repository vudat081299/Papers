/* viz/graph.js — đồ thị node – cạnh có hướng: mạng neuron, computational graph (forward / backward), định tuyến hai phía (MoE).
   const g = V.graph(svg, nodes, edges, {arrow, box, curve});
   node: {id, x, y, text, sub, shape: 'circle' (mặc định) | 'box' | 'pill', r, w, h, color, on, dim, io, bar, note, onClick, pressed, aria}
     x, y: tâm (viewBox); text đậm, sub dòng nhỏ dưới; ô tự nở khi chữ dài hơn. on: đang nói tới (viền + nền màu color, mặc định c2, có quầng); io: ô vào / ra (viền xám);
     op: phép tính (nền ngọc nhạt) — tự nhận khi text là một dấu × + σ… và không có sub. pill có color: chấm màu trước chữ.
     bar: {v, max, cap, color, over}: hộp có thanh tải (text trái, sub phải, note dưới thanh); phần vượt cap và vạch ở cap màu over (mặc định danger).
     level: 0…1 — lõi tròn tô theo thang ngọc (activation của neuron), text nằm trên lõi; on: lõi màu điểm. Màu lõi tính lúc vẽ: gọi lại g.update() trong V.onTheme.
     onClick(id): node bấm được bằng chuột, chạm, Enter / Space, có vòng focus; pressed: aria-pressed.
   edge: {from, to, id, text, text2, color, color2, weight, width, dash, curve, bend, arrow, opacity, on, dim}; id mặc định "from-to".
     text nằm phía trên (cạnh dọc: bên trái), text2 phía ngược lại, đặt theo pháp tuyến của cạnh và tránh node, cạnh, nhãn khác;
     hết chỗ sát cạnh thì lùi ra xa và có vạch dẫn.
     weight: số có dấu → nét dày theo |weight|, c1 dương / c2 âm, text mặc định là chính số ấy.
     curve: true — cong ngang giữa hai cột node, đậm dần về đích; nhiều cạnh vào / ra cùng một node tự xoè chỗ cắm (o.curve: cho mọi cạnh).
     arrow: false bỏ đầu mũi tên, 'dot' — chấm tròn ở đầu tới (cạnh curve).
     bend: n — cung lệch n đơn vị khỏi đường nối (dương: lên trên khi đi sang phải), cho gradient chạy ngược, lối tắt.
   g.update({nodes: {id: {…}}, edges: {id: {…}}}) — vá thuộc tính (cả x, y) rồi vẽ lại tại chỗ, không mất focus.
     g.setEdges(edges): thay cả danh sách cạnh (định tuyến đổi). g.nodes[id], g.edges[id]: phần tử <g>.
   o.arrow: false bỏ đầu mũi tên; o.box: vùng được đặt nhãn. Màu là token CSS nên tự đổi theo theme. CSS: viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  function set(el, a) { Object.keys(a).forEach(function (k) { if (a[k] == null) el.removeAttribute(k); else el.setAttribute(k, a[k]); }); }
  function isRound(n) { return !n.shape || n.shape === 'circle'; }
  V.graph = function (svg, nodes, edges, o) {
    o = o || {};
    var root = V.el('g', { class: 'k-graph' }, svg);
    var gE = V.el('g', null, root), gN = V.el('g', null, root), N = {}, E = {}, elN = {}, elE = {}, S = {}, labels = null;

    nodes.forEach(function (n) {
      N[n.id] = Object.assign({}, n);
      var g = elN[n.id] = V.el('g', { class: 'k-gnode' }, gN), tag = isRound(n) ? 'circle' : 'rect';
      S[n.id] = { ring: V.el(tag, { class: 'k-svg-ring' }, g), halo: V.el(tag, { class: 'k-halo k-gnode__halo' }, g), shadow: V.el(tag, { class: 'k-shadow' }, g), shape: V.el(tag, { class: 'k-gnode__shape' }, g), lv: V.el('circle', { class: 'k-gnode__lv', 'pointer-events': 'none' }, g), bar: V.el('g', null, g),
        t: V.text(g, 0, 0, '', { 'text-anchor': 'middle', class: 'k-t-strong' }), s: V.text(g, 0, 0, '', { 'text-anchor': 'middle', class: 'k-t-mono' }) };
      if (!n.onClick) return;
      set(g, { tabindex: 0, role: 'button' });
      V.live(g);
      g.classList.add('k-gnode--btn');
      g.addEventListener('click', function () { N[n.id].onClick(n.id); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); N[n.id].onClick(n.id); } });
    });
    function addEdges(list) {
      E = {}; elE = {}; V.clear(gE);
      list.forEach(function (e) {
        e = Object.assign({ id: e.from + '-' + e.to, curve: o.curve }, e);
        E[e.id] = e; elE[e.id] = V.el('g', { class: 'k-gedge' }, gE);
      });
    }

    function drawNode(n) {
      var s = S[n.id], g = elN[n.id], two = n.sub != null && n.sub !== '';
      s.t.textContent = n.text == null ? '' : V.minus(n.text); s.s.textContent = two ? V.minus(n.sub) : '';
      var bt = V.textBox(s.t), bs = two ? V.textBox(s.s) : { w: 0, h: 0, dy: 0 }, tw = Math.max(bt.w, bs.w), th = bt.h + (two ? bs.h - 1 : 0);
      if (isRound(n)) {
        n._r = Math.max(n.r || 22, Math.hypot(tw, th * 0.6) / 2 + (n.level == null ? 4 : 6));
        set(s.shape, { cx: n.x, cy: n.y, r: n._r }); set(s.ring, { cx: n.x, cy: n.y, r: n._r + 4 });
        set(s.halo, { cx: n.x, cy: n.y, r: n._r + Math.min(9, n._r * .5) }); set(s.shadow, { cx: n.x, cy: n.y + 2, r: n._r });
        var lv = n.level == null ? null : n.on ? V.colors(svg)[(n.color || 'c2') === 'c2' ? 'hot' : 'v3'] : V.seq(n.level, svg);
        set(s.lv, { cx: n.x, cy: n.y, r: lv ? n._r - 4.5 : 0 }); s.lv.style.fill = lv || ''; s.t.style.fill = lv ? V.inkOn(lv) : '';
      } else {
        n._w = Math.max(n.w || 64, n.bar ? bt.w + bs.w + 32 : tw + 16); n._h = Math.max(n.h || 34, n.bar ? bt.h + (n.note ? bt.h : 0) + 32 : th + 8);
        var rx = n.shape === 'pill' ? n._h / 2 : 7, L = n.x - n._w / 2, T = n.y - n._h / 2;
        set(s.shape, { x: L, y: T, width: n._w, height: n._h, rx: rx });
        set(s.ring, { x: L - 4, y: T - 4, width: n._w + 8, height: n._h + 8, rx: rx + 4 });
        set(s.halo, { x: L - 6, y: T - 6, width: n._w + 12, height: n._h + 12, rx: rx + 6 }); set(s.shadow, { x: L, y: T + 2, width: n._w, height: n._h, rx: rx });
      }
      V.clear(s.bar);
      if (n.bar) {
        var b = n.bar, bw = n._w - 20, top = T + (n._h - bt.h * (n.note ? 2 : 1) - 20) / 2, by = top + bt.h + 6, cap = b.cap == null ? b.max : Math.min(b.cap, b.max), px = function (v) { return bw * Kit.clamp(v / b.max, 0, 1); };
        V.el('rect', { x: L + 10, y: by, width: bw, height: 9, rx: 4, class: 'k-track' }, s.bar);
        V.el('rect', { x: L + 10, y: by, width: px(Math.min(b.v, cap)), height: 9, rx: 4, fill: V.tone(s.bar, b.color || n.color || 'c1', 'x') }, s.bar);
        if (b.v > cap) V.el('rect', { x: L + 10 + px(cap), y: by, width: px(b.v) - px(cap), height: 9, rx: 4, fill: V.css(b.over || 'danger'), 'fill-opacity': b.over ? 0.4 : 0.6 }, s.bar);
        if (b.cap != null) V.el('line', { x1: L + 10 + px(cap), x2: L + 10 + px(cap), y1: by - 4, y2: by + 13, stroke: V.css(b.over || 'danger'), 'stroke-width': b.over ? 1.5 : 2, 'stroke-linecap': 'round' }, s.bar);
        if (n.note) { var nt = V.text(s.bar, L + 10, 0, n.note, { class: 'k-t-mono' }); set(nt, { y: by + 15 + bt.h / 2 + V.textBox(nt).dy }); }
        set(s.t, { x: L + 10, y: top + bt.h / 2 + bt.dy, 'text-anchor': 'start' });
        set(s.s, { x: L + n._w - 10, y: top + bt.h / 2 + bs.dy, 'text-anchor': 'end' });
      } else {
        var dot = n.shape === 'pill' && n.color && n._w - tw >= 26;   // chấm màu nằm giữa mép trái và chữ
        if (dot) V.el('circle', { class: 'k-gnode__dot', cx: n.x - n._w / 2 + 12, cy: n.y, r: 3.5 }, s.bar);
        set(s.t, { x: n.x + (dot ? 5 : 0), y: n.y - (two ? (bs.h - 1) / 2 : 0) + bt.dy });
        set(s.s, { x: n.x, y: n.y + (bt.h - 1) / 2 + bs.dy });
      }
      if (n.color || n.on) g.style.setProperty('--c', V.css(n.color || 'c2'));
      g.classList.toggle('k-gnode--op', n.op == null ? isRound(n) && !two && /^[×+·∗−σ∑⊕⊙]$/.test(n.text || '') : !!n.op);
      g.classList.toggle('k-gnode--lv', n.level != null);
      g.classList.toggle('k-gnode--card', !!n.bar || n.shape === 'pill');
      g.classList.toggle('is-on', !!n.on); g.classList.toggle('is-dim', !!n.dim); g.classList.toggle('k-gnode--io', !!n.io);
      set(g, { 'aria-label': n.onClick ? n.aria || [n.text, n.sub].filter(Boolean).join(', ') : null, 'aria-pressed': n.onClick && n.pressed != null ? String(!!n.pressed) : null });
    }
    function reach(n, ux, uy) {   // từ tâm node tới mép theo hướng (ux, uy)
      if (n._r) return n._r;
      return Math.min(Math.abs(ux) > 1e-6 ? n._w / 2 / Math.abs(ux) : 1e9, Math.abs(uy) > 1e-6 ? n._h / 2 / Math.abs(uy) : 1e9);
    }
    /** Cạnh cong vào / ra cùng một node: xếp theo độ cao của đầu kia, cách nhau tối đa 8. */
    function ports() {
      [['from', 'to', '_y1'], ['to', 'from', '_y2']].forEach(function (d) {
        var by = {};
        Object.keys(E).forEach(function (k) { var e = E[k]; if (e.curve) (by[e[d[0]]] = by[e[d[0]]] || []).push(e); });
        Object.keys(by).forEach(function (id) {
          var n = N[id], h = 2 * (n._r ? n._r * 0.7 : n._h / 2) - 12, L = by[id].sort(function (a, b) { return N[a[d[1]]].y - N[b[d[1]]].y; }), gap = L.length > 1 ? Math.min(8, h / (L.length - 1)) : 0;
          L.forEach(function (e, i) { e[d[2]] = n.y + (i - (L.length - 1) / 2) * gap; });
        });
      });
    }
    function drawEdge(e) {
      var a = N[e.from], b = N[e.to], g = V.clear(elE[e.id]), arrow = e.arrow == null ? o.arrow !== false : e.arrow;
      var tipDot = arrow === 'dot'; if (tipDot) arrow = false;
      var w = e.width || (e.weight != null ? Math.min(8, 1 + 2.5 * Math.abs(e.weight)) : 1.6) * (e.on ? 1.5 : 1);
      var col = V.css(e.color || (e.weight != null ? (e.weight < 0 ? 'c2' : 'c1') : e.on ? 'c1' : 'viz-axis')), hd = arrow ? Math.max(9, w * 1.6 + 5) : 0;
      var P;
      if (e.curve) {
        var sx = b.x >= a.x ? 1 : -1, x1 = a.x + sx * reach(a, 1, 0), x2 = b.x - sx * (reach(b, 1, 0) + 2), xe = x2 - sx * hd * 0.8, mx = (x1 + xe) / 2, y1 = e._y1, y2 = e._y2;
        P = V.range(17).map(function (i) { var t = i / 16, u = 1 - t; return [u * u * u * x1 + 3 * u * t * mx + t * t * t * xe, y1 + (y2 - y1) * (3 * t * t - 2 * t * t * t)]; });
        V.el('path', { d: 'M' + x1 + ',' + y1 + ' C' + mx + ',' + y1 + ' ' + mx + ',' + y2 + ' ' + xe + ',' + y2, fill: 'none', stroke: e.dash ? col : V.grad(g, [[0, V.tint(col, 48)], [.8, col]], [x1, y1, xe, y1]), 'stroke-width': w, class: e.dash ? 'k-dash-flow' : null, 'stroke-dasharray': e.dash || null, 'stroke-linecap': 'round' }, g);
        if (arrow) V.vector(g, x2 - sx * (hd + 0.1), y2, x2, y2, { color: col, width: w, head: hd });
        if (tipDot) V.el('circle', { cx: xe, cy: y2, r: Math.max(2.4, w * .75), style: 'fill: ' + col }, g);
      } else if (e.bend) {
        var D0 = Math.hypot(b.x - a.x, b.y - a.y) || 1, vx = (b.x - a.x) / D0, vy = (b.y - a.y) / D0, qx = (a.x + b.x) / 2 + vy * e.bend * 2, qy = (a.y + b.y) / 2 - vx * e.bend * 2;
        var end = function (n, r) { var d = Math.hypot(qx - n.x, qy - n.y) || 1, ux = (qx - n.x) / d, uy = (qy - n.y) / d, k = reach(n, ux, uy) + r; return [n.x + ux * k, n.y + uy * k, ux, uy]; };
        var p1 = end(a, 2), p2 = end(b, 3), h2 = hd * .8, e2 = [p2[0] + p2[2] * h2, p2[1] + p2[3] * h2];
        P = V.range(17).map(function (i) { var t = i / 16, u = 1 - t; return [u * u * p1[0] + 2 * u * t * qx + t * t * e2[0], u * u * p1[1] + 2 * u * t * qy + t * t * e2[1]]; });
        V.el('path', { d: 'M' + P[0] + 'Q' + qx + ',' + qy + ' ' + e2, fill: 'none', stroke: col, 'stroke-width': w, class: e.dash ? 'k-dash-flow' : null, 'stroke-dasharray': e.dash || null, 'stroke-linecap': 'round' }, g);
        if (arrow) V.vector(g, p2[0] + p2[2] * (hd + .1), p2[1] + p2[3] * (hd + .1), p2[0], p2[1], { color: col, width: w, head: hd });
      } else {
        var L = Math.hypot(b.x - a.x, b.y - a.y) || 1, ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, r1 = reach(a, ux, uy) + 1, r2 = reach(b, ux, uy) + 2;
        P = [[a.x + ux * r1, a.y + uy * r1], [b.x - ux * r2, b.y - uy * r2]];
        if (arrow) hd = Math.min(hd, Math.max(4, (L - r1 - r2) * 0.7));   // cạnh rất ngắn: đầu mũi tên nhỏ lại, không biến mất
        V.vector(g, P[0][0], P[0][1], P[1][0], P[1][1], { color: col, width: w, dash: e.dash, head: hd });
      }
      g.style.opacity = e.opacity == null || e.dim ? '' : e.opacity;
      g.classList.toggle('is-dim', !!e.dim);
      if (e.on) gE.appendChild(g);
      e._p = P; e._w = w; e._c = col;
    }
    /** Chỗ đặt nhãn: dọc theo cạnh, hai phía, lùi theo pháp tuyến đúng bằng nửa hộp chữ chiếu lên pháp tuyến. */
    function cands(e, side) {
      return function (it, w, h) {
        var out = [], P = e._p;
        [0.5, 0.4, 0.6, 0.3, 0.7, 0.2, 0.8].forEach(function (t) {
          var k = Math.min(P.length - 2, Math.floor(t * (P.length - 1))), f = t * (P.length - 1) - k, a = P[k], b = P[k + 1];
          var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
          if (ny > 0.02 || Math.abs(ny) <= 0.02 && nx > 0) { nx = -nx; ny = -ny; }   // pháp tuyến hướng lên (cạnh dọc: sang trái)
          [1, -1].forEach(function (s) {
            [0, 5, 10, 16, 22, 36, 54, 74].forEach(function (ext, i) {
              var d = (w * Math.abs(nx) + h * Math.abs(ny)) / 2 + e._w / 2 + 3 + ext;
              out.push({ id: t + '/' + s + '/' + i, far: ext > 22, ax: a[0] + dx * f, ay: a[1] + dy * f, x: a[0] + dx * f + nx * s * d, y: a[1] + dy * f + ny * s * d, cost: Math.abs(t - 0.5) * 24 + ext * 1.1 + (s === side ? 0 : 16) });
            });
          });
        });
        return out;
      };
    }
    function draw() {
      Object.keys(N).forEach(function (k) { drawNode(N[k]); });
      ports();
      Object.keys(E).forEach(function (k) { drawEdge(E[k]); });
      var items = [], segs = [];
      Object.keys(E).forEach(function (k) {
        var e = E[k], txt = e.text == null && e.weight != null ? V.fmt(e.weight) : e.text;
        for (var i = 1; i < e._p.length; i++) segs.push(e._p[i - 1].concat(e._p[i], e._w));
        items.push({ key: k, text: txt, color: e.color || (e.weight != null ? e._c : 'c1'), class: 'k-t-mono k-gedge__t', dim: e.dim, cands: cands(e, 1) },
          { key: k + ' 2', text: e.text2, color: e.color2 || 'c2', class: 'k-t-mono k-gedge__t', dim: e.dim, cands: cands(e, -1) });
      });
      var a = { segs: segs, boxes: Object.keys(N).map(function (k) {
        var n = N[k];
        return n._r ? { x: n.x, y: n.y, r: n._r + 2 } : { x0: n.x - n._w / 2 - 2, x1: n.x + n._w / 2 + 2, y0: n.y - n._h / 2 - 2, y1: n.y + n._h / 2 + 2 };
      }) };
      if (labels) labels.update(items, a); else labels = V.labels(root, items, Object.assign({ box: o.box }, a));
    }
    addEdges(edges);
    draw();
    V.onFontK(svg, root, draw);
    var api = {
      el: root, nodes: elN, edges: elE,
      update: function (p) {
        Object.keys((p && p.nodes) || {}).forEach(function (k) { Object.assign(N[k], p.nodes[k]); });
        Object.keys((p && p.edges) || {}).forEach(function (k) { Object.assign(E[k], p.edges[k]); });
        draw();
      },
      setEdges: function (list) { addEdges(list); api.edges = elE; draw(); }
    };
    return api;
  };
})(window.Kit);
