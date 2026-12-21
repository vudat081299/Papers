/* range.js — thanh trượt input.k-range chưa nối bằng V.bind: kéo thì tô phần đã kéo (--k-fill), ghi giá trị vào <output>
   trong cùng .k-control, đặt aria-valuetext. CSS: css/components/range.css. Tài liệu: common/ui/README.md, mục Ô nhập.
   Bỏ qua ô có data-k-bound (V.bind tự lo, xét lúc sự kiện tới nên V.bind gọi sau vẫn thắng) hoặc data-k-range="off" (trang tự lo).
   Số hiện: theo số chữ số thập phân của step, dấu phẩy ngăn hàng nghìn; đơn vị: data-k-unit="…" trên input.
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
    var u = el.getAttribute('data-k-unit');
    return u ? s + ' ' + u : s;
  }
  function sync(el) {
    if (!own(el)) return;
    var min = el.min === '' ? 0 : +el.min, max = el.max === '' ? 100 : +el.max;
    el.style.setProperty('--k-fill', ((el.value - min) / ((max - min) || 1) * 100) + '%');
    var t = text(el), c = el.closest('.k-control'), out = c && Kit.$('output', c);
    if (out) out.textContent = t;
    el.setAttribute('aria-valuetext', t);
  }
  var bound = false;
  function init(root) {
    Kit.$$('input.k-range', root || document).forEach(sync);
    if (bound) return;
    bound = true;
    var on = function (e) { sync(e.target); };
    document.addEventListener('input', on);
    document.addEventListener('change', on);
  }
  return { init: init, sync: sync };
});
