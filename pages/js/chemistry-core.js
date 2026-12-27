/* Phần chung của các hình trong pages/chemistry.html.
   var C = CHEM(Kit, 'viz-…') → null khi trang không có hình ấy. C.mount({head, lead, choices, sliders, readouts, note, cols}) dựng điều khiển:
     sliders: [{key, label, min, max, step, value, fmt}] → giá trị ở C.s[key], C.set(key, v) đặt lại;
     choices: [{key, label, value, options: [[giá trị, chữ]]}] → nhóm nút, giá trị ở C.s[key]; lead: một nhóm nút dài, đứng riêng cả hàng; readouts: như V.ui.readouts; note: true → dòng lời dưới hình.
   C.run(draw, worst): vẽ, vẽ lại khi đổi bề rộng hay điều khiển, giữ chỗ cho chữ (worst: như V.hold).
   C.svg(h) → svg mới trong khung (đã xoá hình cũ). C.data() → Promise của data/chemistry-data.json. */
(function () {
  'use strict';
  var file;
  window.CHEM = function (Kit, id) {
    var V = Kit.viz, h = Kit.h, fig = document.getElementById(id);
    if (!fig) return null;
    var C = { V: V, h: h, fig: fig, s: {}, stage: fig.querySelector('[data-stage]'), alt: fig.querySelector('.k-details__body').textContent.trim() }, binds = {}, draw = null, noteEl = null;
    function redraw() { if (draw) draw(); }
    C.say = function (k) { return V.ui.text(fig, k).textContent; };
    C.put = function (k, s) { fig.querySelector('[data-k=' + k + ']').textContent = V.minus(s); };
    C.note = function (s) { if (noteEl.textContent !== s) noteEl.textContent = s; };
    C.set = function (k, v) { if (binds[k]) binds[k].set(v); else { C.s[k] = v; press(k); redraw(); } };
    function press(k) { fig.querySelectorAll('[data-pick="' + k + '"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.value === String(C.s[k]))); }); }
    C.choice = function (o) {
      C.s[o.key] = o.value;
      return h('div', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, o.label), h('div', { class: 'k-btns', role: 'group', 'aria-label': o.label }, o.options.map(function (p) {
        return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-pick': o.key, value: p[0], 'aria-pressed': String(String(p[0]) === String(o.value)) }, p[1]);
      }))]);
    };
    C.mount = function (o) {
      var ctl = (o.choices || []).map(C.choice).concat(o.extra || [], (o.sliders || []).map(function (r) {
        C.s[r.key] = r.value;
        return V.ui.range({ label: r.label, min: r.min, max: r.max, step: r.step, value: r.value, attrs: { 'data-s': r.key } });
      })), ui = [];
      if (o.lead) ui.push(h('div', { class: 'k-viz__body' }, [C.choice(o.lead)]));
      if (ctl.length) { ui.push(V.ui.controls(ctl)); if (o.cols) ui[ui.length - 1].classList.add('k-controls--' + o.cols); }
      if (o.readouts) ui.push(V.ui.readouts(o.readouts));
      if (o.note) ui.push(noteEl = h('p', { class: 'k-viz__body', 'aria-live': 'polite' }));
      V.ui(fig, { head: o.head, ui: ui });
      (o.sliders || []).forEach(function (r) {
        binds[r.key] = V.bind(fig.querySelector('[data-s=' + r.key + ']'), function (v) { C.s[r.key] = v; redraw(); }, { fmt: r.fmt });
      });
      fig.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pick]');
        if (b) C.set(b.dataset.pick, b.value);
      });
    };
    C.run = function (fn, worst, notes) {
      draw = fn;
      V.onResize(C.stage, fn);
      fn();
      if (worst) V.hold(fig.querySelector('.k-readouts'), worst);
      if (notes && noteEl) V.hold(noteEl, notes);
    };
    C.svg = function (H) {
      V.clear(C.stage);
      return V.svg(C.stage, { w: V.innerW(C.stage, 280, 760), h: H, label: C.alt, minFont: true });
    };
    C.data = function () {
      return file || (file = fetch('data/chemistry-data.json').then(function (r) { return r.json(); }));
    };
    return C;
  };
})();
