/* demo/viz-demo.js — JS của vài mẫu trong kit.html: ô chọn, stepper nối với flow. Hình tương tác: viz-gallery.js. Chỉ trang mẫu dùng.
   Mẫu nằm trong lưới gallery nên chỉ có mặt khi ô được mở: gắn ở sự kiện k:mount. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  function wire(root) {
    /* 0. Dropdown: giá trị của hai <select>, mục menu vừa chọn */
    var out = root.querySelector('[data-demo-out]');
    if (out) {
      var a = root.querySelector('select[name=model]'), b = root.querySelector('select[name=precision]');
      var show = function (extra) { out.textContent = a.value + ' · ' + b.value + (extra ? ' · menu: ' + extra : ''); };
      a.addEventListener('change', function () { show(); });
      b.addEventListener('change', function () { show(); });
      Kit.on('menu', function (d) { show(d.value); });
    }
    /* 1. Stepper ↔ flow */
    var flow = Kit.$$('#demo-flow > li', root);
    if (flow.length) {
      var hl = function (i) { flow.forEach(function (li, k) { li.classList.toggle('is-on', k === i); }); };
      Kit.on('step', function (d) { if (d.el.id === 'demo-stepper') hl(d.index); });
      hl(0);
    }
  }
  wire(document);
  Kit.on('mount', function (d) { wire(d.root); });
});
