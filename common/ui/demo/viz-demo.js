/* demo/viz-demo.js — JS của vài mẫu trong kit.html: ô chọn, stepper nối với flow. Hình tương tác: viz-gallery.js. Chỉ trang mẫu dùng. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  /* 0. Dropdown: giá trị của hai <select>, mục menu vừa chọn */
  var ddOut = document.querySelector('[data-demo-out]');
  var selM = document.querySelector('select[name=model]'), selP = document.querySelector('select[name=precision]');
  function showDd(extra) { ddOut.textContent = selM.value + ' · ' + selP.value + (extra ? ' · menu: ' + extra : ''); }
  selM.addEventListener('change', function () { showDd(); });
  selP.addEventListener('change', function () { showDd(); });
  Kit.on('menu', function (d) { showDd(d.value); });

  /* 1. Stepper ↔ flow */
  var flow = Kit.$$('#demo-flow > li');
  function hl(i) { flow.forEach(function (li, k) { li.classList.toggle('is-on', k === i); }); }
  Kit.on('step', function (d) { if (d.el.id === 'demo-stepper') hl(d.index); });
  hl(0);
});
