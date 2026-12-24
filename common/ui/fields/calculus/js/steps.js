/* fields/calculus/js/steps.js — Worked steps: lời giải từng dòng, mỗi bước gọi tên quy tắc. figure.k-viz.k-calc-steps.
   JSON, đạo hàm tự lập:   { "derivative": "x^2 sin(3x)", "editable"?: false }
   JSON, lời giải tự viết: { "lines": [{ "tex": "…", "rule"?: "Integration by parts", "why"?: "…" }], "check"?: { "integrand": "x e^x", "answer": "(x - 1) e^x" } | { "f": "…", "derivative": "…" } }
   "check": hình tự tính đạo hàm của đáp số rồi so với đề ở nhiều điểm; sai thì báo. "open"?: số bước hiện sẵn (mặc định 1).
   Khung cao cố định theo lời giải đầu tiên (có trần); dài hơn thì cuộn trong khung, dòng đang mở tự vào tầm nhìn. */
Kit.define('calc-steps', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.calc, M = Kit.calcMath, X = Kit.calcExpr;
  var HOT = '#010203';        // cột mốc cho KaTeX, css/steps.css đổi nó thành token --c2
  function v(s) { return { t: 'v', v: s }; }
  /* Đạo hàm của hàm sơ cấp, viết như bảng công thức (js/expr.js cho dạng tương đương nhưng khó đọc hơn); tools/check.cjs so lại với js/expr.js. */
  var TABLE = { sin: 'cos(x)', cos: '-sin(x)', tan: '1/cos(x)^2', cot: '-1/sin(x)^2', ln: '1/x', sqrt: '1/(2sqrt(x))', exp: 'exp(x)', arcsin: '1/sqrt(1-x^2)', arccos: '-1/sqrt(1-x^2)', arctan: '1/(1+x^2)', sinh: 'cosh(x)', cosh: 'sinh(x)', abs: 'x/|x|' };
  function num(n) { return !X.has(n); }
  function is(n, k) { return n.t === 'q' && n.q === X.ONE.q && n.p === k.p; }

  /* ---- Lập các bước đạo hàm: mỗi lượt áp một quy tắc cho một dấu d/dx ---- */
  function derive(src) {
    var pend = [], id = 0, list = [], state, depth = 0;
    function D(u) { var k = '@' + (++id) + ';'; pend.push({ k: k, u: u }); return v(k); }
    function tex(n, hot) {
      var s = X.tex(n, { raw: true });
      for (var g = 0; g < 60 && /@\d+;/.test(s); g++) s = s.replace(/@\d+;/, function (k) { var p = all[k], t = '\\frac{d}{dx}\\left[' + X.tex(p, { raw: true }) + '\\right]'; return hot === k || hot === true ? '{\\color{' + HOT + '}' + t + '}' : '{' + t + '}'; });
      return s;
    }
    var all = {}; var _D = D; D = function (u) { var n = _D(u); all[n.v] = u; return n; };
    function put(n, k, r) { return X.subst(n, k, r); }
    function pow(u, e) { return is(X.norm(e), X.ONE) ? u : { t: '^', a: u, b: e }; }
    function times(l) { return { t: '*', a: l }; }
    function T(n) { return X.tex(n, { raw: true }); }
    /** Quy tắc cho d/dx[u] → {name, gen: công thức chung, u: tên các phần, r: kết quả}, basic: bước một dòng, gộp được */
    function rule(u) {
      var q;
      if ((q = plain(u)) && (depth || u.t !== '+')) return q;
      return full(u);
    }
    function full(u) {
      var x = v('x'), a, b;
      if (num(u)) return { name: 'Constant', gen: '(c)\'=0', r: X.ZERO, basic: 1 };
      if (u.t === 'v') return { name: 'Power rule', gen: "(x)'=1", r: X.ONE, basic: 1 };
      if (u.t === '-') return { name: 'Constant factor', gen: "(-u)'=-u'", r: { t: '-', a: D(u.a) }, thin: 1 };
      if (u.t === '+') return { name: 'Sum rule', gen: "(u+v)'=u'+v'", r: { t: '+', a: u.a.map(function (m) { return m.t === '-' ? { t: '-', a: D(m.a) } : D(m); }) } };
      if (u.t === '*') {
        var k = u.a.filter(num), w = u.a.filter(function (m) { return !num(m); });
        if (k.length) return { name: 'Constant factor', gen: "(c\\,u)'=c\\,u'", r: times(k.concat(D(w.length > 1 ? times(w) : w[0]))), thin: 1 };
        a = w[0]; b = w.length > 2 ? times(w.slice(1)) : w[1];
        return { name: 'Product rule', gen: "(uv)'=u'v+uv'", let: 'u=' + T(a) + ',\\; v=' + T(b), r: { t: '+', a: [times([D(a), b]), times([a, D(b)])] } };
      }
      if (u.t === '/') {
        if (num(u.b)) return { name: 'Constant factor', gen: "\\left(\\frac{u}{c}\\right)'=\\frac{u'}{c}", r: { t: '/', a: D(u.a), b: u.b }, thin: 1 };
        return { name: 'Quotient rule', gen: "\\left(\\frac{u}{v}\\right)'=\\frac{u'v-uv'}{v^2}", let: 'u=' + T(u.a) + ',\\; v=' + T(u.b), r: { t: '/', a: { t: '+', a: [times([D(u.a), u.b]), { t: '-', a: times([u.a, D(u.b)]) }] }, b: { t: '^', a: u.b, b: X.Q(2) } } };
      }
      if (u.t === '^') {
        if (num(u.b)) {
          var e = X.norm(u.b), e1 = X.add([e, X.NEG]); a = u.a.t === 'v';
          b = pow(u.a, e1); return a ? { name: 'Power rule', gen: "(x^n)'=n\\,x^{n-1}", r: times([u.b, b]), basic: 1 } : { name: 'Chain rule', gen: "(u^n)'=n\\,u^{n-1}\\,u'", let: 'u=' + T(u.a), r: times([u.b, b, D(u.a)]) };
        }
        if (num(u.a)) {
          var E = u.a.t === 'c' && u.a.c === 'e', ln = { t: 'f', f: 'ln', u: u.a }; a = u.b.t === 'v';
          return { name: a ? 'Exponential' : 'Chain rule', gen: E ? a ? "(e^x)'=e^x" : "(e^u)'=e^u\\,u'" : a ? "(a^x)'=a^x\\ln a" : "(a^u)'=a^u\\ln a\\;u'", let: a ? '' : 'u=' + T(u.b), r: times([u].concat(E ? [] : [ln], a ? [] : [D(u.b)])), basic: a };
        }
        return { name: 'Logarithmic form', gen: 'u^v=e^{v\\ln u}', r: times([u, D(times([u.b, { t: 'f', f: 'ln', u: u.a }]))]) };
      }
      if (u.t === 'f') {
        var own = TABLE[u.f] ? X.parse(TABLE[u.f], { vars: ['x'] }) : X.diff({ t: 'f', f: u.f, u: x, n: u.n, b: u.b }, 'x'); a = u.u.t === 'v';
        var head = X.tex({ t: 'f', f: u.f, u: v('u'), n: u.n, b: u.b }, { raw: true }), dt = X.tex(put(own, 'x', v('u')), { raw: !!TABLE[u.f] });
        return a ? { name: 'Known derivative', gen: '\\left(' + head.replace(/\bu\b/g, 'x') + "\\right)'=" + X.tex(own, { raw: !!TABLE[u.f] }), r: own, basic: 1 }
          : { name: 'Chain rule', gen: '\\left(' + head + "\\right)'=" + (/^[^+]*$/.test(dt) ? dt : '\\left(' + dt + '\\right)') + "\\,u'", let: 'u=' + T(u.u), r: times([put(own, 'x', u.u), D(u.u)]) };
      }
      throw { bad: 'chưa lập được các bước cho dạng hàm này (hàm cho bằng nhiều công thức): viết "lines"' };
    }
    /** Dòng hiện tại với mọi d/dx còn lại đã tính xong: tools/check.cjs so nó với đạo hàm. */
    function whole() { return pend.reduce(function (n, p) { return put(n, p.k, X.diff(X.norm(p.u))); }, state); }
    /** Tổ hợp tuyến tính của hàm sơ cấp: đạo hàm luôn trong một dòng. */
    function plain(u) {
      if (num(u) || u.t === 'v') return base(u);
      if (u.t === '-') { var r = plain(u.a); return r && Object.assign({}, r, { r: { t: '-', a: r.r } }); }
      if (u.t === '/' && num(u.b)) { r = plain(u.a); return r && Object.assign({}, r, { r: { t: '/', a: r.r, b: u.b } }); }
      if (u.t === '*') { var k = u.a.filter(num), w = u.a.filter(function (m) { return !num(m); }); if (!k.length || w.length !== 1) return null; r = plain(w[0]); return r && Object.assign({}, r, { r: is(r.r, X.ONE) ? k.length > 1 ? times(k) : k[0] : times(k.concat(r.r)) }); }
      if (u.t === '+') {
        var l = u.a.map(plain); if (l.some(function (z) { return !z; })) return null;
        var keep = l.filter(function (z) { return !is(z.r, X.ZERO); }), nm = [], gn = [];
        l.forEach(function (z) { z.name.split(', ').forEach(function (t) { if (nm.indexOf(t) < 0) nm.push(t); }); z.gen.split(',\\quad ').forEach(function (t) { if (gn.indexOf(t) < 0) gn.push(t); }); });
        return { name: nm.join(', '), gen: gn.join(',\\quad '), r: keep.length > 1 ? { t: '+', a: keep.map(function (z) { return z.r; }) } : keep.length ? keep[0].r : X.ZERO, basic: 1 };
      }
      return base(u);
    }
    function base(u) {
      if (num(u)) return { name: 'Constant', gen: "(c)'=0", r: X.ZERO, basic: 1 };
      if (u.t === 'v') return { name: 'Power rule', gen: "(x)'=1", r: X.ONE, basic: 1 };
      if (u.t === '^' && (num(u.b) ? u.a.t === 'v' : num(u.a) && u.b.t === 'v') || u.t === 'f' && u.u.t === 'v') { var q = full(u); return q.basic ? q : null; }
      return null;
    }
    var c = M.compile(src); if (c.ast.t === 'case') rule(c.ast);
    if (num(c.ast)) { return [{ tex: "f(x)=" + T(c.ast) }, { tex: "f'(x)=0", rule: 'Constant', gen: "(c)'=0" }]; }
    state = D(c.ast); list.push({ tex: 'f(x)=' + T(c.ast) });
    for (var g = 0; pend.length && g < 24; g++) {
      var rs = pend.map(function (p) { var keep = pend.slice(), sid = id, r = rule(p.u); if (r.basic !== 1 && r.basic !== true) { pend = keep; id = sid; } return { p: p, r: r }; });
      var big = rs.filter(function (q) { return !q.r.basic; })[0], use = big ? [big] : rs, names = [], gens = [], before;
      if (big && big.r.thin) { use = rs.filter(function (q) { return q.r.thin; }); }
      before = tex(state, big ? big.p.k : true);
      use.forEach(function (q) { var r = rule(q.p.u); pend = pend.filter(function (z) { return z !== q.p; }); state = put(state, q.p.k, r.r); r.name.split(', ').forEach(function (t) { if (names.indexOf(t) < 0) names.push(t); }); r.gen.split(',\\quad ').forEach(function (t) { if (gens.indexOf(t) < 0) gens.push(t); }); q.r = r; });
      if (g) list[list.length - 1].tex = "f'(x)=" + before; else list[0].tex += "\\qquad f'(x)=" + before;
      depth = 1;
      list.push({ n: whole(), tex: "f'(x)=" + tex(state), rule: names.join(', '), gen: gens.slice(0, 3).join(',\\quad '), let: use.length === 1 ? use[0].r.let : '' });
    }
    var fin = "f'(x)=" + X.tex(M.derivative(c.n), { dec: c.dec });
    if (fin !== list[list.length - 1].tex) list.push({ tex: fin, rule: 'Simplify', gen: '' });
    list.done = !pend.length;
    return list;
  }

  var fac = Kit.dataFigure.module('k-calc-steps', function (f) {
    var d = f.data, auto = d.derivative != null, list, open, rows = [], bad = null;
    f.need(auto || Array.isArray(d.lines) && d.lines.length, 'Cần "derivative" (một biểu thức) hoặc "lines" (danh sách các dòng).');
    if (auto) { C.fn(f, d.derivative, 'derivative'); C.bar(f, [C.formula({ value: d.derivative, set: function (c, s) { var l = derive(s); list = l; open = Math.min(open, list.length); draw(); } })]); }
    else { d.lines.forEach(function (l, i) { f.need(l && typeof l.tex === 'string' && l.tex.trim(), 'Dòng ' + (i + 1) + ' thiếu "tex".'); }); list = d.lines; if (d.check) bad = verify(d.check); }
    function verify(c) {
      var ans = c.answer != null ? c.answer : c.f, q = c.integrand != null ? c.integrand : c.derivative;
      var A = C.fn(f, ans, c.answer != null ? 'answer' : 'f'), Q = C.fn(f, q, c.integrand != null ? 'integrand' : 'derivative'), g = X.fn(M.derivative(A.n)), n = 0;
      for (var i = 0; i < 60; i++) { var x = -4.13 + i * .1417, a = g(x), b = Q.f(x); if (!isFinite(a) || !isFinite(b)) continue; n++; if (Math.abs(a - b) > 1e-8 * Math.max(1, Math.abs(a), Math.abs(b))) return { x: x, a: a, b: b }; }
      f.need(n > 5, '"check": hai biểu thức không cùng xác định ở đủ nhiều điểm để so.'); return null;
    }
    f.need(!bad, bad ? '"check" không khớp: tại x = ' + C.num(bad.x, 4) + ' đạo hàm của đáp số là ' + C.num(bad.a) + ', đề cho ' + C.num(bad.b) + '.' : '');
    if (auto) try { list = derive(d.derivative); } catch (e) { f.need(e.bad == null, e.bad); throw e; }
    open = Kit.clamp(d.open || 1, 1, list.length);
    var ol = Kit.h('ol', { class: 'k-calc-steps__list k-nomath' }), box = Kit.h('div', { class: 'k-calc-steps__box', tabindex: '0', role: 'group', 'aria-label': 'Steps' }, ol); f.stage.append(box);
    var next = Kit.h('button', { class: 'k-btn k-btn--sm k-btn--primary', type: 'button', onclick: function () { open = Math.min(list.length, open + 1); show(); } }, 'Next step'), allb = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { open = open < list.length ? list.length : 1; show(); } }, 'Show all'), note = Kit.h('span', { class: 'k-calc-steps__ok', role: 'status' });
    V.ui(f.fig, { ui: [Kit.h('div', { class: 'k-controls k-calc-steps__ctl' }, [Kit.h('div', { class: 'k-btns' }, [next, allb]), note])] });
    function line(src) { var s = Kit.h('span'), b = Kit.h('div', { class: 'k-calc-eq', 'data-k-scroll-x': '' }, s); C.tex(s, src); return b; }
    function draw() {
      ol.textContent = ''; rows = list.map(function (l, i) {
        var gen = l.gen || l.let ? Kit.h('div', { class: 'k-calc-steps__gen' }, [l.gen ? line(l.gen) : null, l.let ? line(l.let) : null]) : null;
        var li = Kit.h('li', { class: 'k-calc-steps__row' }, [Kit.h('div', { class: 'k-calc-steps__side' }, [Kit.h('b', { class: 'k-calc-steps__rule' }, l.rule || (i ? '\u00a0' : 'Start')), gen, l.why ? Kit.h('p', { class: 'k-calc-steps__why' }, l.why) : null]), line(l.tex)]);
        ol.append(li); return li;
      });
      show();
    }
    function fit() { box.classList.add('is-all'); box.style.height = 'auto'; var h = Kit.clamp(ol.offsetHeight + 2, 180, 330); box.classList.remove('is-all'); box.style.height = h + 'px'; }
    function show() {
      rows.forEach(function (r, i) { r.classList.toggle('is-off', i >= open); r.classList.toggle('is-now', i === open - 1 && i > 0); if (i >= open) r.setAttribute('aria-hidden', 'true'); else r.removeAttribute('aria-hidden'); });
      var now = rows[open - 1]; if (now) box.scrollTop = open === 1 ? 0 : now.offsetTop + now.offsetHeight - box.clientHeight + 1;
      next.disabled = open >= list.length; allb.textContent = open >= list.length ? 'Start over' : 'Show all';
      note.textContent = Math.min(open, list.length) + ' of ' + list.length + (d.check && open >= list.length ? ' · answer checked' : '');
    }
    draw(); fit(); show();
    V.onResize(f.stage, function () { fit(); show(); });
  });
  Kit.calc.derive = derive; Kit.calc.table = TABLE;
  return fac;
});
