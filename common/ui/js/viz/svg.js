/* viz/svg.js — dựng SVG / canvas và tooltip nhỏ trong khung viz.
   Xuất: V.svg(container, {w, h, label, palette}) → <svg class="k-svg" viewBox="0 0 w h"> co giãn theo bề rộng; palette: bảng màu riêng của svg này (V.palette);
   V.el(tag, attrs, parent) → phần tử SVG (có tabindex: svg thành role="group"; gắn tabindex sau thì gọi V.live(phần tử)); V.text(parent, x, y, str, attrs); V.clear(node); V.defs(svg) → <defs> của svg;
   V.canvas(container, {h, label}) → {canvas, ctx, w, h, resize()} (nét theo devicePixelRatio, tự đo lại khi đổi cỡ);
   V.tip(stage) → {show(x, y, text), hide()} — x, y tính theo pixel trong stage. */
(function (Kit) {
  'use strict';
  var V = Kit.viz, NS = 'http://www.w3.org/2000/svg';
  V.el = function (tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === 'text') e.textContent = v;
      else if (k === 'class') e.setAttribute('class', v);
      else if (k === 'style' && typeof v === 'object') Object.keys(v).forEach(function (p) { e.style[p] = v[p]; });
      else e.setAttribute(k, v);
    });
    if (parent) parent.appendChild(e);
    if (e.hasAttribute('tabindex')) V.live(e);
    return e;
  };
  /** Phần tử trong svg nhận được focus: svg đổi role img → group, vì img che mọi thứ bên trong khỏi trình đọc màn hình. */
  V.live = function (e) {
    var s = e.ownerSVGElement;
    if (s && s.getAttribute('role') === 'img') s.setAttribute('role', 'group');
  };
  V.text = function (parent, x, y, str, attrs) {
    return V.el('text', Object.assign({ x: x, y: y, text: str }, attrs || {}), parent);
  };
  /** <defs> con trực tiếp của svg (tạo nếu chưa có) — nơi marker.js, clip.js đặt định nghĩa. */
  V.defs = function (svg) { return svg.querySelector(':scope > defs') || V.el('defs', null, svg); };
  V.clear = function (n) { if (n) n.__kGrad = null; while (n && n.firstChild) n.removeChild(n.firstChild); return n; };
  V.svg = function (container, o) {
    o = o || {};
    var w = o.w || 640, h = o.h || 360;
    var s = V.el('svg', { class: 'k-svg', viewBox: '0 0 ' + w + ' ' + h, width: w, height: h, role: 'img', 'aria-label': o.label || Kit.t('Visualization'), preserveAspectRatio: 'xMidYMid meet' });
    s.style.width = '100%'; s.style.height = 'auto';
    if (o.maxH) s.style.maxHeight = o.maxH + 'px';
    if (o.palette) V.setPalette(s, o.palette);
    if (container) container.appendChild(s);
    s.W = w; s.H = h;
    return s;
  };
  V.canvas = function (container, o) {
    o = o || {};
    var c = document.createElement('canvas');
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', o.label || Kit.t('Visualization'));
    c.style.width = '100%';
    c.style.height = (o.h || 320) + 'px';
    container.appendChild(c);
    var api = { canvas: c, ctx: c.getContext('2d'), w: 0, h: 0, onResize: null };
    api.resize = function () {
      var r = c.getBoundingClientRect(), d = window.devicePixelRatio || 1;
      api.w = r.width; api.h = r.height;
      c.width = Math.round(r.width * d); c.height = Math.round(r.height * d);
      api.ctx.setTransform(d, 0, 0, d, 0, 0);
      if (api.onResize) api.onResize(api);
    };
    new ResizeObserver(function () { api.resize(); }).observe(c);
    api.resize();
    return api;
  };
  V.tip = function (stage) {
    var t = Kit.h('div', { class: 'k-viz-tip', hidden: true });
    if (getComputedStyle(stage).position === 'static') stage.style.position = 'relative';
    stage.appendChild(t);
    return {
      show: function (x, y, text) { t.textContent = text; t.hidden = false; t.style.left = x + 'px'; t.style.top = y + 'px'; },
      hide: function () { t.hidden = true; }
    };
  };
  /** Toạ độ sự kiện chuột → toạ độ viewBox của svg. */
  V.point = function (svg, e) {
    var r = svg.getBoundingClientRect();
    return { x: (e.clientX - r.left) * svg.W / r.width, y: (e.clientY - r.top) * svg.H / r.height, px: e.clientX - r.left, py: e.clientY - r.top };
  };
})(window.Kit);
