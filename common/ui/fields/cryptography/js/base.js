/* fields/cryptography/js/base.js — phần giao diện dùng chung của các component Cryptography: Kit.cryptoCore.
   C.X                        phần tính (js/calc.js)
   C.rich(s)                  "g^{ab} mod p", "k_e", "g^a" → span có chỉ số trên, dưới (chữ thường, không HTML)
   C.bytes(f, v, tên, dài)    "chữ", {text}, {hex} → mảng byte; sai thì f.need báo. dài: một độ dài hoặc danh sách độ dài được phép
   C.int(f, v, tên)           số nguyên không âm: 17 hoặc "123456789012345678901" → BigInt
   C.num(v)                   BigInt / số → chữ có dấu phẩy ngăn nghìn
   C.steps(f, {n, value, label, text(i), on(i), head})   thanh trượt bước + hai nút Back, Next ở đầu hình → {el, btns, set(i), get()}
   C.lock(cls)                biểu tượng ổ khoá (svg)
   C.NOTE                     lời nhắc chung cho hình dùng số nhỏ */
Kit.define('crypto-core', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = { X: Kit.cryptoCalc };

  C.rich = function (s) {
    var out = [], last = 0, re = /([\^_])(\{[^}]*\}|[A-Za-z0-9*′]+)/g, m;
    s = String(s);
    while ((m = re.exec(s))) {
      if (m[1] === '_' && !/[A-Za-z0-9)]$/.test(s.slice(0, m.index)) || m[1] === '_' && m[2].length > 2 && m[2][0] !== '{') continue;      // key_share là một chữ, không phải chỉ số
      out.push(s.slice(last, m.index), h(m[1] === '^' ? 'sup' : 'sub', null, m[2].replace(/[{}]/g, '')));
      last = re.lastIndex;
    }
    out.push(s.slice(last));
    return h('span', { class: 'k-crypto-rich' }, out.filter(Boolean));
  };
  C.bytes = function (f, v, name, len) {
    f.need(v != null && v !== '', 'Thiếu "' + name + '": viết chữ, { "text": "…" } hoặc { "hex": "…" }.');
    var isHex = typeof v === 'object' && v.hex != null, b = isHex ? C.X.fromHex(v.hex) : C.X.utf8(String(typeof v === 'object' ? v.text : v));
    f.need(b, '"' + name + '": hex phải là số chẵn chữ số 0–9, a–f.');
    f.need(b.length, '"' + name + '" đang rỗng.');
    if (len) f.need([].concat(len).indexOf(b.length) >= 0, '"' + name + '" dài ' + b.length + ' byte; cần ' + [].concat(len).join(' hoặc ') + ' byte.');
    return b;
  };
  C.int = function (f, v, name) {
    f.need((typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) || (typeof v === 'string' && /^\d+$/.test(v.trim())), '"' + name + '" cần một số nguyên không âm' + (v == null ? '.' : ', đang là ' + JSON.stringify(v) + '. Số lớn thì viết trong dấu ngoặc kép.'));
    return BigInt(v);
  };
  C.num = function (v) { return String(v).replace(/^-/, '−').replace(/\B(?=(\d{3})+$)/g, ','); };
  C.lock = function (cls) { var s = h('span', { class: 'k-crypto-lock' + (cls ? ' ' + cls : ''), 'aria-hidden': 'true' }); s.innerHTML = '<svg viewBox="0 0 12 14" width="10" height="12"><rect x="1" y="6" width="10" height="7" rx="2" fill="currentColor"/><path d="M3.300 6V4a2.700 2.700 0 0 1 5.400 0v2" fill="none" stroke="currentColor" stroke-width="1.500"/></svg>'; return s; };
  C.steps = function (f, o) {
    var ctl = V.ui.controls([V.ui.range({ label: o.label || 'Step', min: 0, max: o.n - 1, step: 1, value: o.value || 0 })]), input = Kit.$('input', ctl), b;
    function go(d) { return function () { var i = Kit.clamp(b.get() + d, 0, o.n - 1); if (i !== b.get()) b.set(i); }; }
    var back = h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: go(-1) }, 'Back'), next = h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: go(1) }, 'Next');
    return { el: ctl, btns: h('div', { class: 'k-btns' }, [back, next]),
      /** Nối sau khi hình đã dựng xong: gọi o.on ngay một lần. Nút ở hai đầu mờ đi nhưng vẫn giữ focus. */
      start: function () {
        b = { get: function () { return +input.value; }, set: function () {} };
        var bound = V.bind(input, function (i) { back.setAttribute('aria-disabled', String(i <= 0)); next.setAttribute('aria-disabled', String(i >= o.n - 1)); o.on(i); }, { fmt: o.text || function (i) { return i + 1 + ' / ' + o.n; } });
        b = bound;
      },
      set: function (i) { b.set(i); }, get: function () { return +input.value; } };
  };
  /** Độ dài làm tròn xuống điểm ảnh thật, để ô và khe lặp đều không chỗ to chỗ nhỏ. */
  C.px = function (v) { var r = window.devicePixelRatio || 1; return Math.floor(v * r + .001) / r; };
  /** Lưới n ô trong bề rộng w: {q: cạnh ô, g: khe}, cùng ghi vào --q, --g của el. */
  C.cells = function (el, w, n, gap, min, max) {
    var r = window.devicePixelRatio || 1, g = Math.max(Math.ceil(2 * r) / r, C.px(gap)), q = Math.max(Math.ceil(min * r) / r, Math.min(C.px(max), C.px((w + g) / n) - g));
    el.style.setProperty('--q', q + 'px'); el.style.setProperty('--g', g + 'px');
    return { q: q, g: g };
  };
  C.NOTE = 'Small numbers, for learning only';
  return C;
});
