/* fields/calculus/js/variation.js — Variation table: bảng biến thiên x / f′ / f, tự lập từ công thức, kèm đồ thị. figure.k-viz.k-calc-variation.
   JSON: { "f": "(x^2 - 3x + 3)/(x - 1)", "domain"?: "[0, 3]" | "(0, +inf)" | [từ, đến], "concavity"?: true, "x"?: [từ, đến] của đồ thị, "y"?: […], "hide"?: ["signs", "arrows", "graph"], "extrema"?: "any", "notation"?: "y", "editable"?: false }
   ‖: hàm (hoặc đạo hàm) không xác định. Ô gạch chéo: ngoài miền xác định. Bấm một cột: đồ thị chỉ đúng điểm hoặc khoảng ấy.
   Tính: js/analysis.js (variation, limit, breaks). Giá trị đúng khi viết được bằng phân số, căn, π, e, ln; không thì "≈". */
Kit.define('calc-variation', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr, MANY = 14;

  /** "[0, 3)", "(0, +inf)", "0; 3", [0, 3] → {lo, hi, loIn, hiIn, loNode, hiNode} */
  function domain(v) {
    if (v == null || v === '') return { lo: -Infinity, hi: Infinity };
    var a = v, l = true, r = true; if (Array.isArray(v) && v.length !== 2) throw { bad: 'cần hai số [từ, đến]', at: null };
    if (!Array.isArray(v)) {
      var m = String(v).trim().match(/^([[(\]]?)([^;]*?)(?:;|,(?!\d*[\])]?$)|,)(.*?)([\])[]?)$/); if (!m) throw { bad: 'cần dạng [0, 3] hoặc (0, +inf)', at: null };
      a = [m[2], m[3]]; l = m[1] !== '(' && m[1] !== ']'; r = m[4] !== ')' && m[4] !== '[';
    }
    var p = C.read(a[0]), q = C.read(a[1]);
    if (!(p.v < q.v)) throw { bad: 'số đầu phải nhỏ hơn số sau', at: null };
    return { lo: p.v, hi: q.v, loIn: l && isFinite(p.v), hiIn: r && isFinite(q.v), loNode: p.node, hiNode: q.node };
  }

  return Kit.dataFigure.module('k-calc-variation', function (f) {
    var d = f.data, fn = C.fn(f, d.f, 'f'), dom, win = C.pair(f, d.x, 'x'), yw = C.pair(f, d.y, 'y'), T, sel = null, hide = d.hide || [], Y = d.notation === 'y', off = {};
    f.need(d.extrema == null || d.extrema === 'any' || d.extrema === 'continuous', '"extrema" chỉ nhận "continuous" (mặc định) hoặc "any".');
    f.need(Array.isArray(hide), '"hide" phải là danh sách, ví dụ ["signs"].');
    try { dom = domain(d.domain); } catch (e) { f.need(e.bad == null, '"domain": ' + e.bad); throw e; }
    var domText = d.domain == null ? '' : Array.isArray(d.domain) ? '[' + d.domain.join(', ') + ']' : d.domain;
    C.bar(f, [C.formula({ value: d.f, set: function (c) { swap(function () { fn = c; }); } }),
      { key: 'd', label: 'Domain', name: 'Domain to study', value: domText, hint: '[0, 3], (0, inf)', read: domain, set: function (v) { swap(function () { dom = v; }); } }]);
    var eq = C.eqs(d.concavity ? 3 : 2), wrap = Kit.h('div', { class: 'k-calc-var__wrap', 'data-k-scroll-x': '' }), pic = Kit.h('div', { class: 'k-calc-var__pic' }), facts = Kit.h('dl', { class: 'k-calc-facts k-nomath' });
    f.stage.append(eq, wrap, pic, facts);
    var cells = {}; [['max', 'Local maximum'], ['min', 'Local minimum'], ['best', 'Largest and least'], ['as', 'Asymptotes']].concat(d.concavity ? [['inf', 'Inflection points']] : []).forEach(function (r) { var s = Kit.h('span'); cells[r[0]] = s; facts.append(Kit.h('div', null, [Kit.h('dt', null, r[1]), Kit.h('dd', { 'data-k-scroll-x': '' }, s)])); });
    var ts = f.toggle({ label: 'Signs', on: hide.indexOf('signs') < 0, onChange: function (v) { show('signs', v); } }), ta = f.toggle({ label: 'Arrows', on: hide.indexOf('arrows') < 0, onChange: function (v) { show('arrows', v); } }), tg = f.toggle({ label: 'Graph', on: hide.indexOf('graph') < 0, onChange: function (v) { show('graph', v); graph(); } });
    /** Đang che dấu hoặc mũi tên thì phần tóm tắt cực trị cũng che, kẻo lộ đáp án. */
    function show(k, on) { off[k] = !on; wrap.classList.toggle('is-no-' + k, !on); facts.classList.toggle('is-hidden', !!(off.signs || off.arrows)); }
    ['signs', 'arrows', 'graph'].forEach(function (k) { show(k, hide.indexOf(k) < 0); });
    var read = V.ui.readouts([['x', 'x'], ['f', 'f(x)'], ['d', 'f′(x)'], ['w', 'Here']]);
    V.ui(f.fig, { head: [Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Show' }, [ts, ta, tg])], ui: [read] });

    function swap(change) { var a = fn, b = dom; change(); win = yw = null; try { load(); } catch (e) { fn = a; dom = b; load(); throw e; } }
    function load() {
      var t = M.variation(fn.ast, Object.assign({ second: !!d.concavity, anyExt: d.extrema === 'any' }, dom));
      if (t.none) throw { bad: 'hàm không xác định ở điểm nào trong miền này' };
      if (t.many || t.pts.length > MANY) throw { bad: 'hàm đổi chiều quá nhiều lần: thêm "domain" hẹp hơn, ví dụ [0, 2pi]' };
      T = t; sel = null;
      eq.set([(Y ? 'y=' : 'f(x)=') + C.fTex(fn), (Y ? "y'=" : "f'(x)=") + X.tex(t.d1, { dec: fn.dec }), t.d2 ? (Y ? "y''=" : "f''(x)=") + X.tex(t.d2, { dec: fn.dec }) : ''].slice(0, d.concavity ? 3 : 2));
      levels(); table(); tellFacts(); view(); graph(); tell();
    }
    function num(v, node) { return C.teX(v, node, fn.dec); }
    function lim(L) { return L.k === 'num' ? num(L.v, L.node) : L.k === 'inf' ? (L.s > 0 ? '+' : '-') + '\\infty' : L.k === 'osc' ? '\\text{none}' : ''; }

    /* Độ cao của từng đầu mũi tên: 0 đáy, 1 đỉnh; mấy khoảng cùng chiều nối nhau thì chia đều. */
    function levels() {
      var I = T.ints, i = 0;
      while (i < I.length) {
        if (!I[i].def) { i++; continue; }
        var j = i; while (j + 1 < I.length && I[j + 1].def && I[j + 1].s === I[i].s && T.pts[j + 1].cont) j++;
        for (var k = i; k <= j; k++) { var a = (k - i) / (j - i + 1), b = (k - i + 1) / (j - i + 1); I[k].l = I[i].s > 0 ? [a, b] : I[i].s < 0 ? [1 - a, 1 - b] : null; }
        i = j + 1;
      }
      I.forEach(function (q, k) { if (q.def && !q.l) { var p = I[k - 1], n = I[k + 1], c = T.pts[k].cont && p && p.l ? p.l[1] : n && T.pts[k + 1].cont && n.l ? n.l[0] : .5; q.l = [c, c]; } });
    }
    var grid, arrows, colEls;
    function table() {
      var P = T.pts, I = T.ints, soft = T.infl && d.concavity ? T.infl.filter(function (q) { return !P.some(function (p) { return Math.abs(p.x - q.x) < 1e-7 * Math.max(1, Math.abs(q.x)); }); }) : [];
      // cột: điểm, khoảng xen kẽ; điểm uốn chen vào giữa khoảng
      var col = [];
      P.forEach(function (p, i) {
        col.push({ p: p, i: i });
        if (i >= I.length) return;
        var q = I[i], a = q.a; soft.filter(function (s) { return s.x > q.a && s.x < q.b; }).forEach(function (s) { col.push({ q: q, i: i, a: a, b: s.x }); col.push({ s: s }); a = s.x; });
        col.push({ q: q, i: i, a: a, b: q.b });
      });
      wrap.textContent = '';
      grid = Kit.h('div', { class: 'k-calc-var', role: 'table', 'aria-label': 'Variation table', style: 'grid-template-columns: max-content ' + col.map(function (c) { return c.q ? 'minmax(' + (c.a === c.q.a && c.b === c.q.b ? 60 : 44) + 'px, 1fr)' : 'max-content'; }).join(' ') });
      colEls = col.map(function () { return []; });
      function row(name, cls, make) {
        var r = Kit.h('div', { class: 'k-calc-var__row', role: 'row' }), h = Kit.h('div', { class: 'k-calc-var__h ' + cls, role: 'rowheader' }, Kit.h('span')); C.tex(h.firstChild, name); r.append(h);
        col.forEach(function (c, k) { var e = Kit.h('div', { class: 'k-calc-var__c ' + cls + (c.q ? ' is-int' : ''), role: 'cell' }); make(e, c, k); colEls[k].push(e); r.append(e); });
        grid.append(r); return r;
      }
      /** Cột ±∞ nằm ngoài miền xác định: gạch chéo như khoảng bên cạnh. */
      function off_(c) { return c.p && !isFinite(c.p.x) && !(I[c.i] || I[c.i - 1]).def; }
      function tex(e, s, cls) { var n = Kit.h('span', { class: cls || null }); e.append(n); C.tex(n, '\\displaystyle ' + s, later); return n; }
      row('x', 'is-x', function (e, c, k) {
        var b = Kit.h('button', { class: 'k-calc-var__b', type: 'button', 'aria-pressed': 'false', 'aria-label': c.q ? 'Interval from ' + C.num(c.a) + ' to ' + C.num(c.b) : 'x = ' + C.num((c.p || c.s).x), onclick: function () { pick(k, col); } });
        e.append(b); if (!c.q) tex(b, num((c.p || c.s).x, (c.p || c.s).node));
      });
      function signs(name, val, sg) {
        row(name, 'is-sign', function (e, c, k) {
          if (c.q) { if (!c.q.def) { e.classList.add('is-out'); return; } var s = sg(c); e.append(Kit.h('span', { class: 'k-calc-var__s' + (s < 0 ? ' is-neg' : s > 0 ? ' is-pos' : '') }, s > 0 ? '+' : s < 0 ? '−' : '0')); return; }
          if (off_(c)) { e.classList.add('is-out'); return; }
          var v = val(c, k); if (v === 'bar') e.append(bar(true)); else if (v) e.append(Kit.h('span', { class: 'k-calc-var__s' }, v));
        });
      }
      function bar(t) { return Kit.h('i', { class: 'k-calc-var__bar', role: 'img', 'aria-label': 'undefined', title: t ? 'undefined' : null }); }
      signs(Y ? "y'" : "f'(x)", function (c) { if (c.s) return ''; var p = c.p; if (!isFinite(p.x)) return ''; if (p.edge) return p.f == null || M.limit(T.d1, p.x, c.i ? -1 : 1).k !== 'num' ? 'bar' : ''; return p.d === 0 ? '0' : p.d == null ? 'bar' : ''; }, function (c) { return c.q.s; });
      if (d.concavity) signs(Y ? "y''" : "f''(x)", function (c) {
        if (c.s) return '0'; var p = c.p; if (!isFinite(p.x) || p.edge) return ''; if (p.f == null || !p.cont || p.d == null) return 'bar';
        var v = X.fn(T.d2)(p.x); return isNaN(v) ? 'bar' : Math.abs(v) < 1e-9 ? '0' : '';
      }, function (c) { return Math.sign(X.fn(T.d2)(M.mid(c.a, c.b, .5))) || 0; });
      row(Y ? 'y' : 'f(x)', 'is-f', function (e, c) {
        if (c.q) { if (!c.q.def) e.classList.add('is-out'); return; }
        if (c.s) return;
        if (off_(c)) { e.classList.add('is-out'); return; }
        var p = c.p, i = c.i, L = I[i - 1], R = I[i]; L = L && L.def ? L : null; R = R && R.def ? R : null;
        function put(lv, s, side) { var n = tex(e, s, 'k-calc-var__v' + (side ? ' is-' + side : '')); n.style.setProperty('--l', 1 - lv); return n; }
        if (!isFinite(p.x)) { var q = L || R; if (q) { var one = put(q.l[L ? 1 : 0], lim(L ? p.L : p.R)); p.el = [one, one]; } return; }
        if (p.cont || p.f != null && !(L && R) && !(p.f != null && lone(p))) { q = L || R; one = put(q ? q.l[L ? 1 : 0] : .5, num(p.f, p.fnode)); if (p.ext) one.classList.add('is-ext'); p.el = [one, one]; return; }
        // gián đoạn: hai nửa ô, giữa là ‖; hàm vẫn có giá trị tại đó thì ghi ở phía dưới vạch
        e.classList.add('is-gap'); p.el = [];
        if (L) p.el[0] = put(L.l[1], lim(p.L), 'l');
        e.append(p.f == null ? bar() : Kit.h('i', { class: 'k-calc-var__jump' }));
        if (R) p.el[1] = put(R.l[0], lim(p.R), 'r');
        if (p.f != null) { var m = put(.5, (Y ? 'y=' : 'f=') + num(p.f, p.fnode)); m.classList.add('is-at'); }
      });
      function lone(p) { var l = p.L.k === 'num' ? p.L : p.R; return !(l.k === 'num' && Math.abs(l.v - p.f) < 1e-9 * Math.max(1, Math.abs(p.f))); }
      arrows = V.el('svg', { class: 'k-calc-var__ar', 'aria-hidden': 'true' }); grid.append(arrows);
      wrap.append(grid); grid.__col = col;
      arrow();
    }
    var raf = 0; function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; arrow(); }); }
    function arrow() {
      if (!grid || !grid.isConnected || !grid.offsetWidth) return;
      V.clear(arrows);
      var g = grid.getBoundingClientRect(), W = grid.offsetWidth, H = grid.offsetHeight, mk = V.arrow(arrows, { color: 'viz-ink', size: 7 }), on = sel && sel.q ? sel.q.s < 0 ? 'c2' : 'c1' : null, mkOn = on && V.arrow(arrows, { color: on, size: 5 });
      arrows.setAttribute('viewBox', '0 0 ' + W + ' ' + H); arrows.setAttribute('width', W); arrows.setAttribute('height', H);
      T.ints.forEach(function (q, i) {
        var a = T.pts[i].el && T.pts[i].el[1], b = T.pts[i + 1].el && T.pts[i + 1].el[0]; if (!q.def || !a || !b) return;
        a = a.getBoundingClientRect(); b = b.getBoundingClientRect();
        var x1 = a.right - g.left + 7, x2 = b.left - g.left - 7, y1 = (a.top + a.bottom) / 2 - g.top, y2 = (b.top + b.bottom) / 2 - g.top; if (x2 - x1 < 12) return;
        var k = (y2 - y1) / (x2 - x1), in1 = 4, e = V.el('line', { class: 'k-calc-var__a', x1: x1, y1: y1 + k * in1, x2: x2, y2: y2 - k * in1, 'marker-end': mk }, arrows);
        e.__i = i; if (on && sel.q === q) { e.classList.add('is-on'); e.style.setProperty('--c', V.css(on)); e.setAttribute('marker-end', mkOn); }
      });
    }
    function pick(k, col) { sel = sel === col[k] ? null : col[k]; mark(); graph(); tell(); arrow(); }
    function mark() { grid.__col.forEach(function (c, k) { colEls[k].forEach(function (e) { e.classList.toggle('is-on', c === sel); }); Kit.$('button', colEls[k][0]).setAttribute('aria-pressed', String(c === sel)); }); }
    function tell() {
      var c = sel, o = { x: 'pick a column', f: '—', d: '—', w: '—' };
      if (c && c.q) { o.x = '(' + C.num(c.a, 4) + ', ' + C.num(c.b, 4) + ')'; var s = c.q.s; o.d = !c.q.def ? 'undefined' : s > 0 ? '+' : s < 0 ? '−' : '0'; o.f = !c.q.def ? 'undefined' : '—'; o.w = !c.q.def ? 'Outside the domain' : s > 0 ? 'Increasing' : s < 0 ? 'Decreasing' : 'Constant'; }
      else if (c) {
        var p = c.p || c.s, l = function (L) { return L.k === 'num' ? C.num(L.v) : L.k === 'inf' ? (L.s > 0 ? '+∞' : '−∞') : L.k === 'osc' ? 'none' : ''; };
        o.x = C.num(p.x); o.f = p.f != null ? C.num(p.f) : c.p && !isFinite(p.x) ? '→ ' + l(p.L && p.L.k !== 'dom' ? p.L : p.R) : 'undefined'; o.d = c.s || p.edge && isFinite(p.x) ? (function (q) { return isFinite(q) ? C.num(q) : 'undefined'; })(X.fn(T.d1)(p.x)) : p.d === 0 ? '0' : p.d == null ? isFinite(p.x) ? 'undefined' : '—' : C.num(p.d);
        o.w = c.s ? 'Inflection' : p.ext ? 'Local ' + p.ext + 'imum' : !isFinite(p.x) ? 'End behaviour' : p.f == null ? 'Not defined' : p.edge ? 'End point' : !p.cont ? 'Jump' : 'No extremum';
      }
      C.put(read, o);
    }
    function tellFacts() {
      function pts(k) { return T.pts.filter(function (p) { return p.ext === k; }).map(function (p) { return '\\left(' + num(p.x, p.node) + ',\\;' + num(p.f, p.fnode) + '\\right)'; }).join(',\\;') || '\\text{none}'; }
      function best(b, n) { return n + (Y ? ' y' : ' f') + (b && b.at.length ? '=' + num(b.v, b.node) : '\\text{: none}'); }
      C.tex(cells.max, pts('max')); C.tex(cells.min, pts('min'));
      C.tex(cells.best, !(T.best.max && T.best.max.at.length) && !(T.best.min && T.best.min.at.length) ? '\\text{none}' : best(T.best.max, '\\max') + ',\\; ' + best(T.best.min, '\\min'));
      C.tex(cells.as, uniq(T.asym.map(function (a) {
        if (a.k === 'v') return 'x=' + num(a.x, a.node); if (a.k === 'h') return 'y=' + num(a.y, a.node);
        var q = a.mn && a.bn ? X.tex(X.norm(X.add([X.mul([a.mn, { t: 'v', v: 'x' }]), a.bn]))) : null; return 'y=' + (q || num(a.m) + 'x' + (a.b < 0 ? '-' : '+') + C.teX(Math.abs(a.b)));
      })).join(',\\quad ') || '\\text{none}');
      if (cells.inf) C.tex(cells.inf, T.infl.map(function (p) { return '\\left(' + num(p.x, p.node) + ',\\;' + num(p.f, p.fnode) + '\\right)'; }).join(',\\;') || '\\text{none}');
    }
    function uniq(a) { return a.filter(function (s, i) { return a.indexOf(s) === i; }); }

    var W;
    /** Khung nhìn: ôm mọi điểm đặc biệt, chừa hai bên. */
    function view() {
      if (win) { W = win; return; }
      var k = T.pts.map(function (p) { return p.x; }).concat((T.infl || []).map(function (p) { return p.x; })).filter(isFinite), z = M.zeros(fn.ast, Math.max(dom.lo, -50), Math.min(dom.hi, 50)) || [];
      z = z.map(function (q) { return typeof q === 'number' ? q : q.x; }); if (z.length < 8) k = k.concat(z.filter(function (v) { return !k.length || Math.abs(v - k[0]) < 12; }));
      var a = Math.min.apply(null, k), b = Math.max.apply(null, k); if (!k.length) { a = -1; b = 1; }
      var p = Math.max((b - a) * .45, b === a ? 3 : 1); W = [isFinite(dom.lo) ? dom.lo - (b - a) * .06 : a - p, isFinite(dom.hi) ? dom.hi + (b - a) * .06 : b + p];
      var fr = T.ints.filter(function (q) { return q.def; }), L = fr[0].a, R = fr[fr.length - 1].b;      // ngoài miền xác định thì đừng chừa nhiều
      if (isFinite(L)) W[0] = Math.max(W[0], L - (W[1] - L) * .08); if (isFinite(R)) W[1] = Math.min(W[1], R + (R - W[0]) * .08);
      W.pi = T.pts.some(function (p) { return p.node && /\\pi/.test(X.tex(p.node)); });
    }
    function isNum(v) { return v != null && isFinite(v); }
    function graph() {
      var w = V.innerW(f.stage, 240, 860), h = w < 520 ? 230 : 250, F = C.frame(w, h), g0 = fn.f, g = function (x) { return x < dom.lo - 1e-12 || x > dom.hi + 1e-12 ? NaN : g0(x); };
      V.clear(pic);
      var ys = T.pts.map(function (p) { return p.f; }), svg = V.svg(pic, { w: w, h: h, label: 'Graph of f with its extrema and asymptotes', minFont: true });
      var yr = yw || C.fitY([g], W, ys), e = T.pts.filter(function (p) { return p.ext; }).map(function (p) { return p.f; });
      if (!yw && e.length > 1) {      // nhánh vô cực dài thì cắt bớt để còn thấy các cực trị
        var lo = Math.min.apply(null, ys.filter(isNum)), hi = Math.max.apply(null, ys.filter(isNum)), sp = Math.max(hi - lo, (yr[1] - yr[0]) * .01);
        yr = [Math.max(yr[0], lo - sp), Math.min(yr[1], hi + sp)];
      }
      var P = C.plane(svg, { x: W, y: yr, frame: F, pi: W.pi, xTicks: w < 520 ? 5 : 8, yTicks: 5 }), c = P.clip, cuts = C.breaks(fn.ast, W);
      if (sel && sel.q) { var a = Math.max(W[0], sel.a), b = Math.min(W[1], sel.b); if (b > a) V.el('rect', { class: 'k-calc-var__int', x: P.x(a), width: P.x(b) - P.x(a), y: F.y1, height: F.h }, c); }
      if (off.graph) return;
      T.asym.forEach(function (q) {
        if (q.k === 'v') C.ref(c, P, 'x', q.x, 'c5'); else if (q.k === 'h') C.ref(c, P, 'y', q.y, 'c5');
        else V.el('line', { class: 'k-calc-ref', style: '--c: ' + V.css('c5'), x1: F.x0, x2: F.x1, y1: P.y(q.m * W[0] + q.b), y2: P.y(q.m * W[1] + q.b) }, c);
      });
      C.curve(c, P, g, cuts);
      if (sel && sel.q && sel.q.def) C.curve(c, P, g, cuts, { from: Math.max(W[0], sel.a), to: Math.min(W[1], sel.b), color: sel.q.s < 0 ? 'c2' : 'c1', width: 4 });
      C.holes(c, P, fn.ast, cuts.filter(function (x) { return x >= dom.lo && x <= dom.hi; }));
      T.pts.forEach(function (p) { if (p.f == null || !(p.ext || p.edge && isFinite(p.x))) return; V.marker(c, p.ext ? 'dot' : 'square', P.x(p.x), P.y(p.f), { r: 5, color: p.ext === 'max' ? 'c2' : p.ext === 'min' ? 'c5' : 'c1' }); });
      (d.concavity ? T.infl : []).forEach(function (p) { V.marker(c, 'diamond', P.x(p.x), P.y(p.f), { r: 5, color: 'c3' }); });
      if (sel && !sel.q) { var s = sel.p || sel.s; if (isFinite(s.x)) { C.ref(c, P, 'x', s.x, 'c2'); if (s.f != null) V.marker(c, 'dot', P.x(s.x), P.y(s.f), { r: 6, color: 'c2', halo: true }); } }
    }
    try { load(); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    V.legend(f.stage, [{ label: 'f(x)', kind: 'line' }, { label: 'Local maximum', kind: 'dot', color: 'c2' }, { label: 'Local minimum', kind: 'dot', color: 'c5' }, { label: 'Asymptote', kind: 'dash', color: 'c5' }].concat(d.concavity ? [{ label: 'Inflection point', kind: 'dot', color: 'c3' }] : []));
    V.onResize(f.stage, function () { graph(); arrow(); });
    if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', later);      // font công thức tới: đo lại chỗ đặt mũi tên
    V.hold(read, { x: '(−1.234, −0.1234)', f: '−0.12346', d: 'undefined', w: 'Outside the domain' });
  });
});
