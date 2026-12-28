/* components/chart.js — biểu đồ từ số liệu, không phải viết JS (css/components/chart.css). Vẽ trên Kit.viz.
   Viết: figure.k-chart[data-k-chart="bar"][data-title][data-unit] > table (hàng đầu: tên cột) + figcaption (nguồn).
     Loại: bar, line, area, scatter, pie, donut, histogram, box. Cột 1 là nhãn (trục x), mỗi cột sau là một chuỗi;
       scatter: [tên,] x, y [, nhóm]; histogram: một cột số; box: mỗi cột một nhóm, ô là từng lần đo.
     Số liệu ở chỗ khác: data-src="file.csv" (hoặc .json, tính từ trang), hoặc script[type="application/json"] trong figure (cùng dạng với spec).
     Thuộc tính: data-label, data-unit, data-x-label, data-y-label, data-horizontal, data-stacked (hoặc "percent"), data-highlight="tên", data-ref="số: tên",
       data-values="off", data-min, data-log="x|y|xy", data-trend, data-bins, data-height, data-colors="c1 viz-3 …".
   JS: const c = Kit.viz.chart(el, spec);  c.update(spec mới, trộn vào spec cũ);  spec: {type, title, columns: [tên cột], rows: [[…]], unit, …các thuộc tính trên viết camelCase}.
     Trang chỉ gọi bằng JS: để <figure class="k-chart" data-k-chart> trống, kit nạp sẵn file này.
   Đọc số: rê chuột, chạm, hoặc Tab vào hình rồi ← →. Nút Table đổi hình thành bảng số ở đúng chỗ ấy; bảng luôn có trong trang cho trình đọc màn hình.
   Ô trống, "—", "n/a" là thiếu số liệu: đường đứt ở đó. Tứ phân vị của box: nội suy tuyến tính; râu tới điểm xa nhất trong 1.5 × IQR. */
Kit.define('chart', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, $ = Kit.$;
  var KIND = { bar: 'Bar chart', line: 'Line chart', area: 'Area chart', scatter: 'Scatter plot', pie: 'Pie chart', donut: 'Donut chart', histogram: 'Histogram', box: 'Box plot' };
  var FLAGS = ['horizontal', 'stacked', 'trend'], OPTS = ['title', 'label', 'unit', 'xLabel', 'yLabel', 'highlight', 'ref', 'values', 'min', 'log', 'bins', 'height', 'colors'];
  var MARKS = ['dot', 'square', 'diamond', 'ring', 'box', 'star'], MAXS = 6;

  /* ---------- số liệu ---------- */
  function blank(s) { return s == null || /^\s*(—|–|-|n\/?a|null|nan)?\s*$/i.test(s); }
  /** Chữ số người viết ghi → dạng máy đọc: '1,250' → '1250' (hàng nghìn), '8,5' và '0,125' → '8.5', '0.125' (phẩy thập phân: không số hàng nghìn nào bắt đầu bằng 0). */
  function digits(v) {
    var s = String(v == null ? '' : v).trim().replace(/−/g, '-').replace(/[%\s]+$/, '').replace(/^[$€£¥]\s*/, '');
    if (/^[+-]?[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s)) return s.replace(/,/g, '');
    return /^[+-]?\d+,\d+$/.test(s) ? s.replace(',', '.') : s;
  }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : NaN;
    if (blank(v)) return NaN;
    var s = digits(v);
    return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s) ? +s : NaN;
  }
  function numeric(col) { var some = col.some(function (v) { return !blank(v); }); return some && col.every(function (v) { return blank(v) || !isNaN(num(v)); }); }
  function csv(text) {
    text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    var first = text.split('\n')[0], sep = ['\t', ';', ','].filter(function (c) { return first.indexOf(c) >= 0; })[0] || ',', rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep || c === '\n') { row.push(cell.trim()); cell = ''; if (c === '\n') { rows.push(row); row = []; } }
      else cell += c;
    }
    row.push(cell.trim()); rows.push(row);
    rows = rows.filter(function (r) { return r.some(Boolean); });
    return { columns: rows[0] || [], rows: rows.slice(1) };
  }
  function fromTable(t) {
    var rows = Array.prototype.map.call(t.rows, function (r) { return Array.prototype.map.call(r.cells, function (c) { return (c.getAttribute('data-value') || c.textContent).trim(); }); });
    return { columns: rows[0] || [], rows: rows.slice(1), title: t.caption ? t.caption.textContent.trim() : undefined };
  }
  /** JSON: spec, mảng các object, hoặc mảng các hàng (hàng đầu là tên cột). */
  function fromJson(d) {
    if (!Array.isArray(d)) return d;
    if (Array.isArray(d[0])) return { columns: d[0], rows: d.slice(1) };
    var k = Object.keys(d[0] || {});
    return { columns: k, rows: d.map(function (o) { return k.map(function (n) { return o[n]; }); }) };
  }
  function quant(a, p) { var i = (a.length - 1) * p, l = Math.floor(i); return a[l] + (a[Math.min(a.length - 1, l + 1)] - a[l]) * (i - l); }

  /* ---------- số → chữ ---------- */
  function group(s) { var p = s.split('.'); p[0] = p[0].replace(/\B(?=(\d{3})+$)/g, ','); return p.join('.'); }
  function say(v, d) {   // đủ chữ số như trong số liệu
    if (v == null || isNaN(v)) return 'no data';
    var a = Math.abs(v);
    if (a && (a < 1e-4 || a >= 1e15)) return V.fmt(v);
    return (v < 0 ? '−' : '') + group(String(+a.toFixed(d == null ? 4 : d)));
  }
  /** Số trong bảng và thẻ số: đúng chữ số người viết ghi (40.0 vẫn là 40.0), thêm dấu phẩy hàng nghìn. */
  function raw(c, d) {
    var s = digits(c);
    return typeof c === 'string' && /^-?\d+(\.\d+)?$/.test(s) && !/^-?0\d/.test(s) ? (s[0] === '-' ? '−' : '') + group(s.replace('-', '')) : say(num(c), d);
  }
  function short(v) { var a = Math.abs(v); return a >= 1000 ? (a >= 1e5 ? V.compact(v, 3) : say(v, 0)) : (v < 0 ? '−' : '') + String(+a.toPrecision(3)); }   // số ghi trên cột
  function tick(list) {   // một kiểu cho cả trục
    var big = Math.max.apply(null, list.map(Math.abs)) >= 1e4 && list.every(function (v) { return Math.abs(+v.toPrecision(4) - v) <= Math.abs(v) * 1e-9; });   // 10,010 và 10,012 cùng ra "10.01K": ghi đủ số
    return function (v) { return big ? V.compact(v, 4) : say(v, 6); };
  }
  function withUnit(s, u) { return !u || s === 'no data' ? s : /^[$€£¥]$/.test(u) ? u + s : u === '%' || u === '°' ? s + u : s + ' ' + u; }

  /* ---------- đo chữ, thang ---------- */
  var ctx = null, face = '';
  function tw(s, size, mono) {
    if (!ctx) ctx = document.createElement('canvas').getContext('2d');
    face = getComputedStyle(document.documentElement);
    ctx.font = '500 ' + (size || 12) + 'px ' + face.getPropertyValue(mono ? '--mono' : '--sans');
    return ctx.measureText(s).width;
  }
  function wrap(s, w, max) {   // → mảng dòng, null khi không vừa
    var out = [], cur = '';
    s.split(/\s+/).forEach(function (t) { var n = cur ? cur + ' ' + t : t; if (cur && tw(n) > w) { out.push(cur); cur = t; } else cur = n; });
    out.push(cur);
    return out.length <= max && out.every(function (l) { return tw(l) <= w; }) ? out : null;
  }
  function cut(s, w) { if (tw(s) <= w) return s; while (s.length > 1 && tw(s + '…') > w) s = s.slice(0, -1); return s.trim() + '…'; }
  function nice(lo, hi, n) {
    if (lo === hi) { hi = lo + (Math.abs(lo) || 1) * .5; lo -= (Math.abs(lo) || 1) * .5; }
    var t = V.ticks(lo, hi, n), step = t.length > 1 ? t[1] - t[0] : hi - lo, a = Math.floor(lo / step + 1e-9) * step, b = Math.ceil(hi / step - 1e-9) * step;
    return { domain: [+a.toFixed(10), +b.toFixed(10)], ticks: V.range(Math.round((b - a) / step) + 1).map(function (i) { return +(a + i * step).toFixed(10); }) };
  }
  function scale(vals, r, n, log, zero, min) {
    var ok = vals.filter(isFinite), lo = Math.min.apply(null, ok), hi = Math.max.apply(null, ok), s, t;
    if (log) {
      ok = ok.filter(function (v) { return v > 0; });
      var a = Math.pow(10, Math.floor(Math.log10(Math.min.apply(null, ok)) + 1e-9)), b = Math.pow(10, Math.ceil(Math.log10(Math.max.apply(null, ok)) - 1e-9));
      s = V.log([a, a === b ? b * 10 : b], r); s.list = s.ticks(); return s;
    }
    if (zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); }
    if (min != null && !isNaN(num(min))) lo = Math.min(num(min), lo);
    t = nice(lo, hi, n); s = V.linear(t.domain, r); s.list = t.ticks;
    return s;
  }

  /* ---------- số liệu của từng loại ---------- */
  function model(o) {
    var cols = (o.columns || []).map(String), rows = o.rows || [], t = o.type, m = { cols: cols, rows: rows };
    if (o.series) {   // {labels, series: [{name, values}]}
      cols = [o.x || ''].concat(o.series.map(function (s) { return s.name; }));
      rows = o.labels.map(function (l, i) { return [l].concat(o.series.map(function (s) { return s.values[i]; })); });
      m.cols = cols; m.rows = rows;
    }
    var col = function (j) { return rows.map(function (r) { return r[j]; }); }, isNum = cols.map(function (_, j) { return numeric(col(j)); });
    m.isNum = isNum;
    var dec = 0; rows.forEach(function (r) { r.forEach(function (c, j) { if (isNum[j] && !blank(c)) dec = Math.max(dec, (digits(c).split('.')[1] || '').replace(/\D/g, '').length); }); });
    m.dec = Math.min(dec, 6);
    if (t === 'scatter') {
      var lab = isNum[0] ? -1 : 0, g = cols.findIndex(function (_, j) { return j > lab + 2 && !isNum[j]; }), seen = {};
      m.xName = cols[lab + 1]; m.yName = cols[lab + 2]; m.groups = [];
      rows.forEach(function (r) {
        var x = num(r[lab + 1]), y = num(r[lab + 2]), k = g < 0 ? '' : String(r[g]);
        if (isNaN(x) || isNaN(y)) return;
        if (!seen[k]) m.groups.push(seen[k] = { name: k, points: [] });
        seen[k].points.push({ x: x, y: y, label: lab < 0 ? '' : String(r[0]) });
      });
    } else if (t === 'histogram') {
      var j = isNum.lastIndexOf(true), nums = cols.filter(function (_, j) { return isNum[j]; });
      if (!o.data && nums.length > 1) throw new Error('a histogram takes one column of numbers, found ' + nums.length + ': ' + nums.join(', ') + '. Draw one chart per column, or use a box plot.'); m.name = cols[j] || ''; m.values = (o.data || col(j)).map(num).filter(isFinite);
    } else if (t === 'box') {
      m.groups = cols.map(function (c, j) { return { name: c, values: isNum[j] ? col(j).map(num).filter(isFinite) : [] }; }).filter(function (g) { return g.values.length; });
    } else {
      m.labels = col(0).map(String); m.xName = cols[0];
      m.series = cols.slice(1).map(function (c, j) { return { name: c, values: col(j + 1).map(num), raw: col(j + 1) }; }).filter(function (s, j) { return isNum[j + 1]; });
      m.xs = m.labels.map(num);
      cols.forEach(function (c, j) { if (j && !isNum[j]) col(j).some(function (v) { if (/^\s*[+−-]?\d/.test(v) && isNaN(num(v))) throw new Error('column "' + c + '": "' + v + '" is not a plain number. Put units in data-unit.'); }); });
      m.number = m.xs.every(function (v, i) { return !isNaN(v) && (!i || v > m.xs[i - 1]); });
    }
    if (o.type === 'histogram' ? !m.values.length : m.groups ? !m.groups.length : !m.series.length) throw new Error('no numbers found in the data');
    check(o, m);
    return m;
  }

  /** Số liệu đọc được nhưng hình sẽ vẽ sai: báo lỗi, đừng vẽ. */
  function check(o, m) {
    var S = m.series || [], n = (m.groups && o.type === 'scatter' ? m.groups : S).length, log = String(o.log || '');
    if (o.type === 'area' && S.length > 1) S.forEach(function (s) { s.values.forEach(function (v, i) {
      if (!(v >= 0)) throw new Error('stacked areas need a number ≥ 0 in every row: "' + s.name + '" at "' + m.labels[i] + '" is ' + (isNaN(v) ? 'empty' : say(v)) + '. Use a line chart instead.');
    }); });
    if (log && /^(line|area|scatter)$/.test(o.type)) {
      var P = o.type === 'scatter' ? [].concat.apply([], m.groups.map(function (g) { return g.points; })) : [], x = P.map(function (p) { return p.x; }), y = P.map(function (p) { return p.y; });
      if (!P.length) { x = m.number ? m.xs : []; y = [].concat.apply([], S.map(function (s) { return s.values; })); }
      [['x', x, m.xName], ['y', y, m.yName || (S.length === 1 ? S[0].name : 'the data')], ['y', refs(o).map(function (r) { return r.v; }), 'data-ref']].forEach(function (a) {
        var bad = log.indexOf(a[0]) < 0 ? [] : a[1].filter(function (v) { return v <= 0; });
        if (bad.length) throw new Error('a log axis needs numbers above 0: ' + a[2] + ' has ' + say(bad[0]) + '. Remove data-log="' + log + '", or leave the cell empty.');
      });
    }
    if (n > MAXS && !o.colors && /^(bar|line|area|scatter)$/.test(o.type)) console.warn('Kit.chart ' + (o.title || o.type) + ': ' + n + ' series, but only ' + MAXS + ' colours: the rest are all grey. Split the chart, or set data-colors.');
  }

  /* Màu: hai chuỗi đứng cạnh nhau phân biệt được cả khi không thấy màu (kèm nhãn, nét, dấu). Cột chồng, vùng chồng: bậc ngọc, phần trên cùng màu điểm. Tròn: bậc ngọc đậm → nhạt, phần highlight màu điểm. */
  var SERIES = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6'], RAMP = ['viz-5', 'viz-4', 'viz-3', 'viz-2', V.tint('viz-2', 58), 'viz-mute'], PARTS = [['viz-4'], ['viz-4', 'viz-2'], ['viz-4', 'viz-2', 'viz-hot'], ['viz-5', 'viz-3', 'viz-2', 'viz-hot'], ['viz-5', 'viz-4', 'viz-3', 'viz-2', 'viz-hot'], ['viz-5', 'viz-4', 'viz-3', 'viz-2', 'viz-hot', 'viz-mute']];
  function colors(o, n, parts) {
    var own = Array.isArray(o.colors) ? o.colors : o.colors ? String(o.colors).trim().split(/[\s,]+/) : [], base = parts ? PARTS[Kit.clamp(n, 1, MAXS) - 1] : SERIES;
    return V.range(n).map(function (i) { return own[i] || base[i] || 'viz-axis'; });
  }

  /* ---------- khung ---------- */
  function Chart(host, spec) {
    var fig = host.closest('figure.k-chart') || host, o = {}, m, svg, over, items = [], pick = null, at = -1, stage, tip, live, wrapT, foot, btn, ro;
    function headLine() {
      if (fig !== host || !(o.title || $('.k-viz__head', fig))) return;
      var head = $('.k-viz__head', fig);
      if (!head) {
        head = h('header', { class: 'k-viz__head' }); fig.insertBefore(head, fig.firstChild);
        head.appendChild(h('h3', { class: 'k-viz__title', 'data-k-toc-skip': '' }));
      }
      if (o.title) { var t = $('.k-viz__title', head); t.replaceChildren(h('span', { class: 'k-label' }, o.label || Kit.t(KIND[o.type])), o.title); }
      if (!btn) {
        btn = h('button', { class: 'k-btn k-btn--sm k-chart__toggle', type: 'button', 'aria-pressed': 'false', lang: Kit.langs ? null : 'en' }, Kit.t('Table'));
        btn.addEventListener('click', function () { var on = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', String(on)); wrapT.className = on ? 'k-chart__data' : 'k-chart__data k-sr'; if (on) { wrapT.tabIndex = 0; hide(); } else wrapT.removeAttribute('tabindex'); });
        head.appendChild(btn);
      }
      if (V.a11y) V.a11y(fig);
    }
    function build() {
      stage = h('div', { class: 'k-viz__stage k-chart__stage', tabindex: 0, role: 'group', 'aria-roledescription': 'chart' });
      var cap = $(':scope > figcaption', fig);
      if (fig === host) { fig.classList.add('k-viz'); fig.insertBefore(stage, cap); if (cap) cap.classList.add('k-viz__caption'); } else host.appendChild(stage);
      stage.box = h('div', { class: 'k-chart__plot' }); stage.appendChild(stage.box);
      tip = h('div', { class: 'k-viz-tip k-chart__tip', hidden: true }); live = h('p', { class: 'k-sr', 'aria-live': 'polite' });
      wrapT = h('div', { class: 'k-chart__data k-sr' });
      stage.append(tip, live, wrapT);
      stage.addEventListener('pointermove', move); stage.addEventListener('pointerdown', move);
      stage.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hide(); });
      stage.addEventListener('blur', hide);
      stage.addEventListener('keydown', function (e) {
        var d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], n = items.length, i;
        if (e.target !== stage || e.ctrlKey || e.metaKey || e.altKey) return;
        if (e.key === 'Escape' && at >= 0) { e.stopPropagation(); e.preventDefault(); return hide(); }
        if (d) i = at < 0 ? (d > 0 ? 0 : n - 1) : (at + d + n) % n; else if (e.key === 'Home') i = 0; else if (e.key === 'End') i = n - 1; else return;
        e.preventDefault(); show(i, true);
      });
    }
    function move(e) {
      if (!svg || !pick || !Kit.follow(e, stage) || !svg.contains(e.target) && e.target !== stage.box) return;
      var p = V.point(svg, e), i = pick(p.x, p.y);
      if (i < 0) hide(); else if (i !== at) show(i);
    }
    function show(i, spoken) {
      var it = items[i]; if (!it) return;
      at = i; V.clear(over); it.mark(over);
      tip.replaceChildren(h('b', null, it.title));
      it.rows.forEach(function (r) { tip.appendChild(h('span', { class: 'k-chart__row' }, [r.color ? h('i', { class: 'k-swatch' + (r.kind && r.kind !== 'fill' ? ' k-swatch--' + r.kind : ''), style: '--c: ' + V.css(r.color) }) : null, r.name ? h('span', null, r.name) : null, h('strong', null, r.value)])); });
      tip.hidden = !!it.quiet; if (it.quiet) { if (spoken) speak(it); return; }
      /* Thẻ số nằm cạnh điểm đang chỉ, lật sang bên còn chỗ, không ra khỏi khung. */
      var a = svg.getBoundingClientRect(), b = stage.getBoundingClientRect(), k = a.width / svg.W, x = a.left - b.left + it.x * k, y = a.top - b.top + it.y * k, w = tip.offsetWidth, H = tip.offsetHeight, g = 14;
      var fitR = x + g + w <= b.width - 4, fitL = x - g - w >= 4;
      var L = !it.v && fitL && (it.left || !fitR) ? x - g - w : !it.v && fitR ? x + g : Kit.clamp(x - w / 2, 4, b.width - w - 4), T = Kit.clamp(y - H / 2, 4, Math.max(4, b.height - H - 4));
      if (L > x - w && L < x) T = y - g - H >= 4 ? y - g - H : Math.min(y + g, b.height - H - 4);   // không đủ chỗ hai bên: đứng trên hoặc dưới điểm
      tip.style.left = Math.round(L) + 'px'; tip.style.top = Math.round(T) + 'px';
      if (spoken) speak(it);
    }
    function speak(it) { live.textContent = it.title + ': ' + it.rows.map(function (r) { return (r.name ? r.name + ' ' : '') + r.value; }).join(', '); }
    function hide() { if (at < 0) return; at = -1; tip.hidden = true; live.textContent = ''; if (over) V.clear(over); if (items.rest) items.rest(over); }
    function table() {
      wrapT.replaceChildren(h('table', { class: 'k-table k-table--compact' }, [h('caption', { class: 'k-sr' }, o.title || Kit.t(KIND[o.type])),
        h('thead', null, h('tr', null, m.cols.map(function (c, j) { return h('th', { scope: 'col', class: m.isNum[j] && (j || o.type === 'box') ? 'num' : null }, c); }))),
        h('tbody', null, m.rows.map(function (r) { return h('tr', null, m.cols.map(function (_, j) { var c = r[j], n = m.isNum[j] && (j || o.type === 'box'); return h('td', { class: n ? 'num' : null }, blank(c) ? '—' : n ? raw(c, m.dec) : String(c)); })); }))]));
    }
    function draw() {
      var W = V.innerW(stage, 220, 900), box = stage.box, r;
      at = -1; tip.hidden = true; V.clear(box); box.className = 'k-chart__plot';
      var c = { W: W, box: box, o: o, m: m, svg: function (H) { svg = V.svg(box, { w: W, h: H, label: o.title || Kit.t(KIND[o.type]) }); svg.setAttribute('aria-hidden', 'true'); return svg; } };
      items = []; pick = null;
      r = DRAW[o.type](c);
      items = r.items; pick = r.pick; svg = r.svg || svg;
      if (r.legend && r.legend.length) V.legend(box, r.legend);
      over = V.el('g', { 'pointer-events': 'none' }, r.over || svg);
      if (r.rest) { items.rest = r.rest; r.rest(over); }
    }
    function set(s) {
      o = Object.assign({}, o, s);
      if (o.type === 'stacked') { o.type = 'bar'; o.stacked = o.stacked || true; }
      if (!KIND[o.type]) throw new Error('unknown chart type "' + o.type + '"');
      m = model(o); headLine(); table(); draw();
      stage.setAttribute('aria-label', (o.title || Kit.t(KIND[o.type])) + '. ' + Kit.t(KIND[o.type]) + ', ' + Kit.t('arrow keys read the values'));
      fig.classList.add('is-ready');
    }
    build(); set(spec);
    ro = V.onResize(stage, draw, { key: function () { return Math.round(V.innerW(stage, 220, 900) / 4); } });   // set đã vẽ lần đầu
    return { el: fig, update: function (s) { set(s); }, stop: function () { ro.disconnect(); } };
  }

  /* ---------- mảnh vẽ chung ---------- */
  function below(svg) { var g = V.el('g', null, svg); svg.insertBefore(g, svg.firstChild); return g; }   // lớp nền: dải sáng nằm dưới trục và nhãn
  function title(svg, s) { if (s) V.text(svg, 0, 11, s, { class: 'k-t-muted' }); }
  function axisName(o, name) { var u = o.unit && String(name).indexOf(o.unit) < 0 ? o.unit : ''; return name && u ? name + ' (' + u + ')' : name || u; }
  function yAxis(svg, f, y, fmt, extra) {
    V.axes(svg, Object.assign({ x: null, y: y, frame: f, yTicks: y.list, fmtY: fmt }, extra));
    if (!(extra && extra.floor === false)) V.el('line', { x1: f.x0, x2: f.x1, y1: f.y0, y2: f.y0, class: 'k-chart__base' }, svg);
  }
  function left(list, fmt) { return Math.ceil(Math.max.apply(null, list.map(function (v) { return tw(fmt(v), 11, true); }))) + 11; }
  function refs(o) { return !o.ref && o.ref !== 0 ? [] : (Array.isArray(o.ref) ? o.ref : String(o.ref).split(/\s*;\s*/)).map(function (r) { if (typeof r === 'object') return { v: num(r.value), t: r.label || '' }; var p = String(r).split(':'); return { v: num(p[0]), t: (p.slice(1).join(':') || '').trim() }; }).filter(function (r) { return !isNaN(r.v); }); }
  /** Vạch tham chiếu; tên nằm ở chú giải nên không đè lên số liệu. → các mục chú giải */
  function refLines(svg, o, a) { var u = o.unit, c = o.highlight == null ? 'c2' : 'viz-ink'; return refs(o).map(function (r) { V.refLine(svg, r.v, Object.assign({ color: c }, a)); return { label: (r.t ? r.t + ': ' : '') + withUnit(say(r.v, 6), u), kind: 'dash', color: c }; }); }
  function legend(list, ref) { return (list.length > 1 ? list : []).concat(ref || []); }
  /** Cột: đầu số liệu bo góc, đầu ở vạch gốc vuông. a → b dọc theo trục số, c + w dọc theo trục nhóm. */
  function bar(g, hor, a, b, c, w, fill, round) {
    var s = b < a ? -1 : 1, r = round === false ? 0 : Math.min(4, w / 2, Math.abs(b - a)), p = function (u, v) { return (hor ? [u, v] : [v, u]).map(function (q) { return +q.toFixed(2); }).join(','); };
    return V.el('path', { d: 'M' + p(a, c) + 'L' + p(b - s * r, c) + 'Q' + p(b, c) + ' ' + p(b, c + r) + 'L' + p(b, c + w - r) + 'Q' + p(b, c + w) + ' ' + p(b - s * r, c + w) + 'L' + p(a, c + w) + 'Z', fill: fill }, g);
  }
  /** Nhãn nhóm dưới trục ngang: một dòng, hoặc bẻ dòng, hoặc bỏ bớt (nhãn là số, mốc). → {lines, rows, skip}, null: phải nằm ngang. */
  function fitCats(labels, step, ordered) {
    if (labels.every(function (l) { return tw(l) <= step - 6; })) return { lines: labels.map(function (l) { return [l]; }), rows: 1, skip: 1 };
    var L = labels.map(function (l) { return wrap(l, step - 6, 3); });
    if (!ordered && L.every(Boolean)) return { lines: L, rows: Math.max.apply(null, L.map(function (l) { return l.length; })), skip: 1 };
    if (!ordered) return null;
    return { lines: labels.map(function (l) { return [l]; }), rows: 1, skip: Math.ceil((Math.max.apply(null, labels.map(function (l) { return tw(l); })) + 10) / step) };
  }
  function catLabels(svg, fit, cx, y, on) {
    fit.lines.forEach(function (ls, i) { if (i % fit.skip === 0) ls.forEach(function (l, k) { V.text(svg, cx(i), y + k * 14, l, { 'text-anchor': 'middle', class: on === i ? 'k-t-strong' : null }); }); });
  }
  function hit(o, labels) { return o.highlight == null ? -1 : labels.findIndex(function (l) { return l.toLowerCase() === String(o.highlight).toLowerCase(); }); }
  function band(g, hor, f, c, w) { V.el('rect', { x: hor ? 0 : c, y: hor ? c : f.y1, width: hor ? f.x1 : w, height: hor ? w : f.y0 - f.y1, rx: 4, class: 'k-chart__band' }, g); }

  /* ---------- từng loại ---------- */
  var DRAW = {};
  DRAW.bar = function (c) {
    var o = c.o, m = c.m, W = c.W, S = m.series, n = m.labels.length, k = S.length, st = o.stacked, pct = st === 'percent', dec = m.dec, u = o.unit;
    var col = colors(o, k, !!st), on = hit(o, m.labels), ordered = m.number || n > 24, hor = !!o.horizontal, fit;
    if (k === 2 && !st && !o.colors) col = ['c1', 'c3'];
    /* Giá trị vẽ: phần trăm của hàng, hoặc cộng dồn (số âm dồn riêng xuống dưới vạch gốc). */
    var tot = m.labels.map(function (_, i) { return V.sum(S.map(function (s) { return Math.abs(s.values[i]) || 0; })); });
    var segs = m.labels.map(function (_, i) { var a = 0, b = 0; return S.map(function (s) { var v = s.values[i]; if (isNaN(v)) return null; if (pct) v = tot[i] ? v / tot[i] * 100 : 0; if (!st) return [0, v]; if (v < 0) { b += v; return [b - v, b]; } a += v; return [a - v, a]; }); });
    var vals = [].concat.apply([], segs.map(function (r) { return [].concat.apply([], r.filter(Boolean)); })).concat(pct ? [100] : refs(o).map(function (r) { return r.v; }));
    var name = o.yLabel || (pct ? Kit.t('Share') : k === 1 ? S[0].name : ''), head = axisName(pct ? { unit: '%' } : o, name), all = o.values !== 'off' && o.values !== false && k === 1 && !st;
    var lab = function (i) { return withUnit(Math.abs(S[0].values[i]) < 1e5 ? raw(S[0].raw[i], 2) : short(S[0].values[i]), u === '%' || /^[$€£¥]$/.test(u) ? u : ''); }, wide = all ? Math.max.apply(null, m.labels.map(function (_, i) { return tw(lab(i), 11, true); })) : 0;
    var f, v, B, svg, w, gap = 3, H, fmt, bw, cat;
    if (!hor) {
      var est = scale(vals, [1, 0], 5, false, true), t0 = tick(est.list), m0 = left(est.list, t0);
      fit = fitCats(m.labels, (W - m0 - 4) / n, ordered);
      if (!fit) hor = true;
      else {
        var v0 = Math.min.apply(null, vals), labelled = all && wide <= W / n - 3, showTicks = !labelled || refs(o).length > 0;
        if (labelled && !refs(o).length) m0 = 2;
        H = +o.height || Kit.clamp(W * .46, 250, 340);
        svg = c.svg(H); f = V.frame(svg, { m: { l: m0, r: 4, t: (head ? 24 : 10) + (labelled ? 14 : 0), b: 10 + fit.rows * 14 + (o.xLabel ? 18 : 0) + (labelled && v0 < 0 ? 10 : 0) } });
        v = scale(vals, [f.y0, f.y1], 5, false, true); fmt = tick(v.list); all = labelled;
        yAxis(svg, f, v, fmt, showTicks ? { floor: false } : { floor: false, grid: false, yLine: false, yTicks: [] });
        cat = V.band(n, [f.x0, f.x1], k > 1 && !st ? .26 : n > 14 ? .22 : .38);
        catLabels(svg, fit, cat.center, svg.H - fit.rows * 14 + 11 - (o.xLabel ? 18 : 0), on);
        if (o.xLabel) V.text(svg, (f.x0 + f.x1) / 2, svg.H - 3, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
      }
    }
    if (hor) {
      var rowH = st || k === 1 ? 32 : k * 13 + 16, lw = Math.min(W * .42, Math.max.apply(null, m.labels.map(function (l) { return tw(l); })) + 10), top = head ? 22 : 4, foot = all ? 4 : 22, names = m.labels.map(function (l) { return wrap(l, lw - 8, 4) || [cut(l, lw - 8)]; });
      rowH = Math.max(rowH, Math.max.apply(null, names.map(function (l) { return l.length; })) * 13 + 8);
      H = top + n * rowH + foot;
      svg = c.svg(H); f = V.frame(svg, { m: { l: Math.ceil(lw), r: all ? wide + 10 : 14, t: top, b: foot } });
      if (all && vals.some(function (q) { return q < 0; })) f.x0 += wide + 6;
      v = scale(vals, [f.x0, f.x1], Math.max(3, Math.min(6, Math.floor(W / 110))), false, true); fmt = tick(v.list);
      if (all) { v = V.linear([Math.min.apply(null, vals.concat(0)), Math.max.apply(null, vals.concat(0))], [f.x0, f.x1]); v.list = []; }
      else { V.axes(svg, { x: v, y: V.linear([0, 1], [f.y0, f.y1]), frame: f, xTicks: v.list, yTicks: [], fmtX: fmt, grid: 'both', yLine: false }); }
      cat = V.band(n, [f.y1, f.y0], k > 1 && !st ? .2 : .42);
      names.forEach(function (L, i) {
        L.forEach(function (t, q) { V.text(svg, Math.ceil(lw) - 8, cat.center(i) + 4 + (q - (L.length - 1) / 2) * 13, t, { 'text-anchor': 'end', class: on === i ? 'k-t-strong' : null }); });
      });
    }
    if (head) title(svg, head);
    var under = below(svg), g = V.el('g', null, svg), base = v(0), ty = hor ? 'x' : 'y', dirPos = hor ? 1 : -1;
    bw = Math.min(cat.bw, hor ? 26 * (st ? 1 : k) : st || k === 1 ? 46 : 30 * k); w = st ? bw : (bw - gap * (k - 1)) / k;
    var c0 = function (i) { return cat.center(i) - bw / 2; };
    segs.forEach(function (r, i) { r.forEach(function (q, j) {
      if (!q) return;
      var a = v(q[0]), b = v(q[1]), color = on === i && !st ? 'c2' : col[j];
      if (Math.abs(b - a) < .3) return;
      if (st && Math.abs(q[0]) > 1e-9 && Math.abs(b - a) > 3) a += (b > a ? 1 : -1) * 2;   // khe 2px giữa hai phần chồng
      var last = !st || !r.some(function (z, y) { return z && y > j && (z[1] < 0) === (q[1] < 0) && Math.abs(z[1] - z[0]) > 1e-9; });
      bar(g, hor, a, b, st ? c0(i) : c0(i) + j * (w + gap), w, V.tone(g, color, ty), last).setAttribute('fill-opacity', k === 1 && on >= 0 && on !== i ? .62 : 1);
    }); });
    V.el('line', hor ? { x1: base, x2: base, y1: f.y1, y2: f.y0, class: 'k-chart__base' } : { x1: f.x0, x2: f.x1, y1: base, y2: base, class: 'k-chart__base' }, svg);
    if (all) segs.forEach(function (r, i) {
      if (!r[0]) return;
      var p = v(r[0][1]), neg = r[0][1] < 0, cls = 'k-t-mono' + (on === i ? ' k-t-strong' : '');
      if (hor) V.text(svg, p + (neg ? -6 : 6), cat.center(i) + 4, lab(i), { class: cls, 'text-anchor': neg ? 'end' : 'start' });
      else V.text(svg, cat.center(i), p + (neg ? 14 : -6), lab(i), { class: cls, 'text-anchor': 'middle' });
    });
    var ref = pct ? [] : refLines(svg, o, hor ? { x: v, frame: f } : { y: v, frame: f });
    var items = m.labels.map(function (l, i) {
      var ends = segs[i].filter(Boolean).map(function (q) { return v(q[1]); }), e = ends.length ? (hor ? Math.max.apply(null, ends.concat(base)) : Math.min.apply(null, ends.concat(base))) : base;
      return { title: l, v: hor, x: hor ? (base + e) / 2 : cat.center(i) + bw / 2 - 6, y: hor ? cat.center(i) : e + 8, mark: function () { V.clear(under); band(under, hor, f, cat.center(i) - cat.step / 2 + 1, cat.step - 2); },
        rows: S.map(function (s, j) { var x = s.values[i]; return { name: k > 1 ? s.name : '', color: k > 1 ? (on === i && !st ? 'c2' : col[j]) : null, value: withUnit(raw(s.raw[i], dec), u) + (st && !isNaN(x) && tot[i] ? ' · ' + say(x / tot[i] * 100, 1) + '%' : '') }; }).concat(st && !pct ? [{ name: Kit.t('Total'), value: withUnit(say(V.sum(S.map(function (s) { return s.values[i] || 0; })), dec), u) }] : []) };
    });
    return { items: items, rest: function () { V.clear(under); }, legend: legend(S.map(function (s, j) { return { label: s.name, color: col[j] }; }), ref),
      pick: function (x, y) { var i = Math.floor(((hor ? y : x) - (hor ? f.y1 : f.x0)) / cat.step); return i < 0 || i >= n || (hor ? false : y > svg.H) ? -1 : i; } };
  };

  function trail(c, stacked) {   // đường, vùng
    var o = c.o, m = c.m, W = c.W, S = m.series, n = m.labels.length, k = S.length, u = o.unit, log = /y/.test(o.log || ''), col = colors(o, k, stacked && k > 1);
    var acc = m.labels.map(function () { return 0; }), Y = S.map(function (s) { return s.values.map(function (v, i) { if (!stacked || k === 1) return [0, v]; var a = acc[i]; acc[i] += v || 0; return [a, acc[i]]; }); });
    var tops = [].concat.apply([], Y.map(function (l) { return l.map(function (q) { return q[1]; }); })), head = axisName(o, o.yLabel || (k === 1 ? S[0].name : '')), H = +o.height || Kit.clamp(W * .46, 260, 340);
    var mk = function (r) { return scale(tops.concat(refs(o).map(function (r) { return r.v; })), r, 5, log, stacked, o.min); }, pre = mk([1, 0]), fmt = log ? V.compact : tick(pre.list);
    /* Tên chuỗi ở cuối đường khi còn chỗ và các đầu không sát nhau; không thì chú giải dưới hình. */
    var names = S.map(function (s) { return tw(s.name); }), endW = Math.max.apply(null, names) + 14, nameEnds = k > 1 && k <= MAXS && W >= 480 && endW < W * .26;
    var svg = c.svg(H), f, y, x, ends;
    function lay() {
      f = V.frame(svg, { m: { l: left(pre.list, fmt), r: nameEnds ? endW : 14, t: head ? 24 : 12, b: 26 + (o.xLabel ? 18 : 0) } }); y = mk([f.y0, f.y1]);
      ends = Y.map(function (l, j) { for (var i = n - 1; i >= 0; i--) if (isFinite(S[j].values[i])) return { i: i, y: stacked ? (y(l[i][0]) + y(l[i][1])) / 2 : y(l[i][1]) }; return { i: 0, y: 0 }; });
    }
    lay();
    if (nameEnds && ends.some(function (e) { return e.i !== ends[0].i; })) { nameEnds = false; lay(); }   // các đường dừng ở x khác nhau: tên ở mép phải không còn chỉ đúng đường
    if (nameEnds) { var srt = ends.map(function (e) { return e.y; }).sort(function (a, b) { return a - b; }); if (srt.some(function (v, i) { return i && v - srt[i - 1] < 15; })) { nameEnds = false; lay(); } }
    var pos, ticks, lx = /x/.test(o.log || '') && m.number && m.xs[0] > 0;
    if (m.number) { x = (lx ? V.log : V.linear)([m.xs[0], m.xs[n - 1]], [f.x0, f.x1]); pos = m.xs.map(x); for (var q = Math.max(2, Math.floor(f.w / 90)); !ticks || (ticks.length < 3 && q < f.w / 46); q++) ticks = lx ? x.ticks() : x.ticks(q); if (m.xs.every(function (v) { return v % 1 === 0; })) ticks = ticks.filter(function (v) { return v % 1 === 0; }); }
    else { x = V.linear([0, Math.max(1, n - 1)], [f.x0 + 8, f.x1 - 8]); pos = V.range(n).map(x); }
    yAxis(svg, f, y, fmt, log ? { yMinor: true } : null);
    var years = m.number && ticks.every(function (t) { return t % 1 === 0 && Math.abs(t) < 1e4; }), ax = V.el('g', { class: 'k-axis' }, svg);
    if (m.number) ticks.forEach(function (t) { V.el('line', { x1: x(t), x2: x(t), y1: f.y0, y2: f.y0 + 4 }, ax); V.text(ax, x(t), f.y0 + 17, years ? String(t).replace('-', '−') : tick(ticks)(t), { 'text-anchor': 'middle' }); });
    else { var fit = fitCats(m.labels, f.w / n, true); catLabels(svg, fit, function (i) { return pos[i]; }, f.y0 + 17); }
    if (o.xLabel) V.text(svg, (f.x0 + f.x1) / 2, svg.H - 3, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
    if (head) title(svg, head);
    if (y.domain[0] < 0 && y.domain[1] > 0 && !log) V.el('line', { x1: f.x0, x2: f.x1, y1: y(0), y2: y(0), class: 'k-chart__base' }, svg);
    var g = V.el('g', null, svg), id = function (v) { return v; }, dots = n <= 16 && f.w / n >= 26, segs = [];
    var pts = function (l, e) { return l.map(function (q, i) { return [pos[i], isFinite(q[1]) && isFinite(q[e]) ? y(q[e]) : NaN]; }); };
    if (stacked && k > 1) {
      Y.forEach(function (l, j) {
        var a = pts(l.map(function (q) { return [0, isFinite(q[1]) ? q[1] : q[0]]; }), 1), b = pts(l.map(function (q) { return [0, q[0]]; }), 1).reverse();
        V.el('path', { d: V.path(a, id, id) + V.path(b, id, id).replace('M', 'L') + 'Z', fill: V.grad(g, [[0, col[j], .95], [1, V.tint(col[j], 78), .95]]), class: 'k-chart__layer' }, g);
      });
      if (nameEnds) ends.forEach(function (e, j) { V.text(svg, f.x1 + 8, e.y + 4, S[j].name); });
    } else Y.forEach(function (l, j) {
      var P = pts(l, 1), run = P.filter(function (p) { return isFinite(p[1]); });
      if (stacked && run.length === P.length) V.line(g, P, { x: id, y: Object.assign(function (v) { return v; }, { domain: [f.y0, f.y1] }), color: col[j], width: 2.25, area: true, y0: y(Math.max(0, y.domain[0])) });
      else V.line(g, P, { x: id, y: id, color: col[j], width: 2.25, halo: k > 1 });
      segs = segs.concat(V.segs(P, id, id, 3));
    });
    if (!(stacked && k > 1)) S.forEach(function (s, j) {
      pts(Y[j], 1).forEach(function (p, i, A) { if (isFinite(p[1]) && (dots || i === ends[j].i || !(isFinite((A[i - 1] || [0, NaN])[1]) || isFinite((A[i + 1] || [0, NaN])[1])))) V.marker(g, 'dot', p[0], p[1], { r: dots ? 3.6 : 4, color: col[j] }); });
      if (nameEnds) V.text(svg, f.x1 + 10, ends[j].y + 4, s.name, { class: 'k-t-c', style: '--c: ' + V.css(col[j]) });
    });
    var ref = refLines(svg, o, { y: y, frame: f });
    var items = m.labels.map(function (l, i) {
      var ys = Y.map(function (q) { return isFinite(q[i][1]) ? y(q[i][1]) : f.y0; }), rows = S.map(function (s, j) { return { name: k > 1 ? s.name : '', color: k > 1 ? col[j] : null, kind: stacked ? 'fill' : 'line', value: withUnit(raw(s.raw[i], m.dec), u) }; });
      if (stacked && k > 1) { rows.reverse(); rows.push({ name: Kit.t('Total'), value: withUnit(say(acc[i], m.dec), u) }); }
      return { title: l, x: pos[i], y: Math.min.apply(null, ys) + 6, rows: rows, mark: function (over) {
        V.el('line', { x1: pos[i], x2: pos[i], y1: f.y0, y2: f.y1, class: 'k-cursor__line' }, over);
        ys.forEach(function (v, j) { if (isFinite(Y[j][i][1]) && isFinite(S[j].values[i])) V.marker(over, 'dot', pos[i], v, { r: 5, color: col[j], halo: !(stacked && k > 1) }); });
      } };
    });
    return { items: items, legend: legend(nameEnds ? [] : S.map(function (s, j) { return { label: s.name, kind: stacked ? 'fill' : 'line', color: col[j] }; }), ref), pick: function (px, py) {
      if (px < f.x0 - 14 || px > f.x1 + 14 || py > svg.H) return -1;
      var b = 0; pos.forEach(function (p, i) { if (Math.abs(p - px) < Math.abs(pos[b] - px)) b = i; }); return b;
    } };
  }
  DRAW.line = function (c) { return trail(c, false); };
  DRAW.area = function (c) { return trail(c, true); };

  DRAW.scatter = function (c) {
    var o = c.o, m = c.m, W = c.W, G = m.groups, k = G.length, all = [].concat.apply([], G.map(function (g) { return g.points; })), lx = /x/.test(o.log || ''), ly = /y/.test(o.log || ''), col = colors(o, k).map(function (q, i) { return k === 1 && !o.colors ? 'c1' : q; });
    var H = +o.height || Kit.clamp(W * .56, 290, 420), svg = c.svg(H), X = all.map(function (p) { return p.x; }), Y = all.map(function (p) { return p.y; }), pad = function (a) { var lo = Math.min.apply(null, a), hi = Math.max.apply(null, a); return a.concat(lo - (hi - lo) * .02 < 0 && lo >= 0 ? 0 : lo - (hi - lo) * .02, hi + (hi - lo) * .02); };
    var ys = ly ? Y : pad(Y), pre = scale(ys, [1, 0], 5, ly, false, o.min), fy = ly ? V.compact : tick(pre.list), yn = axisName({ unit: o.yLabel ? '' : o.unit }, o.yLabel || m.yName);
    var f = V.frame(svg, { m: { l: left(pre.list, fy), r: 10, t: 24, b: 44 } }), y = scale(ys, [f.y0, f.y1], 5, ly, false, o.min), x = scale(lx ? X : pad(X), [f.x0, f.x1], Math.max(3, Math.min(7, Math.floor(f.w / 90))), lx), fx = lx ? V.compact : tick(x.list);
    V.axes(svg, { x: x, y: y, frame: f, xTicks: x.list, yTicks: y.list, fmtX: fx, fmtY: fy, xLabel: o.xLabel || m.xName, grid: 'both', yLine: false, xMinor: lx, yMinor: ly });
    title(svg, yn);
    var g = V.el('g', null, svg), many = all.length > 60, r = many ? 4 : 5.5, segs = [], note = null;
    if (o.trend && all.length > 2 && Math.min.apply(null, X) < Math.max.apply(null, X)) {   // bình phương tối thiểu; trục log: khớp trên log
      var a = X.map(function (v) { return lx ? Math.log10(v) : v; }), b = Y.map(function (v) { return ly ? Math.log10(v) : v; }), N = a.length, mx = V.sum(a) / N, my = V.sum(b) / N;
      var sxy = V.sum(a.map(function (v, i) { return (v - mx) * (b[i] - my); })), sxx = V.sum(a.map(function (v) { return (v - mx) * (v - mx); })), syy = V.sum(b.map(function (v) { return (v - my) * (v - my); })), B = sxy / sxx, A = my - B * mx;
      var L = [Math.min.apply(null, a), Math.max.apply(null, a)].map(function (v) { return [lx ? Math.pow(10, v) : v, ly ? Math.pow(10, A + B * v) : A + B * v]; });
      V.line(g, L, { x: x, y: y, color: 'viz-ink', width: 1.5, dash: '6 4' }); segs = V.segs(L, x, y, 3);
      note = { label: 'least-squares line, ' + (lx && ly ? 'slope ' + V.fmt(B, 2) + ', ' : '') + 'r = ' + (syy ? V.fmt(sxy / Math.sqrt(sxx * syy), 2) : 'undefined'), kind: 'dash', color: 'viz-ink' };
    }
    var items = [];
    G.forEach(function (q, j) { q.points.forEach(function (p) {
      var on = o.highlight != null && p.label.toLowerCase() === String(o.highlight).toLowerCase(), e = V.marker(g, MARKS[j % MARKS.length], x(p.x), y(p.y), { r: on ? r + 1.5 : r, color: on ? 'c2' : col[j], halo: on, class: many ? 'k-mark--mini' : '' });
      if (!many) e.setAttribute('fill-opacity', .9);
      items.push({ title: p.label || q.name || Kit.t('Point'), x: x(p.x), y: y(p.y), rows: (p.label && q.name ? [{ name: q.name, value: '', color: col[j], kind: MARKS[j % MARKS.length] }] : []).concat([{ name: o.xLabel || m.xName, value: say(p.x, m.dec) }, { name: o.yLabel || m.yName, value: withUnit(say(p.y, m.dec), o.unit) }]), mark: function (over) { V.marker(over, MARKS[j % MARKS.length], x(p.x), y(p.y), { r: r + 1.5, color: on ? 'c2' : col[j], halo: true }); }, on: on, label: p.label });
    }); });
    var named = items.filter(function (i) { return i.label; });
    if (named.length && (named.length <= 16 || o.highlight != null)) V.labels(svg, (named.length <= 16 ? named : named.filter(function (i) { return i.on; })).map(function (i, q) { return { key: q, x: i.x, y: i.y, r: r + 1, text: i.label, class: i.on ? 'k-t-strong' : 'k-t-plain', prefer: ['ne', 'e', 'nw', 's'] }; }), { box: f, segs: segs, boxes: items.map(function (i) { return { x: i.x, y: i.y, r: r + 1 }; }) });
    var lg = k > 1 ? G.map(function (q, j) { return { label: q.name, kind: MARKS[j % MARKS.length], color: col[j] }; }) : [];
    if (note) lg = lg.length ? lg.concat(note) : [note];
    items.sort(function (p, q) { return p.x - q.x; });
    return { items: items, legend: lg, pick: function (px, py) { var b = -1, bd = 26; items.forEach(function (i, q) { var d = Math.hypot(i.x - px, i.y - py); if (d < bd) { bd = d; b = q; } }); return b; } };
  };

  DRAW.histogram = function (c) {
    var o = c.o, m = c.m, W = c.W, v = m.values, N = v.length, lo = Math.min.apply(null, v), hi = Math.max.apply(null, v), n = +o.bins || Kit.clamp(Math.ceil(Math.sqrt(N)), 5, 24), t = nice(lo, hi, n).ticks;
    if (t[1] - t[0] < 1 && v.every(function (q) { return q % 1 === 0; })) t = V.range(hi - lo + 2).map(function (i) { return lo + i; });   // số nguyên: khoảng hẹp hơn 1 thì có khoảng rỗng giả
    if (t[t.length - 1] <= hi) t.push(+(2 * t[t.length - 1] - t[t.length - 2]).toFixed(10));   // khoảng [a, b): giá trị lớn nhất cũng có chỗ
    var w = t[1] - t[0], cnt = t.slice(0, -1).map(function () { return 0; });
    v.forEach(function (q) { cnt[Kit.clamp(Math.floor((q - t[0]) / w + 1e-9), 0, cnt.length - 1)]++; });
    var H = +o.height || Kit.clamp(W * .46, 260, 340), svg = c.svg(H), pre = scale(cnt, [1, 0], 4, false, true), fmt = tick(pre.list), f = V.frame(svg, { m: { l: left(pre.list, fmt), r: 14, t: 24, b: 44 } }), y = scale(cnt, [f.y0, f.y1], 4, false, true), x = V.linear([t[0], t[t.length - 1]], [f.x0, f.x1]);
    var skip = Math.ceil((tw(say(t[t.length - 1], 4), 11, true) + 16) / (x(t[1]) - x(t[0]))), xt = t.filter(function (_, i) { return i % skip === 0; });
    V.axes(svg, { x: x, y: y, frame: f, xTicks: xt, yTicks: y.list, fmtX: tick(xt), fmtY: fmt, xLabel: o.xLabel || axisName(o, m.name) });
    title(svg, o.yLabel || Kit.t('Count'));
    var g = V.el('g', null, svg), col = colors(o, 1)[0];
    var items = cnt.map(function (q, i) {
      var a = x(t[i]) + 1, b = x(t[i + 1]) - 1;
      if (q) bar(g, false, f.y0, y(q), a, b - a, V.tone(g, col, 'y'));
      return { title: withUnit(say(t[i], 4) + ' to < ' + say(t[i + 1], 4), o.unit), x: (a + b) / 2, y: y(q), rows: [{ name: Kit.t('Count'), value: say(q, 0) }, { name: Kit.t('Share'), value: say(q / N * 100, 1) + '%' }], mark: function (over) { if (q) bar(over, false, f.y0, y(q), a, b - a, V.css('viz-5')); else band(over, false, f, a, b - a); } };
    });
    return { items: items, legend: refLines(svg, o, { x: x, frame: f }), pick: function (px, py) { var i = Math.floor((px - f.x0) / (x(t[1]) - x(t[0]))); return i < 0 || i >= cnt.length || py > svg.H ? -1 : i; } };
  };

  DRAW.box = function (c) {
    var o = c.o, m = c.m, W = c.W, G = m.groups, n = G.length, col = colors(o, 1)[0], on = hit(o, G.map(function (g) { return g.name; }));
    var S = G.map(function (g) {
      var a = g.values.slice().sort(function (p, q) { return p - q; }), q1 = quant(a, .25), q3 = quant(a, .75), r = 1.5 * (q3 - q1), inn = a.filter(function (v) { return v >= q1 - r && v <= q3 + r; });
      return { a: a, q1: q1, med: quant(a, .5), q3: q3, lo: inn[0], hi: inn[inn.length - 1], out: a.filter(function (v) { return v < q1 - r || v > q3 + r; }) };
    });
    var all = [].concat.apply([], G.map(function (g) { return g.values; })).concat(refs(o).map(function (r) { return r.v; })), H = +o.height || Kit.clamp(W * .5, 280, 360), svg = c.svg(H), pre = scale(all, [1, 0], 5, false, false, o.min), fmt = tick(pre.list), l0 = left(pre.list, fmt);
    var names = G.map(function (g) { return g.name; }), fit = fitCats(names, (W - l0 - 4) / n, false), up = fit ? null : names.map(function (l) { return cut(l, 110); }), head = axisName(o, o.yLabel || '');
    var f = V.frame(svg, { m: { l: l0, r: 4, t: head ? 24 : 12, b: 12 + (up ? Math.max.apply(null, up.map(function (l) { return tw(l); })) + 4 : fit.rows * 14) + (o.xLabel ? 18 : 0) } }), y = scale(all, [f.y0, f.y1], 5, false, false, o.min), B = V.band(n, [f.x0, f.x1], .5), bw = Math.min(B.bw, 64);
    yAxis(svg, f, y, fmt);
    if (up) up.forEach(function (l, i) { V.text(svg, 0, 0, l, { 'text-anchor': 'end', transform: 'translate(' + (B.center(i) + 4) + ',' + (f.y0 + 9) + ') rotate(-90)', class: on === i ? 'k-t-strong' : null }); });   // nhiều nhóm, khung hẹp: tên đứng dọc
    else catLabels(svg, fit, B.center, f.y0 + 17, on);
    if (o.xLabel) V.text(svg, (f.x0 + f.x1) / 2, svg.H - 3, o.xLabel, { 'text-anchor': 'middle', class: 'k-t-muted' });
    title(svg, head);
    var under = below(svg), g = V.el('g', null, svg);
    var ref = refLines(svg, o, { y: y, frame: f });
    var items = S.map(function (s, i) {
      var x = B.center(i), q = V.css(on === i ? 'c2' : col), a = { stroke: q, 'stroke-width': 1.5, 'stroke-linecap': 'round' }, ln = function (x1, y1, x2, y2, z) { V.el('line', Object.assign({ x1: x1, y1: y1, x2: x2, y2: y2 }, a, z), g); };
      ln(x, y(s.lo), x, y(s.q1)); ln(x, y(s.q3), x, y(s.hi)); ln(x - bw * .2, y(s.lo), x + bw * .2, y(s.lo)); ln(x - bw * .2, y(s.hi), x + bw * .2, y(s.hi));
      V.el('rect', { x: x - bw / 2, y: y(s.q3), width: bw, height: Math.max(1, y(s.q1) - y(s.q3)), rx: 5, fill: V.tint(q, 26), stroke: q, 'stroke-width': 1.5 }, g);
      ln(x - bw / 2, y(s.med), x + bw / 2, y(s.med), { 'stroke-width': 3, 'stroke-linecap': 'butt' });
      s.out.forEach(function (v) { V.marker(g, 'ring', x, y(v), { r: 3.4, color: q }).style.strokeWidth = 1.5; });
      var v = function (z) { return withUnit(say(z, Math.max(m.dec, 1)), o.unit); };
      return { title: G[i].name, x: x + bw / 2, y: y(s.med), mark: function () { V.clear(under); band(under, false, f, x - B.step / 2 + 1, B.step - 2); }, rows: [{ name: Kit.t('Highest'), value: v(s.a[s.a.length - 1]) }, { name: Kit.t('Upper quartile'), value: v(s.q3) }, { name: Kit.t('Median'), value: v(s.med) }, { name: Kit.t('Lower quartile'), value: v(s.q1) }, { name: Kit.t('Lowest'), value: v(s.a[0]) }, { name: Kit.t('Values'), value: String(s.a.length) }] };
    });
    return { items: items, legend: ref, rest: function () { V.clear(under); }, pick: function (px, py) { var i = Math.floor((px - f.x0) / B.step); return i < 0 || i >= n || py > svg.H ? -1 : i; } };
  };

  DRAW.pie = function (c, donut) {
    var o = c.o, m = c.m, L = m.labels.map(function (l, i) { return { name: l, v: Math.max(0, m.series[0].values[i] || 0) }; }).filter(function (p) { return p.v > 0; }), tot = V.sum(L.map(function (p) { return p.v; }));
    if (!L.length || m.series[0].values.some(function (v) { return v < 0; })) throw new Error('a ' + (donut ? 'donut' : 'pie') + ' needs positive numbers');
    if (L.length > MAXS) {   // quá sáu phần: gộp các phần nhỏ nhất thành Other, bảng số vẫn đủ
      var keep = L.slice().sort(function (a, b) { return b.v - a.v; }).slice(0, MAXS - 1), rest = L.filter(function (p) { return keep.indexOf(p) < 0; });
      L = L.filter(function (p) { return keep.indexOf(p) >= 0; }).concat({ name: Kit.t('Other'), v: V.sum(rest.map(function (p) { return p.v; })), of: rest });
    }
    var n = L.length, col = o.colors ? colors(o, n, true) : n < 4 ? ['viz-5', 'viz-3', 'viz-2'].slice(0, n) : RAMP.slice(0, n), hi = hit(o, L.map(function (p) { return p.name; }));
    if (hi >= 0 && !o.colors) col[hi] = 'viz-hot';
    var D = Math.min(+o.height || 260, c.W), R = D / 2 - 6, r0 = donut ? R * .62 : 0, a0 = -Math.PI / 2;
    c.box.classList.add('k-chart__plot--pie');
    var svg = V.svg(c.box, { w: D, h: D, label: '' }), g = V.el('g', null, svg), cc = D / 2;
    svg.setAttribute('aria-hidden', 'true'); svg.style.maxWidth = D + 'px';
    function pt(a, r) { return (cc + r * Math.cos(a)).toFixed(2) + ',' + (cc + r * Math.sin(a)).toFixed(2); }
    function arc(a, b, r1, r2) { var big = b - a > Math.PI ? 1 : 0; if (b - a > 6.2831) b = a + 6.2831; return 'M' + pt(a, r2) + 'A' + r2 + ',' + r2 + ' 0 ' + big + ' 1 ' + pt(b, r2) + (r1 ? 'L' + pt(b, r1) + 'A' + r1 + ',' + r1 + ' 0 ' + big + ' 0 ' + pt(a, r1) : 'L' + cc + ',' + cc) + 'Z'; }
    var pct = function (p) { return say(p.v / tot * 100, p.v / tot < .1 ? 1 : 0) + '%'; }, own = o.unit === '%' && Math.abs(tot - 100) < 1.5, val = function (p) { return own ? withUnit(say(p.v, Math.min(m.dec, 2)), '%') : pct(p); };
    var mid = donut ? V.el('g', null, svg) : null, list = h('ul', { class: 'k-chart__parts' }), li = [];
    function centre(p) { V.clear(mid); V.text(mid, cc, cc + 4, val(p), { 'text-anchor': 'middle', class: 'k-chart__big' }); V.text(mid, cc, cc + 24, cut(p.name, r0 * 1.7), { 'text-anchor': 'middle', class: 'k-t-muted' }); }
    var items = L.map(function (p, i) {
      var a1 = a0 + p.v / tot * 2 * Math.PI, am = (a0 + a1) / 2, a = a0, ro = R - 8;
      V.el('path', { d: arc(a0, a1, r0, R), fill: V.css(col[i]), class: 'k-chart__slice' }, g);
      li[i] = h('li', null, [h('span', { class: 'k-swatch', style: '--c: ' + V.css(col[i]) }), h('span', null, p.name), h('b', null, val(p))]); list.appendChild(li[i]);
      a0 = a1;
      return { a: a, b: a1, title: p.name, quiet: donut && own && !p.of, left: Math.cos(am) < 0, x: cc + ro * Math.cos(am), y: cc + ro * Math.sin(am), rows: (p.of || [p]).map(function (q) { return { name: p.of ? q.name : '', value: own ? withUnit(say(q.v, m.dec), '%') : withUnit(say(q.v, m.dec), o.unit) + ' · ' + pct(q) }; }), mark: function (over) {
        V.el('path', { d: arc(a, a1, r0, R + 5), fill: V.css(col[i]), class: 'k-chart__slice' }, over); if (mid) centre(p); li.forEach(function (e, j) { e.classList.toggle('is-on', i === j); });
      } };
    });
    var first = hi >= 0 ? hi : V.argmax(L.map(function (p) { return p.of ? 0 : p.v; }));
    c.box.appendChild(list);
    return { items: items, over: svg, rest: function () { if (mid) centre(L[first]); li.forEach(function (e) { e.classList.remove('is-on'); }); }, pick: function (px, py) {
      var d = Math.hypot(px - cc, py - cc), a = Math.atan2(py - cc, px - cc); if (d > R + 6 || d < r0 - 4) return -1;
      if (a < -Math.PI / 2) a += 2 * Math.PI;
      return items.findIndex(function (i) { return a >= i.a && a < i.b; });
    }, svg: svg };
  };
  DRAW.donut = function (c) { return DRAW.pie(c, true); };

  /* ---------- markup → spec ---------- */
  function read(fig) {
    var o = { type: fig.getAttribute('data-k-chart') };
    OPTS.forEach(function (k) { var v = fig.getAttribute('data-' + k.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); })); if (v != null) o[k] = v; });
    FLAGS.forEach(function (k) { var v = fig.getAttribute('data-' + k); if (v != null && v !== 'false') o[k] = v || true; });
    return o;
  }
  function fail(fig, e) {
    console.error('Kit.chart ' + (fig.id || fig.getAttribute('data-title') || fig.getAttribute('data-k-chart')) + ': ' + e.message);
    fig.classList.add('is-ready');
    Kit.$$(':scope > .k-chart__stage, .k-chart__toggle', fig).forEach(function (x) { x.remove(); });
    var t = $('table', fig); if (t) t.classList.add('k-table');
    fig.insertBefore(h('div', { class: 'k-callout k-callout--danger', role: 'alert', lang: 'en' }, [h('p', { class: 'k-callout__title' }, 'Chart not drawn'), h('p', null, e.message)]), $(':scope > figcaption', fig));
  }
  function start(fig) {
    if (fig.__kChart) return;
    var type = fig.getAttribute('data-k-chart'), src = fig.getAttribute('data-src'), t = $('table', fig), js = $('script[type="application/json"]', fig);
    if (!type && !js && !src) return;   // khung trống: trang tự gọi V.chart
    fig.__kChart = true;
    function go(d) {
      var o = read(fig), s = Object.assign({}, d);
      Object.keys(o).forEach(function (k) { if (o[k] !== '' && o[k] != null) s[k] = o[k]; });
      fig.__kChart = Chart(fig, s);
      if (js) js.remove();
      if (t) { var box = t; while (box.parentNode !== fig) box = box.parentNode; box.remove(); }
    }
    try {
      if (src) return void fetch(src).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + src); return r.text(); })
        .then(function (x) { go(/^\s*[[{]/.test(x) ? fromJson(JSON.parse(x)) : csv(x)); }).catch(function (e) { fail(fig, e); });
      go(js ? fromJson(JSON.parse(js.textContent)) : t ? fromTable(t) : {});
    } catch (e) { fail(fig, e); }
  }
  function all(root) { Kit.$$('[data-k-chart]', root).forEach(start); }
  V.chart = function (el, spec) { if (typeof el === 'string') el = document.getElementById(el); if (el.__kChart && el.__kChart.update) { el.__kChart.update(spec); return el.__kChart; } return (el.__kChart = Chart(el, spec)); };
  return { init: function () { all(); }, mount: all, get: function (fig) { return fig.__kChart; }, csv: csv };
});
