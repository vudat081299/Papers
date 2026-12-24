/* fields/economics/js/base.js — phần giao diện dùng chung của các component Economics: Kit.econ.
   E.calc                          phần tính (js/calc.js)
   E.num(v, d)                     số có dấu phẩy ngăn nghìn, tối đa d chữ số thập phân (mặc định 2), bỏ số 0 thừa; từ một triệu viết gọn bốn chữ số: 12.5M, 4.2B, 1.3T. E.fix(v, d): đúng d chữ số
   E.short(v, d)                   như E.num nhưng gọn từ 10,000: 125K (chỗ chật)
   E.isNum(v)                      số thật, hữu hạn (null, "5" thì không)
   E.money(v, cur, d)              "$1,200", "$3.50", "−$25" (số lẻ dưới 1,000: hai chữ số thập phân); cur mặc định "$"; "" thì chỉ có số. Đơn vị dài ("₫", "EUR") đứng sau: viết cur có dấu cách ở đầu, " EUR"
   E.pct(v, d)                     0.124 → "12.4%"
   E.axisName(name, unit, w)       "Quantity (cups per day)"; dài hơn w (px) thì chỉ còn đơn vị, rồi cắt bằng dấu …
   E.ticks(max)                    cách viết số ở trục khi trục lên tới hàng triệu (1.5M, 4B); nhỏ hơn thì null, để kit tự lo
   E.step(range, n)                bước tròn (1, 2, 5 × 10^k) để chia range thành khoảng n bước
   E.split(stage)                  → {pic, side}: hình bên trái, bảng số bên phải; màn hẹp thì xếp dọc
   E.board(f, pic, {h, paint, label})   svg vẽ lại theo bề rộng; paint(svg, w, h) chạy sau khi xoá; h: số hoặc hàm(w). → {svg, paint}. Giữ focus theo data-drag, data-key
   E.chip(svg, x, y, text, o)      V.chip đè lên trục: số của trục nằm dưới nó được giấu
   E.table(head, caption, before)  bảng số (before: cột số đầu là mốc so sánh, chữ nhạt); .fill([{cells, color, kind, on, sum, pick, label}]) — kind: mẫu nét của .k-swatch
   E.slider({label, min, max, step, value, fmt, on})   → {el, set(v), get(), range(min, max, step), input}
   E.drag(svg, {move(key, point, from), key(key, dx, dy)})   kéo phần tử có data-drag bằng chuột, ngón tay (toạ độ viewBox), phím mũi tên (Shift: 5 bước) */
Kit.define('econ', function (Kit) {
  'use strict';
  var V = Kit.viz, E = { calc: Kit.econCalc };

  E.fix = function (v, d) { return V.fmt(v, d); };
  E.isNum = function (v) { return typeof v === 'number' && isFinite(v); };
  function trim(s) { return s.indexOf('.') < 0 ? s : s.replace(/\.?0+$/, ''); }
  /** 12345678 → "12.35M": bốn chữ số có nghĩa. */
  function brief(v) {
    var a = Math.abs(v), k = a >= 999950000000 ? 4 : a >= 999950000 ? 3 : a >= 999950 ? 2 : 1, u = a / Math.pow(1000, k);
    return trim(V.fmt(v / Math.pow(1000, k), u < 10 ? 3 : u < 100 ? 2 : 1)) + ['K', 'M', 'B', 'T'][k - 1];
  }
  E.short = function (v, d) { return E.isNum(v) && Math.abs(v) >= 1e4 ? brief(v) : E.num(v, d); };
  E.num = function (v, d) {
    if (v == null || isNaN(v)) return '—';
    if (!isFinite(v)) return v < 0 ? '−∞' : '∞';
    return Math.abs(v) >= 1e6 ? brief(v) : trim(V.fmt(v, d == null ? 2 : d));
  };
  E.money = function (v, cur, d) {
    if (v === Infinity) return '∞';
    if (v == null || !isFinite(v)) return '—';
    var c = cur == null ? '$' : cur, a = Math.abs(v), s = d == null && a < 1000 && Math.abs(a - Math.round(a)) > .005 ? V.fmt(a, 2) : E.num(a, d == null ? 0 : d), neg = v < 0 && /[1-9]/.test(s) ? '−' : '';
    return neg + (/^\s/.test(c) ? s + c : c + s);
  };
  E.pct = function (v, d) { return E.num(v * 100, d == null ? 1 : d) + '%'; };
  E.axisName = function (name, unit, w) {
    var full = name + (unit ? ' (' + unit + ')' : ''), room = Math.floor(w / 5.9), s = full.length <= room || !unit ? full : unit;
    return s.length <= room ? s : s.slice(0, room - 1).trim() + '…';
  };
  E.ticks = function (max) { return max >= 1e6 ? function (v) { return E.num(v); } : null; };
  E.step = function (range, n) {
    var raw = range / (n || 50), p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return +((f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p).toPrecision(1);
  };

  E.split = function (stage) {
    var pic = Kit.h('div', { class: 'k-econ-pic' }), side = Kit.h('div', { class: 'k-econ-side' });
    stage.appendChild(Kit.h('div', { class: 'k-econ-split' }, [pic, side]));
    return { pic: pic, side: side };
  };
  E.board = function (f, pic, o) {
    var svg = null;
    function paint() {
      var w = V.innerW(pic, 240, 760), h = typeof o.h === 'function' ? o.h(w) : o.h, a = document.activeElement, had = svg && svg.contains(a) ? ['data-drag', 'data-key'].filter(function (n) { return a.hasAttribute(n); }).map(function (n) { return '[' + n + '="' + a.getAttribute(n) + '"]'; })[0] : null;
      if (!svg) { svg = V.svg(pic, { w: w, h: h, label: o.label, minFont: true }); if (o.drag) E.drag(svg, o.drag); }
      V.clear(svg);
      svg.W = w; svg.H = h; svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h); svg.setAttribute('width', w); svg.setAttribute('height', h);
      o.paint(svg, w, h);
      if (had) { var again = svg.querySelector(had); if (again) again.focus({ preventScroll: true }); }
    }
    var b = { paint: paint, svg: function () { return svg; } };
    paint();
    V.onResize(pic, paint);
    return b;
  };

  /** Viên số đè lên trục: giấu số của trục nằm dưới nó. */
  E.chip = function (svg, x, y, text, o) {
    var g = V.chip(svg, x, y, text, o), b = g.getBBox();
    Kit.$$('.k-axis text', svg).forEach(function (t) { var q = t.getBBox(); if (q.x < b.x + b.width + 1 && q.x + q.width > b.x - 1 && q.y < b.y + b.height && q.y + q.height > b.y) t.setAttribute('visibility', 'hidden'); });
    return g;
  };

  E.table = function (head, caption, before) {
    var body = Kit.h('tbody'), t = Kit.h('table', { class: 'k-viz-table k-econ-table' + (before ? ' k-econ-table--before' : '') }, [Kit.h('caption', { class: 'k-sr' }, caption), Kit.h('thead', null, Kit.h('tr', null, head.map(function (h, i) { return Kit.h(h ? 'th' : 'td', h ? { scope: 'col' } : null, h || ''); }))), body]);
    t.fill = function (rows) {
      var had = Kit.$$('button', body).indexOf(document.activeElement);
      t.classList.toggle('is-long', rows.some(function (r) { return r.cells.slice(1).some(function (c) { return /\d/.test(c) && String(c).length > 8; }); }));   // số dài: chữ nhỏ hơn một chút
      body.replaceChildren.apply(body, rows.map(function (r) {
        return Kit.h('tr', { class: [r.on ? 'is-on' : '', r.sum ? 'is-sum' : '', r.dim ? 'is-dim' : ''].join(' ').trim() || null }, r.cells.map(function (c, k) {
          if (k) return Kit.h('td', null, c);
          var name = [r.color ? Kit.h('span', { class: 'k-swatch' + (r.kind ? ' k-swatch--' + r.kind : ''), style: '--c: ' + V.css(r.color), 'aria-hidden': 'true' }) : null, Kit.h('span', null, c)].filter(Boolean);
          return Kit.h('th', { scope: 'row' }, r.pick ? Kit.h('button', { type: 'button', 'aria-pressed': String(!!r.on), 'aria-label': r.label || null, onclick: r.pick }, name) : Kit.h('span', { class: 'k-econ-name' }, name));
        }));
      }));
      if (had >= 0 && Kit.$$('button', body)[had]) Kit.$$('button', body)[had].focus();
    };
    return t;
  };

  E.slider = function (o) {
    var el = V.ui.range({ label: o.label, min: o.min, max: o.max, step: o.step, value: o.value }), input = Kit.$('input', el), quiet = true;
    var b = V.bind(input, function (v) { if (!quiet) o.on(v); }, { output: Kit.$('output', el), fmt: o.fmt || function (v) { return E.num(v); } });
    quiet = false;
    function set(v) { quiet = true; b.set(v); quiet = false; }
    return { el: el, input: input, get: b.get, set: set, range: function (min, max, step, v) { input.min = min; input.max = max; input.step = step; set(v); } };
  };

  E.drag = function (svg, o) {
    var on = null;
    function key(e) { var t = e.target.closest && e.target.closest('[data-drag]'); return t && t.getAttribute('data-drag'); }
    /* Chromium bỏ qua touch-action trên phần tử con của SVG: chặn cuộn trang ngay ở đây khi ngón tay đặt lên tay cầm */
    svg.addEventListener('touchstart', function (e) { if (key(e) && e.cancelable) e.preventDefault(); }, { passive: false });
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
      var d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], k = key(e), m = e.shiftKey ? 5 : 1;
      if (!d || !k || !o.key || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); o.key(k, d[0] * m, d[1] * m);
    });
  };
  return E;
});
