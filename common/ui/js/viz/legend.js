/* viz/legend.js — chú giải HTML đặt dưới hình (không vẽ trong SVG: ở đó nó bị đường cắt ngang và thu nhỏ theo hình).
   const lg = V.legend(parent, [{label, kind, color}]);  lg.update(items);  lg.el (ul.k-legend)
   kind: 'fill' (mặc định, ô đặc), 'line', 'dash', 'dotted', 'area' (đường có vùng tô), 'band' (dải nhạt), 'hatch' (gạch chéo), 'masked' (ô bị che),
     'dot', 'ring', 'square', 'box' (vuông rỗng), 'diamond', 'star' — cùng tên với V.marker.
   color: tên token không có "--" ('c1', 'ink-4') hoặc màu CSS bất kỳ; mặc định c1. Nét trong hình thế nào thì kind đúng thế ấy.
   label: chuỗi hoặc Node. CSS: viz-marks.css. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  V.legend = function (parent, items) {
    var ul = Kit.h('ul', { class: 'k-legend k-legend--stage' });
    function update(list) {
      V.clear(ul);
      list.filter(Boolean).forEach(function (it) {
        var c = it.color || 'c1';
        ul.appendChild(Kit.h('li', null, [
          Kit.h('span', { class: 'k-swatch' + (it.kind && it.kind !== 'fill' ? ' k-swatch--' + it.kind : ''), style: '--c: ' + (/^[a-z][\w-]*$/.test(c) ? 'var(--' + c + ')' : c), 'aria-hidden': 'true' }), it.label]));
      });
    }
    update(items);
    if (parent) parent.appendChild(ul);
    return { el: ul, update: update };
  };
})(window.Kit);
