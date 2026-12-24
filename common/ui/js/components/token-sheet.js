/* components/token-sheet.js — dựng bảng token từ danh sách tên biến CSS (css/components/token-sheet.css).
   data-k-tokens="--bg --ink …", data-kind="color" (ô màu) | "size" (chữ mẫu, data-sample) | "space" (thanh) | "radius" (ô bo)
   | "icon" (tên trong Kit.icon, không phải biến CSS). */
Kit.define('token-sheet', function (Kit) {
  'use strict';
  function px(name) {                                   // clamp(), rem… → px đang dùng
    var p = Kit.h('i', { class: 'k-sr', style: 'width: var(' + name + ')' });
    document.body.appendChild(p); p.style.cssText += ';position:absolute;box-sizing:content-box;padding:0;border:0';
    var w = getComputedStyle(p).width; p.remove();
    return Math.round(parseFloat(w) * 10) / 10 + 'px';
  }
  function build(box) {
    var kind = box.getAttribute('data-kind') || 'color', names = box.getAttribute('data-k-tokens').trim().split(/\s+/);
    var sample = box.getAttribute('data-sample') || 'Attention Is All You Need';
    box.className = 'k-tokensheet k-tokensheet--' + kind;
    box.textContent = '';
    names.forEach(function (n) {
      if (kind === 'icon') { box.appendChild(Kit.h('div', { class: 'k-tokensheet__icon', html: Kit.icon(n) + '<span>' + n + '</span>' })); return; }
      var raw = getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      if (!raw) console.warn('[kit] token-sheet: không có biến ' + n);
      if (kind === 'color') {
        box.appendChild(Kit.h('div', { class: 'k-tokensheet__sw', style: '--v: var(' + n + ')' }, [n, Kit.h('span', { class: 'k-tokensheet__val' }, /^#/.test(raw) ? raw : 'mix')]));
        return;
      }
      var mark = { size: 'text', space: 'bar', radius: 'box' }[kind];
      box.appendChild(Kit.h('div', { class: 'k-tokensheet__row', style: '--v: var(' + n + ')' }, [Kit.h('span', null, n),
        Kit.h('span', { class: 'k-tokensheet__val' }, px(n)), Kit.h('span', { class: 'k-tokensheet__' + mark, lang: mark === 'text' && !box.hasAttribute('data-sample') ? 'en' : null }, mark === 'text' ? sample : null)]));
    });
  }
  function all(root) { Kit.$$('[data-k-tokens]', root).forEach(build); }
  return { mount: all, init: function () { all(); Kit.on('theme', function () { all(); }); } };
});
