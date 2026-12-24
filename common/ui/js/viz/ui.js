/* viz/ui.js — điều khiển của hình tương tác do JS dựng (nút, thanh trượt, ô chọn, readout), vì chữ trên chúng là nhãn của code,
   còn lời giải thích của hình (goal, caption, text version) nằm ở file nội dung JSON (khối "viz", common/ui/CONTENT-SCHEMA.md).
   V.ui(fig, slots) → {el(sel), all(sel)}
     fig: figure.k-viz (hoặc id). slots: { head: [...], ui: [...], <tên>: [...] }.
     Khối viz trong JSON để sẵn chỗ trống <template data-k-slot="tên">: "head" ở cuối header.k-viz__head, "ui" ngay sau stage
     (đổi thứ tự bằng "layout" của khối viz). Mỗi phần tử của slot thay vào đúng chỗ đó; thiếu chỗ thì chèn trước figcaption.
     Phần tử: Node, hoặc mảng h-literal [tag, attrs?, ...con] — tag viết được 'div.k-controls', con là chuỗi hoặc h-literal.
   Lối tắt: V.ui.btns([{label, act, pressed, ghost, attrs}]) → div.k-btns; V.ui.range({label, output, min, max, step, value, attrs})
     → label.k-control (label: chuỗi hoặc Node); V.ui.controls([...]) → div.k-controls; V.ui.readouts([[key, 'Label'], …]) → dl.k-readouts (dd[data-k=key]).
   V.ui.text(fig, key) → lời trong trường "texts" của khối viz (ghi chú đổi theo trạng thái), dạng DocumentFragment.
   Sau khi chèn: chạy lại trợ năng (aria-label thanh trượt) và dock điện thoại cho figure. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  function lit(x) {
    if (x == null || x === false) return null;
    if (typeof x === 'string' || typeof x === 'number') return document.createTextNode(String(x));
    if (x.nodeType) return x;
    var tag = String(x[0]).split('.'), i = 1, attrs = {};
    if (x[1] && typeof x[1] === 'object' && !Array.isArray(x[1]) && !x[1].nodeType) { attrs = Object.assign({}, x[1]); i = 2; }
    if (tag.length > 1) attrs['class'] = tag.slice(1).join(' ') + (attrs['class'] ? ' ' + attrs['class'] : '');
    return Kit.h(tag[0], attrs, x.slice(i).map(lit));
  }
  V.ui = function (fig, slots) {
    if (typeof fig === 'string') fig = document.getElementById(fig);
    if (!fig) return null;
    var cap = Kit.$(':scope > figcaption', fig);
    Object.keys(slots || {}).forEach(function (name) {
      var nodes = [].concat(slots[name]).map(lit).filter(Boolean);
      var at = Kit.$('template[data-k-slot="' + name + '"]', fig);
      if (!at) {
        if (name === 'head') { var h = Kit.$('.k-viz__head', fig); nodes.forEach(function (n) { h.appendChild(n); }); return; }
        nodes.forEach(function (n) { fig.insertBefore(n, cap); });
        return;
      }
      nodes.forEach(function (n) { at.parentNode.insertBefore(n, at); });
      at.remove();
    });
    if (Kit.$('select, [data-k-menu]', fig)) {      // ô chọn / menu tự dựng: gắn ngay (loader đã nạp dropdown cho trang có .k-viz)
      if (Kit.dropdown) Kit.dropdown.init(fig); else Kit.use('dropdown').then(function () { Kit.dropdown.init(fig); });
    }
    if (V.a11y) V.a11y(fig);
    if (V.dock) V.dock(fig);
    return { el: function (s) { return Kit.$(s, fig); }, all: function (s) { return Kit.$$(s, fig); } };
  };
  V.ui.lit = lit;
  /** Lời của hình đặt trong JSON (khối viz, trường "texts": {key: "chữ"}) → DocumentFragment (đã đọc cú pháp trong dòng).
      Thiếu key: console.warn và trả chuỗi rỗng, để lời giải thích không quay lại nằm trong JS. */
  V.ui.text = function (fig, key) {
    if (typeof fig === 'string') fig = document.getElementById(fig);
    var t = fig && Kit.$('template[data-k-text="' + key + '"]', fig);
    if (!t) { console.warn('Kit.viz.ui.text: missing text', key); return document.createTextNode(''); }
    return document.importNode(t.content, true);   // .term bên trong: tooltip bắt theo sự kiện, không cần quét lại
  };
  V.ui.btns = function (list) {
    return Kit.h('div', { class: 'k-btns' }, list.map(function (b) {
      var a = Object.assign({ class: 'k-btn k-btn--sm' + (b.ghost ? ' k-btn--ghost' : ''), type: 'button' }, b.attrs || {});
      if (b.act) a['data-act'] = b.act;
      if (b.pressed != null) a['aria-pressed'] = String(!!b.pressed);
      return Kit.h('button', a, b.label);
    }));
  };
  V.ui.range = function (o) {
    var a = Object.assign({ class: 'k-range', type: 'range', min: o.min, max: o.max, step: o.step, value: o.value }, o.attrs || {});
    return Kit.h('label', { class: 'k-control' }, [
      Kit.h('span', { class: 'k-control__label' }, [o.label && o.label.nodeType ? o.label : o.label + ' ', Kit.h('output', null, o.output || '')]),
      Kit.h('input', a)
    ]);
  };
  V.ui.controls = function (list) { return Kit.h('div', { class: 'k-controls' }, list.map(lit)); };
  V.ui.readouts = function (pairs) {
    return Kit.h('dl', { class: 'k-readouts' }, pairs.map(function (p) {
      return Kit.h('div', null, [Kit.h('dt', null, p[1]), Kit.h('dd', { 'data-k': p[0] }, p[2] || '—')]);
    }));
  };
})(window.Kit);
