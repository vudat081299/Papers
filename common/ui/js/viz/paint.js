/* viz/paint.js — các mảnh vẽ chung của mọi hình (cùng nét với hình thu nhỏ ở gallery-thumbs.js). Màu nhận tên token ('c2'), var() hoặc màu CSS;
   mọi màu viết ra dạng CSS nên đổi theme, đổi bảng màu không phải vẽ lại. Gradient nằm ngay trong parent: V.clear(parent) là sạch.
   V.grad(parent, [[vị trí, màu, độ đục]…], [x1, y1, x2, y2] | 'x' | 'y') → 'url(#id)' ('y' mặc định: trên → dưới của chính hình được tô).
   V.fade(parent, color, a = .26, b = 0) → vùng tô nhạt dần xuống dưới. V.tone(parent, color, 'x' | 'y') → cột / thanh đặc, đổi sắc nhẹ dọc chiều dài.
   V.tint(color, %) → màu pha với nền thẻ (nền nhạt của một màu).
   V.halo(parent, x, y, {r, color}) — quầng quanh điểm đang nói tới (chỉ quầng; chấm: V.marker(…, {halo: true})).
   V.card(parent, x, y, w, h, {r, fill, stroke, width, dash, shadow}) → <rect> thẻ viền mảnh, bóng mỏng. V.dashFrame(parent, x, y, w, h, {color, r, sheets}) → khung bao nét đứt;
     sheets: 1–2 tờ xếp sau (phần lặp lại × N).
   V.meter(parent, x, y, w, h, v, {color, track}) — thanh tải: ray nhạt + phần đầy v ∈ [0, 1].
   V.chip(parent, x, y, text, {color, solid, class, h}) → <g> viên chữ canh giữa tại (x, y), rộng theo chữ. V.bracket(parent, x, y, w, h) — ngoặc vuông của ma trận.
   V.bez(parent, x1, y1, x2, y2, {color, width, dash, opacity, vertical, flow, head}) — dây cong nối hai điểm; flow: đậm dần về đích; head: có đầu mũi tên.
   V.hop(parent, x1, y1, x2, y2, {color, lift}) — bước nhảy nét đứt giữa hai điểm (gradient descent).
   V.ribbon(parent, [x, y0, y1], [x, y0, y1], {color, from, to, vertical, straight}) — dải nối mờ từ một cạnh sang một cạnh khác (hàng của ma trận → vector, hai token → token vừa gộp).
     vertical: hai cạnh nằm ngang, ghi [y, x0, x1]. from / to: độ đục hai đầu (mặc định .3 → .07). straight: tia thẳng (khung trượt → ô ra).
     Dời dải đã vẽ: el.setAttribute('d', V.ribbon.d(a, b, o)) — trượt mượt sang chỗ mới. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  function n2(v) { return +(+v).toFixed(2); }
  V.tint = function (c, p) { return 'color-mix(in oklab, ' + V.css(c) + ' ' + p + '%, var(--viz-card))'; };
  V.grad = function (parent, stops, dir) {
    var key = JSON.stringify([stops, dir]), memo = parent.__kGrad || (parent.__kGrad = {});
    if (memo[key] && memo[key].parentNode === parent) return 'url(#' + memo[key].id + ')';
    var a = { id: Kit.uid('k-grad') };
    if (Array.isArray(dir)) { a.gradientUnits = 'userSpaceOnUse'; ['x1', 'y1', 'x2', 'y2'].forEach(function (k, i) { a[k] = n2(dir[i]); }); }
    else if (dir !== 'x') { a.x2 = 0; a.y2 = 1; }
    var g = memo[key] = V.el('linearGradient', a);
    stops.forEach(function (s) { V.el('stop', { offset: s[0], style: 'stop-color: ' + V.css(s[1]) + (s[2] == null ? '' : '; stop-opacity: ' + s[2]) }, g); });
    parent.insertBefore(g, parent.firstChild);
    return 'url(#' + a.id + ')';
  };
  V.fade = function (parent, c, a, b) { return V.grad(parent, [[0, c, a == null ? .26 : a], [1, c, b || 0]]); };
  V.tone = function (parent, c, dir) { var lo = V.tint(c, 72); return V.grad(parent, dir === 'x' ? [[0, lo], [1, c]] : [[0, c], [1, lo]], dir); };
  V.halo = function (parent, x, y, o) {
    o = o || {};
    return V.el('circle', { class: 'k-halo', cx: x, cy: y, r: (o.r || 5.5) * 2.2, style: '--c: ' + V.css(o.color || 'c2') }, parent);
  };
  V.card = function (parent, x, y, w, h, o) {
    o = o || {};
    var r = o.r == null ? 7 : o.r;
    if (o.shadow !== false) [[2.6, .5], [1.1, 1]].forEach(function (s) { V.el('rect', { class: 'k-shadow', x: x, y: y + s[0], width: w, height: h, rx: r, 'fill-opacity': s[1] }, parent); });
    return V.el('rect', { class: 'k-vcard' + (o.class ? ' ' + o.class : ''), x: x, y: y, width: w, height: h, rx: r, 'stroke-dasharray': o.dash || null,
      style: { fill: V.css(o.fill) || '', stroke: V.css(o.stroke) || '', strokeWidth: o.width || '' } }, parent);
  };
  V.dashFrame = function (parent, x, y, w, h, o) {
    o = o || {};
    var c = V.css(o.color || 'viz-3'), r = o.r == null ? 10 : o.r;
    for (var i = o.sheets || 0; i > 0; i--) V.el('rect', { x: x + 4 * i, y: y + 5 * i, width: w, height: h, rx: r, fill: 'none', stroke: c, 'stroke-opacity': i > 1 ? .28 : .5 }, parent);
    return V.el('rect', { class: 'k-dashframe', x: x, y: y, width: w, height: h, rx: r, style: '--c: ' + c }, parent);
  };
  V.meter = function (parent, x, y, w, h, v, o) {
    o = o || {};
    var r = Math.min(h / 2, 4), k = Kit.clamp(v, 0, 1) * w;
    V.el('rect', { class: 'k-track', x: x, y: y, width: w, height: h, rx: r }, parent);
    return V.el('rect', { x: x, y: y, width: n2(k), height: h, rx: Math.min(r, k / 2), fill: V.tone(parent, o.color || 'c1', 'x') }, parent);
  };
  V.chip = function (parent, x, y, text, o) {
    o = o || {};
    var g = V.el('g', { class: 'k-vchip' + (o.solid ? ' k-vchip--solid' : ''), style: '--c: ' + V.css(o.color || 'c1') }, parent);
    var t = V.text(g, x, y, V.minus(text), { 'text-anchor': 'middle', class: o.class || 'k-t-mono' }), b = V.textBox(t), h = Math.max(o.h || 20, b.h + 5), w = b.w + 14;
    t.setAttribute('y', n2(y + b.dy));
    g.insertBefore(V.el('rect', { x: n2(x - w / 2), y: n2(y - h / 2), width: n2(w), height: h, rx: h / 2 }), t);
    return g;
  };
  V.bracket = function (parent, x, y, w, h) {
    return V.el('path', { class: 'k-bracket', d: 'M' + (x + 5) + ',' + y + 'H' + x + 'V' + (y + h) + 'H' + (x + 5) + 'M' + (x + w - 5) + ',' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + (x + w - 5) }, parent);
  };
  V.bez = function (parent, x1, y1, x2, y2, o) {
    o = o || {};
    var v = o.vertical, w = o.width || 1.6, hd = o.head ? Math.max(8, w * 1.6 + 5) : 0, s = Math.sign(v ? y2 - y1 : x2 - x1) || 1, c = V.css(o.color || 'c1');
    var ex = v ? x2 : x2 - s * hd * .8, ey = v ? y2 - s * hd * .8 : y2, m = v ? (y1 + ey) / 2 : (x1 + ex) / 2, g = hd ? V.el('g', null, parent) : parent;
    var p = V.el('path', { d: 'M' + n2(x1) + ',' + n2(y1) + 'C' + (v ? [x1, m, x2, m] : [m, y1, m, y2]).map(n2).join(',') + ',' + n2(ex) + ',' + n2(ey), fill: 'none', 'stroke-width': w, 'stroke-linecap': 'round',
      class: o.dash ? 'k-dash-flow' : null, 'stroke-dasharray': o.dash || null, 'stroke-opacity': o.opacity == null ? null : o.opacity, style: { stroke: o.flow ? V.grad(parent, [[0, V.tint(c, 45)], [1, c]], [x1, y1, v ? x1 : x2, v ? y2 : y1]) : c } }, g);
    if (hd) V.vector(g, v ? x2 : x2 - s * (hd + .1), v ? y2 - s * (hd + .1) : y2, x2, y2, { color: c, width: w, head: hd, opacity: o.opacity });
    return hd ? g : p;
  };
  V.hop = function (parent, x1, y1, x2, y2, o) {
    o = o || {};
    var lift = o.lift == null ? Math.min(12, Math.hypot(x2 - x1, y2 - y1) * .22) : o.lift;
    return V.el('path', { class: 'k-hop k-dash-flow', d: 'M' + n2(x1) + ',' + n2(y1) + 'Q' + n2(x1 + (x2 - x1) * .75) + ',' + n2(Math.min(y1, y2 + (y1 - y2) * .85) - lift) + ' ' + n2(x2) + ',' + n2(y2), style: '--c: ' + V.css(o.color || 'c2') }, parent);
  };
  function ribbon(a, b, o) {
    var v = o.vertical, m = (a[0] + b[0]) / 2, p = function (s, t) { return (v ? [t, s] : [s, t]).map(n2).join(','); };
    var go = function (s, t, s2, t2) { return o.straight ? 'L' + p(s2, t2) : 'C' + p(m, t) + ' ' + p(m, t2) + ' ' + p(s2, t2); };
    return 'M' + p(a[0], a[1]) + go(a[0], a[1], b[0], b[1]) + 'L' + p(b[0], b[2]) + go(b[0], b[2], a[0], a[2]) + 'Z';
  }
  V.ribbon = function (parent, a, b, o) {
    o = o || {};
    var v = o.vertical;
    return V.el('path', { class: 'k-ribbon', d: ribbon(a, b, o), fill: V.grad(parent, [[0, o.color || 'c3', o.from == null ? .3 : o.from], [1, o.color || 'c3', o.to == null ? .07 : o.to]], v ? [0, a[0], 0, b[0]] : [a[0], 0, b[0], 0]) }, parent);
  };
  V.ribbon.d = function (a, b, o) { return ribbon(a, b, o || {}); };
})(window.Kit);
