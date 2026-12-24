/* viz/hold.js — giữ chỗ cho phần có chữ đổi theo trạng thái (readout, chú giải, ghi chú), để kéo hay bấm thì phần dưới không nhảy.
   const hd = V.hold(el | [el…], worst)   → {update()}: đo lại khi dữ liệu đổi. Tự đo lại khi hình đổi bề rộng và khi font nạp xong.
     worst: {key: 'chữ dài nhất'} cho .k-readouts (key là data-k của dd);  'chữ' hoặc ['chữ', …] cho phần tử chỉ có chữ;
            (snap) => {…} khi phải vẽ thử: vẽ từng trạng thái, gọi snap() sau mỗi lần, xong vẽ lại trạng thái hiện tại.
   Hình vẽ lại theo bề rộng thì đăng ký V.onResize trước, gọi V.hold sau. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  /** Thay chữ của các node, gọi fn, rồi trả nguyên node con cũ. */
  function swap(pairs, fn) {
    var old = pairs.map(function (p) { return Array.from(p[0].childNodes); });
    pairs.forEach(function (p) { p[0].textContent = p[1]; });
    fn();
    pairs.forEach(function (p, i) { p[0].replaceChildren.apply(p[0], old[i]); });
  }
  V.hold = function (target, worst) {
    var els = [].concat(target), busy = false;
    function update() {
      if (busy || !els[0].getClientRects().length) return;
      busy = true;
      var max = els.map(function () { return 0; });
      function snap() { els.forEach(function (e, i) { max[i] = Math.max(max[i], e.offsetHeight); }); }
      els.forEach(function (e) { e.style.minHeight = ''; });
      if (typeof worst === 'function') worst(snap);
      else if (typeof worst === 'string' || Array.isArray(worst)) [].concat(worst).forEach(function (t) { swap(els.map(function (e) { return [e, t]; }), snap); });
      else swap([].concat.apply([], els.map(function (e) { return Kit.$$('[data-k]', e); })).filter(function (d) { return worst[d.getAttribute('data-k')] != null; })
        .map(function (d) { return [d, worst[d.getAttribute('data-k')]]; }), snap);
      els.forEach(function (e, i) { if (max[i]) e.style.minHeight = max[i] + 'px'; });
      busy = false;
    }
    update();
    V.onResize(els[0].closest('.k-viz') || els[0].parentNode, update);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
    return { update: update };
  };
})(window.Kit);
