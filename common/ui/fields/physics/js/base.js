/* fields/physics/js/base.js — phần giao diện dùng chung của các component Physics: Kit.phys.
   P.params(d, name(host, key))   mọi số viết {"value", "min", "max", "step", "label", "unit"} trong JSON thành số thường tại chỗ, và thành một thanh trượt.
     name → {label, unit}: nhãn mặc định khi JSON không ghi; khoá có nhãn là khoá số: viết "4" thì đọc là 4, viết chữ thì báo lỗi. Trả danh sách; P.sliders(list, fn) → div.k-controls (fn gọi sau mỗi lần kéo; null khi không có).
     P.extremes(list, fn): gọi fn ở mọi tổ hợp đầu mút (và giá trị đang đặt), để chọn tỉ lệ vẽ không đổi khi kéo.
   P.step(value, min, step) → bước đủ nhỏ để value nằm đúng một nấc.
   P.num(v, 3) → chữ, ngần ấy chữ số có nghĩa, dạng ×10ⁿ khi quá lớn / nhỏ; dưới 1e-9 coi là 0 (đổi ngưỡng ở tham số thứ ba). P.unit(v, 'N') → "19.6 N". P.si(v, 'A') → "3.4 µA" khi quá lớn / nhỏ.
   P.scale(max) → {k, u, fmt}: số trên trục quá lớn / nhỏ thì chia cho k, và đặt u ('10³ ') trước đơn vị ở tên trục. P.fix(v, ref): số chữ số thập phân theo ref.
   P.sym(parent, x, y, 'T_1', attrs), P.symH('T_1')   ký hiệu đại lượng: chữ nghiêng, phần sau "_" xuống chân (tới dấu cách). SVG và HTML.
   P.span(parent, x0, x1, y, chữ, {color, class, style})  vạch đo nằm ngang có chữ ở giữa.
   P.table(head, caption)  bảng số cạnh hình; .fill([[ô…]…], {on, last, pick}): pick(i) là bấm một hàng.
   P.play(f, {T, onTime, rate, repeat})  nút Play + thanh thời gian → {btn, range, set(t), get(), stop(), refresh()}. */
Kit.define('phys', function (Kit) {
  'use strict';
  var V = Kit.viz, P = { calc: Kit.physCalc };

  /** Bước của thanh trượt: chia nhỏ mười lần tới khi số người viết đặt nằm đúng trên một nấc, để thanh không tự làm tròn nó. */
  P.step = function (v, min, s) {
    for (var i = 0; i < 4 && Math.abs((v - min) / s - Math.round((v - min) / s)) > 1e-6; i++) s = +(s / 10).toPrecision(6);
    return s;
  };
  P.params = function (d, name) {
    var out = [];
    (function walk(o) {
      Object.keys(o).forEach(function (k) {
        var v = o[k], n;
        if (typeof v === 'string' || v && typeof v.value === 'number') n = (name && name(o, k)) || {};
        if (typeof v === 'string' && n.label && v !== '?') {
          if (!v.trim() || isNaN(v)) throw { bad: '"' + k + '" phải là một số (dấu chấm thập phân), đang là "' + v + '".' };
          o[k] = +v;
        }
        if (!v || typeof v !== 'object') return;
        if (typeof v.value === 'number' && v.max == null) { o[k] = v.value; return; }   // thiếu max: số thường, không thanh trượt
        if (typeof v.value === 'number') {
          var min = v.min == null ? 0 : v.min;
          if (!(min < v.max && v.value >= min && v.value <= v.max)) throw { bad: '"' + k + '": "value" (' + v.value + ') phải nằm giữa "min" (' + min + ') và "max" (' + v.max + ').' };
          out.push({ host: o, key: k, value: v.value, min: min, max: v.max, step: P.step(v.value, min, v.step || (v.max - min > 20 ? 1 : v.max - min > 4 ? .5 : .1)), label: v.label || n.label || k, unit: v.unit == null ? n.unit || '' : v.unit });
          o[k] = v.value;
        } else walk(v);
      });
    })(d);
    return out;
  };
  P.sliders = function (list, fn) {
    if (!list.length) return null;
    var box = V.ui.controls([]);
    function dec(s) { return (String(s).split('.')[1] || '').length; }
    list.forEach(function (p) {
      var r = V.ui.range({ label: p.label, min: p.min, max: p.max, step: p.step, value: p.value }), first = true, input = Kit.$('input', r), lab = Kit.$('.k-control__label', r);
      lab.replaceChild(Kit.h('span', null, [P.symH(p.label), ' ']), lab.firstChild);
      input.setAttribute('aria-label', p.label.replace('_', ' '));
      p.bind = V.bind(input, function (v) { p.host[p.key] = v; if (!first) fn(p); }, { output: Kit.$('output', r), fmt: function (v) { return p.step < 1e-4 ? P.unit(v, p.unit, 3, 0) : P.withUnit(group(v.toFixed(dec(p.step))), p.unit); } });
      first = false;
      box.appendChild(r);
    });
    return box;
  };
  P.extremes = function (list, fn) {
    var now = list.map(function (p) { return p.host[p.key]; });
    (function go(i) {
      if (i === list.length) { fn(); return; }
      [list[i].min, (list[i].min + list[i].max) / 2, list[i].max].forEach(function (v) { list[i].host[list[i].key] = v; go(i + 1); });
    })(0);
    list.forEach(function (p, i) { p.host[p.key] = now[i]; });
    fn();
  };

  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  function pow(n) { return (n < 0 ? '⁻' : '') + String(Math.abs(n)).split('').map(function (c) { return SUP.charAt(+c); }).join(''); }
  function group(s) { var p = s.split('.'); return p[0].replace(/\B(?=(\d{3})+$)/g, ',') + (p[1] ? '.' + p[1] : ''); }
  P.num = function (v, sig, floor) {
    if (v == null || isNaN(v)) return '—';
    if (!isFinite(v)) return v < 0 ? '−∞' : '∞';
    sig = sig || 3;
    var a = Math.abs(v), s, neg = v < 0 ? '−' : '';
    if (a <= (floor == null ? 1e-9 : floor)) return '0';
    if (a >= 1e5 || a < 1e-3) { s = a.toExponential(sig - 1).split('e'); return neg + (+s[0]) + ' ×\u00a010' + pow(+s[1]); }
    return neg + group(String(+a.toPrecision(a >= 1000 ? Math.max(sig, 4) : sig)));
  };
  P.scale = function (max) {
    var e = max >= 1e4 || max > 0 && max < .03 ? 3 * Math.floor(Math.log10(max) / 3) : 0, k = Math.pow(10, e);
    return { k: k, u: e ? '10' + pow(e) + ' ' : '', fmt: function (v) { return P.num(v / k); } };
  };
  P.si = function (v, u) {
    var a = Math.abs(v), q = a >= 1e4 || a > 0 && a < 1e-2 ? [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']].filter(function (r) { return a >= r[0]; })[0] : null;
    return q && isFinite(a) ? P.unit(v / q[0], q[1] + u) : P.unit(v, u, 3, 0);
  };
  /** Số trong một nhóm cùng cỡ (các cột cạnh nhau): số chữ số thập phân chọn theo số lớn nhất của nhóm. */
  P.fix = function (v, ref) {
    var s = Math.abs(v).toFixed(Kit.clamp(2 - Math.floor(Math.log10(ref || 1)), 0, 6));
    return (v < 0 && +s ? '−' : '') + (+s ? group(s) : '0');
  };
  P.withUnit = function (s, u) { return s + (u ? (u === '°' ? '' : ' ') + u : ''); };
  P.unit = function (v, u, sig, floor) { return P.withUnit(P.num(v, sig, floor), u); };

  function italic(s) { return /^[A-Za-zλ]{1,2}[′]?$/.test(s); }
  /** 'Angle of T_1 · Left' → ['T', '1', ' · Left', 'Angle of ']; phần chân kết thúc ở dấu cách. */
  function split(s) { var m = /^(.*?)([^\s_]+)_([^\s_]+)(.*)$/.exec(s); return m ? [m[2], m[3], m[4], m[1]] : [String(s)]; }
  P.sym = function (parent, x, y, s, a) {
    var p = split(s), t = V.text(parent, x, y, '', a);
    V.el('tspan', { class: italic(p[0]) ? 'k-phys-i' : null, text: p[0] }, t);
    if (p[1]) V.el('tspan', { dy: '.28em', 'font-size': '.78em', text: p[1] }, t);
    return t;
  };
  P.symH = function (s) {
    var p = split(s);
    return Kit.h('span', { class: 'k-phys-sym' }, [p[3] || null, Kit.h(italic(p[0]) ? 'i' : 'span', { class: italic(p[0]) ? 'k-phys-i' : null }, p[0]), p[1] ? Kit.h('sub', null, p[1]) : null, p[2] || null]);
  };

  /** Vạch đo có hai đầu và chữ ở giữa: đoạn nằm ngang từ x0 tới x1 ở độ cao y, chừa chỗ cho chữ. Hẹp quá thì chữ xuống dưới vạch, hoặc sang trái (o.left). */
  P.span = function (parent, x0, x1, y, s, o) {
    o = o || {};
    var g = V.el('g', { style: '--c: ' + V.css(o.color || 'c1') }, parent), m = (x0 + x1) / 2, t = P.sym(g, m, y + 4.5, s, { 'text-anchor': 'middle', class: 'k-t-c k-t-halo ' + (o.class || 'k-t-mono'), style: o.style || 'font-weight: 600' });
    var b = V.textBox(t).w / 2 + 5, fit = Math.abs(x1 - x0) > 2 * b + 12;
    if (!fit && o.left) { t.setAttribute('x', Math.min(x0, x1) - 7); t.setAttribute('text-anchor', 'end'); } else if (!fit) t.setAttribute('y', y + 17);
    V.el('path', { class: 'k-phys-span', d: 'M' + x0 + ',' + (y - 4.5) + 'v9M' + x1 + ',' + (y - 4.5) + 'v9' + (fit ? 'M' + x0 + ',' + y + 'H' + (m - b) + 'M' + (m + b) + ',' + y + 'H' + x1 : 'M' + x0 + ',' + y + 'H' + x1) }, g);
    return g;
  };

  P.table = function (head, caption) {
    var body = Kit.h('tbody'), t = Kit.h('table', { class: 'k-viz-table k-phys-table' }, [Kit.h('caption', { class: 'k-sr' }, caption), Kit.h('thead', null, Kit.h('tr', null, head.map(function (h) { return Kit.h('th', { scope: 'col' }, h); }))), body]);
    t.fill = function (rows, o) {
      o = o || {};
      var had = Kit.$$('button', body).indexOf(document.activeElement);
      body.replaceChildren.apply(body, rows.map(function (r, i) {
        var sum = o.last && i === rows.length - 1;
        return Kit.h('tr', { class: (o.on === i ? 'is-on' : '') + (sum ? ' is-sum' : '') }, r.map(function (c, k) {
          if (k) return Kit.h('td', null, c);
          return Kit.h('th', { scope: 'row' }, o.pick && !sum ? Kit.h('button', { type: 'button', 'aria-pressed': String(o.on === i), onclick: function () { o.pick(i); } }, c) : c);
        }));
      }));
      if (had >= 0 && Kit.$$('button', body)[had]) Kit.$$('button', body)[had].focus();
    };
    return t;
  };

  P.play = function (f, o) {
    var t = o.start || 0;
    function T() { return typeof o.T === 'function' ? o.T() : o.T; }
    var btn = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-act': 'play' }, 'Play');
    var ctl = V.ui.range({ label: 'Time', min: 0, max: 1, step: 'any', value: 0 }), input = Kit.$('input', ctl), out = Kit.$('output', ctl);
    input.setAttribute('aria-label', 'Time'); input.setAttribute('data-k-bound', '');
    function show() {
      var L = T(), s = L < .01 ? P.unit(t, 's', 3, 0) : group(t.toFixed(L >= 1000 ? 0 : L >= 100 ? 1 : L >= 1 ? 2 : L >= .1 ? 3 : 4)) + ' s';
      input.max = T(); input.value = t;
      input.style.setProperty('--k-fill', (T() ? t / T() * 100 : 0) + '%');
      out.textContent = s; input.setAttribute('aria-valuetext', s);
    }
    function set(v) { t = Kit.clamp(v, 0, T()); show(); o.onTime(t); }
    function stop() { loop.stop(); btn.textContent = 'Play'; }
    var loop = V.loop(function (dt) {
      var n = t + dt * (o.rate || 1);
      if (n >= T()) { if (o.repeat) n -= T(); else { set(T()); stop(); return false; } }
      set(n);
    }, f.fig);
    btn.addEventListener('click', function () {
      if (loop.running) { stop(); return; }
      if (t >= T() - 1e-9) set(0);
      loop.start(); btn.textContent = 'Pause';
    });
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); });
    input.addEventListener('input', function () { stop(); set(+input.value); });
    input.addEventListener('keydown', function (e) {   // step 'any': phím mũi tên đi từng bước đều
      var d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (d) { e.preventDefault(); stop(); set(t + d * T() / 60); }
    });
    show();
    return { btn: btn, range: ctl, set: set, get: function () { return t; }, stop: stop, refresh: function () { t = Math.min(t, T()); show(); } };
  };
  return P;
});
