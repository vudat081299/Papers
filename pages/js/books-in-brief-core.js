/* Books in Brief — phần dùng chung của các hình: lời mẫu {x}, số ngẫu nhiên có hạt giống, khung vẽ theo bề rộng thật, ô kết quả. Gắn trước các file books-in-brief-*.js khác. */
window.BRIEF = function (Kit, id) {
  'use strict';
  var V = Kit.viz, fig = document.getElementById(id);
  if (!fig) return null;
  var B = { fig: fig, stage: fig.querySelector('[data-stage]') };
  /** Lời trong trường texts của khối viz; {ten} thay bằng v.ten. */
  B.say = function (key, v) {
    return V.ui.text(fig, key).textContent.replace(/\{(\w+)\}/g, function (m, k) { return v && v[k] != null ? v[k] : m; });
  };
  B.find = function (sel) { return fig.querySelector(sel); };
  B.put = function (key, text) { fig.querySelector('[data-k=' + key + ']').textContent = text; };
  /** Kết quả chính (nhãn dài nên cho xuống dòng), câu giải nghĩa, bảng tính từng dòng. out: true hay tên của khối gập chứa bảng ấy. */
  B.result = function (o) {
    o = o || {};
    var out = o.out ? Kit.h('pre', { 'data-k': 'out', style: 'white-space: pre-wrap' }) : null, cap = Kit.h('dt', { style: 'white-space: normal' }, B.say(o.cap || 'cap'));
    return [Kit.h('dl', { class: 'k-readouts' }, Kit.h('div', null, [cap, Kit.h('dd', { 'data-k': 'big', style: 'font-size: var(--fs-lg)' }, '—')])),
      Kit.h('div', { class: 'k-viz__body' }, [Kit.h('p', { 'data-k': 'sub', 'aria-live': 'polite' }), o.out ? Kit.h('details', { class: 'k-details' }, [Kit.h('summary', null, o.out === true ? 'Phép tính' : o.out), Kit.h('div', { class: 'k-details__body' }, out)]) : null].filter(Boolean))];
  };
  /** Giữ chỗ theo những câu dài nhất mà ô ấy có thể hiện. */
  B.hold = function (key, list) {
    var by = Array.from(new Set(list)).sort(function (a, b) { return b.length - a.length; }).slice(0, 4);
    V.hold(fig.querySelector('[data-k=' + key + ']'), by);
  };
  /** Hình vẽ lại theo bề rộng thật; paint(W, box) dựng svg vào box. Trả hàm vẽ lại. */
  B.chart = function (paint) {
    var box = B.stage.appendChild(Kit.h('div'));
    function run() { V.clear(box); paint(V.innerW(B.stage, 270, 720), box); }
    V.onResize(B.stage, run);
    return run;
  };
  B.slide = function (sel, fn, fmt) { return V.bind(B.find(sel), fn, { fmt: fmt }); };
  B.click = function (act, fn) { B.find('[data-act=' + act + ']').addEventListener('click', fn); };
  /** Cặp hoặc nhóm nút chọn một: act đang chọn mang aria-pressed. */
  B.press = function (acts, on) { acts.forEach(function (a) { B.find('[data-act=' + a + ']').setAttribute('aria-pressed', String(a === on)); }); };
  return B;
};
/** Bộ sinh số có hạt giống (mulberry32): kéo thanh trượt chỉ đổi tham số, không đổi người. */
window.BRIEF.rng = function (seed) {
  var s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    var t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
window.BRIEF.newSeed = function () { return Math.floor(Math.random() * 4294967296); };
