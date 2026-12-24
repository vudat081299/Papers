/* core/dom.js — tiện ích DOM dùng chung. Xuất: Kit.$, Kit.$$, Kit.h, Kit.slug, Kit.uid, Kit.clamp, Kit.icon, Kit.px, Kit.snap. */
(function (Kit) {
  'use strict';
  Kit.$ = function (sel, root) { return (root || document).querySelector(sel); };
  Kit.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  /** Kit.h('button', {class: 'k-btn', type: 'button', onclick: fn}, 'Text' | Node | [..]) → Element.
      Thuộc tính bắt đầu bằng "on" là sự kiện; "html" gán innerHTML (chỉ dùng cho chuỗi tin cậy). */
  Kit.h = function (tag, attrs, children) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'text') el.textContent = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    append(el, children);
    return el;
  };
  function append(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { append(el, x); });
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
  /** Chữ → id an toàn (bỏ dấu tiếng Việt, đ → d). */
  Kit.slug = function (s) {
    return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'section';
  };
  var n = 0;
  Kit.uid = function (p) { return (p || 'k') + '-' + (++n).toString(36); };
  Kit.clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  /** Icon SVG nét (stroke = currentColor). Tên: moon, sun, menu, chev, close, play, pause, reset, list, search, keyboard, copy, check, sidebar, fold, unfold, open, zoom, press. */
  var P = {
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.4 5.4l1.6 1.6M17 17l1.6 1.6M18.6 5.4 17 7M7 17l-1.6 1.6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    play: '<path d="M7 5v14l11-7z"/>',
    pause: '<path d="M8 5v14M16 5v14"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
    copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H5.5A2 2 0 0 0 3.5 5.5V14A1.5 1.5 0 0 0 5 15.5h.5"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
    sidebar: '<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M9.5 4.5v15"/>',
    fold: '<path d="m7.5 4 4.5 4.5L16.5 4M7.5 20l4.5-4.5 4.5 4.5"/>',
    unfold: '<path d="m7.5 8.5 4.5-4.5 4.5 4.5M7.5 15.5l4.5 4.5 4.5-4.5"/>',
    open: '<path d="M13.5 4.5h6v6M19.5 4.5l-9 9M17.5 13.5v4a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h4"/>',
    zoom: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5M11 8.2v5.6M8.2 11h5.6"/>',
    press: '<path d="M9 11.5V5.2a1.7 1.7 0 0 1 3.4 0v5.3l4.9 1a2.4 2.4 0 0 1 1.9 2.7l-.5 3.3a4 4 0 0 1-4 3.4h-2.2a4 4 0 0 1-3-1.4L5.4 15a1.6 1.6 0 0 1 2.3-2.2L9 14M5.6 6.4a5.2 5.2 0 0 1 10.2 0"/>',
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10.2 10h.01M13.8 10h.01M17.5 10h.01M8 14h8"/>'
  };
  Kit.icon = function (name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };

  /* ĐIỂM ẢNH THẬT — dãy ô, đoạn lặp đều thì khe phải rộng như nhau ở mọi độ phóng (devicePixelRatio 1, 1.25, 1.5…).
     CSS: khe viết round(up, 3px, var(--px)); --px = một điểm ảnh màn hình, đặt ở đây. */
  function dpr() { return window.devicePixelRatio || 1; }
  function setPx() { document.documentElement.style.setProperty('--px', 1 / dpr() + 'px'); }
  setPx();
  window.addEventListener('resize', setPx);
  /** Kit.px(v) → v (px) làm tròn xuống số nguyên điểm ảnh thật. Phần dư để ở lề, không chia cho các khe. */
  Kit.px = function (v) { return Math.floor(v * dpr() + .001) / dpr(); };
  /** Kit.snap(svg, bước) — thu svg lại chút ít (dưới một điểm ảnh mỗi ô) để bước lặp của ô, tính theo viewBox, đúng số nguyên điểm ảnh thật.
      bước: một số, hoặc [ngang, dọc]. Tự tính lại khi khung đổi cỡ. Hai svg phải thẳng cột với nhau thì cùng gọi với cùng bước. */
  Kit.snap = function (svg, step) {
    var S = [].concat(step), free = svg.style.width, max;
    function fit() {
      if (!svg.isConnected || !svg.getClientRects().length) return;
      svg.style.width = free; max = svg.style.maxWidth;
      var cs = getComputedStyle(svg), vb = svg.viewBox.baseVal, d = dpr(), k = Math[/slice/.test(svg.getAttribute('preserveAspectRatio')) ? 'max' : 'min'](parseFloat(cs.width) / vb.width, parseFloat(cs.height) / vb.height), n = Math.floor(k * S[0] * d + .02), best = 0, err = 9;
      for (var m = n; m >= Math.max(3, n * .93); m--) {
        var y = S[1] ? m / S[0] * S[1] : 0, e = Math.abs(y - Math.round(y)) + (n - m) * .01;
        if (e < err) { err = e; best = m; }
        if (!S[1]) break;
      }
      if (best) svg.style.width = best / S[0] / d * vb.width + 'px';
    }
    fit();
    var ro = new ResizeObserver(function () { if (!svg.isConnected) ro.disconnect(); else fit(); });
    requestAnimationFrame(function () { if (svg.parentNode) ro.observe(svg.parentNode); });
    new MutationObserver(function () { if (svg.style.maxWidth !== max) fit(); }).observe(svg, { attributes: true, attributeFilter: ['style'] });   // trang đổi max-width sau khi dựng
    return svg;
  };
})(window.Kit);
