/* fields/calculus/js/base.js — phần giao diện dùng chung của các component Calculus: Kit.calc.
   C.fn(f, chữ, tên, vars)     đọc một hàm trong JSON; sai thì khung báo trong hình, chỉ đúng chỗ
   C.bound(f, v, tên), C.read(v)   số, "2pi", "sqrt(2)", "inf", "-inf" → {v, node, pi}; C.pair(f, [a, b], tên): hai đầu của một khoảng
   C.bar(f, [{key, label, value, read(chữ), set(giá trị, chữ), wide}])   hàng ô nhập trên hình; gõ sai: giữ hình cũ, chỉ chỗ sai. "editable": false thì không có
   C.eqs(n)                    khối công thức, mỗi dòng cao cố định: .set([TeX…])
   C.slider({label, min, max, step, value, fmt, on, log})   → {el, set, get, input}
   C.step(a, b)                bước tròn cho thanh trượt
   C.path(el, d)               đặt nét, để CSS trượt từ hình cũ sang hình mới (.k-calc-move)
   C.plane(svg, {x, y, frame, pi, …}) → {x, y, f, clip}     trục, lưới, hai trục toạ độ
   C.fitY(hàm[], [a, b], thêm) → miền y vừa mắt: bỏ phần vọt lên vô cực
   C.curve(g, P, hàm, cuts, {color, width, dash, from, to})  đồ thị; không nối nét qua điểm trong cuts, đi sát tiệm cận. C.area: vùng tới y = base. C.holes: chấm đặc, rỗng ở chỗ gián đoạn
   C.spot(P, hàm[], w, h, chỗ[])   chỗ đặt nhãn không bị đồ thị cắt qua
   C.num(v), C.teX(v, node)    số cho chữ, cho TeX ("≈" khi không có dạng đúng)
   C.scene(box, {h, label, build})   khung 3D nhẹ trên canvas: xoay bằng kéo hoặc phím mũi tên */
Kit.define('calc', function (Kit) {
  'use strict';
  var V = Kit.viz, X = Kit.calcExpr, M = Kit.calcMath, C = {};

  /* ---- Đọc dữ liệu ---- */
  function where(e) {   // "x^2 + ⟦*⟧ 3": chỉ ngay ký tự sai
    var s = e.src, a = Math.max(0, e.at - 14);
    return (a ? '…' : '') + s.slice(a, e.at) + '⟦' + (s.charAt(e.at) || ' ') + '⟧' + s.slice(e.at + 1, e.at + 12) + (s.length > e.at + 12 ? '…' : '');
  }
  C.say = function (e) { return e.at != null && e.src && e.src.trim() ? 'Vị trí ' + (e.at + 1) + ': ' + e.bad + ' — ' + where(e) : e.bad; };
  C.fn = function (f, s, name, vars) {
    f.need(typeof s === 'string' && s.trim() || typeof s === 'number', 'Cần "' + name + '": biểu thức viết trong dấu nháy, ví dụ "x^3 - 3x".');
    try { return M.compile(s, vars); } catch (e) { f.need(e.bad == null, '"' + name + '": ' + (e.bad ? C.say(e) : '')); throw e; }
  };
  C.read = function (s) {
    if (typeof s === 'number') return { v: s, node: M.named(s) };
    var t = String(s == null ? '' : s).trim().replace(/−/g, '-').replace(/∞|infinity|infty/gi, 'inf');
    if (/^[+-]?\s*(oo|inf)$/i.test(t)) return { v: t.charAt(0) === '-' ? -Infinity : Infinity, node: null };
    var n = X.parse(t, { vars: [] }), v = X.num(n);
    if (!isFinite(v)) throw { bad: 'không phải một số', at: 0, src: t };
    return { v: v, node: X.norm(n), pi: /pi|π/.test(t) };
  };
  C.bound = function (f, s, name, fin) {
    f.need(s != null && s !== '', 'Cần "' + name + '": một số, hoặc biểu thức như "pi/2".');
    var r; try { r = C.read(s); } catch (e) { f.need(e.bad == null, '"' + name + '": ' + (e.bad ? C.say(e) : '')); throw e; }
    f.need(!fin || isFinite(r.v), '"' + name + '" phải là một số hữu hạn.');
    return r;
  };
  C.pair = function (f, p, name, dflt) {
    p = p == null ? dflt : p;
    if (!p) return null;
    f.need(Array.isArray(p) && p.length === 2, '"' + name + '" cần hai số [từ, đến].');
    var a = C.bound(f, p[0], name, true), b = C.bound(f, p[1], name, true);
    f.need(a.v < b.v, '"' + name + '": số đầu phải nhỏ hơn số sau.');
    var o = [a.v, b.v]; o.pi = a.pi || b.pi; o.a = a; o.b = b;
    return o;
  };

  /* ---- Ô nhập ---- */
  C.bar = function (f, list) {
    if (f.data.editable === false) return {};
    var api = {};
    api.el = Kit.h('div', { class: 'k-calc-bar' }, list.map(function (o) {
      var id = Kit.uid('k-calc-h'), hint = Kit.h('span', { class: 'k-control__hint', id: id }, o.hint || ''), t = 0;
      var inp = Kit.h('input', { class: 'k-input k-calc-bar__in', type: 'text', value: o.value, spellcheck: 'false', autocomplete: 'off', autocapitalize: 'off', 'aria-describedby': id, 'aria-label': o.name || o.label }), last = inp.value;
      function show(e) { inp.setAttribute('aria-invalid', 'true'); hint.textContent = C.say(e); hint.title = hint.textContent; Kit.$$('.k-control', api.el).forEach(function (c) { c.classList.toggle('is-bad', c.contains(inp)); }); }
      function run(loud) {
        clearTimeout(t);
        if (inp.value === last && inp.getAttribute('aria-invalid') !== 'true') return;
        try { o.set(o.read(inp.value), inp.value); last = inp.value; } catch (e) { if (!e || !e.bad) throw e; if (loud) show(e); else t = setTimeout(function () { show(e); }, 700); return; }
        inp.removeAttribute('aria-invalid'); hint.textContent = o.hint || ''; hint.title = ''; hint.parentNode.classList.remove('is-bad');
      }
      inp.addEventListener('input', function () { run(false); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') run(true); });
      inp.addEventListener('blur', function () { run(true); });
      api[o.key] = inp;
      return Kit.h('label', { class: 'k-control' + (o.wide ? ' k-calc-bar__wide' : '') }, [Kit.h('span', { class: 'k-control__label' }, o.label), inp, hint]);
    }));
    f.fig.insertBefore(api.el, f.stage);
    return api;
  };
  C.formula = function (o) { return Object.assign({ key: 'f', label: 'f(x) =', name: 'Function f of x', wide: true, hint: 'x^3 - 3x, sin(2x)/x, sqrt(x), |x|, ln(x), e^-x', read: function (s) { return M.compile(s, o.vars); } }, o); };

  /* ---- Công thức: chiều cao cố định, KaTeX tới muộn cũng không đẩy hình ---- */
  C.tex = function (el, src, done) {
    if (el.__src === src) return;
    el.__src = src;
    if (!src) { el.textContent = ''; return; }
    function go() { if (el.__src === src) Kit.math.tex((el.parentNode && /k-calc-eq\b/.test(el.parentNode.className) ? '\\displaystyle ' : '') + src, el, false).then(function () { if (done) done(); }); }
    if (Kit.math) go(); else Kit.use('math').then(go);
  };
  C.eqs = function (n, cls) {
    var rows = []; for (var i = 0; i < n; i++) rows.push(Kit.h('div', { class: 'k-calc-eq', 'data-k-scroll-x': '' }, Kit.h('span')));
    var box = Kit.h('div', { class: 'k-calc-eqs k-nomath' + (cls ? ' ' + cls : '') }, rows);
    box.set = function (list) { list.forEach(function (s, i) { C.tex(rows[i].firstChild, s); }); };
    return box;
  };

  /* ---- Thanh trượt ---- */
  C.slider = function (o) {
    function to(v) { return o.log ? Math.log(v / o.min) / Math.log(o.max / o.min) : v; }
    function from(t) { return o.log ? o.min * Math.pow(o.max / o.min, t) : t; }
    var r = V.ui.range({ label: o.label, min: o.log ? 0 : o.min, max: o.log ? 1 : o.max, step: o.log ? .002 : o.step, value: to(o.value) }), quiet = true, input = Kit.$('input', r);
    input.setAttribute('aria-label', o.name || o.label);
    var b = V.bind(input, function (v) { if (!quiet) o.on(from(v)); }, { output: Kit.$('output', r), fmt: function (v) { return o.fmt ? o.fmt(from(v)) : C.num(from(v)); } });
    /** Nấc của thanh trượt rơi vào bội của bước, nên tới được đúng 0, 1, 3; giá trị đặt sẵn lẻ nấc vẫn ghi đúng số ấy. */
    function range(a, c, s) { if (s && !o.log) { a = +(Math.ceil(a / s - 1e-9) * s).toPrecision(10); c = +(Math.floor(c / s + 1e-9) * s).toPrecision(10); } input.min = a; input.max = c; if (s) input.step = s; }
    function set(v) { quiet = true; b.set(to(v)); quiet = false; Kit.$('output', r).textContent = o.fmt ? o.fmt(v) : C.num(v); }
    if (!o.log) range(o.min, o.max, o.step);
    set(o.value);
    return { el: r, input: input, get: function () { return from(b.get()); }, set: set, range: range };
  };

  /** Bước tròn cho thanh trượt trên [a, b]: 1, 2, 5 × 10ᵏ, khoảng 300 nấc. */
  C.step = function (a, b) { var s = Math.pow(10, Math.floor(Math.log10((b - a) / 300))); return [1, 2, 5, 10].map(function (k) { return +(k * s).toPrecision(3); }).filter(function (k) { return (b - a) / k <= 500; })[0]; };

  /* ---- Số ---- */
  C.num = function (v, sig) {
    if (v == null || isNaN(v)) return '—';
    if (!isFinite(v)) return v < 0 ? '−∞' : '+∞';
    var a = Math.abs(v); sig = sig || 5;
    if (a < 1e-12) return '0';
    if (a >= 1e7 || a < 1e-4) { var p = v.toExponential(3).split('e'); return V.minus(String(+p[0])) + ' ×\u00a010' + String(+p[1]).replace('-', '⁻').replace(/\d/g, function (d) { return '⁰¹²³⁴⁵⁶⁷⁸⁹'.charAt(d); }); }
    return V.minus(String(+v.toPrecision(Math.max(sig, Math.floor(Math.log10(a)) + 1))).replace(/^-?\d+/, function (s) { return s.replace(/\B(?=(\d{3})+$)/g, ','); }));
  };
  C.teX = function (v, node, dec) {
    if (node) return X.tex(node, { dec: dec });
    if (!isFinite(v)) return v < 0 ? '-\\infty' : '+\\infty';
    var a = Math.abs(v), r = +v.toPrecision(a >= 100 ? 5 : 4), p = v.toExponential(2).split('e');
    return (Math.abs(r - v) > 1e-9 * Math.max(1, a) ? '\\approx ' : '') + (a && (a >= 1e6 || a < 1e-3) ? p[0] + '\\cdot 10^{' + +p[1] + '}' : String(r));
  };
  C.fTex = function (c) { return X.tex(c.ast, { raw: true }); };

  /* ---- Mặt phẳng toạ độ ---- */
  C.piText = function (v) {
    var g = X.guess(v / Math.PI, 12, 1e-9); if (!g) return C.num(v, 3);
    var p = Number(g.p), q = Number(g.q); if (!p) return '0';
    return (p < 0 ? '−' : '') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + 'π' + (q === 1 ? '' : '/' + q);
  };
  C.piTicks = function (a, b, n) {
    var u = [1 / 6, 1 / 4, 1 / 2, 1, 2, 4, 5, 10, 20, 50].map(function (k) { return k * Math.PI; }).filter(function (s) { return (b - a) / s <= n; })[0] || (b - a) / n, o = [];
    for (var i = Math.ceil(a / u - 1e-9); i * u <= b + 1e-9; i++) o.push(i * u);
    return o;
  };
  C.fitY = function (fns, r, more) {
    var lo = Infinity, hi = -Infinity;
    fns.forEach(function (g) {
      var y = [], i, v; for (i = 0; i <= 600; i++) { v = g(r[0] + (r[1] - r[0]) * (i + .5) / 601); if (isFinite(v)) y.push(v); }
      if (!y.length) return;
      y.sort(function (a, b) { return a - b; });
      var a = y[Math.round(.06 * (y.length - 1))], b = y[Math.round(.94 * (y.length - 1))], s = b - a || Math.abs(b) || 1;
      lo = Math.min(lo, Math.max(y[0], a - s * .8)); hi = Math.max(hi, Math.min(y[y.length - 1], b + s * .8));
    });
    (more || []).forEach(function (v) { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } });
    if (!isFinite(lo)) { lo = -1; hi = 1; }
    if (hi - lo < 1e-9 * Math.max(1, Math.abs(hi))) { var d = Math.max(1, Math.abs(hi) * .5); lo -= d; hi += d; }
    var p = (hi - lo) * .09; return [lo - p, hi + p];
  };
  C.frame = function (w, h, m) { m = Object.assign({ t: 12, r: 12, b: 26, l: w < 520 ? 38 : 46 }, m || {}); return { x0: m.l, x1: w - m.r, y0: h - m.b, y1: m.t, w: w - m.l - m.r, h: h - m.t - m.b }; };
  C.plane = function (svg, o) {
    var F = o.frame, x = V.linear([o.x[0], o.x[1]], [F.x0, F.x1]), y = V.linear([o.y[0], o.y[1]], [F.y0, F.y1]);
    V.axes(svg, { x: o.xAxis === false ? null : x, y: y, frame: F, grid: 'both', yLine: true, xTicks: o.pi ? C.piTicks(o.x[0], o.x[1], o.xTicks || 8) : o.xTicks || 7, fmtX: o.pi ? C.piText : null, yTicks: o.yTicks || 5, xLabel: o.xLabel, yLabel: o.yLabel });
    if (o.y[0] < 0 && o.y[1] > 0) V.el('line', { class: 'k-calc-zero', x1: F.x0, x2: F.x1, y1: y(0), y2: y(0) }, svg);
    if (o.x[0] < 0 && o.x[1] > 0) V.el('line', { class: 'k-calc-zero', x1: x(0), x2: x(0), y1: F.y0, y2: F.y1 }, svg);
    return { x: x, y: y, f: F, clip: V.clip(svg, F), svg: svg };
  };
  /** Các đoạn liền mạch của hàm trên [a, b]: cắt ở cuts, tới sát hai mép mỗi đoạn; chỗ hàm không xác định thì ngắt, mép tìm bằng chia đôi. */
  C.pts = function (g, a, b, cuts, n) {
    var K = [a].concat((cuts || []).filter(function (c) { return c > a && c < b; }), b), out = [], w = b - a;
    function edge(ok, no) { for (var j = 0; j < 45; j++) { var c = (ok + no) / 2; if (isFinite(g(c))) ok = c; else no = c; } return [ok, g(ok)]; }
    for (var i = 1; i < K.length; i++) {
      var p = K[i - 1], q = K[i], m = Math.max(8, Math.ceil((n || 400) * (q - p) / w)), xs = [], seg = [], gap = false, k;
      [1e-9, 1e-6, 1e-5, 1e-4, 6e-4, 2e-3, 5e-3].forEach(function (e) { if (w * e < (q - p) / 3) xs.push(p + w * e, q - w * e); });
      for (k = 0; k <= m; k++) xs.push(p + (q - p) * k / m);
      xs.sort(function (s, t) { return s - t; });
      for (k = 0; k < xs.length; k++) {
        var x = xs[k], inner = k === 0 && i > 1 || k === xs.length - 1 && i < K.length - 1;
        if (inner) continue;                                     // ngay tại điểm gián đoạn: không lấy
        var y = g(x);
        if (isFinite(y)) { if (gap && !seg.length) seg.push(edge(x, xs[k - 1])); seg.push([x, y]); gap = false; }
        else { if (seg.length) { seg.push(edge(seg[seg.length - 1][0], x)); out.push(seg); seg = []; } gap = true; }
      }
      if (seg.length) out.push(seg);
    }
    return out;
  };
  C.d = function (segs, P) {
    var H = P.f.h * 6, top = P.f.y1 - H, bot = P.f.y0 + H;
    return segs.map(function (s) { return s.map(function (p, i) { return (i ? 'L' : 'M') + P.x(p[0]).toFixed(2) + ',' + Kit.clamp(P.y(p[1]), top, bot).toFixed(2); }).join(''); }).join('');
  };
  C.curve = function (parent, P, g, cuts, o) {
    o = o || {};
    var a = o.from == null ? P.x.domain[0] : o.from, b = o.to == null ? P.x.domain[1] : o.to; if (!(a < b)) return null;
    return V.el('path', { d: C.d(C.pts(g, a, b, cuts, P.f.w * 1.2), P), fill: 'none', stroke: V.css(o.color || 'c1'), 'stroke-width': o.width || 2.4, 'stroke-dasharray': o.dash || null, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: o.class || null }, parent);
  };
  C.area = function (parent, P, g, cuts, a, b, o) {
    o = o || {}; var y0 = P.y(o.base || 0).toFixed(2), d = '';
    C.pts(g, a, b, cuts, P.f.w).forEach(function (s) { d += C.d([s], P) + 'L' + P.x(s[s.length - 1][0]).toFixed(2) + ',' + y0 + 'L' + P.x(s[0][0]).toFixed(2) + ',' + y0 + 'Z'; });
    return d ? V.el('path', { d: d, fill: V.css(o.color || 'c1'), 'fill-opacity': o.opacity || .16 }, parent) : null;
  };
  C.holes = function (parent, P, ast, cuts, color) {
    cuts.forEach(function (c) {
      if (c < P.x.domain[0] || c > P.x.domain[1]) return;
      var k = M.kind(ast, c), seen = [];
      if (k.type === 'continuous') return;
      function mark(v, kind) { var id = v == null ? 0 : +v.toFixed(9); if (v == null || !isFinite(v) || v < P.y.domain[0] || v > P.y.domain[1] || seen.indexOf(id) >= 0) return; seen.push(id); V.marker(parent, kind, P.x(c), P.y(v), { r: 4.5, color: color || 'c1' }); }
      mark(k.fa, 'dot');
      [k.L, k.R].forEach(function (L) { if (L.k === 'num') mark(L.v, 'ring'); });
    });
  };
  /** Chỗ trống cho một nhãn rộng w, cao h: ô đầu tiên trong cands ([x, y] góc trên trái) nằm trong khung mà không đồ thị nào trong fns đi qua. */
  C.spot = function (P, fns, w, h, cands) {
    return cands.filter(function (c) {
      if (c[0] < P.f.x0 || c[0] + w > P.f.x1 || c[1] < P.f.y1 || c[1] + h > P.f.y0) return false;
      return fns.every(function (g) { for (var i = 0, was = 0; i <= 12; i++) { var y = P.y(g(P.x.invert(c[0] - 4 + (w + 8) * i / 12))); if (!isFinite(y)) { was = 0; continue; } var s = y < c[1] - 3 ? -1 : y > c[1] + h + 3 ? 1 : 0; if (!s || was && was !== s) return false; was = s; } return true; });
    })[0] || cands[0];
  };
  C.ref = function (parent, P, axis, v, color) {
    var D = P[axis].domain; if (v < D[0] || v > D[1]) return null;
    var h = axis === 'y', p = P[axis](v);
    return V.el('line', { class: 'k-calc-ref', style: '--c: ' + V.css(color || 'viz-axis'), x1: h ? P.f.x0 : p, x2: h ? P.f.x1 : p, y1: h ? p : P.f.y0, y2: h ? p : P.f.y1 }, parent);
  };
  C.path = function (el, d) { el.setAttribute('d', d); el.style.setProperty('d', 'path("' + d + '")'); return el; };
  C.put = function (box, o) { Object.keys(o).forEach(function (k) { var e = Kit.$('[data-k=' + k + ']', box); if (e) e.textContent = o[k]; }); };
  C.breaks = function (ast, r) { var p = (r[1] - r[0]) * 1e-9; return M.breaks(ast, r[0] - p, r[1] + p).map(function (q) { return q.x; }); };

  /* ---- Khung 3D nhẹ: chiếu song song, tô theo hướng mặt, sắp xa trước gần sau ----
     o: {h, label, yaw, pitch, ext: () → [bán kính ngang, nửa cao] của vật, để khung vừa mọi góc nhìn, build(màu, góc) → [{p: [[x, y, z]…], c, a, edge, flat} | {p, c, line: true, w, dash, dot}], over(ctx, chiếu, màu, w, h)} */
  C.scene = function (box, o) {
    var yaw = o.yaw == null ? -.6 : o.yaw, pit = o.pitch == null ? .5 : o.pitch, cv = V.canvas(box, { h: o.h, label: o.label }), el = cv.canvas, raf = 0, drag = null, L = [-.42, -.62, .66];
    el.className = 'k-calc-3d'; el.tabIndex = 0; el.setAttribute('role', 'group'); el.setAttribute('aria-label', o.label + '. Arrow keys rotate the view.');
    function draw() {
      raf = 0;
      var w = cv.w, h = cv.h, c = cv.ctx, cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pit), sp = Math.sin(pit), col = V.colors(el);
      if (!w) return;
      var E = o.ext(), k = Math.min((w / 2 - 8) / E[0], (h / 2 - 8) / (E[1] * cp + E[0] * sp));
      function pr(p) { var x = p[0] * cy - p[1] * sy, y = p[0] * sy + p[1] * cy; return [w / 2 + k * x, h / 2 + (o.dy || 0) - k * (p[2] * cp + y * sp), y * cp - p[2] * sp]; }
      var all = o.build(col, { yaw: yaw, pitch: pit }).map(function (f) {
        var q = f.p.map(pr), z = q.reduce(function (s, r) { return s + r[2]; }, 0) / q.length, s = 0;
        if (!f.line && !f.flat && !f.dot) {
          var a = f.p[0], b = f.p[1], e = f.p[f.p.length - 1], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], m = Math.hypot(n[0], n[1], n[2]) || 1;
          var nx = (n[0] * cy - n[1] * sy) / m, ny = (n[0] * sy + n[1] * cy) / m, nz = n[2] / m, g = ny * cp - nz * sp > 0 ? -1 : 1;    // mặt luôn quay về phía người xem
          s = g * (nx * L[0] + ny * L[1] + nz * L[2]);
        }
        return { f: f, q: q, z: z + (f.bias || 0), s: s };
      });
      all.sort(function (a, b) { return b.z - a.z; });
      c.clearRect(0, 0, w, h); c.lineJoin = 'round'; c.lineCap = 'round';
      all.forEach(function (r) {
        var f = r.f; c.globalAlpha = f.a == null ? 1 : f.a;
        if (f.dot) { c.beginPath(); c.arc(r.q[0][0], r.q[0][1], f.dot, 0, 7); c.fillStyle = f.c; c.fill(); c.strokeStyle = col.card; c.lineWidth = 1.5; c.stroke(); return; }
        c.beginPath(); r.q.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); });
        if (f.line) { c.setLineDash(f.dash || []); c.strokeStyle = f.c; c.lineWidth = f.w || 1.5; c.stroke(); c.setLineDash([]); return; }
        c.closePath();
        var tone = f.flat ? f.c : V.mix(f.c, r.s > .3 ? 'rgb(255,255,255)' : 'rgb(0,0,0)', r.s > .3 ? (r.s - .3) * .42 : (.3 - r.s) * .3);
        c.fillStyle = tone; c.fill(); c.strokeStyle = f.edge || tone; c.lineWidth = .8; c.stroke();
      });
      c.globalAlpha = 1;
      if (o.over) o.over(c, pr, col, w, h);
    }
    function ask() { if (!raf) raf = requestAnimationFrame(draw); }
    el.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY, yaw, pit]; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', function (e) { if (!drag) return; yaw = drag[2] + (e.clientX - drag[0]) * .009; if (e.pointerType === 'mouse') pit = Kit.clamp(drag[3] + (e.clientY - drag[1]) * .007, .05, 1.5); ask(); });
    ['pointerup', 'pointercancel'].forEach(function (n) { el.addEventListener(n, function () { drag = null; }); });
    el.addEventListener('keydown', function (e) { var k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (!k) return; e.preventDefault(); yaw += k[0]; pit = Kit.clamp(pit + k[1], .05, 1.5); ask(); });
    cv.onResize = draw; V.onTheme(ask); draw();
    return { draw: ask, el: el };
  };
  return C;
});
