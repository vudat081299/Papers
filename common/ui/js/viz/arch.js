/* viz/arch.js — dựng sơ đồ khối .k-arch (HTML, CSS ở components/arch.css) và nối nó với stepper. A = V.arch:
   A.box(name, {note, shape, step, color, io, hot, body}) — khối; hot: khối mang màu điểm của sơ đồ (nền nhạt, viền), nơi mũi tên nối cột cắm vào; body: Node lồng trong khối (ví dụ div có V.bars). A.arrow() — mũi tên ↓.
   A.res(kids, {label, step}) — sublayer có đường tắt (kids gồm A.add(step) là nút ⊕); label mặc định 'residual', '' = không chữ.
   A.group(kids, {repeat, step}) — khung lặp "× N". A.col(title, kids) — một cột.
   A.build(cols, {min, slim}) → div.k-arch (nhiều cột thì --cols; min: bề rộng tối thiểu một cột, px; slim: một cột hẹp ở giữa khung, viên vào / ra ôm theo chữ).
   A.mark(root, step, {scope}) — khối có data-step chứa step thì .is-on, còn lại .is-dim (khối trong nhóm đang on không mờ);
     scope: 'col' = chỉ mờ các cột không có khối nào đang on; dim: false = không mờ gì, chỉ tô khối đang on. step: null = bỏ hết trạng thái. data-step nhận nhiều số: step: '3 5'.
   A.link(root, from, to, {color, fromAt, toAt}) — fromAt, toAt: 'top' | 'middle' (mặc định) | 'bottom', chỗ cắm trên cạnh khối (tránh chữ). Mũi tên ngang từ mép phải khối from sang mép trái khối to ở cột bên cạnh (encoder → cross-attention); tự vẽ lại khi
     đổi cỡ, tự ẩn khi các cột xếp dọc trên điện thoại (ghi quan hệ ấy cả bằng chữ trong note). */
(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, A = V.arch = {};
  A.box = function (name, o) {
    o = o || {};
    return h('div', { class: 'k-arch__box' + (o.io ? ' k-arch__box--io' : '') + (o.hot ? ' k-arch__box--hot' : ''), 'data-step': o.step == null ? null : o.step, style: o.color ? '--c: ' + V.css(o.color) : null },
      [h('b', null, name), o.note ? h('span', null, o.note) : null, o.shape ? h('span', { class: 'k-arch__shape' }, o.shape) : null, o.body ? h('div', { class: 'k-arch__body' }, o.body) : null]);
  };
  A.arrow = function () { return h('span', { class: 'k-arch__arrow', 'aria-hidden': 'true' }); };
  A.add = function (step) { return h('div', { class: 'k-arch__add', 'data-step': step == null ? null : step, role: 'img', 'aria-label': 'add residual' }); };
  A.res = function (kids, o) {
    o = o || {};
    return h('div', { class: 'k-arch__res', 'data-label': o.label === '' ? null : o.label || 'residual', 'data-step': o.step == null ? null : o.step }, kids);
  };
  A.group = function (kids, o) { o = o || {}; return h('div', { class: 'k-arch__group', 'data-repeat': o.repeat || null, 'data-step': o.step == null ? null : o.step }, kids); };
  A.col = function (title, kids) { return h('div', { class: 'k-arch__col' }, [title ? h('p', { class: 'k-arch__title' }, title) : null].concat(kids)); };
  A.build = function (cols, o) {
    var many = Array.isArray(cols) && cols.length > 1;
    return h('div', { class: 'k-arch' + (many ? ' k-arch--cols' : '') + (o && o.slim ? ' k-arch--slim' : ''), style: many && o && o.min ? 'grid-template-columns: repeat(auto-fit, minmax(min(100%, ' + o.min + 'px), 1fr))' : null }, cols);
  };
  A.mark = function (root, step, o) {
    var all = Kit.$$('[data-step]', root).filter(function (e) { return !e.classList.contains('k-arch__res'); });
    function on(e) { return step != null && e.getAttribute('data-step').split(' ').indexOf(String(step)) >= 0; }
    all.forEach(function (e) { e.classList.toggle('is-on', on(e)); });
    all.forEach(function (e) {
      var g = e.closest('.k-arch__group'), col = e.closest('.k-arch__col'), isG = g === e;
      var lit = step == null || on(e) || isG || (g && on2(g)) || (o && o.scope === 'col' && col && all.some(function (q) { return col.contains(q) && on(q); }));
      e.classList.toggle('is-dim', !lit && !(o && o.dim === false));
    });
    function on2(g) { return g.hasAttribute('data-step') && on(g); }
  };
  A.link = function (root, from, to, o) {
    o = o || {};
    function port(r, at) { return at === 'top' ? r.top + Math.min(14, r.height / 2) : at === 'bottom' ? r.bottom - Math.min(14, r.height / 2) : r.top + r.height / 2; }
    var svg = V.el('svg', { class: 'k-arch__links', 'aria-hidden': 'true' }, root);
    function draw() {
      V.clear(svg);
      var R = root.getBoundingClientRect(), a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
      if (!R.width || b.left <= a.right) return;
      var x1 = a.right - R.left, x2 = b.left - R.left, y1 = port(a, o.fromAt) - R.top, y2 = port(b, o.toAt) - R.top, col = from.closest('.k-arch__col');
      var mx = col ? Math.max(x1 + 4, col.getBoundingClientRect().right - R.left + 5) : x1 + 8, c = V.css(o.color || 'c2'), rr = Math.min(8, Math.abs(y2 - y1) / 2, mx - x1, Math.max(1, x2 - 9 - mx)), dn = y2 > y1 ? 1 : -1;   // đi dọc trong khe giữa hai cột
      V.el('path', { d: 'M' + x1 + ',' + y1 + 'H' + (mx - rr) + 'q' + rr + ',0 ' + rr + ',' + dn * rr + 'V' + (y2 - dn * rr) + 'q0,' + dn * rr + ' ' + rr + ',' + dn * rr + 'H' + (x2 - 7), fill: 'none', stroke: c, 'stroke-width': 2, 'stroke-linejoin': 'round' }, svg);
      V.vector(svg, x2 - 9.1, y2, x2, y2, { color: c, width: 2 });
    }
    draw();
    new ResizeObserver(draw).observe(root);
    return { el: svg, update: draw };
  };
})(window.Kit);
