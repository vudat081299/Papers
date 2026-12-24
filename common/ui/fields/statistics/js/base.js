/* fields/statistics/js/base.js — phần giao diện dùng chung của các component Statistics: Kit.stat.
   S.calc                         phần tính (js/calc.js)
   S.num(v, d)                    số có dấu phẩy ngăn nghìn, tối đa d chữ số thập phân, bỏ số 0 thừa; không ghi d: bốn chữ số có nghĩa. S.sig(v, n): đúng n chữ số có nghĩa, số rất nhỏ viết 1.2 × 10⁻⁹
   S.p(p)                         p-value: 0.0312; nhỏ hơn 0.0001 thì "< 0.0001". S.eq(p): "= 0.0312" / "< 0.0001"
   S.pct(v, d)                    0.124 → "12.4%"; chưa tròn 0 hay 100% thì ghi "< 0.1%", "> 99.9%"
   S.near(scale)                  hàm viết số với số chữ thập phân hợp với độ lớn scale (sai số chuẩn, độ lệch…; S.dec(scale) là số chữ ấy), giữ số 0 cuối để hai đầu khoảng thẳng hàng
   S.parse(chữ)                   chữ người dùng gõ → số: nhận 1,250 · 0,05 · −3 · 1e-4 · 3/8; không đọc được → NaN
   S.step(range, n)               bước tròn (1, 2, 5 × 10^k) để chia range thành khoảng n bước
   S.fit(v, w, d)                 S.num, không vừa w px thì viết gọn 1.23M
   S.cut(chữ, w)                  cắt bằng dấu … cho vừa w px (cỡ chữ 12)
   S.split(stage, side)           → {pic, side}: hình bên trái, phần chữ bên phải (rộng side px, mặc định 300); màn hẹp thì xếp dọc
   S.line(parent)                 dòng kết quả lớn, một hàng cao cố định, chữ dài thì nhỏ lại cho vừa; .say(chữ | [node]), .bad(chữ)
   S.board(f, pic, {h, paint, label, drag, keep})   svg vẽ lại theo bề rộng (keep: không xoá phần tử cũ); paint(svg, w, h); h: số hoặc hàm(w). → {svg, paint}. Giữ focus theo data-drag, data-key
   S.slider({label, min, max, step, value, fmt, on})   → {el, set, get, range, input}
   S.field({label, value, on(v), near})   ô gõ số → {el, input, set(v), bad(bool)}; on chỉ chạy khi đọc được số. near() → [lo, hi]: "1,645" là 1.645 hay 1,645 thì chọn số nằm trong vùng ấy
   S.select({label, options: [[v, chữ]], value, on})   → {el, set}
   S.btns([{label, on, primary}])   hàng nút
   S.table(head, caption)         bảng k-table gọn trong khung cuộn; .fill([{cells, hl, bad}]) — ô là chữ, số đã định dạng ({num: chữ}) hoặc Node
   S.facts(parent)                danh sách tên – số; .fill([[tên, số], …])
   S.snap(v), S.left(svg, x)      làm tròn theo điểm ảnh thật (gần nhất, mép trái của lưới); làm tròn xuống: Kit.px
   S.move(el, keyframes, {duration, delay})   chuyển động ngắn bằng Web Animations, bỏ qua khi giảm chuyển động
   S.guide(g, x1, y1, x2, y2)     vạch dóng đứt nét. S.handle(g, {key, x, y0, y1, label, value, color, text})   vạch đứng kéo được
   S.drag(svg, {start, move(key, point, from), key(key, dx, dy)})
   S.bins(giá trị, [lo, hi], n)   đếm vào n ô → mảng số đếm. S.area(points, x, y, y0) → d của vùng dưới đường */
Kit.define('stat', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.statCalc, S = { calc: C };

  function trim(s) { return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, ''); }
  S.isNum = C.isNum;
  S.num = function (v, d) {
    if (v == null || isNaN(v)) return '—';
    if (!isFinite(v)) return v < 0 ? '−∞' : '∞';
    var a = Math.abs(v);
    if (d == null) { if (a && (a >= 1e7 || a < 1e-4)) return S.sig(v, 3); d = a >= 1000 ? 1 : a >= 100 ? 2 : a >= 10 ? 3 : a >= .1 || !a ? 4 : 5; }
    return trim(V.fmt(v, d));
  };
  S.sig = function (v, n) {
    if (v == null || isNaN(v)) return '—';
    if (!isFinite(v)) return S.num(v);
    var a = Math.abs(v); n = n || 4;
    if (a && (a < 1e-4 || a >= 1e7)) { var q = v.toExponential(n - 1).split('e'); return V.minus(trim(q[0])) + ' × 10' + String(+q[1]).replace(/./g, function (c) { return { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' }[c]; }); }
    return trim(V.fmt(v, a ? Math.max(0, n - 1 - Math.floor(Math.log10(a))) : 0));
  };
  S.p = function (p) { return p < 1e-4 ? '< 0.0001' : p > .9999 ? '> 0.9999' : trim(V.fmt(p, 4)); };
  S.eq = function (p) { var s = S.p(p); return /^[<>]/.test(s) ? s : '= ' + s; };
  S.pct = function (v, d) {
    if (d == null) d = 1;
    var e = Math.pow(10, -d), p = v * 100;
    return p > 1e-10 && p < e / 2 ? '< ' + V.fmt(e, d) + '%' : p < 100 - 1e-10 && p > 100 - e / 2 ? '> ' + V.fmt(100 - e, d) + '%' : S.num(p, d) + '%';
  };
  S.dec = function (scale, least) { return scale > 0 && isFinite(scale) ? Kit.clamp(2 - Math.floor(Math.log10(scale)), least || 0, 12) : 3; };
  S.near = function (scale) { var d = S.dec(scale); return function (v) { return isFinite(v) ? V.fmt(v, d) : S.num(v); }; };
  S.parse = function (t, near) {
    var one = near && /^\s*([-−–]?\d{1,3}),(\d{3})\s*$/.exec(t);      // một dấu phẩy, ba chữ số sau: phần nghìn hay phần thập phân tuỳ vùng đang vẽ
    if (one) { var big = S.parse(one[1] + one[2]), small = S.parse(one[1] + '.' + one[2]); return (big < near[0] || big > near[1]) && small >= near[0] && small <= near[1] ? small : big; }
    t = String(t).trim().replace(/[−–]/g, '-').replace(/\s/g, '');
    if (/^-?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, ''); else if (t.indexOf('.') < 0) t = t.replace(',', '.');
    var m = t.match(/^(-?[\d.]+)\/([\d.]+)$/);
    if (m) return +m[2] ? m[1] / m[2] : NaN;
    if (/^-?[\d.]+%$/.test(t)) return t.slice(0, -1) / 100;
    return t === '' ? NaN : +t;
  };
  S.step = function (range, n) {
    var raw = range / (n || 50), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return +((f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p).toPrecision(1);
  };
  S.fit = function (v, w, d) { var s = S.num(v, d); return s.length * 7.2 <= w ? s : V.compact(v, 3); };
  S.cut = function (s, w) { var room = Math.max(3, Math.floor(w / 6.4)); s = String(s); return s.length <= room ? s : s.slice(0, room - 1).trim() + '…'; };

  S.split = function (stage, w) {
    var pic = Kit.h('div', { class: 'k-stat-pic' }), side = Kit.h('div', { class: 'k-stat-side' });
    stage.appendChild(Kit.h('div', { class: 'k-stat-split', style: w ? '--k-side: ' + w + 'px' : null }, [pic, side]));
    return { pic: pic, side: side };
  };
  S.line = function (parent) {
    var p = Kit.h('p', { class: 'k-stat-line', role: 'status' });
    parent.appendChild(p);
    function fit() { p.style.fontSize = ''; var a = p.scrollWidth, b = p.clientWidth; if (a > b && b) p.style.fontSize = Math.max(11.5, parseFloat(getComputedStyle(p).fontSize) * b / a - .1) + 'px'; }
    V.onResize(p, fit);
    return { el: p, say: function (x) { p.classList.remove('is-bad'); p.replaceChildren.apply(p, [].concat(x)); fit(); }, bad: function (x) { p.classList.add('is-bad'); p.replaceChildren(x); } };
  };
  S.board = function (f, pic, o) {
    var svg = null;
    function paint() {
      var w = V.innerW(pic, 220, 860), h = typeof o.h === 'function' ? o.h(w) : o.h, a = document.activeElement;
      var had = svg && svg.contains(a) ? ['data-drag', 'data-key'].filter(function (n) { return a.hasAttribute(n); }).map(function (n) { return '[' + n + '="' + a.getAttribute(n) + '"]'; })[0] : null;
      if (!svg) { svg = V.svg(pic, { w: w, h: h, label: o.label, minFont: true }); if (o.drag) S.drag(svg, o.drag); }
      if (!o.keep) V.clear(svg);
      svg.W = w; svg.H = h; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('width', w); svg.setAttribute('height', h);
      o.paint(svg, w, h);
      var box = svg.getBoundingClientRect(), k = box.width / w || 1;   // nhãn sát mép: đẩy vào cho khỏi bị cắt
      Kit.$$('text[x]', svg).forEach(function (t) { var b = t.getBoundingClientRect(), dx = b.left < box.left ? box.left - b.left : b.right > box.right ? box.right - b.right : 0; if (dx && b.width < box.width) t.setAttribute('x', +t.getAttribute('x') + dx / k); });
      if (svg.querySelector('[tabindex]')) svg.setAttribute('role', 'group');
      if (had) { var again = svg.querySelector(had); if (again) again.focus({ preventScroll: true }); }
    }
    paint();
    V.onResize(pic, paint);
    return { paint: paint, svg: function () { return svg; } };
  };

  S.slider = function (o) {
    var el = V.ui.range({ label: o.label, min: o.min, max: o.max, step: o.step, value: o.value }), input = Kit.$('input', el), quiet = true;
    var b = V.bind(input, function (v) { if (!quiet) o.on(v); }, { output: Kit.$('output', el), fmt: o.fmt || function (v) { return S.num(v); } });
    quiet = false;
    function set(v) { quiet = true; b.set(v); quiet = false; }
    return { el: el, input: input, get: b.get, set: set, range: function (min, max, step, v) { input.min = min; input.max = max; input.step = step; set(v); } };
  };
  S.field = function (o) {
    var input = Kit.h('input', { class: 'k-input', type: 'text', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false', value: o.value == null ? '' : o.value }), name = Kit.h('span', { class: 'k-control__label' }, o.label);
    var el = Kit.h('label', { class: 'k-control' }, [name, input]);
    function bad(on) { if (on) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); }
    input.addEventListener('input', function () { var v = S.parse(input.value, o.near && o.near()); bad(isNaN(v)); if (!isNaN(v)) o.on(v); });
    input.addEventListener('keydown', function (e) {   // ↑ ↓ như ô số thường
      var d = { ArrowUp: 1, ArrowDown: -1 }[e.key], v = S.parse(input.value, o.near && o.near()), s = o.step ? o.step() : 0;
      if (!d || isNaN(v) || !s) return;
      e.preventDefault(); v = +(v + d * s * (e.shiftKey ? 10 : 1)).toPrecision(12); set(v); bad(false); o.on(v);
    });
    function set(v) { input.value = typeof v === 'string' ? v : v == null || isNaN(v) ? '' : !isFinite(v) ? S.num(v) : String(+(+v).toPrecision(Math.max(6, Math.min(15, Math.floor(Math.log10(Math.abs(v) || 1)) + 3)))).replace('-', '−'); bad(false); }
    if (o.value != null) set(o.value);
    return { el: el, input: input, set: set, bad: bad, label: function (t) { name.textContent = t; } };
  };
  S.select = function (o) {
    var s = Kit.h('select', { class: 'k-select' }, o.options.map(function (p) { return Kit.h('option', { value: p[0] }, p[1]); }));
    s.value = o.value;
    s.addEventListener('change', function () { o.on(s.value); });
    return { el: Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, o.label), s]), select: s };
  };
  S.btns = function (list) {
    return Kit.h('div', { class: 'k-btns' }, list.map(function (b) { return Kit.h('button', { class: 'k-btn k-btn--sm' + (b.primary ? ' k-btn--primary' : b.ghost ? ' k-btn--ghost' : ''), type: 'button', 'data-act': b.act || null, onclick: b.on }, b.label); }));
  };

  S.table = function (head, caption) {
    var body = Kit.h('tbody');
    function cell(tag, c, i) {
      var isNum = c && typeof c === 'object' && !c.nodeType && 'num' in c, v = isNum ? c.num : c;
      return Kit.h(tag, { class: isNum ? 'num' : null, scope: tag === 'th' ? (i == null ? 'col' : 'row') : null }, v == null ? '' : v);
    }
    var t = Kit.h('table', { class: 'k-table k-table--compact', 'aria-label': caption }, [head ? Kit.h('thead', null, Kit.h('tr', null, head.map(function (h) { return h ? cell('th', h) : Kit.h('td', { class: 'k-stat-corner' }); }))) : null, body].filter(Boolean));
    var box = Kit.h('div', { class: 'k-tablewrap k-stat-table', 'data-k-scroll-x': '' }, t);
    return { el: box, table: t, fill: function (rows) {
      body.replaceChildren.apply(body, rows.map(function (r) { return Kit.h('tr', { class: r.hl ? 'is-hl' : r.bad ? 'is-bad' : null }, r.cells.map(function (c, i) { return cell('td', c, i); })); }));
    } };
  };

  S.facts = function (parent) {
    var dl = Kit.h('dl', { class: 'k-stat-facts' }), rows = [];
    parent.appendChild(dl);
    return { el: dl, fill: function (list) {
      while (rows.length < list.length) { var r = [Kit.h('dt'), Kit.h('dd')]; dl.appendChild(Kit.h('div', null, r)); rows.push(r); }
      rows.forEach(function (r, i) { r[0].parentNode.hidden = !list[i]; if (list[i]) { r[0].textContent = list[i][0]; r[1].textContent = list[i][1]; } });
    } };
  };

  /* Lưới điểm ảnh: bước và mép rơi đúng điểm ảnh thật để khe đều nhau */
  S.snap = function (v) { var r = window.devicePixelRatio || 1; return Math.round(v * r) / r; };
  /** Mép trái (≥ x) của lưới sao cho rơi đúng điểm ảnh thật của màn hình. */
  S.left = function (svg, x) { var r = window.devicePixelRatio || 1, o = svg.getBoundingClientRect().left + window.scrollX; return Math.ceil((o + x) * r - 1e-6) / r - o; };
  /** Trượt / hiện từ trạng thái cũ sang trạng thái đang có; người dùng tắt chuyển động thì thôi. */
  S.move = function (el, from, o) { if (!V.reduced && el.animate) el.animate(from, Object.assign({ duration: 320, easing: 'cubic-bezier(.2, .7, .2, 1)', fill: 'backwards' }, o)); };

  S.guide = function (g, x1, y1, x2, y2) { return V.el('line', { class: 'k-stat-guide', x1: x1, y1: y1, x2: x2, y2: y2 }, g); };
  S.handle = function (g, o) {
    var h = V.el('g', { 'data-drag': o.key, tabindex: 0, role: 'slider', 'aria-label': o.label, 'aria-valuenow': o.value, 'aria-valuetext': o.text, style: '--c: ' + V.css(o.color || 'c2') }, g);
    V.el('line', { class: 'k-stat-glow', x1: o.x, x2: o.x, y1: o.y0, y2: o.y1 }, h);
    V.el('line', { x1: o.x, x2: o.x, y1: o.y0, y2: o.y1, stroke: V.css(o.color || 'c2'), 'stroke-width': 2, 'stroke-dasharray': o.dash || null }, h);
    if (o.text) {
      var c = V.chip(h, o.x, o.y0 + 13, o.text, { color: o.color || 'c2' }), b = c.getBBox(), dx = Math.max(1 - b.x, 0) || Math.min(h.ownerSVGElement.W - 1 - b.x - b.width, 0);
      if (dx) c.setAttribute('transform', 'translate(' + dx + ' 0)');
      Kit.$$('.k-axis text', h.ownerSVGElement).forEach(function (t) { var q = t.getBBox(); if (q.x < b.x + dx + b.width + 2 && q.x + q.width > b.x + dx - 2 && q.y < b.y + b.height && q.y + q.height > b.y) t.setAttribute('visibility', 'hidden'); });
    }
    V.el('line', { class: 'k-stat-hit', x1: o.x, x2: o.x, y1: o.y0 + 18, y2: o.y1 }, h);
    return h;
  };
  S.drag = function (svg, o) {
    var on = null;
    function key(e) { var t = e.target.closest && e.target.closest('[data-drag]'); return t && t.getAttribute('data-drag'); }
    svg.addEventListener('touchstart', function (e) { if (key(e) && e.cancelable) e.preventDefault(); }, { passive: false });   // Chromium bỏ qua touch-action trên phần tử con của SVG
    svg.addEventListener('pointerdown', function (e) {
      var k = key(e);
      if (!k || e.button) return;
      on = { k: k, from: V.point(svg, e) };
      if (o.start) o.start(k, on.from);
      svg.setPointerCapture(e.pointerId); svg.classList.add('is-drag');
      e.target.closest('[data-drag]').focus({ preventScroll: true });
      e.preventDefault();
    });
    svg.addEventListener('pointermove', function (e) { if (on) o.move(on.k, V.point(svg, e), on.from); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { svg.addEventListener(n, function () { on = null; svg.classList.remove('is-drag'); }); });
    svg.addEventListener('keydown', function (e) {
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], k = key(e), m = e.shiftKey ? 10 : 1;
      if (!d || !k || !o.key || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); o.key(k, d[0] * m, d[1] * m);
    });
  };

  S.bins = function (v, ab, n) {
    var c = V.range(n).map(function () { return 0; }), w = (ab[1] - ab[0]) / n;
    v.forEach(function (x) { var i = Math.floor((x - ab[0]) / w + 1e-9); if (x === ab[1]) i = n - 1; if (i >= 0 && i < n) c[i]++; });
    return c;
  };
  S.area = function (pts, x, y, y0) { return pts.length ? V.path(pts, x, y) + 'L' + x(pts[pts.length - 1][0]).toFixed(2) + ',' + y0 + 'L' + x(pts[0][0]).toFixed(2) + ',' + y0 + 'Z' : ''; };
  return S;
});
