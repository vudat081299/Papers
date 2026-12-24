/* fields/calculus/js/analysis.js — phần tính của mọi component Calculus, không đụng DOM. Kit.calcMath.*  Kiểm: node common/ui/fields/calculus/tools/check.cjs
   compile(chữ, vars)         → {ast, n (dạng chuẩn), f (hàm số JS), dec}
   limit(ast, a, bên)         → {k: 'num', v, node} | {k: 'inf', s: 1 | -1} | {k: 'osc'} | {k: 'dom'} (không xác định gần đó) | {k: '?'}; a có thể là ±Infinity, bên: 1 phải, -1 trái
     Trước hết khai triển chuỗi một phía (kèm chặn sai số, nên x(√(x² + 1) − x) → 1/2 đúng); chỗ có log, mũ trộn nhau thì theo dãy điểm chỉ giữ số còn tin được.
   kind(ast, a)               → {type: 'continuous' | 'removable' | 'jump' | 'infinite' | 'oscillating' | 'end' | 'none', L, R, fa}
   breaks(ast, lo, hi)        → các điểm có thể gián đoạn, gãy, hoặc là mép miền xác định, trong [lo, hi]
   zeros(ast, lo, hi)         → nghiệm trong [lo, hi]: [{x, node | null}]; đa thức: đủ mọi nghiệm thực, dạng đúng khi là số hữu tỉ hoặc a ± b√c
   variation(ast, {lo, hi, loIn, hiIn, anyExt}) → bảng biến thiên: {d1, pts, ints, asym, best}
   integral(ast, a, b)        → {v} | {bad: 'none' | 'diverges' | 'tail'}      riemann(f, a, b, n, cách) → {sum, x[], …}
   volume(f, g, a, b, 'x' | 'y', c) → khối tròn xoay {v, R, r, h, sum(n)}
   taylor(ast, a, N) → {c: [hệ số], e: [sai số]}      radius(ast, a) → {R, exact}
   ode(f, x0, y0, x1, {h, method: 'euler' | 'rk4' | 'ref'}) → [[x, y]…]
   contour(f, box, nx, ny, mức) → các đường gấp khúc      critical(ast, box) → [{x, y, type}]      lagrange(ast, g, box) → [{x, y, f}] */
Kit.define('calc-math', function (Kit) {
  'use strict';
  var X = Kit.calcExpr, Q = X.Q, EPS = 2.3e-16;
  function v1(name) { return { t: 'v', v: name || 'x' }; }

  function compile(s, vars) {
    var ast = X.parse(s, { vars: vars || ['x'] });
    return { ast: ast, n: X.norm(ast), f: X.fn(ast, vars), dec: X.anyDec(ast), src: s };
  }

  /* ---- Đa thức một biến, hệ số hữu tỉ chính xác: P[i] là hệ số của x^i ---- */
  function trim(P) { while (P.length && X.isQ(P[P.length - 1], 0)) P.pop(); return P; }
  function padd(A, C, k) { var o = []; for (var i = 0; i < Math.max(A.length, C.length); i++) o.push(X.qadd(A[i] || X.ZERO, X.qmul(k || X.ONE, C[i] || X.ZERO))); return trim(o); }
  function pmul(A, C) { if (!A.length || !C.length) return []; var o = Array(A.length + C.length - 1).fill(X.ZERO); A.forEach(function (a, i) { C.forEach(function (c, j) { o[i + j] = X.qadd(o[i + j], X.qmul(a, c)); }); }); return trim(o); }
  function pdiv(A, C) { var r = A.slice(), q = [], n = C.length, k, c; for (k = A.length - n; k >= 0; k--) { c = X.qdiv(r[k + n - 1] || X.ZERO, C[n - 1]); q[k] = c; for (var i = 0; i < n; i++) r[k + i] = X.qadd(r[k + i], X.qmul(X.qmul(X.NEG, c), C[i])); } return [trim(q), trim(r)]; }
  function monic(P) { return P.length ? P.map(function (c) { return X.qdiv(c, P[P.length - 1]); }) : P; }
  function pgcd(A, C) { while (C.length) { var r = pdiv(A, C)[1]; A = C; C = monic(r); } return monic(A); }
  function pder(P) { return trim(P.slice(1).map(function (c, i) { return X.qmul(c, Q(i + 1)); })); }
  function pnode(P) { return X.add(P.map(function (c, i) { return X.mul([c, X.pow(v1(), Q(i))]); })); }
  function pval(P, x) { return P.reduceRight(function (s, c) { return X.qadd(X.qmul(s, x), c); }, X.ZERO); }
  /** Dạng chuẩn → [tử, mẫu] nếu là phân thức hữu tỉ theo x, không thì null. */
  function rat(n) {
    var r, i, k;
    if (n.t === 'q') return [n.p ? [n] : [], [X.ONE]];
    if (n.t === 'v') return [[X.ZERO, X.ONE], [X.ONE]];
    if (n.t === '-') { r = rat(n.a); return r && [padd([], r[0], X.NEG), r[1]]; }
    if (n.t === '/') { r = rat(n.a); k = rat(n.b); return r && k && k[0].length ? [pmul(r[0], k[1]), pmul(r[1], k[0])] : null; }
    if (n.t === '+' || n.t === '*') {
      r = rat(n.a[0]);
      for (i = 1; r && i < n.a.length; i++) { k = rat(n.a[i]); if (!k) return null; r = n.t === '*' ? [pmul(r[0], k[0]), pmul(r[1], k[1])] : [padd(pmul(r[0], k[1]), pmul(k[0], r[1])), pmul(r[1], k[1])]; }
      return r && r[0].length + r[1].length < 60 ? r : null;
    }
    if (n.t === '^') {
      var e = n.b.t === 'q' ? n.b : X.norm(n.b); if (!X.isInt(e) || Math.abs(Number(e.p)) > 24) return null;
      r = rat(n.a); k = Number(e.p); if (!r || k < 0 && !r[0].length) return null;
      if (k < 0) { r = [r[1], r[0]]; k = -k; }
      var o = [[X.ONE], [X.ONE]]; for (i = 0; i < k; i++) o = [pmul(o[0], r[0]), pmul(o[1], r[1])];
      return o;
    }
    return null;
  }
  function reduce(r) { var g = pgcd(r[0], r[1]); return g.length > 1 ? [pdiv(r[0], g)[0], pdiv(r[1], g)[0]] : r; }
  function bis(f, a, b, fa) { for (var i = 0; i < 200; i++) { var m = (a + b) / 2; if (m === a || m === b) break; var fm = f(m); if (fm === 0) return m; if ((fm > 0) === (fa > 0)) a = m; else b = m; } return Math.abs(f(a)) < Math.abs(f(b)) ? a : b; }
  /** Mọi nghiệm thực, tăng dần: bỏ nghiệm bội bằng ước chung với đạo hàm (chính xác), rồi kẹp nghiệm giữa các cực trị. */
  function polyRoots(P) {
    if (P.length < 2) return [];
    var S = pdiv(P, pgcd(P, pder(P)))[0], c = monic(S).map(X.qv), n = c.length - 1;
    var bound = 1 + Math.max.apply(null, c.slice(0, n).map(Math.abs));
    function real(c) {
      if (c.length < 2) return [];
      if (c.length === 2) return [-c[0] / c[1]];
      var f = function (x) { return c.reduceRight(function (s, a) { return s * x + a; }, 0); };
      var cut = [-bound].concat(real(c.slice(1).map(function (a, i) { return a * (i + 1); })), bound), o = [];
      for (var i = 1; i < cut.length; i++) { var a = f(cut[i - 1]), b = f(cut[i]); if (a === 0) { if (o.indexOf(cut[i - 1]) < 0) o.push(cut[i - 1]); } else if (b !== 0 && (a > 0) !== (b > 0)) o.push(bis(f, cut[i - 1], cut[i], a)); }
      return o.sort(function (p, q) { return p - q; });
    }
    var xs = real(c), nodes = xs.map(function () { return null; }), R = S;
    xs.forEach(function (x, i) { var g = X.guess(x, 1e5, 1e-11 * Math.max(1, Math.abs(x))); if (g && X.isQ(pval(R, g), 0)) { nodes[i] = g; R = pdiv(R, [X.qmul(X.NEG, g), X.ONE])[0]; } });
    for (var i = 0; i < xs.length; i++) for (var j = i + 1; j < xs.length; j++) {
      if (nodes[i] || nodes[j]) continue;
      var s = X.guess(xs[i] + xs[j], 1e4, 1e-10 * Math.max(1, Math.abs(xs[j]), Math.abs(xs[i]))), p = X.guess(xs[i] * xs[j], 1e4, 1e-10 * Math.max(1, Math.abs(xs[i] * xs[j])));
      if (!s || !p) continue;
      var d = pdiv(R, [p, X.qmul(X.NEG, s), X.ONE]);
      if (d[1].length) continue;
      R = d[0];
      var h = X.qmul(s, Q(1, 2)), root = X.sqrtQ(X.qadd(X.qmul(h, h), X.qmul(X.NEG, p)));
      nodes[i] = X.add([h, X.mul([X.NEG, root])]); nodes[j] = X.add([h, root]);
    }
    return xs.map(function (x, i) { return { x: nodes[i] ? X.num(nodes[i]) : x, node: nodes[i] }; });
  }
  /** Giá trị đúng của phân thức tại x = a + b√r. */
  function surd(r, node) {
    var a = X.ZERO, b = X.ZERO, d = null;
    (node.t === '+' ? node.a : [node]).forEach(function (m) { var p = X.part(m); if (p[1].t === '^') { b = p[0]; d = p[1].a; } else a = p[0]; });
    if (node.t === 'q') { a = node; } else if (!d) return null;
    d = d || X.ZERO;
    function mul(u, v) { return [X.qadd(X.qmul(u[0], v[0]), X.qmul(d, X.qmul(u[1], v[1]))), X.qadd(X.qmul(u[0], v[1]), X.qmul(u[1], v[0]))]; }
    function at(P) { return P.reduceRight(function (s, c) { s = mul(s, [a, b]); return [X.qadd(s[0], c), s[1]]; }, [X.ZERO, X.ZERO]); }
    var u = at(r[0]), v = at(r[1]), nrm = X.qadd(X.qmul(v[0], v[0]), X.qmul(X.NEG, X.qmul(d, X.qmul(v[1], v[1]))));
    if (X.isQ(nrm, 0)) return null;
    u = mul(u, [v[0], X.qmul(X.NEG, v[1])]);
    return X.add([X.qdiv(u[0], nrm), X.mul([X.qdiv(u[1], nrm), X.sqrtQ(d.p ? d : X.ONE)])]);
  }

  /* ---- Tên đúng của một số thực: hữu tỉ, bội của π, √, e^q, ln q. Sai số tương đối 1e-11 mới nhận. ---- */
  function named(v) {
    if (!isFinite(v)) return null;
    if (Math.abs(v) < 1e-13) return X.ZERO;
    var tol = 1e-11 * Math.abs(v), g = X.guess(v, 60, tol), a = Math.abs(v), s = v < 0 ? X.NEG : X.ONE;
    if (g) return g;
    if ((g = X.guess(v / Math.PI, 24, tol))) return X.mul([g, X.PI]);
    if (a < 1e3 && (g = X.guess(v * v, 60, 2 * tol * a))) return X.mul([s, X.pow(g, Q(1, 2))]);
    if (a > 1e-6 && a < 1e6 && (g = X.guess(Math.log(a), 12, 1e-11))) return X.mul([s, X.pow(X.E, g)]);
    if (a < 10 && (g = X.guess(Math.exp(v), 30, tol * Math.exp(v)))) return X.call('ln', g);
    return null;
  }
  /** Giá trị đúng của hàm tại nút x, khi viết ra còn gọn. */
  function exactAt(n, r, node, v) {
    var o = null;
    if (!node) return null;
    if (r) o = surd(r, node);
    if (!o) try { o = X.expand(X.norm(X.subst(n, 'x', node))); } catch (e) { return null; }
    var w = X.num(o);
    return Math.abs(w - v) <= 1e-8 * Math.max(1, Math.abs(v)) && X.tex(o).length < 46 ? o : null;
  }

  /* ---- Chuỗi một phía theo t → 0+: S = {v: bậc đầu, c: [hệ số], e: [chặn sai số]} ---- */
  var N = 16;
  function lead(S) {   // bỏ các hệ số đầu bằng 0 trong phạm vi sai số
    var i = 0; while (i < S.c.length && Math.abs(S.c[i]) <= 8 * S.e[i]) i++;
    return i ? { v: S.v + i, c: S.c.slice(i), e: S.e.slice(i) } : S;
  }
  function con(v, n) { var c = Array(n || N).fill(0), e = Array(n || N).fill(0); c[0] = v; e[0] = Number.isInteger(v) ? 0 : EPS * Math.abs(v); return { v: 0, c: c, e: e }; }
  function sadd(A, C) {
    var v = Math.min(A.v, C.v), n = Math.min(A.v + A.c.length, C.v + C.c.length) - v, c = [], e = [];
    for (var i = 0; i < n; i++) { var a = A.c[i + v - A.v] || 0, b = C.c[i + v - C.v] || 0; c.push(a + b); e.push((A.e[i + v - A.v] || 0) + (C.e[i + v - C.v] || 0) + (a && b ? EPS * Math.abs(a + b) : 0)); }
    return lead({ v: v, c: c, e: e });
  }
  function smul(A, C) {
    var n = Math.min(A.c.length, C.c.length), c = [], e = [];
    for (var i = 0; i < n; i++) { var s = 0, r = 0; for (var j = 0; j <= i; j++) { s += A.c[j] * C.c[i - j]; r += Math.abs(A.c[j]) * C.e[i - j] + A.e[j] * Math.abs(C.c[i - j]) + EPS * Math.abs(A.c[j] * C.c[i - j]); } c.push(s); e.push(r); }
    return lead({ v: A.v + C.v, c: c, e: e });
  }
  function sinv(A) {
    if (!A.c.length) throw 'lost';
    var n = A.c.length, c = [1 / A.c[0]], e = [A.e[0] / (A.c[0] * A.c[0]) + EPS / Math.abs(A.c[0])];
    for (var i = 1; i < n; i++) { var s = 0, r = 0; for (var j = 1; j <= i; j++) { s += A.c[j] * c[i - j]; r += Math.abs(A.c[j]) * e[i - j] + A.e[j] * Math.abs(c[i - j]) + EPS * Math.abs(A.c[j] * c[i - j]); } c.push(-s / A.c[0]); e.push(r / Math.abs(A.c[0]) + Math.abs(s) * A.e[0] / (A.c[0] * A.c[0])); }
    return { v: -A.v, c: c, e: e };
  }
  function snum(A, k) { return smul(A, con(k, A.c.length)); }
  function sder(A) { return lead({ v: A.v - 1, c: A.c.map(function (x, i) { return x * (A.v + i); }), e: A.e.map(function (x, i) { return x * Math.abs(A.v + i); }) }); }
  function sint(A, c0) {   // nguyên hàm theo t, hằng số c0
    var o = { v: A.v + 1, c: A.c.map(function (x, i) { var k = A.v + i + 1; if (!k && Math.abs(x) > 8 * A.e[i]) throw 'log'; return k ? x / k : 0; }), e: A.e.map(function (x, i) { return x / Math.max(1, Math.abs(A.v + i + 1)); }) };
    return sadd(con(c0, A.v + 1 + A.c.length > 0 ? A.v + 1 + A.c.length : 1), o);
  }
  function c0(A) { return A.v > 0 || !A.c.length ? 0 : A.c[0]; }
  function sexp(A) {
    if (!A.c.length) return con(1);
    if (A.v < 0) throw 'log';
    var a = c0(A), n = A.v + A.c.length, u = [], ue = [], c = [Math.exp(a)], e = [Math.exp(a) * (A.v === 0 ? A.e[0] + EPS : a ? EPS : 0)];
    for (var i = 0; i < n; i++) { u[i] = i < A.v ? 0 : A.c[i - A.v]; ue[i] = i < A.v ? 0 : A.e[i - A.v]; }
    for (i = 1; i < n; i++) { var s = 0, r = 0; for (var j = 1; j <= i; j++) { s += j * u[j] * c[i - j]; r += j * (Math.abs(u[j]) * e[i - j] + ue[j] * Math.abs(c[i - j]) + EPS * Math.abs(u[j] * c[i - j])); } c.push(s / i); e.push(r / i); }
    return { v: 0, c: c, e: e };
  }
  function slog(A) { if (!A.c.length) throw 'lost'; if (A.c[0] < 0) throw 'dom'; if (A.v !== 0) throw 'log'; return sint(smul(sder(A), sinv(A)), Math.log(A.c[0])); }
  function spow(A, r) {
    if (r === 0) return con(1);
    if (!A.c.length) { if (r > 0 && Number.isInteger(r)) return { v: Math.round(A.v * r), c: [], e: [] }; throw 'lost'; }
    if (Number.isInteger(r) && Math.abs(r) < 33) { var o = con(1, A.c.length), b = r < 0 ? sinv(A) : A; for (var k = 0; k < Math.abs(r); k++) o = smul(o, b); return o; }
    if (A.c[0] < 0) throw 'dom';
    var v = A.v * r; if (Math.abs(v - Math.round(v)) > 1e-9) throw 'root';
    var u = { v: 0, c: A.c, e: A.e }, L = slog(u), s = sexp(snum(L, r)); s.v = Math.round(v); return s;
  }
  function strig(A) { if (A.c.length && A.v < 0) throw 'osc'; var n = Math.max(1, A.v + A.c.length), a = c0(A), s = [Math.sin(a)], c = [Math.cos(a)], es = [EPS + (A.v === 0 ? A.e[0] || 0 : 0)], ec = [es[0]], u = [], ue = [];
    if (a === 0 && !(A.v === 0 && A.e[0])) { es[0] = 0; ec[0] = 0; }
    for (var i = 0; i < n; i++) { u[i] = i < A.v ? 0 : A.c[i - A.v]; ue[i] = i < A.v ? 0 : A.e[i - A.v]; }
    for (i = 1; i < n; i++) { var p = 0, q = 0, ep = 0, eq = 0; for (var j = 1; j <= i; j++) { p += j * u[j] * c[i - j]; q += j * u[j] * s[i - j]; ep += j * (Math.abs(u[j]) * ec[i - j] + ue[j] * Math.abs(c[i - j]) + EPS * Math.abs(u[j] * c[i - j])); eq += j * (Math.abs(u[j]) * es[i - j] + ue[j] * Math.abs(s[i - j]) + EPS * Math.abs(u[j] * s[i - j])); } s.push(p / i); c.push(-q / i); es.push(ep / i); ec.push(eq / i); }
    return [lead({ v: 0, c: s, e: es }), lead({ v: 0, c: c, e: ec })];
  }
  /** Chuỗi của cây n với biến là chuỗi x. */
  function ser(n, x) {
    var A, C, t, z;
    switch (n.t) {
      case 'q': case 'c': return con(X.num(n));
      case 'v': return x;
      case '-': return snum(ser(n.a, x), -1);
      case '+': return n.a.map(function (m) { return ser(m, x); }).reduce(sadd);
      case '*': return n.a.map(function (m) { return ser(m, x); }).reduce(smul);
      case '/': return smul(ser(n.a, x), sinv(ser(n.b, x)));
      case '^': A = ser(n.a, x); if (!X.has(n.b)) return spow(A, X.num(n.b)); return sexp(smul(ser(n.b, x), slog(A)));
      case 'case': for (var i = 0; i < n.p.length; i++) if (near(n.p[i].c, x)) return ser(n.p[i].e, x); throw 'dom';
    }
    A = ser(n.u, x);
    function integ(k, dA) { return sint(smul(sder(A), k), dA); }
    var one = con(1, Math.max(1, A.c.length + Math.max(0, A.v)));
    switch (n.f) {
      case 'exp': return sexp(A);
      case 'ln': return snum(slog(A), n.b ? 1 / Math.log(X.num(n.b)) : 1);
      case 'log': return snum(slog(A), 1 / Math.log(n.b ? X.num(n.b) : 10));
      case 'sqrt': return spow(A, .5);
      case 'cbrt': case 'root':
        if (!A.c.length) throw 'lost'; if (A.c[0] < 0 && n.f === 'root' && n.n % 2 === 0) throw 'dom';
        t = spow(A.c[0] < 0 ? snum(A, -1) : A, 1 / (n.n || 3)); return A.c[0] < 0 ? snum(t, -1) : t;
      case 'abs': return A.c.length && A.c[0] < 0 ? snum(A, -1) : A;
      case 'sign': return con(A.c.length ? Math.sign(A.c[0]) : 0);
      case 'floor': case 'ceil':
        if (A.v < 0) throw 'osc'; t = c0(A); z = Math.round(t);
        if (Math.abs(t - z) > 1e-9) return con(Math[n.f](t));
        C = sadd(A, con(-z, A.v + A.c.length)); t = C.c.length ? Math.sign(C.c[0]) : 0; return con(n.f === 'floor' ? (t < 0 ? z - 1 : z) : t > 0 ? z + 1 : z);
      case 'sin': return strig(A)[0]; case 'cos': return strig(A)[1];
      case 'tan': t = strig(A); return smul(t[0], sinv(t[1])); case 'cot': t = strig(A); return smul(t[1], sinv(t[0]));
      case 'sec': return sinv(strig(A)[1]); case 'csc': return sinv(strig(A)[0]);
      case 'sinh': case 'cosh': case 'tanh':
        t = sexp(A); z = sinv(t); if (n.f === 'cosh') return snum(sadd(t, z), .5); C = sadd(t, snum(z, -1)); return n.f === 'sinh' ? snum(C, .5) : smul(C, sinv(sadd(t, z)));
      case 'arctan':
        if (A.v < 0) { C = sinv(A); return sadd(con(Math.sign(A.c[0]) * Math.PI / 2), snum(sint(smul(sder(C), sinv(sadd(one, smul(C, C)))), 0), -1)); }
        return integ(sinv(sadd(one, smul(A, A))), Math.atan(c0(A)));
      case 'arcsin': case 'arccos':
        if (A.v < 0 || Math.abs(c0(A)) > 1 + 1e-12) throw 'dom'; t = Math.max(-1, Math.min(1, c0(A)));
        C = integ(spow(sadd(one, snum(smul(A, A), -1)), -.5), Math.asin(t)); return n.f === 'arcsin' ? C : sadd(con(Math.PI / 2), snum(C, -1));
      case 'arsinh': return integ(spow(sadd(one, smul(A, A)), -.5), Math.asinh(c0(A)));
      case 'arcosh': return slog(sadd(A, spow(sadd(smul(A, A), con(-1)), .5)));
      case 'artanh': return snum(slog(smul(sadd(one, A), sinv(sadd(one, snum(A, -1))))), .5);
    }
    throw 'lost';
  }
  function near(c, x) {   // điều kiện của mảnh đúng ở ngay cạnh điểm đang xét, phía đang xét
    if (!c) return true;
    function cmp(b) { var s = sadd(x, con(-X.num(b), 3)); return s.c.length ? Math.sign(s.c[0]) : 0; }
    if (c.eq) return cmp(c.eq) === 0; if (c.ne) return cmp(c.ne) !== 0;
    return (!c.lo || cmp(c.lo) > 0) && (!c.hi || cmp(c.hi) < 0);
  }
  /** Chuỗi quanh a phía side; thử x = a ± t^m cho tới khi mọi căn ra số mũ nguyên. → {S, m} */
  function around(n, a, side, len) {
    var old = N; if (len) N = len;
    try {
      for (var ms = [1, 2, 3, 6, 4, 12], i = 0; i < ms.length; i++) {
        var m = ms[i], n0 = Math.max(N, m + 4), x;
        if (isFinite(a)) { x = con(a, n0); if (m < n0) x.c[m] = side; x = lead(x); if (a === 0) x = { v: m, c: con(side).c, e: con(0).e }; } else x = { v: -m, c: con(a > 0 ? 1 : -1).c, e: con(0).e };
        try { return { S: ser(n, x), m: m }; } catch (e) { if (e !== 'root') return { err: typeof e === 'string' ? e : 'lost' }; }
      }
      return { err: 'lost' };
    } finally { N = old; }
  }
  function numRes(v) { if (Math.abs(v) < 1e-13) v = 0; return { k: 'num', v: v, node: named(v) }; }
  function limit(n, a, side) {
    var r = around(n, a, side);
    if (!r.err) {
      if (!r.S.c.length) return { k: 'num', v: 0, node: X.ZERO, order: r.S.v / r.m };
      if (r.S.v < 0) return { k: 'inf', s: Math.sign(r.S.c[0]), order: r.S.v / r.m };
      var o = numRes(c0(r.S)); o.order = r.S.v / r.m; return o;
    }
    if (r.err === 'dom') return { k: 'dom' };
    var g = r.err === 'log' && joinLn(n), w = g && around(g, a, side);
    if (w && !w.err && isFinite(X.fn(n)(isFinite(a) ? a + side * 1e-3 : (a > 0 ? 1e3 : -1e3)))) return limit(g, a, side);
    if (poles(n, a, side)) return { k: 'osc' };
    if (n.t === '^' && n.b.t === 'q' && n.b.p < 0 && limit(n.a, a, side).k === 'inf') return numRes(0);
    return bigProduct(n, a, side) || seqLimit(n, a, side);
  }
  /** Gom các ln trong một tổng: ln(x + 1) − ln x → ln((x + 1)/x). Không có gì để gom → null. */
  function joinLn(n) {
    var done = false;
    function go(m) {
      if (m.t === '*') return X.mul(m.a.map(go));
      if (m.t !== '+') return m;
      var ln = [], rest = m.a.filter(function (z) { var p = X.part(z); if (p[1].t === 'f' && p[1].f === 'ln' && !p[1].b) { ln.push(X.pow(p[1].u, p[0])); return false; } return true; });
      if (ln.length < 2) return m;
      done = true; return X.add(rest.concat(X.call('ln', X.mul(ln))));
    }
    n = go(X.norm(n)); return done ? n : null;
  }
  function trigIn(n) { return n.t === 'f' && /^(sin|cos|tan|cot|sec|csc)$/.test(n.f) || [].concat(n.a || [], n.b && n.b.t ? n.b : [], n.u || [], n.t === 'case' ? n.p.map(function (p) { return p.e; }) : []).some(trigIn); }
  /** Mẫu có sin, cos đổi dấu mãi khi tới gần a: hàm vọt ra vô cực vô số lần, 1/(x sin x). */
  function poles(n, a, side) {
    var bad = false;
    (function walk(m) {
      if (m.t === '^' && m.b.t === 'q' && m.b.p < 0 && trigIn(m.a) || m.t === '/' && trigIn(m.b)) {
        var f = X.fn(m.t === '/' ? m.b : m.a);
        if ([1e2, 1e3, 1e4].every(function (s) { var was = 0; for (var i = 0; i <= 400; i++) { var t = s + i / 20, v = f(isFinite(a) ? a + side / t : (a > 0 ? t : -t)), w = Math.sign(v); if (w && was && w !== was) return true; if (w) was = w; } return false; })) bad = true;
      }
      [].concat(m.a || [], m.b && m.b.t ? m.b : []).forEach(walk);
    })(n);
    return bad;
  }
  /** Tích có luỹ thừa và e^u quá lớn cho số thực máy tính: cộng ln|thừa số| thay vì nhân, x¹⁰⁰e^(−x). */
  function bigProduct(n, a, side) {
    n = X.norm(n);
    if (n.t !== '*' || trigIn(n) || !n.a.some(function (m) { return m.t === '^' && X.has(m.b) || m.t === 'f' && m.f === 'exp'; })) return null;
    var fs = n.a.map(function (m) { if (m.t === 'f' && m.f === 'exp') return [X.fn(m.u), 1, function () { return 1; }]; if (m.t !== '^') return [null, 1, X.fn(m)]; var b = X.fn(m.a), e = X.fn(m.b); return [function (x) { return e(x) * Math.log(Math.abs(b(x))); }, 1, function (x) { var v = b(x); return v < 0 && Math.abs(e(x) % 2) === 1 ? -1 : 1; }]; });
    var L = [], s;
    for (var k = 12; k < 21; k++) { var t = Math.exp(.6 * Math.pow(2, k / 4)), x = isFinite(a) ? a + side / t : (a > 0 ? t : -t), v = 0; s = 1; fs.forEach(function (f) { var w = f[2](x); s *= Math.sign(w); v += f[0] ? f[0](x) : Math.log(Math.abs(w)); }); if (!isFinite(v)) return null; L.push(v); }
    var z = L[L.length - 1], down = L.slice(-4).every(function (v, i, T) { return !i || v < T[i - 1]; }), up = L.slice(-4).every(function (v, i, T) { return !i || v > T[i - 1]; });
    return down && z < -700 ? numRes(0) : up && z > 700 ? { k: 'inf', s: s } : null;
  }
  /** Theo dãy điểm tiến tới a nhanh dần (t = e^(−0.6·2^k)); số có sai số làm tròn lớn thì bỏ. */
  function seqLimit(n, a, side) {
    function at(t) { var x = isFinite(a) ? a + side * t : (a > 0 ? 1 : -1) / t; if (x === a) return null; return X.evalErr(n, { x: [x, a && isFinite(a) ? EPS * Math.abs(x) : 0] }); }
    var L = [], q, k, bad = 0;
    for (k = 0; k < 41; k++) {
      q = at(Math.exp(-.6 * Math.pow(2, k / 4)));
      if (!q) break;
      if (isNaN(q[0])) { if (k > 4) bad++; continue; }
      if (q[0] === Infinity || q[0] === -Infinity) { L.push(q[0]); continue; }
      if (q[1] > 1e-7 * Math.max(1, Math.abs(q[0]))) continue;
      L.push(q[0]);
    }
    if (L.length < 6) return { k: bad > 20 ? 'dom' : '?' };
    var over = L.filter(function (v) { return Math.abs(v) === Infinity; })[0];             // e^x tràn số: tin dãy số hữu hạn trước nó
    L = L.filter(isFinite);
    if (L.length < 6) return over ? { k: 'inf', s: Math.sign(over) } : { k: '?' };
    var z = L[L.length - 1], T = L.slice(-6);
    var D = T.slice(1).map(function (v, i) { return v - T[i]; }), big = Math.max.apply(null, D.map(Math.abs));
    if (big < 1e-9 * Math.max(1, Math.abs(z))) return numRes(z);
    if (Math.max(Math.abs(D[3]), Math.abs(D[4])) < 1e-11 * Math.max(1, Math.abs(z)) && D.every(function (d, i) { return !i || Math.abs(d) <= Math.abs(D[i - 1]) + 1e-13; })) return numRes(z);   // tắt rất nhanh
    var mono = D.every(function (d) { return d > 0; }) || D.every(function (d) { return d < 0; });
    if (!mono) return D.every(function (d, i) { return !i || Math.abs(d) < .8 * Math.abs(D[i - 1]); }) ? numRes(z) : Math.abs(z) < 1e-6 && big < 1e-6 ? numRes(0) : { k: trigIn(n) ? 'osc' : '?' };      // không có sin, cos thì hàm sơ cấp không dao động mãi: chỉ là chưa tính được
    var ratio = D[4] / D[3], r2 = D[3] / D[2];
    if (ratio > .97 || Math.abs(z) > 1e8) return { k: 'inf', s: Math.sign(D[4]) };
    var est = z + D[4] * ratio / (1 - ratio), prev = T[4] + D[3] * r2 / (1 - r2);
    if (Math.abs(est - prev) < 1e-6 * Math.max(1, Math.abs(est))) { var g = named(+est.toPrecision(7)); return Math.abs(est) < 1e-7 ? numRes(0) : { k: 'num', v: g && Math.abs(X.num(g) - est) < 1e-6 ? X.num(g) : est, node: g }; }
    return { k: '?' };
  }
  /** Rút gọn từ trong ra ngoài, nhân ra ở từng tầng: để √2² − 2 thành đúng 0. */
  function deep(n) {
    var r = deep1(n);
    if (!isFinite(X.num(r))) throw 'undefined';      // 0 · sin(1/0) không phải 0
    return r;
  }
  function deep1(n) {
    switch (n.t) {
      case '-': return X.mul([X.NEG, deep(n.a)]);
      case '+': return X.expand(X.add(n.a.map(deep)));
      case '*': return X.expand(X.mul(n.a.map(deep)));
      case '/': return X.mul([deep(n.a), deep({ t: '^', a: n.b, b: X.NEG })]);
      case '^': return X.expand(X.pow(deep(n.a), deep(n.b)));
      case 'f': return X.call(n.f, deep(n.u), { n: n.n, b: n.b && X.norm(n.b) });
    }
    return n;
  }
  var NODE = new Map();                                                                   // dạng đúng của các điểm mà breaks() đã tìm ra
  /** f(a). a vô tỉ thì số thực máy tính chỉ gần bằng a: ln|x² − 2| tại √2 ra −35 thay vì không xác định. Số không tin được thì tính lại bằng dạng đúng của a,
      không có dạng đúng thì xét giới hạn: vô cực là không xác định, hữu hạn là liên tục. */
  function valueAt(n, a, node, L, R) {
    if (!isFinite(a)) return null;
    var q = X.evalErr(n, { x: [a, Number.isInteger(a * 1024) ? 0 : EPS * Math.abs(a)] });
    if (isFinite(q[0]) && q[1] <= 1e-9 * Math.max(1, Math.abs(q[0]))) return q[0];
    node = node || NODE.get(a) || named(a);
    if (node && Math.abs(X.num(node) - a) <= 1e-12 * Math.max(1, Math.abs(a))) { try { var v = X.num(deep(X.subst(n, 'x', node))); return Math.abs(v) < 1e14 ? v : null; } catch (e) { return null; } }
    var lim = [L, R].filter(function (l) { return l.k === 'num'; });
    return L.k === 'inf' || R.k === 'inf' || !lim.length || !isFinite(q[0]) && !(Math.abs(lim[0].v) < 1e14) ? null : lim[0].v;
  }
  function kind(n, a, node) {
    var L = limit(n, a, -1), R = limit(n, a, 1), o = { L: L, R: R, fa: valueAt(n, a, node, L, R) };
    function eq(p, q) { return Math.abs(p - q) <= 1e-9 * Math.max(1, Math.abs(p), Math.abs(q)); }
    if (L.k === 'dom' && R.k === 'dom') o.type = 'none';
    else if (L.k === 'dom' || R.k === 'dom') { var S = L.k === 'dom' ? R : L; o.type = S.k === 'inf' ? 'infinite' : S.k === 'osc' ? 'oscillating' : 'end'; o.lim = S.k === 'num' ? S : null; o.cont = S.k === 'num' && o.fa != null && eq(o.fa, S.v); }
    else if (L.k === 'inf' || R.k === 'inf') { o.type = 'infinite'; if (L.k === R.k && L.s === R.s) o.lim = L; }
    else if (L.k === 'osc' || R.k === 'osc') o.type = 'oscillating';
    else if (L.k !== 'num' || R.k !== 'num') o.type = 'unknown';
    else if (!eq(L.v, R.v)) o.type = 'jump';
    else { o.lim = R; o.cont = o.fa != null && eq(o.fa, R.v); o.type = o.cont ? 'continuous' : 'removable'; }
    return o;
  }

  /* ---- Nghiệm và các điểm đáng ngờ ---- */
  function grid(lo, hi) {   // hữu hạn: chia đều; vô hạn: dày quanh 0, thưa dần
    var o = [], i, M = 3001, k = 12.5;
    if (isFinite(lo) && isFinite(hi)) { for (i = 0; i <= M; i++) o.push(lo + (hi - lo) * i / M); return o; }
    for (i = 0; i <= 2 * M; i++) { var x = Math.sinh(k * (i / M - 1 + .5 / M)) * 1.0007; if (x >= lo && x <= hi) o.push(x); }
    if (isFinite(lo)) o.unshift(lo, lo + 1e-6); if (isFinite(hi)) o.push(hi - 1e-6, hi);
    return o.sort(function (a, b) { return a - b; });
  }
  function dedupe(l, tol) { l.sort(function (a, b) { return a.x - b.x; }); return l.filter(function (r, i) { var p = l[i - 1]; if (i && Math.abs(r.x - p.x) <= (tol || 1e-9) * Math.max(1, Math.abs(r.x))) { r.node = r.node || p.node; p.node = p.node || r.node; r.x = p.x; return false; } return true; }); }
  function zeros(n, lo, hi) {
    if (n.t === 'case') {
      var out = [];
      n.p.forEach(function (p) { zeros(p.e, lo, hi).forEach(function (r) { if (X.inside(p.c, r.x) && !n.p.slice(0, n.p.indexOf(p)).some(function (q) { return X.inside(q.c, r.x); })) out.push(r); }); });
      return dedupe(out);
    }
    if (n.t === '*' || n.t === '/') { var parts = n.t === '/' ? [n.a] : n.a; if (parts.length > 1 || n.t === '/') { var f0 = X.fn(n); return dedupe([].concat.apply([], parts.map(function (m) { return zeros(m, lo, hi); }))).filter(function (r) { return isFinite(f0(r.x)) || isFinite(f0(r.x + 1e-9)) || isFinite(f0(r.x - 1e-9)); }); } }
    if (n.t === '-') return zeros(n.a, lo, hi);
    if (n.t === '^' && n.b.t === 'q') return n.b.p > 0 ? zeros(n.a, lo, hi) : [];
    if (n.t === 'f' && /^(abs|sqrt|cbrt|root|sinh|tanh|arctan|arcsin|arsinh)$/.test(n.f)) return zeros(n.u, lo, hi);
    if (n.t === '^' && n.a.c === 'e' || n.t === 'q' || n.t === 'c' || n.t === 'f' && /^(exp|cosh)$/.test(n.f)) return [];
    var tol = 1e-12, r = rat(n);
    if (r) return r[0].length ? polyRoots(reduce(r)[0]).filter(function (q) { return q.x >= lo - tol && q.x <= hi + tol; }) : [];
    var lin = n.t === 'f' && /^(sin|cos|tan|cot)$/.test(n.f) && rat(n.u);   // sin(kx + c) = 0 → bội của π, viết được dạng đúng
    if (lin && lin[0].length === 2 && lin[1].length === 1) {
      var k = X.qdiv(lin[0][1], lin[1][0]), c = X.qdiv(lin[0][0], lin[1][0]), h = /cos|cot/.test(n.f) ? Q(1, 2) : X.ZERO, kv = X.qv(k), cv = X.qv(c), o = [], a = (kv * lo + cv) / Math.PI, b = (kv * hi + cv) / Math.PI, i0 = Math.min(a, b) - X.qv(h) - 1e-9, i1 = Math.max(a, b) - X.qv(h) + 1e-9;
      if (i1 - i0 > 400) return zerosNum(n, Math.max(lo, -40), Math.min(hi, 40));
      for (var i = Math.ceil(i0); i <= i1; i++) { var node = X.mul([X.pow(k, X.NEG), X.add([X.mul([X.qadd(Q(i), h), X.PI]), X.mul([X.NEG, c])])]); o.push({ x: X.num(node), node: node }); }
      return dedupe(o);
    }
    return zerosNum(n, lo, hi);
  }
  function zerosNum(n, lo, hi) {
    var f = X.fn(n), d1; try { d1 = X.fn(X.diff(n)); } catch (e) { d1 = null; }
    var g = grid(lo, hi), y = g.map(f), o = [], i;
    var zero = g.map(function (x, k) { if (!isFinite(y[k])) return false; var q = X.evalErr(n, { x: [x, 0] }); return Math.abs(q[0]) <= 4 * q[1]; }), flat = zero.map(function (z, k) { return z && (zero[k - 1] || zero[k + 1]); });   // bằng 0 trên cả đoạn (đạo hàm của đoạn nằm ngang): không phải nghiệm rời
    function push(x) { var a = named(x), v = a && X.num(a); o.push({ x: a && Math.abs(v - x) < 1e-9 * Math.max(1, Math.abs(x)) ? v : x, node: a }); }
    for (i = 0; i < g.length; i++) {
      if (flat[i] || i && flat[i - 1]) continue;
      if (y[i] === 0) { push(g[i]); continue; }
      if (!i || y[i - 1] === 0 || !isFinite(y[i]) || !isFinite(y[i - 1])) continue;
      if ((y[i] > 0) !== (y[i - 1] > 0)) { var r = bis(f, g[i - 1], g[i], y[i - 1]); if (Math.abs(f(r)) <= 1e-3 * Math.max(Math.abs(y[i]), Math.abs(y[i - 1]))) push(r); continue; }
      if (d1 && i + 1 < g.length && Math.abs(y[i]) <= Math.abs(y[i - 1]) && Math.abs(y[i]) <= Math.abs(y[i + 1]) && isFinite(y[i + 1])) {   // chạm trục mà không cắt
        var p = d1(g[i - 1]), q = d1(g[i + 1]); if (!isFinite(p) || !isFinite(q) || (p > 0) === (q > 0)) continue;
        var m = bis(d1, g[i - 1], g[i + 1], p); if (Math.abs(f(m)) < 1e-12 * Math.max(1, Math.abs(m)) * Math.max(1, Math.abs(y[i - 1]), Math.abs(d1(g[i + 1])))) push(m);
      }
    }
    return dedupe(o, 1e-8);
  }
  function breaks(ast, lo, hi) {
    var out = [];
    function z(n) { zeros(X.norm(n), lo, hi).forEach(function (r) { out.push(r); }); }
    function sh(u, k) { return X.add([X.norm(u), Q(k)]); }
    (function walk(n) {
      if (n.t === 'case') { n.p.forEach(function (p) { ['lo', 'hi', 'eq', 'ne'].forEach(function (k) { var c = p.c && p.c[k]; if (c && X.num(c) >= lo && X.num(c) <= hi) out.push({ x: X.num(c), node: c }); }); walk(p.e); }); return; }
      if (!X.has(n)) return;
      if (Array.isArray(n.a)) n.a.forEach(walk); else if (n.a) walk(n.a);
      if (n.b && n.b.t && n.t !== 'f') walk(n.b);
      if (n.u) walk(n.u);
      if (n.t === '/') z(n.b);
      if (n.t === '^') { var e = X.norm(n.b); if (!(X.isInt(e) && e.p > 0)) z(n.a); }
      if (n.t === 'f') {
        if (/^(ln|log|sqrt|cbrt|root|abs|sign)$/.test(n.f)) z(n.u);
        if (/^(tan|sec)$/.test(n.f)) z(X.call('cos', X.norm(n.u))); if (/^(cot|csc)$/.test(n.f)) z(X.call('sin', X.norm(n.u)));
        if (/^(arcsin|arccos|artanh)$/.test(n.f)) { z(sh(n.u, 1)); z(sh(n.u, -1)); } if (n.f === 'arcosh') z(sh(n.u, -1));
        if (/^(floor|ceil)$/.test(n.f)) z(X.call('sin', X.mul([X.PI, X.norm(n.u)])));
      }
    })(ast);
    out = dedupe(out.filter(function (r) { return r.x >= lo && r.x <= hi; }));
    out.forEach(function (r) { if (r.node) NODE.set(r.x, r.node); });
    return out;
  }

  /* ---- Bảng biến thiên ---- */
  /** Đạo hàm viết gọn: phân thức hữu tỉ thì tử khai triển, mẫu là tích luỹ thừa của mẫu ban đầu. */
  function derivative(n, k) {
    var r = rat(n), i;
    if (r && r[1].length < 2 && n.t === '+') { var P = r[0].map(function (c) { return X.qdiv(c, r[1][0]); }); for (i = 0; i < (k || 1); i++) P = pder(P); return pnode(P); }   // tổng các đơn thức: để dạng khai triển
    if (r && r[1].length > 1) {
      r = reduce(r);
      for (i = 0; i < (k || 1); i++) r = reduce([padd(pmul(pder(r[0]), r[1]), pmul(r[0], pder(r[1])), X.NEG), pmul(r[1], r[1])]);
      if (!r[0].length) return X.ZERO;
      var co = r[1][r[1].length - 1], D = monic(r[1]), fs = [], c = X.qdiv(X.ONE, co), num = r[0].map(function (a) { return X.qmul(a, c); });
      for (i = 1; D.length > 1 && i < 40; i++) { var g = pgcd(D, pder(D)), s = pdiv(D, g)[0], t = pgcd(s, g), one = pdiv(s, t)[0]; if (one.length > 1) fs.push([one, i]); D = g; }
      function lcm(P) { return P.reduce(function (l, a) { return l * a.q / X.gcd(l, a.q); }, BigInt(1)); }
      c = X.ONE; fs = fs.map(function (f) { var l = Q(lcm(f[0])); for (var j = 0; j < f[1]; j++) c = X.qmul(c, l); return X.pow(pnode(f[0].map(function (a) { return X.qmul(a, l); })), Q(-f[1])); });   // hệ số nguyên trong mỗi thừa số của mẫu
      num = num.map(function (a) { return X.qmul(a, c); }); c = Q(lcm(num));
      return X.mul([X.qdiv(X.ONE, c), pnode(num.map(function (a) { return X.qmul(a, c); }))].concat(fs));
    }
    for (i = 0; i < (k || 1); i++) n = X.diff(n);
    return n;
  }
  function litQ(v) { var k = Math.pow(2, 40); return Q(Math.round(v * k), k); }   // số thực → hữu tỉ sát nhất với mẫu 2^40
  function mid(a, b, t) {   // điểm trong khoảng, kể cả khi đầu mút vô cực; t trong (0, 1)
    if (isFinite(a) && isFinite(b)) return a + (b - a) * t;
    if (isFinite(a)) return a + t / (1 - t) * Math.max(1, Math.abs(a) * .3);
    if (isFinite(b)) return b - (1 - t) / t * Math.max(1, Math.abs(b) * .3);
    return Math.tan(Math.PI * (t - .5)) * 1.3;
  }
  /** |u| với u là phân thức không đổi dấu trên cả trục số → u hoặc −u: |x² + 1| thành x² + 1, nên đạo hàm gọn và không có nhiễu. */
  function plainAbs(n) {
    if (n.t === 'case') return { t: 'case', p: n.p.map(function (p) { return { e: plainAbs(p.e), c: p.c }; }) };
    if (!X.has(n)) return n;
    var m = Object.assign({}, n); delete m.k;
    if (Array.isArray(n.a)) m.a = n.a.map(plainAbs); else if (n.a) m.a = plainAbs(n.a);
    if (n.b && n.b.t && n.t !== 'f') m.b = plainAbs(n.b);
    if (n.u) m.u = plainAbs(n.u);
    if (n.t === 'f' && n.f === 'abs') {
      var r = rat(X.norm(m.u)), v = r && X.fn(m.u), ok = r && r[1].length && !polyRoots(r[1]).length && polyRoots(r[0]).every(function (z) { return v(z.x - .01) * v(z.x + .01) > 0; });
      if (ok) return [0, 1.37, -2.71].some(function (t) { return v(t) < 0; }) ? { t: '-', a: m.u } : m.u;
    }
    return m;
  }
  function variation(ast, o) {
    o = o || {};
    ast = plainAbs(ast);
    var n = X.norm(ast), lo = o.lo == null ? -Infinity : o.lo, hi = o.hi == null ? Infinity : o.hi, f = X.fn(ast), r = rat(ast), rr = r && reduce(r);
    var d1 = derivative(n), d2 = derivative(n, 2), i;
    var B = breaks(ast, lo, hi), Z1 = zeros(d1, lo, hi), Z2 = o.second === false ? [] : zeros(d2, lo, hi).concat(breaks(d1, lo, hi));
    function inIn(x) { return x > lo && x < hi; }
    var all = dedupe(B.concat(Z1).filter(function (p) { return inIn(p.x); }));
    if (all.length > 40) return { many: true };
    var cut = [{ x: lo, node: o.loNode || (isFinite(lo) ? named(lo) : null), edge: true }].concat(all, [{ x: hi, node: o.hiNode || (isFinite(hi) ? named(hi) : null), edge: true }]);
    function sign(g, a, b) { var s = 0, ts = [.5, .31, .73, .07, .94, .012, .988]; for (var k = 0; k < ts.length; k++) { var x = mid(a, b, ts[k]), q = X.evalErr(g, { x: [x, EPS * Math.abs(x)] }), v = q[0]; if (Math.abs(v) <= 4 * q[1]) continue; if (v > 0) s++; else if (v < 0) s--; } return Math.sign(s); }      // số nhỏ hơn sai số làm tròn thì coi là 0
    function defd(a, b) { return [.5, .3, .77].filter(function (t) { return !isNaN(f(mid(a, b, t))); }).length >= 2; }
    var ints = [];
    for (i = 1; i < cut.length; i++) { var a = cut[i - 1].x, b = cut[i].x, ok = defd(a, b); ints.push({ a: a, b: b, def: ok, s: ok ? sign(d1, a, b) : 0 }); }
    var pts = cut.map(function (p, i) {
      var q = { x: p.x, node: p.node, edge: p.edge, L: null, R: null, f: null, d: null }, K;
      if (isFinite(p.x)) {
        K = kind(ast, p.x, p.node);
        if (i > 0 && ints[i - 1].def) q.L = K.L; if (i < ints.length && ints[i].def) q.R = K.R;
        var closed = !p.edge || (i ? o.hiIn : o.loIn) !== false;
        if (closed && K.fa != null) { q.f = K.fa; }
        q.type = K.type;
        q.cont = q.f != null && (!q.L || q.L.k === 'num' && Math.abs(q.L.v - q.f) < 1e-8 * Math.max(1, Math.abs(q.f))) && (!q.R || q.R.k === 'num' && Math.abs(q.R.v - q.f) < 1e-8 * Math.max(1, Math.abs(q.f)));
        if (q.f != null) { if (Math.abs(q.f) < 1e-13) q.f = 0; q.fnode = exactAt(n, rr, p.node, q.f) || (Math.abs(q.f - Math.round(q.f)) < 1e-12 ? Q(Math.round(q.f)) : null); }
        if (q.cont && !p.edge) {   // đạo hàm tại điểm: f′ hai phía cùng tiến tới một số
          var l = q.L && limit(d1, p.x, -1), m = q.R && limit(d1, p.x, 1);
          if (l && m && l.k === 'num' && m.k === 'num' && Math.abs(l.v - m.v) < 1e-7 * Math.max(1, Math.abs(l.v))) q.d = Math.abs(l.v) < 1e-9 ? 0 : l.v;
        }
      } else { q.type = 'end'; if (i) q.L = ints[i - 1].def ? limit(ast, Infinity, -1) : null; else q.R = ints[0].def ? limit(ast, -Infinity, 1) : null; }
      return q;
    });
    /* Bỏ điểm không có gì đặc biệt: hàm liên tục, đạo hàm khác 0 và không đổi dấu */
    for (i = pts.length - 2; i > 0; i--) if (pts[i].cont && pts[i].d && ints[i - 1].s === ints[i].s || !ints[i - 1].def && !ints[i].def && pts[i].f == null) { pts.splice(i, 1); ints.splice(i - 1, 2, { a: ints[i - 1].a, b: ints[i].b, def: ints[i - 1].def, s: ints[i - 1].s }); }
    /* Cực trị: f ở sát hai bên cùng nhỏ hơn (lớn hơn) f tại điểm. Mặc định đòi hàm liên tục tại đó, như định nghĩa của sách giáo khoa; o.anyExt thì không đòi. side: +1 bên ấy lớn hơn, −1 nhỏ hơn */
    function side(p, L, s) {
      if (L.k === 'inf') return L.s; if (L.k !== 'num') return 0;
      return Math.abs(L.v - p.f) < 1e-8 * Math.max(1, Math.abs(p.f)) ? s : L.v > p.f ? 1 : -1;
    }
    pts.forEach(function (p, i) {
      if (p.edge || p.f == null || !p.L || !p.R || !p.cont && !o.anyExt) return;
      var l = side(p, p.L, -ints[i - 1].s), s = side(p, p.R, ints[i].s);
      if (l < 0 && s < 0) p.ext = 'max'; else if (l > 0 && s > 0) p.ext = 'min';
    });
    /* Tính lồi lõm: chỗ f″ đổi dấu mà đồ thị có tiếp tuyến (kể cả thẳng đứng) là điểm uốn */
    var cc = dedupe(Z2.concat(B).filter(function (p) { return inIn(p.x); }).map(function (p) { return { x: p.x, node: p.node }; })), c2 = [lo].concat(cc.map(function (p) { return p.x; }), hi), conc = [], infl = [];
    for (i = 1; i < c2.length; i++) if (defd(c2[i - 1], c2[i])) { var w = sign(d2, c2[i - 1], c2[i]), pv = conc[conc.length - 1]; if (pv && pv.b === c2[i - 1] && pv.s === w && kind(ast, pv.b).fa != null && isFinite(X.fn(d1)(pv.b))) pv.b = c2[i]; else conc.push({ a: c2[i - 1], b: c2[i], s: w }); }
    conc.forEach(function (c, i) { var p = conc[i - 1]; if (p && p.b === c.a && p.s * c.s < 0) { var z = cc.filter(function (q) { return q.x === c.a; })[0], K = kind(ast, c.a, z.node), dl = limit(d1, c.a, -1), dr = limit(d1, c.a, 1); if (K.type === 'continuous' && dl.k === dr.k && (dl.k === 'num' ? Math.abs(dl.v - dr.v) < 1e-7 * Math.max(1, Math.abs(dl.v)) : dl.s === dr.s)) infl.push({ x: c.a, node: z.node, f: K.fa, fnode: exactAt(n, rr, z.node, K.fa) }); } });
    /* Tiệm cận */
    var as = [];
    pts.forEach(function (p) { if (isFinite(p.x) && (p.L && p.L.k === 'inf' || p.R && p.R.k === 'inf')) as.push({ k: 'v', x: p.x, node: p.node }); });
    var far = pts.reduce(function (m, p) { return isFinite(p.x) ? Math.max(m, Math.abs(p.x)) : m; }, 1), far3 = [far + 1.3, 2 * far + 3, 10 * far + 7, 1e3 * far];
    [[-1, 0], [1, pts.length - 1]].forEach(function (e) {
      var p = pts[e[1]], L = e[0] < 0 ? p.R : p.L; if (isFinite(p.x) || !L) return;
      if (L.k === 'num' && far3.every(function (t) { return f(e[0] * t) === L.v; })) return;   // chính là đường thẳng ấy, không phải tiệm cận
      if (L.k === 'num') { as.push({ k: 'h', y: L.v, node: L.node, side: e[0] }); return; }
      if (L.k !== 'inf') return;
      var m = limit({ t: '/', a: ast, b: v1() }, e[0] * Infinity, 1); if (m.k !== 'num' || !m.v) return;
      var b = limit({ t: '+', a: [ast, { t: '-', a: { t: '*', a: [m.node || litQ(m.v), v1()] } }] }, e[0] * Infinity, 1);
      if (b.k === 'num' && !(r && r[1].length < 2) && !far3.every(function (t) { t *= e[0]; return Math.abs(f(t) - m.v * t - b.v) <= 1e-12 * Math.abs(t); })) as.push({ k: 'o', m: m.v, b: b.v, mn: m.node, bn: b.node, side: e[0] });
    });
    if (as.length > 1) as = as.filter(function (q, i) { return !as.some(function (p, j) { if (j >= i || p.k !== q.k || p.k === 'v') return false; var same = p.k === 'h' ? Math.abs(p.y - q.y) < 1e-9 : Math.abs(p.m - q.m) + Math.abs(p.b - q.b) < 1e-9; if (same) p.side = 0; return same; }); });
    /* Lớn nhất, nhỏ nhất trên miền: đạt được hay không */
    function best(sg) {
      var top = null;
      pts.forEach(function (p) {
        [p.L, p.R].forEach(function (q) { if (!q) return; var v = q.k === 'inf' ? q.s * Infinity : q.k === 'num' ? q.v : NaN; if (!isNaN(v) && (!top || sg * v > sg * top.v + (isFinite(v) ? 1e-10 * Math.max(1, Math.abs(v)) : 0))) top = { v: v, at: [], node: q.node }; });
        if (p.f != null && (!top || sg * p.f > sg * top.v + 1e-10 * Math.max(1, Math.abs(p.f)))) top = { v: p.f, at: [], node: p.fnode };
        if (p.f != null && Math.abs(p.f - top.v) <= 1e-9 * Math.max(1, Math.abs(p.f))) { top.at.push(p); top.node = top.node || p.fnode; }
      });
      ints.forEach(function (q) { if (!top || !q.def || q.s) return; var x = mid(q.a, q.b, .5), v = f(x); if (Math.abs(v - top.v) <= 1e-9 * Math.max(1, Math.abs(v))) top.at.push({ x: x, f: v }); });   // đoạn nằm ngang
      return top;
    }
    return { d1: d1, d2: d2, pts: pts, ints: ints, conc: conc, infl: infl, asym: as, best: { max: best(1), min: best(-1) }, none: !ints.some(function (q) { return q.def; }) };
  }

  /* ---- Tích phân, tổng Riemann ---- */
  /** tanh-sinh trên (a, b): chịu được đạo hàm vô hạn, vô cực khả tích ở hai mép. */
  function quad(f, a, b) {
    var c = (a + b) / 2, h = (b - a) / 2, prev = NaN, s = f(c) * Math.PI / 2, step = 1, est;
    if (!isFinite(s)) s = 0;
    function pair(t) {
      var u = Math.PI / 2 * Math.sinh(t), q = 1 / (Math.exp(u) * Math.cosh(u)), w = Math.PI / 2 * Math.cosh(t) / Math.pow(Math.cosh(u), 2), l = a + h * q, r = b - h * q, y = 0, v;
      if (l > a) { v = f(l); if (isFinite(v)) y += v; } if (r < b) { v = f(r); if (isFinite(v)) y += v; }
      return y * w;
    }
    for (var k = 1; k <= 4; k++) s += pair(k);
    for (var lv = 1; lv < 11; lv++) {
      step /= 2; for (k = 1; k * step <= 4.2; k += 2) s += pair(k * step);
      est = s * step * h; if (lv > 3 && Math.abs(est - prev) <= 1e-14 * Math.max(1e-3, Math.abs(est))) break; prev = est;
    }
    return est;
  }
  function integral(ast, a, b) {
    if (a === b) return { v: 0 };
    if (a > b) { var r = integral(ast, b, a); return r.bad ? r : { v: -r.v }; }
    var f = X.fn(ast), cut = [a].concat(breaks(ast, a, b).map(function (p) { return p.x; }), b).filter(function (x, i, l) { return !i || x - l[i - 1] > 1e-12; }), s = 0;
    for (var i = 1; i < cut.length; i++) {
      var p = cut[i - 1], q = cut[i];
      if ([.5, .23, .81].some(function (t) { return !isFinite(f(p + (q - p) * t)); })) return { bad: 'none' };
      var slow = false, L = limit(ast, p, 1), R = limit(ast, q, -1), bad = [L, R].filter(function (e) { return e.k === 'inf' && (e.order == null ? (function (w) { if (w === 'slow') slow = true; return w === true; })(blows(f, e === L ? p : q, e === L ? q : p)) : e.order <= -1); });
      if (bad.length) return { bad: 'diverges', at: bad[0] === L ? p : q };
      if (slow) return { bad: 'unknown' };
      s += quad(f, p, q);
    }
    return { v: s };
  }
  /** Tích phân suy rộng tại p, không biết bậc vô cực (e^(1/x), 1/(x ln x)): phần thêm vào khi tới gần p gấp trăm lần không giảm đủ nhanh thì phân kỳ. 'slow': hội tụ quá chậm để tính ra số đúng. */
  function blows(f, p, q) {
    var w = q - p; if ([1e-4, 1e-6, 1e-9].some(function (k) { return !isFinite(f(p + w * k)); })) return true;
    var d = [2, 4, 6, 8].map(function (k) { return Math.abs(quad(f, p + w * Math.pow(10, -k - 2), p + w * Math.pow(10, -k))); });
    return d.some(function (v) { return !isFinite(v); }) || (d[3] > .68 * d[2] && d[3] > 1e-12 || d[3] > 1e-3 * d[0] && d[3] > .3 * d[2] && 'slow');
  }
  /** Tổng Riemann n khoảng đều. simpson: n lẻ thì dùng n + 1. → {sum, h, n, bad: x không xác định} */
  function riemann(f, a, b, n, how) {
    if (how === 'simpson' && n % 2) n++;
    var h = (b - a) / n, s = 0, bad = null;
    function y(x) { var v = f(x); if (!isFinite(v)) { bad = bad == null ? x : bad; return 0; } return v; }
    function X_(i) { return i === n ? b : a + h * i; }
    for (var i = 0; i < n; i++) {
      if (how === 'left') s += y(X_(i)); else if (how === 'right') s += y(X_(i + 1)); else if (how === 'mid') s += y(a + h * (i + .5));
      else if (how === 'trap') s += (y(X_(i)) + y(X_(i + 1))) / 2; else if (i % 2 === 0) s += (y(X_(i)) + 4 * y(X_(i + 1)) + y(X_(i + 2))) / 3;
    }
    return { sum: s * h, h: h, n: n, bad: bad };
  }

  /** Khối tròn xoay của miền giữa f và g trên [a, b]. axis 'x': quanh y = c, cắt thành đĩa / vòng; axis 'y': quanh x = c, cắt thành vỏ.
      → {v (đúng), R(x), r(x) (bán kính ngoài, trong) hoặc R = khoảng cách tới trục, h = chiều cao vỏ, sum(n)} | {bad} */
  function volume(fa, ga, a, b, axis, c) {
    var f = X.fn(fa), g = X.fn(ga), cq = { t: '-', a: litQ(c) }, cut = [a, b], o = { f: f, g: g };
    if (axis === 'y' && c > a && c < b) return { bad: 'inside' };
    breaks(fa, a, b).concat(breaks(ga, a, b), zeros(X.norm({ t: '+', a: [fa, { t: '-', a: ga }] }), a, b)).forEach(function (p) { cut.push(p.x); });
    if (axis === 'x') [fa, ga].forEach(function (n) { zeros(X.norm({ t: '+', a: [n, cq] }), a, b).forEach(function (p) { cut.push(p.x); }); });
    if (axis === 'x') zeros(X.norm({ t: '+', a: [fa, ga, cq, cq] }), a, b).forEach(function (p) { cut.push(p.x); });
    o.R = axis === 'x' ? function (x) { return Math.max(Math.abs(f(x) - c), Math.abs(g(x) - c)); } : function (x) { return Math.abs(x - c); };
    o.r = function (x) { var p = f(x) - c, q = g(x) - c; return p * q < 0 ? 0 : Math.min(Math.abs(p), Math.abs(q)); };       // miền nằm vắt qua trục: không có lỗ
    o.h = function (x) { return Math.abs(f(x) - g(x)); };
    var A = o.A = axis === 'x' ? function (x) { return Math.PI * (Math.pow(o.R(x), 2) - Math.pow(o.r(x), 2)); } : function (x) { return 2 * Math.PI * o.R(x) * o.h(x); };
    cut.sort(function (p, q) { return p - q; }); o.v = 0;
    var up = cut.filter(function (x) { return [fa, ga].some(function (n) { return x > a && limit(n, x, -1).k === 'inf' || x < b && limit(n, x, 1).k === 'inf'; }); });
    if (up.length) return { bad: 'inf', at: up[0] };
    for (var i = 1; i < cut.length; i++) { if (cut[i] - cut[i - 1] < 1e-12) continue; if (!isFinite(A((cut[i] + cut[i - 1]) / 2))) return { bad: 'none' }; o.v += quad(A, cut[i - 1], cut[i]); }
    o.sum = function (n) { var h = (b - a) / n, s = 0; for (var i = 0; i < n; i++) s += A(a + h * (i + .5)); return s * h; };
    return o;
  }

  /* ---- Taylor ---- */
  function taylor(ast, a, K) {
    var R = around(ast, a, 1, K + 3), L = around(ast, a, -1, K + 3), i;
    if (R.err || L.err || R.m > 1 || L.m > 1 || R.S.v < 0 || L.S.v < 0) return null;
    function co(S, i) { return i < S.v ? [0, 0] : [S.c[i - S.v] || 0, S.e[i - S.v] || 0]; }
    var c = [], e = [];
    for (i = 0; i <= K; i++) { var p = co(R.S, i), q = co(L.S, i), s = i % 2 ? -1 : 1; if (Math.abs(p[0] - s * q[0]) > 100 * (p[1] + q[1]) + 1e-12 * Math.abs(p[0])) return null; c.push(Math.abs(p[0]) <= 8 * p[1] ? 0 : p[0]); e.push(p[1]); }
    return { c: c, e: e };
  }
  /** Nghiệm phức của đa thức hệ số phức [[re, im]…] (Durand–Kerner). */
  function croots(P) {
    var n = P.length - 1, i, j, it, z = [], l = P[n], m = l[0] * l[0] + l[1] * l[1];
    function mu(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
    function dv(a, b) { var q = b[0] * b[0] + b[1] * b[1]; return [(a[0] * b[0] + a[1] * b[1]) / q, (a[1] * b[0] - a[0] * b[1]) / q]; }
    var c = P.map(function (p) { return m ? dv(p, l) : p; }), R = 1 + Math.max.apply(null, c.slice(0, n).map(function (p) { return Math.hypot(p[0], p[1]); }));
    for (i = 0; i < n; i++) z.push([Math.min(R, 3) * .6 * Math.cos(2 * Math.PI * i / n + .4), Math.min(R, 3) * .6 * Math.sin(2 * Math.PI * i / n + .4)]);
    for (it = 0; it < 500; it++) { var mv = 0; for (i = 0; i < n; i++) { var v = c.reduceRight(function (s, a) { s = mu(s, z[i]); return [s[0] + a[0], s[1] + a[1]]; }, [0, 0]), d = [1, 0]; for (j = 0; j < n; j++) if (j !== i) d = mu(d, [z[i][0] - z[j][0], z[i][1] - z[j][1]]); if (!d[0] && !d[1]) { z[i][0] += 1e-3; mv = 1; continue; } v = dv(v, d); z[i] = [z[i][0] - v[0], z[i][1] - v[1]]; mv = Math.max(mv, Math.hypot(v[0], v[1])); } if (mv < 1e-15) break; }
    return z;
  }
  /** Bán kính hội tụ: khoảng cách tới điểm kỳ dị gần nhất trên mặt phẳng phức. exact: false khi chỉ ước lượng được từ hệ số. */
  function radius(ast, a) {
    var pts = [], sure = true;
    function solve(u, ws) {   // u(z) = w với u phân thức
      var r = rat(X.norm(u)); if (!r) { if (X.has(u)) sure = false; return; }
      r = reduce(r);
      ws.forEach(function (w) { var k = Math.max(r[0].length, r[1].length), P = [], i; for (i = 0; i < k; i++) { var p = r[0][i] ? X.qv(r[0][i]) : 0, q = r[1][i] ? X.qv(r[1][i]) : 0; P.push([p - w[0] * q, -w[1] * q]); } while (P.length && Math.hypot(P[P.length - 1][0], P[P.length - 1][1]) < 1e-14) P.pop(); if (P.length > 1) croots(P).forEach(function (z) { pts.push(z); }); });
    }
    function per(off, im) { var o = []; for (var k = -8; k <= 8; k++) { var w = (k + off) * Math.PI; o.push(im ? [0, w] : [w, 0]); } return o; }
    (function walk(n) {
      if (!X.has(n)) return;
      if (n.t === 'case') { for (var i = 0; i < n.p.length; i++) if (X.inside(n.p[i].c, a)) { walk(n.p[i].e); break; } return; }
      if (Array.isArray(n.a)) n.a.forEach(walk); else if (n.a) walk(n.a);
      if (n.b && n.b.t && n.t !== 'f') walk(n.b); if (n.u) walk(n.u);
      function denom(b) { if (b.t === 'f' && /^(sin|cos|sinh|cosh)$/.test(b.f)) solve(b.u, per(b.f === 'cos' || b.f === 'cosh' ? .5 : 0, /h/.test(b.f))); else if (b.t === 'f' && b.f === 'exp' || b.t === '^' && b.a.c === 'e') return; else if (expSum(b) || trigSum(b)) return; else if (b.t === '*') b.a.forEach(denom); else if (b.t === '^' && !X.has(b.b)) denom(b.a); else solve(b, [[0, 0]]); }
      function trigSum(b) {   // k·cos u + c = 0 → u = ±arccos(−c/k) + 2πm, kể cả khi |c/k| > 1 (nghiệm phức)
        var s = X.norm(b), q = s.t === '+' && s.a.length === 2 ? s.a : null; if (!q) return false;
        var e = X.has(q[0]) ? q[0] : q[1], c = e === q[0] ? q[1] : q[0], p = X.part(e), g = p[1]; if (X.has(c) || g.t !== 'f' || g.f !== 'sin' && g.f !== 'cos') return false;
        var w = -X.num(c) / X.qv(p[0]), re = Math.abs(w) <= 1 ? Math.acos(w) : w > 0 ? 0 : Math.PI, im = Math.abs(w) <= 1 ? 0 : Math.acosh(Math.abs(w)), o = [];
        for (var k = -8; k <= 8; k++) [1, -1].forEach(function (sg) { o.push([(g.f === 'sin' ? Math.PI / 2 : 0) + sg * re + 2 * k * Math.PI, sg * im]); });
        solve(g.u, o); return true;
      }
      function expSum(b) {   // k·e^u + c = 0 → u = ln(−c/k) + 2πi·m
        var s = X.norm(b), q = s.t === '+' && s.a.length === 2 ? s.a : null; if (!q) return false;
        var e = X.has(q[0]) ? q[0] : q[1], c = e === q[0] ? q[1] : q[0], p = X.part(e); if (X.has(c) || p[1].t !== '^' || X.has(p[1].a) || p[1].a.t !== 'q' && p[1].a.c !== 'e') return false;
        var w = -X.num(c) / X.qv(p[0]), l = Math.log(X.num(p[1].a)), o = []; if (!w || !(l > 0 || l < 0)) return false;
        for (var k = -8; k <= 8; k++) o.push([Math.log(Math.abs(w)) / l, (w < 0 ? 2 * k + 1 : 2 * k) * Math.PI / l]);
        solve(p[1].b, o); return true;
      }
      if (n.t === '/') denom(n.b);
      if (n.t === '^') { var e = X.norm(n.b); if (X.has(n.b)) { if (X.has(n.a)) solve(n.a, [[0, 0]]); } else if (!(X.isInt(e) && e.p > 0)) denom(n.a); }
      if (n.t === 'f') {
        if (/^(ln|log|sqrt|cbrt|root)$/.test(n.f)) denom(n.u);
        if (/^(tan|sec)$/.test(n.f)) solve(n.u, per(.5)); if (/^(cot|csc)$/.test(n.f)) solve(n.u, per(0)); if (n.f === 'tanh') solve(n.u, per(.5, true));
        if (n.f === 'arctan' || n.f === 'arsinh') solve(n.u, [[0, 1], [0, -1]]); if (/^(arcsin|arccos|artanh|arcosh)$/.test(n.f)) solve(n.u, [[1, 0], [-1, 0]]);
      }
    })(ast);
    pts = pts.map(function (z) { return { z: z, d: Math.hypot(z[0] - a, z[1]) }; }).sort(function (p, q) { return p.d - q.d; });
    pts = pts.filter(function (p) { if (Math.abs(p.z[1]) > 1e-7) return true; return !taylor(ast, Math.abs(p.z[0]) < 1e-7 ? 0 : (named(+p.z[0].toPrecision(9)) ? X.num(named(+p.z[0].toPrecision(9))) : p.z[0]), 8); });   // điểm kỳ dị bỏ được trên trục thực
    var T = taylor(ast, a, 44), est = Infinity;
    if (T) { var g = 0, k; for (k = 30; k <= 44; k++) if (T.c[k] && Math.abs(T.c[k]) > 4 * T.e[k]) g = Math.max(g, Math.pow(Math.abs(T.c[k]), 1 / k)); est = g ? 1 / g : Infinity; }
    if (sure) return pts.length ? { R: named(+pts[0].d.toPrecision(11)) ? X.num(named(+pts[0].d.toPrecision(11))) : pts[0].d, node: named(+pts[0].d.toPrecision(11)), exact: est > 1e3 || Math.abs(Math.log(est / pts[0].d)) < .7 } : { R: Infinity, exact: true };
    return { R: pts.length ? Math.min(pts[0].d, est) : est, exact: false };
  }

  /* ---- Phương trình vi phân y′ = f(x, y) ---- */
  function ode(f, x0, y0, x1, o) {
    var P = [[x0, y0]], x = x0, y = y0, s = Math.sign(x1 - x0) || 1, lim = o.bound || 1e6, h = Math.abs(o.h || .1), k = 0, a, b, c, d;
    if (o.method === 'ref') return ref(f, x0, y0, x1, lim, o.tol || 1e-10);
    while (s * (x1 - x) > 1e-12 * Math.max(1, Math.abs(x1)) && k++ < 1e5) {
      var q = s * Math.min(h, Math.abs(x1 - x)); if (Math.abs(x1 - x) - Math.abs(q) < 1e-9 * h) q = x1 - x;
      a = f(x, y);
      if (o.method === 'rk4') { b = f(x + q / 2, y + q / 2 * a); c = f(x + q / 2, y + q / 2 * b); d = f(x + q, y + q * c); y += q * (a + 2 * b + 2 * c + d) / 6; } else y += q * a;
      x = x0 + s * Math.min(k * h, Math.abs(x1 - x0));
      if (!isFinite(y)) break; P.push([x, y]); if (Math.abs(y) > lim) break;
    }
    return P;
  }
  function ref(f, x, y, x1, lim, tol) {   // Dormand–Prince 5(4), bước tự chỉnh
    var P = [[x, y]], s = Math.sign(x1 - x) || 1, span = Math.abs(x1 - x), h = span / 200, max = span / 160, n = 0;
    while (s * (x1 - x) > 1e-12 * Math.max(1, Math.abs(x1)) && n++ < 2e5) {
      var q = s * Math.min(h, Math.abs(x1 - x)), a = f(x, y), b = f(x + q / 5, y + q * a / 5), c = f(x + q * .3, y + q * (3 * a + 9 * b) / 40), d = f(x + q * .8, y + q * (44 * a / 45 - 56 * b / 15 + 32 * c / 9)),
        e = f(x + q * 8 / 9, y + q * (19372 * a / 6561 - 25360 * b / 2187 + 64448 * c / 6561 - 212 * d / 729)), g = f(x + q, y + q * (9017 * a / 3168 - 355 * b / 33 + 46732 * c / 5247 + 49 * d / 176 - 5103 * e / 18656));
      var z = y + q * (35 * a / 384 + 500 * c / 1113 + 125 * d / 192 - 2187 * e / 6784 + 11 * g / 84), k = f(x + q, z), er = Math.abs(q * (71 * a / 57600 - 71 * c / 16695 + 71 * d / 1920 - 17253 * e / 339200 + 22 * g / 525 - k / 40)) / (tol * Math.max(1, Math.abs(y)));
      if (!isFinite(er)) { h = Math.abs(q) / 4; if (h < 1e-11) break; continue; }
      if (er <= 1) { x += q; y = z; P.push([x, y]); if (Math.abs(y) > lim) break; }
      h = Math.min(max, Math.abs(q) * Math.min(4, Math.max(.2, .9 * Math.pow(er || 1e-9, -.2)))); if (h < 1e-12) break;
    }
    return P;
  }

  /* ---- Hai biến ---- */
  function sample(f, b, nx, ny) { var G = []; for (var j = 0; j <= ny; j++) { G[j] = []; for (var i = 0; i <= nx; i++) G[j][i] = f(b.x0 + (b.x1 - b.x0) * i / nx, b.y0 + (b.y1 - b.y0) * j / ny); } return G; }
  function contour(f, b, nx, ny, L, G) {
    G = G || sample(f, b, nx, ny);
    var E = {}, dx = (b.x1 - b.x0) / nx, dy = (b.y1 - b.y0) / ny, P = {}, i, j;
    function at(id, i, j, i2, j2) {   // giao điểm trên một cạnh ô, tính một lần
      if (P[id] === undefined) {
        var a = G[j][i] - L, c = G[j2][i2] - L, t = a / (a - c), x0 = b.x0 + i * dx, y0 = b.y0 + j * dy, x1 = b.x0 + i2 * dx, y1 = b.y0 + j2 * dy, lo = 0, hi = 1;
        for (var k = 0; k < 3; k++) { var v = f(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) - L; if ((v > 0) === (a > 0)) { lo = t; a = v || a; } else { hi = t; c = v; } t = lo + (hi - lo) * a / (a - c); }
        var z = f(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t) - L;
        P[id] = Math.abs(z) > .3 * Math.max(Math.abs(G[j][i] - L), Math.abs(G[j2][i2] - L)) ? null : [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];   // cắt qua chỗ gián đoạn: bỏ
      }
      return P[id];
    }
    function seg(p, q, a, c) { if (!p || !q) return; (E[a] = E[a] || []).push(c); (E[c] = E[c] || []).push(a); }
    for (j = 0; j < ny; j++) for (i = 0; i < nx; i++) {
      var v = [G[j][i], G[j][i + 1], G[j + 1][i + 1], G[j + 1][i]]; if (v.some(function (q) { return !isFinite(q); })) continue;
      var up = v.map(function (q) { return q > L; }), ids = ['h' + i + ',' + j, 'v' + (i + 1) + ',' + j, 'h' + i + ',' + (j + 1), 'v' + i + ',' + j], cs = [];
      if (up[0] !== up[1]) cs.push([ids[0], at(ids[0], i, j, i + 1, j)]); if (up[1] !== up[2]) cs.push([ids[1], at(ids[1], i + 1, j, i + 1, j + 1)]);
      if (up[2] !== up[3]) cs.push([ids[2], at(ids[2], i, j + 1, i + 1, j + 1)]); if (up[3] !== up[0]) cs.push([ids[3], at(ids[3], i, j, i, j + 1)]);
      if (cs.length === 2) seg(cs[0][1], cs[1][1], cs[0][0], cs[1][0]);
      else if (cs.length === 4) { var c = f(b.x0 + (i + .5) * dx, b.y0 + (j + .5) * dy) > L, m = c === up[0] ? [[0, 1], [2, 3]] : [[3, 0], [1, 2]]; m.forEach(function (p) { seg(cs[p[0]][1], cs[p[1]][1], cs[p[0]][0], cs[p[1]][0]); }); }
    }
    var out = [], used = {};
    function go(s) { var l = [], c = s, prev = null; for (;;) { l.push(P[c]); used[c] = 1; var nx = E[c].filter(function (q) { return q !== prev && !used[q]; })[0]; if (!nx) { if (l.length > 2 && E[c].indexOf(s) >= 0 && prev !== s) l.push(P[s]); break; } prev = c; c = nx; } return l; }
    Object.keys(E).forEach(function (k) { if (!used[k] && E[k].length === 1) out.push(go(k)); });
    Object.keys(E).forEach(function (k) { if (!used[k]) out.push(go(k)); });
    return out;
  }
  function newton(F, J, p, box) {
    for (var i = 0; i < 60; i++) { var v = F(p), m = J(p), D = m[0] * m[3] - m[1] * m[2]; if (!isFinite(v[0]) || !isFinite(v[1]) || !D || !isFinite(D)) return null; var dx = (v[0] * m[3] - v[1] * m[1]) / D, dy = (m[0] * v[1] - m[2] * v[0]) / D, q = Math.min(1, .5 * Math.hypot(box.x1 - box.x0, box.y1 - box.y0) / (Math.hypot(dx, dy) || 1)); p = [p[0] - q * dx, p[1] - q * dy]; if (Math.hypot(dx, dy) < 1e-13 * (1 + Math.hypot(p[0], p[1]))) break; }
    return isFinite(p[0]) && isFinite(p[1]) && p[0] >= box.x0 - 1e-9 && p[0] <= box.x1 + 1e-9 && p[1] >= box.y0 - 1e-9 && p[1] <= box.y1 + 1e-9 && Math.hypot.apply(null, F(p)) < 1e-7 * (1 + Math.abs(J(p)[0]) + Math.abs(J(p)[3])) ? p : null;
  }
  function clean(p) { return p.map(function (v) { return Math.abs(v - Math.round(v * 1e6) / 1e6) < 1e-9 ? Math.round(v * 1e6) / 1e6 + 0 : v; }); }
  function solve2(F, J, box, n) {
    var out = []; n = n || 14;
    for (var i = 0; i <= n; i++) for (var j = 0; j <= n; j++) { var p = newton(F, J, [box.x0 + (box.x1 - box.x0) * (i + .013) / (n + .03), box.y0 + (box.y1 - box.y0) * (j + .017) / (n + .03)], box); if (p) { p = clean(p); if (!out.some(function (q) { return Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-5 * (1 + Math.abs(box.x1 - box.x0)); })) out.push(p); } }
    return out;
  }
  var XY = ['x', 'y'];
  function partials(n) { var x = X.diff(n, 'x'), y = X.diff(n, 'y'); return { x: x, y: y, xx: X.diff(x, 'x'), xy: X.diff(x, 'y'), yy: X.diff(y, 'y') }; }
  function fns(p) { var o = {}; Object.keys(p).forEach(function (k) { o[k] = X.fn(p[k], XY); }); return o; }
  function critical(n, box) {
    var D = fns(partials(n)), f = X.fn(n, XY);
    var P = solve2(function (p) { return [D.x(p[0], p[1]), D.y(p[0], p[1])]; }, function (p) { return [D.xx(p[0], p[1]), D.xy(p[0], p[1]), D.xy(p[0], p[1]), D.yy(p[0], p[1])]; }, box);
    if (P.length > 40) return { many: true, list: [] };
    return { list: P.map(function (p) { var a = D.xx(p[0], p[1]), b = D.xy(p[0], p[1]), c = D.yy(p[0], p[1]), d = a * c - b * b, s = Math.max(a * a, b * b, c * c); return { x: p[0], y: p[1], f: f(p[0], p[1]), fxx: a, fxy: b, fyy: c, det: d, type: Math.abs(d) < 1e-9 * (s || 1) ? 'unclear' : d < 0 ? 'saddle' : a > 0 ? 'min' : 'max' }; }).filter(function (p) { return isFinite(p.f); }) };
  }
  /** Cực trị của f trên g = 0: ∇f ∥ ∇g. */
  function lagrange(n, g, box) {
    var A = fns(partials(n)), C = fns(partials(g)), f = X.fn(n, XY), G = X.fn(g, XY);
    var P = solve2(function (p) { return [G(p[0], p[1]), A.x(p[0], p[1]) * C.y(p[0], p[1]) - A.y(p[0], p[1]) * C.x(p[0], p[1])]; }, function (p) { var x = p[0], y = p[1]; return [C.x(x, y), C.y(x, y), A.xx(x, y) * C.y(x, y) + A.x(x, y) * C.xy(x, y) - A.xy(x, y) * C.x(x, y) - A.y(x, y) * C.xx(x, y), A.xy(x, y) * C.y(x, y) + A.x(x, y) * C.yy(x, y) - A.yy(x, y) * C.x(x, y) - A.y(x, y) * C.xy(x, y)]; }, box);
    return P.map(function (p) { var gx = C.x(p[0], p[1]), gy = C.y(p[0], p[1]), q = gx * gx + gy * gy; return { x: p[0], y: p[1], f: f(p[0], p[1]), lam: (A.x(p[0], p[1]) * gx + A.y(p[0], p[1]) * gy) / q, reg: q > 1e-14 }; }).filter(function (p) { return isFinite(p.f) && p.reg; }).sort(function (a, b) { return a.f - b.f; });
  }

  return { compile: compile, limit: limit, kind: kind, breaks: breaks, zeros: zeros, polyRoots: polyRoots, rat: rat, named: named, derivative: derivative, variation: variation, mid: mid, quad: quad, integral: integral, riemann: riemann, volume: volume, taylor: taylor, radius: radius,
    ode: ode, sample: sample, contour: contour, critical: critical, lagrange: lagrange, partials: partials, fns: fns, exactAt: exactAt };
});
