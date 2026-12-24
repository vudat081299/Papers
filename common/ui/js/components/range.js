/* range.js — thanh trượt input.k-range chưa nối bằng V.bind: kéo thì tô phần đã kéo (--k-fill), ghi giá trị vào <output>
   trong cùng .k-control, đặt aria-valuetext. CSS: css/components/range.css. Tài liệu: common/ui/README.md, mục Inputs and sliders.
   Bỏ qua ô có data-k-bound (V.bind tự lo, xét lúc sự kiện tới nên V.bind gọi sau vẫn thắng) hoặc data-k-range="off" (trang tự lo).
   Số hiện: theo số chữ số thập phân của step, dấu phẩy ngăn hàng nghìn; đơn vị: data-k-unit="…" trên input.
   Tên cho trình đọc màn hình: thanh trượt trong label.k-control chưa có tên (nhãn chứa <output> thì <output> thành control của nhãn)
   nhận aria-label = chữ của .k-control__label trừ <output>; <output> đặt aria-live="off" vì giá trị đã đọc qua aria-valuetext.
   Thanh trượt trong .k-viz do viz/mobile.js đặt tên.
   API: Kit.range.init(root) (tô lại các ô chèn sau khi tải), sync(input). */
Kit.define('range', function (Kit) {
  'use strict';
  function own(el) {
    return el && el.matches && el.matches('input.k-range') && el.type === 'range' &&
      !el.hasAttribute('data-k-bound') && el.getAttribute('data-k-range') !== 'off';
  }
  function text(el) {
    var v = parseFloat(el.value), st = el.getAttribute('step') || '1';
    var d = st === 'any' ? null : ((st.split('.')[1] || '').length);
    var s = d == null ? String(v) : v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
    s = s.replace(/^-/, '−');
    var u = el.getAttribute('data-k-unit');
    return u && u.trim() ? s + ' ' + u.trim() : s;
  }
  function name(el) {
    var c = el.closest('.k-control'), lab = c && Kit.$('.k-control__label', c);
    if (!lab || el.closest('.k-viz')) return;   // trong hình: viz/mobile.js đặt tên + valuetext
    var out = Kit.$('output', lab);
    if (out && !out.hasAttribute('aria-live')) out.setAttribute('aria-live', 'off');
    if ((el.labels && el.labels.length) || el.hasAttribute('aria-label') || el.hasAttribute('aria-labelledby')) return;
    var t = Array.prototype.filter.call(lab.childNodes, function (n) { return n.nodeName !== 'OUTPUT'; })
      .map(function (n) { return n.textContent; }).join('').replace(/\s+/g, ' ').trim();
    if (t) el.setAttribute('aria-label', t);
  }
  function sync(el) {
    if (!own(el)) return;
    name(el);
    var min = el.min === '' ? 0 : +el.min, max = el.max === '' ? 100 : +el.max;
    el.style.setProperty('--k-fill', ((el.value - min) / ((max - min) || 1) * 100) + '%');
    var t = text(el), c = el.closest('.k-control'), out = c && Kit.$('output', c);
    if (out) out.textContent = t;
    el.setAttribute('aria-valuetext', t);
  }
  var bound = false;
  function init(root) {
    Kit.$$('input.k-range', root || document).forEach(function (el) { name(el); sync(el); });
    if (bound) return;
    bound = true;
    var on = function (e) { sync(e.target); };
    document.addEventListener('input', on);
    document.addEventListener('change', on);
  }
  return { init: init, mount: init, sync: sync };
});
