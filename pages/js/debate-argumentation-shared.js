/* Phần dùng chung cho các hình của page Debate & Argumentation: tải dữ liệu một lần, và đồng hồ đếm ngược cho hai hình bấm giờ. */
(function () {
  'use strict';
  var url = new URL('../data/debate-argumentation-labs.json', document.currentScript.src).href, once = null;
  var Lab = window.DebateLab = {};
  /** Gọi build(data) khi dữ liệu và dropdown sẵn sàng; hỏng thì hiện lời báo của hình (texts.error). */
  Lab.load = function (Kit, fig, build) {
    once = once || fetch(url).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
    once.then(build).catch(function (e) { fig.querySelector('[data-stage]').textContent = Kit.viz.ui.text(fig, 'error').textContent; console.error(e); });
  };
  Lab.mmss = function (sec) {
    var s = Math.max(0, Math.round(sec));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  };
  Lab.select = function (Kit, label, options) {
    var h = Kit.h, el = h('select', { class: 'k-select' }, options.map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    return { el: el, box: h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, label), el]) };
  };
  /** Các khối của stage xếp dọc, cách nhau đều. */
  Lab.stack = function (Kit, kids) { return Kit.h('div', { class: 'k-viz__panels', style: '--k-panel-min: 100%' }, kids); };
  /** Đồng hồ: đếm về 0 rồi đếm phần vượt (left âm), tự dừng khi vượt 2 phút. onPaint(left, running). */
  Lab.clock = function (onPaint) {
    var end = 0, left = 0, total = 0, id = null, C = {};
    function stop() { clearInterval(id); id = null; }
    function tick() {
      left = (end - Date.now()) / 1000;
      if (left <= -120) { left = -120; stop(); }
      onPaint(left, !!id);
    }
    C.set = function (sec) { stop(); total = left = sec; onPaint(left, false); };
    C.toggle = function () {
      if (id) { stop(); left = (end - Date.now()) / 1000; onPaint(left, false); return; }
      if (left <= -120) left = total;
      end = Date.now() + left * 1000; id = setInterval(tick, 250); tick();
    };
    C.fresh = function () { return !id && left === total; };
    C.label = function () { return id ? 'Pause' : C.fresh() || left <= -120 ? 'Start' : 'Resume'; };
    return C;
  };
})();
