/* viz/slider-bind.js — nối điều khiển với hàm vẽ.
   V.bind(input, fn, {output, fmt}) → gọi fn(giá trị số) ngay và mỗi lần kéo; tô phần đã kéo của .k-range; ghi <output>; aria-valuetext = chữ đã định dạng; đánh dấu data-k-bound.
     Trả {get(), set(v)}. output: phần tử hoặc selector; mặc định <output> trong cùng .k-control.
   V.control(parent, {label, min, max, step, value, fmt, onInput}) → dựng sẵn một .k-control (nhãn + output + thanh trượt). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.bind = function (input, fn, o) {
    o = o || {};
    if (typeof input === 'string') input = document.querySelector(input);
    var out = typeof o.output === 'string' ? document.querySelector(o.output) : o.output || (input.closest('.k-control') && input.closest('.k-control').querySelector('output'));
    var fmt = function (v) { return V.minus(o.fmt ? o.fmt(v) : v); };
    input.setAttribute('data-k-bound', '');     // range.js (tự cập nhật thanh trượt chưa nối) bỏ qua ô này
    function run() {
      var v = input.type === 'checkbox' ? input.checked : parseFloat(input.value);
      if (input.type === 'range') {
        var p = (input.value - input.min) / ((input.max - input.min) || 1) * 100;
        input.style.setProperty('--k-fill', p + '%');
      }
      if (out) out.textContent = fmt(v);
      if (input.type === 'range') input.setAttribute('aria-valuetext', fmt(v));
      fn(v);
    }
    input.addEventListener('input', run);
    run();
    return { get: function () { return parseFloat(input.value); }, set: function (v) { input.value = v; run(); } };
  };
  V.control = function (parent, o) {
    var id = Kit.uid('k-ctl');
    var out = Kit.h('output', { for: id });
    var input = Kit.h('input', { class: 'k-range', type: 'range', id: id, min: o.min, max: o.max, step: o.step || 'any', value: o.value });
    var lab = Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, [Kit.h('span', null, o.label), out]), input]);
    parent.appendChild(lab);
    var b = V.bind(input, o.onInput || function () {}, { output: out, fmt: o.fmt });
    b.input = input;
    return b;
  };
})(window.Kit);
