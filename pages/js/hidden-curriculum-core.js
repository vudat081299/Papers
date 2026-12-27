/* Hidden Curriculum — phần dùng chung của các hình: lời mẫu {x}, định dạng số, vẽ theo bề rộng thật, ô kết quả. Gắn trước các file hidden-curriculum-*.js khác. */
window.HC = function (Kit, id) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById(id);
  if (!fig) return null;
  var H = { fig: fig, V: V, stage: fig.querySelector('[data-stage]') };
  H.title = fig.querySelector('.k-viz__title').lastChild.textContent;
  /** Lời trong trường texts của khối viz; {ten} thay bằng v.ten. */
  H.say = function (key, v) {
    return V.ui.text(fig, key).textContent.replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; });
  };
  H.num = function (x, d) { return V.minus(x.toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 })); };
  /** Tối đa d số lẻ, bỏ số 0 thừa. */
  H.short = function (x, d) { return V.minus(x.toLocaleString('en-US', { maximumFractionDigits: d == null ? 2 : d })); };
  H.pct = function (x, d) { return H.num(x * 100, d == null ? 1 : d) + '%'; };
  H.spct = function (x, d) { return (x > 0 ? '+' : '') + H.pct(x, d); };
  H.times = function (x) { return '×' + (x >= 100 ? H.num(x, 1) : x >= 0.1 ? H.num(x, 2) : x >= 1e-3 ? H.num(x, 4) : x.toExponential(1).replace('e-', 'e−')); };
  /** [a, a + 1, …, b]. */
  H.seq = function (a, b) { return Array.from({ length: b - a + 1 }, function (_, i) { return a + i; }); };
  H.find = function (s) { return fig.querySelector(s); };
  H.put = function (key, text) { var n = H.find('[data-k="' + key + '"]'); if (n.textContent !== text) n.textContent = text; };
  /** Câu kết luận dưới các ô số; giữ chỗ hai dòng để trang không nhảy. */
  H.note = function () { return Kit.h('p', { 'data-k': 'note', 'aria-live': 'polite', class: 'k-viz__body', style: 'min-height: 3.2em; margin: 0; font-size: var(--fs-sm)' }); };
  H.input = function (label, name, value, step) {
    return Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, label),
      Kit.h('input', { class: 'k-input', type: 'number', min: 0, step: step || 'any', value: value, inputmode: 'decimal', 'data-w': name })]);
  };
  H.range = function (label, name, min, max, step, value) {
    return V.ui.range({ label: label, min: min, max: max, step: step, value: value, attrs: { 'data-w': name } });
  };
  H.val = function (name) { var v = H.find('[data-w=' + name + ']').value; return v === '' ? NaN : +v; };
  H.on = function (names, fn) { names.forEach(function (n) { H.find('[data-w=' + n + ']').addEventListener('input', fn); }); };
  H.slide = function (name, fn, fmt) { return V.bind(H.find('[data-w=' + name + ']'), fn, { fmt: fmt }); };
  /** Nhóm nút chọn một. list: [[giá trị, nhãn]]; đổi thì gọi fn. Trả {el, get}. */
  H.choice = function (label, act, list, now, fn) {
    var box = Kit.h('div', { role: 'group', 'aria-label': label, class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, label),
      V.ui.btns(list.map(function (o) { return { label: o[1], act: act, pressed: o[0] === now, attrs: { 'data-v': String(o[0]) } }; }))]);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      list.forEach(function (o) { if (String(o[0]) === b.dataset.v) now = o[0]; });
      box.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      fn();
    });
    return { el: box, get: function () { return now; } };
  };
  /** Hình vẽ lại theo bề rộng thật; paint(W, box). Trả hàm vẽ lại. */
  H.chart = function (paint) {
    var box = H.stage.appendChild(Kit.h('div'));
    function run() { V.clear(box); paint(V.innerW(H.stage, 270, 760), box); }
    V.onResize(H.stage, run);
    return run;
  };
  H.svg = function (box, W, h, label) { return V.svg(box, { w: W, h: h, label: label || H.title, minFont: true }); };
  return H;
};
