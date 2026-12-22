/* core/dom.js — tiện ích DOM dùng chung. Xuất: Kit.$, Kit.$$, Kit.h, Kit.slug, Kit.uid, Kit.clamp, Kit.icon. */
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
  /** Icon SVG nét (stroke = currentColor). Tên: moon, sun, menu, chev, close, play, pause, reset, list, search, keyboard;
      loại page (hub.js): course, calendar, notes, exam, project, route, compass, select, plan, comment, page. */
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
    keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6.5 10h.01M10.2 10h.01M13.8 10h.01M17.5 10h.01M8 14h8"/>',
    course: '<path d="m12 4 9.5 4.5L12 13 2.5 8.5 12 4Z"/><path d="M6.5 10.6v4.9c1.4 1.6 3.3 2.5 5.5 2.5s4.1-.9 5.5-2.5v-4.9M21.5 8.5v5.5"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="15" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    notes: '<path d="M12 6.5C10.5 5 8 4.5 4 4.5v14c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-14c-4 0-6.5.5-8 2ZM12 6.5v14"/>',
    exam: '<path d="m4 6.5 1.5 1.5L8 5M4 12.5l1.5 1.5L8 11M4 18.5l1.5 1.5L8 17M11.5 7H20M11.5 13H20M11.5 19H20"/>',
    project: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3ZM4 7.5l8 4.5 8-4.5M12 12v9"/>',
    route: '<circle cx="6" cy="18.5" r="2"/><circle cx="18" cy="5.5" r="2"/><path d="M8 18.5h7.5a3.25 3.25 0 0 0 0-6.5h-7a3.25 3.25 0 0 1 0-6.5H16"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z"/>',
    select: '<path d="M4 6h16M4 12h9M4 18h6M15 16.5l2.2 2.2 4-4.5"/>',
    plan: '<path d="M4 5.5h9M8 12h9M12 18.5h8"/><path d="M4 12h.01M8 18.5h.01M17 5.5h.01"/>',
    comment: '<path d="M4.5 5h15v11H12l-4.5 4v-4h-3V5Z"/><path d="M8 9h8M8 12h5"/>',
    page: '<path d="M6 3.5h8l4 4v13H6v-17Z"/><path d="M14 3.5v4h4"/>'
  };
  Kit.icon = function (name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[name] || '') + '</svg>';
  };
})(window.Kit);
