/* fields/calculus/js/expr.js — biểu thức gõ dạng chữ: đọc, tính, đạo hàm ký hiệu, rút gọn, in TeX. Không eval, không Function, không đụng DOM. Kit.calcExpr.*
   parse(s, {vars: ['x']})   → cây; "y = …", "f(x) = …" thì đọc vế phải; sai cú pháp thì ném {bad: 'câu báo', at: vị trí, src: s}
     Nhận: 2x, x(x+1), 2sin x, sin^2(x), sin^-1(x), |x − 1|, sqrt / √, cbrt, root(n; u), ln, log (cơ số 10), log_2(x), log(2; x), exp, e^x, π, dấu phẩy thập phân (0,5x), x², ≤ ≥ ≠.
     Nhiều mảnh: "x^2 if x < 1; 3 - x if 1 <= x < 4; 0 otherwise" (mảnh khớp trước thì dùng).
     Nhân ngầm cùng bậc với * và /: 1/2x là (1/2)·x. x^r với r không nguyên chỉ xác định khi x ≥ 0; căn bậc lẻ của số âm: cbrt, root.
   fn(cây, vars)             → hàm số JS; ngoài miền xác định thì NaN (chia cho 0, ln 0, căn số âm)
   evalErr(cây, {x: [giá trị, sai số]}) → [giá trị, chặn trên của sai số làm tròn]
   norm(cây)                 → dạng chuẩn: tổng gộp hạng tử, tích gộp luỹ thừa, số hữu tỉ chính xác (BigInt)
   diff(cây, 'x')            → đạo hàm, đã rút gọn. |u|′ = u′·u/|u|. tidy, expand, subst(cây, 'x', nút)
   tex(cây, {dec})           → TeX. Q(p, q), num(nút), add, mul, pow, call: dựng nút dạng chuẩn
   Nút: {t: 'q', p, q} số hữu tỉ · {t: 'c', c: 'e' | 'pi'} · {t: 'v', v} · {t: '+' | '*', a: […]} · {t: '/' | '^', a, b} · {t: '-', a} · {t: 'f', f, u, n} · {t: 'case', p: [{e, c}]} */
Kit.define('calc-expr', function () {
  'use strict';
  var B = BigInt, Z = B(0), O = B(1), EPS = 2.3e-16;

  /* ---- Số hữu tỉ ---- */
  function abs(a) { return a < Z ? -a : a; }
  function gcd(a, b) { a = abs(a); b = abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function Q(p, q) {
    p = B(p); q = q == null ? O : B(q);
    if (q < Z) { p = -p; q = -q; }
    var g = gcd(p, q); if (g > O) { p /= g; q /= g; }
    return { t: 'q', p: p, q: q };
  }
  function qv(a) {   // số lớn hơn 2^1000 vẫn chia đúng
    var n = Number(a.p), d = Number(a.q);
    if (isFinite(n) && isFinite(d)) return n / d;
    var k = Math.max(a.p.toString(2).length, a.q.toString(2).length) - 1000;
    return Number(a.p >> B(k)) / Number(a.q >> B(k));
  }
  function qadd(a, b) { return Q(a.p * b.q + b.p * a.q, a.q * b.q); }
  function qmul(a, b) { return Q(a.p * b.p, a.q * b.q); }
  function qdiv(a, b) { return Q(a.p * b.q, a.q * b.p); }
  function qpow(a, n) { return n >= 0 ? { t: 'q', p: a.p ** B(n), q: a.q ** B(n) } : Q(a.q ** B(-n), a.p ** B(-n)); }
  function isQ(n, v) { return n.t === 'q' && (v == null || n.q === O && n.p === B(v)); }
  function isInt(n) { return n.t === 'q' && n.q === O; }
  /** Số thực → số hữu tỉ có mẫu ≤ max, khớp trong tol; không có thì null (liên phân số). */
  function guess(v, max, tol) {
    if (!isFinite(v) || Math.abs(v) > 1e12) return null;
    var s = v < 0 ? -1 : 1, x = Math.abs(v), h0 = 1, h1 = Math.floor(x), k0 = 0, k1 = 1, r = x - h1;
    for (var i = 0; i < 40; i++) {
      if (Math.abs(h1 / k1 - x) <= tol) return Q(s * h1, k1);
      if (r < 1e-15) return null;
      r = 1 / r; var a = Math.floor(r), h = a * h1 + h0, k = a * k1 + k0;
      if (k > max || !isFinite(h)) return null;
      h0 = h1; h1 = h; k0 = k1; k1 = k; r -= a;
    }
    return null;
  }

  /* ---- Hàm: ev giá trị, dn đạo hàm bằng số (cho chặn sai số), tex tên ---- */
  function dom(ok, v) { return ok ? v : NaN; }
  var F = {
    sin: { ev: Math.sin, dn: function () { return 1; }, tex: '\\sin' }, cos: { ev: Math.cos, dn: function () { return 1; }, tex: '\\cos' },
    tan: { ev: Math.tan, dn: function (u) { return 1 + Math.pow(Math.tan(u), 2); }, tex: '\\tan' },
    cot: { ev: function (u) { return 1 / Math.tan(u); }, dn: function (u) { return 1 / Math.pow(Math.sin(u), 2); }, tex: '\\cot' },
    sec: { ev: function (u) { return 1 / Math.cos(u); }, dn: function (u) { return 1 / Math.pow(Math.cos(u), 2); }, tex: '\\sec' },
    csc: { ev: function (u) { return 1 / Math.sin(u); }, dn: function (u) { return 1 / Math.pow(Math.sin(u), 2); }, tex: '\\csc' },
    arcsin: { ev: Math.asin, dn: function (u) { return 1 / Math.sqrt(1 - u * u); }, tex: '\\arcsin' }, arccos: { ev: Math.acos, dn: function (u) { return 1 / Math.sqrt(1 - u * u); }, tex: '\\arccos' },
    arctan: { ev: Math.atan, dn: function (u) { return 1 / (1 + u * u); }, tex: '\\arctan' },
    sinh: { ev: Math.sinh, dn: Math.cosh, tex: '\\sinh' }, cosh: { ev: Math.cosh, dn: Math.cosh, tex: '\\cosh' }, tanh: { ev: Math.tanh, dn: function () { return 1; }, tex: '\\tanh' },
    arsinh: { ev: Math.asinh, dn: function (u) { return 1 / Math.sqrt(1 + u * u); }, tex: '\\operatorname{arsinh}' }, arcosh: { ev: Math.acosh, dn: function (u) { return 1 / Math.sqrt(u * u - 1); }, tex: '\\operatorname{arcosh}' },
    artanh: { ev: function (u) { return dom(Math.abs(u) < 1, Math.atanh(u)); }, dn: function (u) { return 1 / (1 - u * u); }, tex: '\\operatorname{artanh}' },
    ln: { ev: function (u) { return dom(u > 0, Math.log(u)); }, dn: function (u) { return 1 / u; }, tex: '\\ln' },
    log: { ev: function (u) { return dom(u > 0, Math.log10(u)); }, dn: function (u) { return .4343 / u; }, tex: '\\log' },
    exp: { ev: Math.exp, dn: Math.exp, tex: '\\exp' },
    sqrt: { ev: Math.sqrt, dn: function (u) { return .5 / Math.sqrt(u); } },
    cbrt: { ev: Math.cbrt, dn: function (u) { return 1 / (3 * Math.pow(Math.cbrt(u), 2)); } },
    abs: { ev: Math.abs, dn: function () { return 1; } },
    sign: { ev: Math.sign, dn: function () { return 0; }, tex: '\\operatorname{sgn}' },
    floor: { ev: Math.floor, dn: function () { return 0; } }, ceil: { ev: Math.ceil, dn: function () { return 0; } }
  };
  var ALIAS = { tg: 'tan', cotg: 'cot', ctg: 'cot', cotan: 'cot', cosec: 'csc', asin: 'arcsin', acos: 'arccos', atan: 'arctan', arctg: 'arctan', sh: 'sinh', ch: 'cosh', th: 'tanh',
    asinh: 'arsinh', acosh: 'arcosh', atanh: 'artanh', arcsinh: 'arsinh', arccosh: 'arcosh', arctanh: 'artanh', lg: 'log', sgn: 'sign' };
  var INV = { sin: 'arcsin', cos: 'arccos', tan: 'arctan', sinh: 'arsinh', cosh: 'arcosh', tanh: 'artanh' };
  var NAMES = Object.keys(F).concat(Object.keys(ALIAS), ['root']);

  /* ---- Đọc chữ ---- */
  var SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹', OPS = { '−': '-', '–': '-', '×': '*', '·': '*', '⋅': '*', '∗': '*', '÷': '/', '≤': '<=', '≥': '>=', '≠': '!=', '[': '(', ']': ')', '{': '(', '}': ')' };
  function lex(s, vars) {
    var T = [], i = 0, m;
    function put(t, v, at, n) { T.push({ t: t, v: v, at: at, sp: at > 0 && /\s/.test(s[at - 1]) }); i = at + n; }
    while (i < s.length) {
      var c = s[i], r = s.slice(i);
      if (/\s/.test(c)) { i++; continue; }
      if ((m = /^(?:\d+(?:[.,]\d+)?|[.,]\d+)/.exec(r))) { put('num', m[0], i, m[0].length); continue; }
      if (SUP.indexOf(c) >= 0 || c === '⁻') { m = /^⁻?[⁰¹²³⁴⁵⁶⁷⁸⁹]+/.exec(r); if (!m) fail('Sau dấu ⁻ cần một số mũ', i, s); T.push({ t: '^', v: '^', at: i }); put('sup', m[0].replace('⁻', '-').replace(/[⁰-⁹¹²³]/g, function (d) { return SUP.indexOf(d); }), i, m[0].length); continue; }
      if ((m = /^(<=|>=|!=|==)/.exec(r))) { put(m[0] === '==' ? '=' : m[0], m[0], i, 2); continue; }
      if (c === '√') { put('fn', 'sqrt', i, 1); continue; }
      if (c === 'π') { put('const', 'pi', i, 1); continue; }
      if (OPS[c]) { put(OPS[c], c, i, 1); continue; }
      if ('+-*/^()|,;<>=_'.indexOf(c) >= 0) { put(c, c, i, 1); continue; }
      if ((m = /^(if|khi|otherwise|else)(?![A-Za-z])/.exec(r)) && !(i && /[A-Za-z]/.test(s[i - 1]))) { put(m[1] === 'if' || m[1] === 'khi' ? 'if' : 'else', m[1], i, m[1].length); continue; }
      if (/[A-Za-z]/.test(c)) {
        var w = /^[A-Za-z]+/.exec(r)[0], best = null;
        NAMES.concat('pi', 'e', vars).forEach(function (n) { if (w.slice(0, n.length) === n && (!best || n.length > best.length)) best = n; });
        if (!best) fail('Không hiểu “' + w + '”; ' + (vars.length ? 'biến là ' + vars.join(', ') : 'chỗ này chỉ nhận một số'), i, s);
        put(vars.indexOf(best) >= 0 ? 'var' : best === 'pi' || best === 'e' ? 'const' : 'fn', ALIAS[best] || best, i, best.length);
        continue;
      }
      if (c === '!') fail('Chưa hỗ trợ giai thừa', i, s);
      fail('Ký tự “' + c + '” không dùng được ở đây', i, s);
    }
    T.push({ t: 'end', at: s.length });
    return T;
  }
  function fail(msg, at, src) { throw { bad: msg, at: at, src: src }; }
  function lit(v) {
    v = v.replace(',', '.'); var p = v.split('.'), n = Q(B((p[0] || '') + (p[1] || '')), B(10) ** B((p[1] || '').length));
    if (p[1]) n.dec = v.charAt(0) === '.' ? '0' + v : v;
    return n;
  }
  function parse(src, o) {
    if (typeof src === 'number') src = String(src);
    if (typeof src !== 'string' || !src.trim()) fail('Chưa có biểu thức', 0, String(src == null ? '' : src));
    var vars = (o && o.vars) || ['x'];
    src = src.replace(/^\s*([a-zA-Z])\s*(\([a-z, ]*\)|['′])?\s*=(?!=)/, function (m, v, p) { return !p && vars.indexOf(v) >= 0 ? m : m.replace(/./g, ' '); });   // "y = …", "f(x) = …": chỉ đọc vế phải
    var T = lex(src, vars), i = 0, open = [];
    function pk() { return T[i]; }
    function is(t) { return T[i].t === t; }
    function eat(t, msg) { if (!is(t)) fail(msg, T[i].at, src); return T[i++]; }
    function factorNext() {
      var t = T[i].t;
      if (t === 'num' || t === 'sup') fail('Thiếu dấu giữa “' + src.slice(T[i - 1].at, T[i].at).trim() + '” và “' + T[i].v + '”: viết * hoặc ^', T[i].at, src);
      return t === 'var' || t === 'const' || t === 'fn' || t === '(' || t === '|' && open[open.length - 1] !== '|';
    }
    function expr() {
      var a = [term()];
      while (is('+') || is('-')) { var neg = T[i++].t === '-', b = term(); a.push(neg ? { t: '-', a: b } : b); }
      return a.length > 1 ? { t: '+', a: a } : a[0];
    }
    function term() {
      var n = unary();
      for (;;) {
        if (is('*')) { i++; n = times(n, unary()); } else if (is('/')) { i++; n = { t: '/', a: n, b: unary() }; } else if (factorNext()) n = times(n, power()); else return n;
      }
    }
    function times(a, b) { return { t: '*', a: (a.t === '*' ? a.a : [a]).concat([b]) }; }
    function unary() {
      if (is('-')) { i++; return { t: '-', a: unary() }; }
      if (is('+')) { i++; return unary(); }
      return power();
    }
    function power() { return tail(primary()); }
    function tail(b) { if (is('^')) { i++; return { t: '^', a: b, b: expo() }; } return b; }
    function expo() {
      if (is('sup')) { var v = T[i++].v, n = Q(B(v)); return n; }
      if (is('-')) { i++; return { t: '-', a: expo() }; }
      if (is('+')) i++;
      return power();
    }
    function group(o, c) { open.push(o); var e = expr(); if (!is(c)) fail(is('end') ? 'Thiếu dấu ' + (c === '|' ? '|' : ')') + ' đóng cho dấu mở ở vị trí ' + (at0 + 1) : 'Chỗ này cần một phép toán hoặc dấu ' + c, T[i].at, src); open.pop(); i++; return e; }
    var at0 = 0;
    function primary() {
      var k = T[i];
      if (k.t === 'num') { i++; return lit(k.v); }
      if (k.t === 'const') { i++; return { t: 'c', c: k.v }; }
      if (k.t === 'var') { i++; return { t: 'v', v: k.v }; }
      if (k.t === '(' || k.t === '|') { at0 = k.at; i++; var e = group(k.t, k.t === '(' ? ')' : '|'); return k.t === '|' ? { t: 'f', f: 'abs', u: e } : e; }
      if (k.t === 'fn') return callAt();
      fail(k.t === 'end' ? 'Biểu thức dừng giữa chừng' : k.t === ')' ? 'Dấu ) thừa, hoặc thiếu biểu thức trước nó' : 'Chỗ này cần một số, biến hoặc dấu (', k.at, src);
    }
    function callAt() {
      var k = T[i++], f = k.v, p = null, base = null, u;
      if (f === 'log' && is('_')) { i++; base = primary(); }
      else if (f === 'log' && is('num') && !T[i].sp) fail('log' + T[i].v + ' đọc được hai cách: viết log_' + T[i].v + '(x) khi ' + T[i].v + ' là cơ số, log(' + T[i].v + 'x) khi là hệ số', T[i].at, src);
      if (is('^') && f !== 'sqrt') { i++; p = expo(); }
      if (is('(')) {
        at0 = T[i].at; i++; open.push('(');
        var first = T[i]; u = expr();
        if ((f === 'root' || f === 'log') && !base) {
          if (is(';') || is(',')) { i++; base = u; u = expr(); }
          else if (first.t === 'num' && first.v.indexOf(',') > 0 && is(')')) fail('Viết ' + f + '(' + first.v.replace(',', '; ') + '): dấu phẩy giữa hai chữ số là dấu thập phân', first.at, src);
        }
        if (!is(')')) fail(is('end') ? 'Thiếu dấu ) đóng cho dấu mở ở vị trí ' + (at0 + 1) : is(',') || is(';') ? k.v + ' chỉ nhận một biểu thức' : 'Chỗ này cần một phép toán hoặc dấu )', T[i].at, src);
        open.pop(); i++;
      } else if (f === 'sqrt' || f === 'cbrt') u = power();
      else {
        if (is('end')) fail('Thiếu biểu thức sau ' + k.v, T[i].at, src);
        var neg = is('-'); if (neg) i++;
        u = power();
        while (!is('fn') && factorNext()) u = times(u, power());
        if (neg) u = { t: '-', a: u };
      }
      var n;
      if (f === 'root') {
        if (!base) fail('root cần bậc căn: root(3; x)', k.at, src);
        base = norm(base); if (!isInt(base) || base.p < B(2) || base.p > B(99)) fail('Bậc của căn phải là số nguyên từ 2 tới 99', k.at, src);
        n = isQ(base, 2) ? { t: 'f', f: 'sqrt', u: u } : isQ(base, 3) ? { t: 'f', f: 'cbrt', u: u } : { t: 'f', f: 'root', u: u, n: Number(base.p) };
      } else {
        n = { t: 'f', f: f, u: u }; if (base && !(isQ(base, 10))) n.b = base;
      }
      if (p) {
        var q = norm(p);
        if (isQ(q, -1)) { if (!INV[f]) fail(f + '^-1 không rõ nghĩa: viết 1/' + f + '(…)', k.at, src); return { t: 'f', f: INV[f], u: u }; }
        n = { t: '^', a: n, b: p };
      }
      return n;
    }
    /* Điều kiện của một mảnh: "x < 1", "1 <= x < 4", "x = 0", "x != 0" */
    function cond() {
      var L = [], ops = [], at = T[i].at;
      L.push(expr());
      while (/^(<|>|<=|>=|=|!=)$/.test(T[i].t)) { ops.push(T[i++].t); L.push(expr()); }
      var k = L.map(function (n) { return n.t === 'v'; }).indexOf(true);
      if (!ops.length || L.length > 3 || k < 0 || L.filter(function (n) { return has(n); }).length > 1) fail('Điều kiện viết dạng x < 1, 1 <= x < 4 hoặc x = 0', at, src);
      var c = { lo: null, hi: null, loIn: false, hiIn: false };
      function bound(op, v, right) {   // op giữa biến và v; right: v đứng bên phải biến
        v = norm(v); if (op === '=') c.eq = v; else if (op === '!=') c.ne = v;
        else if ((op.charAt(0) === '<') === right) { c.hi = v; c.hiIn = op.length > 1; } else { c.lo = v; c.loIn = op.length > 1; }
      }
      if (k > 0) bound(ops[k - 1], L[k - 1], false);
      if (k < L.length - 1) bound(ops[k], L[k + 1], true);
      if (L.length === 3 && k !== 1) fail('Điều kiện kép viết dạng 1 <= x < 4', at, src);
      return c;
    }
    var P = [], n;
    for (;;) {
      n = expr();
      if (is('if')) { i++; P.push({ e: n, c: cond() }); } else if (is('else')) { i++; P.push({ e: n, c: null }); }
      else P.push({ e: n, c: undefined });
      if (is(';') && T[i + 1].t !== 'end') { i++; continue; }
      if (is(';')) i++;
      break;
    }
    if (!is('end')) fail(is(')') ? 'Dấu ) thừa' : is('=') ? 'Chỉ viết vế phải, không viết dấu =' : is(',') ? 'Dấu phẩy ở đây không rõ nghĩa: số thập phân viết liền (0,5), các mảnh cách nhau bằng ;' : 'Chỗ này cần một phép toán', T[i].at, src);
    if (P.length === 1 && P[0].c === undefined) return P[0].e;
    if (P.some(function (p) { return p.c === undefined; })) fail('Mỗi mảnh cần điều kiện: x^2 if x < 1; x otherwise', 0, src);
    return { t: 'case', p: P };
  }
  function has(n, v) {
    if (n.t === 'v') return !v || n.v === v;
    if (n.t === 'case') return n.p.some(function (p) { return p.c || has(p.e, v); });
    return !!(n.a && n.a.t && has(n.a, v)) || !!(n.b && has(n.b, v)) || !!(n.u && has(n.u, v)) || Array.isArray(n.a) && n.a.some(function (m) { return has(m, v); });
  }
  function anyDec(n) { return !!(n.dec || n.a && n.a.t && anyDec(n.a) || n.b && anyDec(n.b) || n.u && anyDec(n.u) || Array.isArray(n.a) && n.a.some(anyDec) || n.p && n.t === 'case' && n.p.some(function (p) { return anyDec(p.e); })); }

  /* ---- Tính bằng số ---- */
  function pw(a, b) {
    if (a === 0) return b > 0 ? 0 : NaN;
    if (a > 0) return Math.pow(a, b);
    return NaN;
  }
  function inside(c, x) {
    if (!c) return true;
    if (c.eq) return x === num(c.eq);
    if (c.ne) return x !== num(c.ne);
    var l = c.lo && num(c.lo), h = c.hi && num(c.hi);
    return (!c.lo || (c.loIn ? x >= l : x > l)) && (!c.hi || (c.hiIn ? x <= h : x < h));
  }
  function rootn(n) { return function (u) { return n % 2 ? Math.sign(u) * Math.pow(Math.abs(u), 1 / n) : u < 0 ? NaN : Math.pow(u, 1 / n); }; }
  function fn(n, vars) {
    vars = vars || ['x'];
    var a, b, k;
    switch (n.t) {
      case 'q': k = qv(n); return function () { return k; };
      case 'c': k = n.c === 'e' ? Math.E : Math.PI; return function () { return k; };
      case 'v': k = vars.indexOf(n.v); return k === 0 ? function (x) { return x; } : function (x, y) { return y; };
      case '-': a = fn(n.a, vars); return function (x, y) { return -a(x, y); };
      case '+': a = n.a.map(function (m) { return fn(m, vars); }); return function (x, y) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i](x, y); return s; };
      case '*': a = n.a.map(function (m) { return fn(m, vars); }); return function (x, y) { var s = 1; for (var i = 0; i < a.length; i++) s *= a[i](x, y); return s; };
      case '/': a = fn(n.a, vars); b = fn(n.b, vars); return function (x, y) { var d = b(x, y); return d === 0 ? NaN : a(x, y) / d; };
      case '^': a = fn(n.a, vars); b = fn(n.b, vars);
        k = !has(n.b) ? b(0, 0) : null;
        if (k != null && Number.isInteger(k)) return k === 0 ? function () { return 1; } : k < 0 ? function (x, y) { var d = a(x, y); return d === 0 ? NaN : Math.pow(d, k); } : function (x, y) { return Math.pow(a(x, y), k); };
        return function (x, y) { return pw(a(x, y), b(x, y)); };
      case 'f': a = fn(n.u, vars);
        if (n.f === 'root') b = rootn(n.n);
        else if (n.b) { k = Math.log(num(n.b)); b = function (u) { return u > 0 ? Math.log(u) / k : NaN; }; } else b = F[n.f].ev;
        return function (x, y) { return b(a(x, y)); };
      case 'case':
        a = n.p.map(function (p) { return fn(p.e, vars); });
        return function (x, y) { for (var i = 0; i < a.length; i++) if (inside(n.p[i].c, x)) return a[i](x, y); return NaN; };
    }
  }
  function num(n) { return n.t === 'q' ? qv(n) : fn(n)(0, 0); }

  /** Giá trị kèm chặn trên của sai số làm tròn; dùng để biết số nào còn tin được khi hai số gần bằng nhau trừ nhau. */
  function evalErr(n, env) {
    var a, b, v, e;
    switch (n.t) {
      case 'q': case 'c': v = num(n); return [v, n.t === 'q' && n.q === O ? 0 : EPS * Math.abs(v)];
      case 'v': return env[n.v];
      case '-': a = evalErr(n.a, env); return [-a[0], a[1]];
      case '+': v = 0; e = 0; n.a.forEach(function (m) { a = evalErr(m, env); v += a[0]; e += a[1] + EPS * Math.abs(v); }); return [v, e];
      case '*': v = 1; e = 0; n.a.forEach(function (m) { a = evalErr(m, env); e = e * Math.abs(a[0]) + a[1] * Math.abs(v); v *= a[0]; e += EPS * Math.abs(v); }); return [v, e];
      case '/': a = evalErr(n.a, env); b = evalErr(n.b, env); if (b[0] === 0) return [NaN, 0]; v = a[0] / b[0]; return [v, (a[1] + Math.abs(v) * b[1]) / Math.abs(b[0]) + EPS * Math.abs(v)];
      case '^': a = evalErr(n.a, env); b = evalErr(n.b, env); v = !has(n.b) && Number.isInteger(b[0]) ? (a[0] === 0 && b[0] < 0 ? NaN : Math.pow(a[0], b[0])) : pw(a[0], b[0]);
        return [v, v === 0 ? 0 : Math.abs(v) * (Math.abs(b[0] / a[0]) * a[1] + Math.abs(Math.log(Math.abs(a[0]))) * b[1] + EPS)];
      case 'f': a = evalErr(n.u, env); v = fn({ t: 'f', f: n.f, n: n.n, b: n.b, u: { t: 'v', v: 'x' } })(a[0]); b = n.f === 'root' ? { dn: function (u) { return Math.abs(v / u / n.n); } } : F[n.f];
        return [v, (a[1] ? a[1] * Math.abs(b.dn(a[0])) : 0) + EPS * Math.abs(v)];
      case 'case': for (var i = 0; i < n.p.length; i++) if (inside(n.p[i].c, env.x[0])) return evalErr(n.p[i].e, env); return [NaN, 0];
    }
  }

  /* ---- Dạng chuẩn ---- */
  var ONE = Q(1), ZERO = Q(0), NEG = Q(-1), HALF = Q(1, 2), E = { t: 'c', c: 'e' }, PI = { t: 'c', c: 'pi' };
  function key(n) {
    if (n.k) return n.k;
    var s;
    switch (n.t) {
      case 'q': s = n.p + '/' + n.q; break;
      case 'c': s = n.c; break;
      case 'v': s = '$' + n.v; break;
      case '+': case '*': s = '(' + n.a.map(key).sort().join(n.t) + ')'; break;
      case '^': s = key(n.a) + '^' + key(n.b); break;
      case 'f': s = n.f + (n.n || '') + (n.b ? key(n.b) : '') + '(' + key(n.u) + ')'; break;
      default: s = 'case' + n.p.map(function (p) { return key(p.e); }).join(';');
    }
    n.k = s;
    return s;
  }
  /** Hạng tử → [hệ số hữu tỉ, phần còn lại]. */
  function part(n) {
    if (n.t === 'q') return [n, ONE];
    if (n.t === '*' && n.a[0].t === 'q') return [n.a[0], n.a.length === 2 ? n.a[1] : { t: '*', a: n.a.slice(1) }];
    return [ONE, n];
  }
  function add(list) {
    var M = {}, order = [];
    (function walk(l) { l.forEach(function (n) {
      if (n.t === '+') { walk(n.a); return; }
      var p = part(n), k = key(p[1]);
      if (p[1].t === '+') { walk(p[1].a.map(function (m) { return mul([p[0], m]); })); return; }   // 2(x + 1) đứng trong một tổng: nhân vào
      if (M[k]) M[k][0] = qadd(M[k][0], p[0]); else { M[k] = p.slice(); order.push(k); }
    }); })(list);
    var out = order.filter(function (k) { return M[k][0].p !== Z; }).map(function (k) { return M[k][1] === ONE || isQ(M[k][1], 1) ? M[k][0] : scale(M[k][0], M[k][1]); });
    return out.length === 0 ? ZERO : out.length === 1 ? out[0] : { t: '+', a: out };
  }
  function scale(q, n) { return isQ(q, 1) ? n : { t: '*', a: [q].concat(n.t === '*' ? n.a : [n]) }; }
  function mul(list) {
    var c = ONE, M = {}, order = [], again = false;
    (function walk(l) { l.forEach(function (n) {
      if (n.t === '*') { walk(n.a); return; }
      if (n.t === 'q') { c = qmul(c, n); return; }
      var b = n.t === '^' ? n.a : n, e = n.t === '^' ? n.b : ONE, k = b.t === 'q' && e.t === 'q' && e.q === B(2) ? '√' : key(b);
      if (k === '√') { b = qpow(b, Number(e.p)); e = HALF; if (M[k]) { M[k].b = qmul(M[k].b, b); again = true; return; } }
      if (M[k]) { M[k].e.push(e); again = true; } else { M[k] = { b: b, e: [e] }; order.push(k); }
    }); })(list);
    if (c.p === Z) return ZERO;
    var out = order.map(function (k) { return M[k].e.length === 1 && k !== '√' ? (isQ(M[k].e[0], 1) ? M[k].b : { t: '^', a: M[k].b, b: M[k].e[0] }) : pow(M[k].b, add(M[k].e)); }).filter(function (n) { return !isQ(n, 1); });
    if (again && out.some(function (n) { return n.t === '*' || n.t === 'q'; })) return mul([c].concat(out));
    if (out.some(function (n) { return n.t === '*' || n.t === 'q'; })) { var flat = []; out.forEach(function (n) { (n.t === '*' ? n.a : [n]).forEach(function (m) { if (m.t === 'q') c = qmul(c, m); else flat.push(m); }); }); out = flat; }
    if (!out.length) return c;
    if (!isQ(c, 1)) out.unshift(c);
    return out.length === 1 ? out[0] : { t: '*', a: out };
  }
  /** √ của số hữu tỉ dương → a·√b với b không còn ước chính phương (khi đủ nhỏ để thử hết). */
  function sqrtQ(q) {
    var m = q.p * q.q, a = O, d = B(2);
    for (; d * d <= m && d < B(3000); d += O) while (m % (d * d) === Z) { m /= d * d; a *= d; }
    var r = B(Math.round(Math.sqrt(Number(m)))); if (m > O && r * r === m) { a *= r; m = O; }
    var co = Q(a, q.q);
    return m === O ? co : scale(co, { t: '^', a: Q(m), b: HALF });
  }
  function pow(b, e) {
    if (e.t === 'q') {
      if (e.p === Z) return ONE;
      if (isQ(e, 1)) return b;
      if (b.t === 'q') {
        if (b.p === Z) return e.p > Z ? ZERO : { t: '^', a: b, b: e };
        if (e.q === O && abs(e.p) <= B(64)) return qpow(b, Number(e.p));
        if (e.q === B(2) && b.p > Z && abs(e.p) < B(20)) { var s = sqrtQ(qpow(b, Number(e.p))); return s; }
        if (isQ(b, 1)) return ONE;
      }
      if (e.q === O && b.t === '*') return mul(b.a.map(function (n) { return pow(n, e); }));
      if (b.t === '*' && b.a[0].t === 'q' && b.a[0].p > Z) return mul([pow(b.a[0], e), pow(part(b)[1], e)]);
      if (b.t === '^' && e.q === O) return pow(b.a, mul([b.b, e]));
      if (b.t === 'f' && b.f === 'abs' && e.q === O && e.p % B(2) === Z) return pow(b.u, e);
      if (b.t === 'f' && b.f === 'cbrt' && e.q === O && e.p % B(3) === Z) return pow(b.u, Q(e.p / B(3)));
    }
    if (isQ(b, 1)) return ONE;
    if (b.t === '^' && b.a.c === 'e') return pow(b.a, mul([b.b, e]));   // e^u > 0 nên đúng với mọi số mũ
    if (b.c === 'e') {
      var p = part(e);
      if (p[1].t === 'f' && p[1].f === 'ln') return pow(p[1].u, p[0]);
    }
    return { t: '^', a: b, b: e };
  }
  var S2 = sqrtQ(Q(1, 2)), S3 = sqrtQ(Q(3, 4)), SIN = [ZERO, HALF, S2, S3, ONE], AT = { '0': 0, '1/6': 1, '1/4': 2, '1/3': 3, '1/2': 4 };
  function sinPi(q) {   // sin(q·π) với các góc quen; không có thì null
    var m = ((q.p % (q.q * B(2))) + q.q * B(2)) % (q.q * B(2)), r = Q(m, q.q), neg = false;
    if (r.p >= r.q) { r = qadd(r, NEG); neg = true; }
    if (r.p * B(2) > r.q) r = qadd(ONE, qmul(NEG, r));
    var i = AT[r.p === Z ? '0' : r.p + '/' + r.q];
    return i == null ? null : neg ? mul([NEG, SIN[i]]) : SIN[i];
  }
  function call(f, u, x) {
    x = x || {};
    if (f === 'exp') return pow(E, u);
    if (f === 'sqrt') return pow(u, HALF);
    if (f === 'root' && x.n % 2 === 0) return pow(u, Q(1, x.n));
    if (x.b) return mul([call('ln', u), pow(call('ln', x.b), NEG)]);
    var p = part(u), lead = u.t === '+' ? null : p[0], s;
    if ((f === 'sin' || f === 'cos' || f === 'tan') && (isQ(u, 0) || p[1].c === 'pi')) {
      var q = isQ(u, 0) ? ZERO : p[0]; s = sinPi(f === 'cos' ? qadd(q, HALF) : q);
      if (f === 'tan') { var co = sinPi(qadd(q, HALF)); s = s && co && !isQ(co, 0) ? mul([s, pow(co, NEG)]) : null; }
      if (s) return s;
    }
    if (f === 'ln') {
      if (isQ(u, 1)) return ZERO;
      if (u.c === 'e') return ONE;
      if (u.t === '^' && u.a.c === 'e') return u.b;
      if (u.t === '^' && u.a.t === 'q' && u.a.p > Z && u.b.t === 'q') return mul([u.b, call('ln', u.a)]);
      if (u.t === 'q' && u.p === O && u.q > O) return mul([NEG, call('ln', Q(u.q))]);
    }
    if (f === 'log' && u.t === 'q' && u.p > Z) { for (var k = -9; k < 10; k++) if (key(u) === key(qpow(Q(10), k))) return Q(k); }
    if (f === 'abs') { if (u.t === 'q') return Q(abs(u.p), u.q); if (u.c) return u; if (lead && !isQ(lead, 1)) return mul([Q(abs(lead.p), lead.q), call('abs', p[1])]); }
    if (f === 'cbrt' && u.t === 'q') { var t = Math.round(Math.cbrt(Number(u.p))), d = Math.round(Math.cbrt(Number(u.q))); if (B(t) ** B(3) === u.p && B(d) ** B(3) === u.q) return Q(t, d); }
    if (isQ(u, 0) && /^(arcsin|arctan|sinh|tanh|arsinh|artanh|cbrt|root|sign|floor|ceil)$/.test(f)) return ZERO;
    if (isQ(u, 0) && f === 'cosh') return ONE;
    if (f === 'cbrt' && u.t === '^' && isInt(u.b)) return pow(call('cbrt', u.a), u.b);
    if (f === 'arctan') { [[ONE, 4], [sqrtQ(Q(3)), 3], [sqrtQ(Q(1, 3)), 6]].forEach(function (r) { if (key(r[0]) === key(u)) s = mul([Q(1, r[1]), PI]); }); if (s) return s; }
    if (f === 'arcsin' || f === 'arccos') { SIN.forEach(function (r, i) { var a = [0, [1, 6], [1, 4], [1, 3], [1, 2]][i], q = a ? Q(a[0], a[1]) : ZERO; if (key(r) === key(u)) s = mul([f === 'arcsin' ? q : qadd(HALF, qmul(NEG, q)), PI]); }); if (s) return s; }
    if (lead && lead.p < Z) {
      if (/^(sin|tan|cot|csc|arcsin|arctan|sinh|tanh|arsinh|artanh|cbrt|sign)$/.test(f) || f === 'root') return mul([NEG, call(f, mul([NEG, u]), x)]);
      if (/^(cos|sec|cosh)$/.test(f)) return call(f, mul([NEG, u]));
    }
    var n = { t: 'f', f: f, u: u }; if (x.n) n.n = x.n;
    return n;
  }
  function norm(n) {
    switch (n.t) {
      case 'q': return n.dec ? { t: 'q', p: n.p, q: n.q } : n;
      case 'c': case 'v': return n;
      case '-': return mul([NEG, norm(n.a)]);
      case '+': return add(n.a.map(norm));
      case '*': return mul(n.a.map(norm));
      case '/': return mul([norm(n.a), pow(norm(n.b), NEG)]);
      case '^': return pow(norm(n.a), norm(n.b));
      case 'f': return call(n.f, norm(n.u), { n: n.n, b: n.b && norm(n.b) });
      case 'case': return { t: 'case', p: n.p.map(function (p) { return { e: norm(p.e), c: p.c }; }) };
    }
  }
  function subst(n, v, r) {
    switch (n.t) {
      case 'q': case 'c': return n;
      case 'v': return n.v === v ? r : n;
      case '-': return { t: '-', a: subst(n.a, v, r) };
      case '+': case '*': return { t: n.t, a: n.a.map(function (m) { return subst(m, v, r); }) };
      case '/': case '^': return { t: n.t, a: subst(n.a, v, r), b: subst(n.b, v, r) };
      case 'f': return { t: 'f', f: n.f, n: n.n, b: n.b, u: subst(n.u, v, r) };
      case 'case': var x = num(r); for (var i = 0; i < n.p.length; i++) if (inside(n.p[i].c, x)) return subst(n.p[i].e, v, r); return { t: '/', a: ONE, b: ZERO };
    }
  }

  /* ---- Đạo hàm ---- */
  function sq(n) { return pow(n, Q(2)); }
  var DF = {
    sin: function (u) { return call('cos', u); }, cos: function (u) { return mul([NEG, call('sin', u)]); },
    tan: function (u) { return pow(call('cos', u), Q(-2)); }, cot: function (u) { return mul([NEG, pow(call('sin', u), Q(-2))]); },
    sec: function (u) { return mul([call('sec', u), call('tan', u)]); }, csc: function (u) { return mul([NEG, call('csc', u), call('cot', u)]); },
    arcsin: function (u) { return pow(add([ONE, mul([NEG, sq(u)])]), Q(-1, 2)); }, arccos: function (u) { return mul([NEG, DF.arcsin(u)]); },
    arctan: function (u) { return pow(add([sq(u), ONE]), NEG); },
    sinh: function (u) { return call('cosh', u); }, cosh: function (u) { return call('sinh', u); }, tanh: function (u) { return pow(call('cosh', u), Q(-2)); },
    arsinh: function (u) { return pow(add([sq(u), ONE]), Q(-1, 2)); }, arcosh: function (u) { return pow(add([sq(u), NEG]), Q(-1, 2)); }, artanh: function (u) { return pow(add([ONE, mul([NEG, sq(u)])]), NEG); },
    ln: function (u) { return pow(u, NEG); }, log: function (u) { return mul([pow(u, NEG), pow(call('ln', Q(10)), NEG)]); },
    cbrt: function (u) { return mul([Q(1, 3), pow(call('cbrt', u), Q(-2))]); },
    abs: function (u) { return mul([u, pow(call('abs', u), NEG)]); }, sign: function () { return ZERO; }, floor: function () { return ZERO; }, ceil: function () { return ZERO; }
  };
  function d(n, v) {
    if (!has(n, v)) return ZERO;
    switch (n.t) {
      case 'v': return ONE;
      case '+': return add(n.a.map(function (m) { return d(m, v); }));
      case '*': return add(n.a.map(function (m, i) { return mul([d(m, v)].concat(n.a.slice(0, i), n.a.slice(i + 1))); }));
      case '^':
        if (!has(n.b, v)) return mul([n.b, pow(n.a, add([n.b, NEG])), d(n.a, v)]);
        if (!has(n.a, v)) return mul([n, call('ln', n.a), d(n.b, v)]);
        return mul([n, add([mul([d(n.b, v), call('ln', n.a)]), mul([n.b, d(n.a, v), pow(n.a, NEG)])])]);
      case 'f': return mul([n.f === 'root' ? mul([Q(1, n.n), pow(n, Q(1 - n.n))]) : DF[n.f](n.u), d(n.u, v)]);
      case 'case': return { t: 'case', p: n.p.map(function (p) { return { e: tidy(d(p.e, v)), c: p.c }; }) };
    }
  }
  function diff(n, v) { var r = d(norm(n), v || 'x'); return r.t === 'case' ? r : neat(tidy(r)); }
  /** sin²u + cos²u trong một tổng đã nhân ra → 1. */
  function pyth(n) {
    if (n.t !== '+') return n;
    var L = n.a.slice();
    for (var i = 0; i < L.length; i++) {
      var fs = L[i].t === '*' ? L[i].a : [L[i]];
      for (var k = 0; k < fs.length; k++) {
        var f = fs[k]; if (!(f.t === '^' && isQ(f.b, 2) && f.a.t === 'f' && f.a.f === 'sin')) continue;
        var rest = fs.filter(function (m) { return m !== f; }), mate = key(mul(rest.concat(pow(call('cos', f.a.u), Q(2))))), j = L.map(key).indexOf(mate);
        if (j >= 0) return pyth(add(L.filter(function (m, q) { return q !== i && q !== j; }).concat(mul(rest))));
      }
    }
    return n;
  }
  /** Tích có một tổng: nhân tổng ra nếu như thế gọn hơn, rồi dồn hệ số cho hết phân số: (4x/3 − 1/3)/∛(x²) thành (4x − 1)/(3∛(x²)). */
  function neat(n) {
    if (n.t === '+') { var w = pyth(n); return tex(w).length < tex(n).length ? w : n; }
    if (n.t !== '*') return n;
    n = mul(n.a.map(function (m) { if (m.t !== '+') return m; var w = pyth(expand(m)); return tex(w).length < tex(m).length ? w : m; }));
    if (n.t !== '*') return n;
    var c = n.a[0].t === 'q' ? n.a[0] : ONE, i = -1;
    var g = O, l = O, many = n.a.filter(function (m) { return m !== c && has(m) && !(m.t === '^' && m.b.t === 'q' && m.b.p < Z); }).length > 1;
    n.a.forEach(function (m, j) { if (m.t === '+' && (i < 0 || g === O && l === O)) { i = j; var qs = m.a.map(function (z) { return part(z)[0]; }); g = qs.reduce(function (s, q) { return gcd(s, q.p); }, Z); l = qs.reduce(function (s, q) { return s * q.q / gcd(s, q.q); }, O); } });
    if (i < 0) return n;
    var k = qmul(c, Q(g, l));
    if (l === O && (many ? g === O : c.q === O || gcd(g, c.q) === O)) return n;
    var out = many ? k : Q(1, k.q), sum = add(n.a[i].a.map(function (m) { return mul([m, Q(many ? l : k.p * l, g)]); }));      // còn thừa số khác trên tử thì đặt hệ số chung ra ngoài: 3(x + 1)(x − 1)
    return neat(mul([out].concat(n.a.filter(function (m, j) { return j !== i && m !== c; }), sum)));      // còn tổng khác thì làm tiếp: 2(12 − 6x)(6 − x) → 12(2 − x)(6 − x)
  }

  /** Nhân ra: chỉ khi mọi tổng có số mũ nguyên dương nhỏ. */
  function expand(n) {
    if (n.t === '+') return add(n.a.map(expand));
    if (n.t === '^' && isInt(n.b) && n.b.p > O && n.b.p < B(13) && n.a.t === '+') { var r = ONE, b = expand(n.a); for (var i = 0; i < Number(n.b.p); i++) r = dist(r, b); return r; }
    if (n.t === '*') return n.a.map(expand).reduce(dist, ONE);
    return n;
  }
  function dist(a, b) { var A = a.t === '+' ? a.a : [a], C = b.t === '+' ? b.a : [b], o = []; A.forEach(function (x) { C.forEach(function (y) { o.push(mul([x, y])); }); }); return add(o); }
  function polyDeg(n) {   // bậc nếu là đa thức của các biến, −1 nếu không
    if (n.t === 'v') return 1;
    if (!has(n)) return n.t === 'q' ? 0 : -1;
    if (n.t === '+' || n.t === '*') { var ds = n.a.map(polyDeg); return ds.indexOf(-1) >= 0 ? -1 : n.t === '+' ? Math.max.apply(null, ds) : ds.reduce(function (s, x) { return s + x; }, 0); }
    if (n.t === '^' && isInt(n.b) && n.b.p > Z) { var g = polyDeg(n.a); return g < 0 ? -1 : g * Number(n.b.p); }
    return -1;
  }
  /** Đặt nhân tử chung của một tổng ra ngoài (luỹ thừa số mũ hữu tỉ: số mũ nhỏ nhất; e^u: khi mọi hạng tử cùng u), rồi khai triển phần đa thức còn lại. */
  function tidy(n) {
    if (n.t === '*') return mul(n.a.map(tidy));
    if (n.t === '^') return isInt(n.b) ? pow(tidy(n.a), n.b) : n;      // dưới căn: giữ nguyên như đề
    if (n.t !== '+') return n;
    var T = n.a.map(function (m) { return (m.t === '*' ? m.a : [m]).filter(function (f) { return f.t !== 'q'; }).map(function (f) { return f.t === '^' ? { b: f.a, e: f.b } : { b: f, e: ONE }; }); });
    var out = [];
    T[0].forEach(function (f) {
      var k = key(f.b), es = T.map(function (l) { var g = l.filter(function (h) { return key(h.b) === k; })[0]; return g && g.e; });
      if (es.some(function (e) { return !e; })) return;
      if (es.every(function (e) { return key(e) === key(es[0]); })) out.push(pow(f.b, es[0]));
      else if (es.every(function (e) { return e.t === 'q'; })) out.push(pow(f.b, es.reduce(function (a, b) { return qv(a) <= qv(b) ? a : b; })));
    });
    var inv = out.map(function (f) { return pow(f, NEG); }), rest = out.length ? add(n.a.map(function (m) { return mul([m].concat(inv)); })) : n;
    var g = polyDeg(rest); if (g >= 0 && g <= 12) rest = expand(rest);
    function low(m) { return (m.t === '*' ? m.a : [m]).some(function (f) { return f.t === '^' && f.b.t === 'q' && f.b.p < Z; }); }
    if (out.length && !out.some(low) && (rest.t === '+' ? rest.a : [rest]).some(low)) return n;      // đặt nhân tử chung mà bên trong vẫn còn mẫu số: để nguyên
    if (out.length) return mul(out.concat([rest.t === '+' ? tidy(rest) : rest]));
    return rest;
  }

  /* ---- TeX ---- */
  function texQ(n, o) {
    if (n.dec) return n.dec;
    if (n.q === O) return String(n.p);
    if (o.dec) { var m = n.q, k; [2, 5].forEach(function (f) { while (m % B(f) === Z) m /= B(f); }); if (m === O) { k = String(+qv(n).toPrecision(12)); if (k.length < 9) return k; } }
    return (n.p < Z ? '-' : '') + '\\frac{' + abs(n.p) + '}{' + n.q + '}';
  }
  function wrap(s) { return '\\left(' + s + '\\right)'; }
  function rank(n) { var b = n.t === '^' ? n.a : n; return n.t === 'q' ? 0 : !has(n) ? (b.t === 'f' ? 4.5 : 1) : b.t === 'v' ? 2 : b.c === 'e' || b.t === 'q' ? 3 : b.t === '+' ? 4 : 5; }
  function isNeg(n) { return n.t === '-' || n.t === 'q' && n.p < Z || n.t === '*' && n.a[0].t === 'q' && n.a[0].p < Z; }
  function sums(list, o) {
    return list.map(function (m, i) { var s = tex(m, o); return i && s.charAt(0) !== '-' ? '+' + s : s; }).join('');
  }
  function termDeg(m) { if (!has(m)) return -9; var g = polyDeg(part(m)[1]); return g >= 0 ? g : -1; }
  function ordered(n) {
    var a = n.a.map(function (m, i) { return { m: m, d: termDeg(m), i: i }; });
    a.sort(function (p, q) { return q.d - p.d || p.i - q.i; });
    a = a.map(function (p) { return p.m; });
    if (isNeg(a[0])) { for (var k = 1; k < a.length; k++) if (!isNeg(a[k])) { a.unshift(a.splice(k, 1)[0]); break; } }
    return a;
  }
  function product(list, o) {
    var s = '', prev = null;
    list.forEach(function (m) {
      var mf = m.t === 'f' || m.t === '^' && m.a.t === 'f', raw = m.t === '-' || m.t === '+' || m.t === 'q' && m.p < Z && prev, t = tex(m, o);
      if (raw) t = wrap(t);
      if (prev && (/^[\d.]/.test(t) || /^\\frac/.test(t) && prev.t === 'q' || prev.t === 'q' && /^\\frac/.test(s) && m.t === 'q')) t = '\\cdot ' + t;
      else if (prev && (prev.t === 'f' && !/^(abs|sqrt|cbrt|root|floor|ceil)$/.test(prev.f) || prev.t === '^' && prev.a.t === 'f') && !/[)}]$/.test(s) && !mf && !raw) t = '\\cdot ' + t;
      s += (s && /[A-Za-z]$/.test(s) && /^[A-Za-z]/.test(t) && /\\[a-zA-Z]+$/.test(s) ? ' ' : '') + t; prev = m;
    });
    return s;
  }
  function tex(n, o) {
    o = o || {};
    var s;
    switch (n.t) {
      case 'q': return texQ(n, o);
      case 'c': return n.c === 'e' ? 'e' : '\\pi';
      case 'v': return n.v;
      case '-': return '-' + (n.a.t === '+' || n.a.t === '-' ? wrap(tex(n.a, o)) : tex(n.a, o));
      case '+': return sums(o.raw ? n.a : ordered(n), o);
      case '/': return '\\frac{' + tex(n.a, o) + '}{' + tex(n.b, o) + '}';
      case '*':
        if (o.raw) return product(n.a, o);
        var c = n.a[0].t === 'q' ? n.a[0] : ONE, fs = n.a.filter(function (m) { return m.t !== 'q'; }), up = [], dn = [];
        fs.forEach(function (m) { if (m.t === '^' && m.b.t === 'q' && m.b.p < Z) dn.push(pow(m.a, qmul(NEG, m.b))); else up.push(m); });
        function sort(l) { return l.map(function (m, i) { return [rank(m), i, m]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (r) { return r[2]; }); }
        up = sort(up); dn = sort(dn);
        var sg = c.p < Z ? '-' : '', p = abs(c.p), q = c.q;
        if (!dn.length && (q === O || o.dec && texQ(c, o).indexOf('frac') < 0)) return sg + (p === O && q === O ? '' : texQ(Q(p, q), o)) + (up.length === 1 && up[0].t === '+' && !sg && p === O ? tex(up[0], o) : glueNum(p !== O || q !== O, product(up, o)));
        if (!dn.length && (q === O || up.length)) { var simple = up.length === 1 && up[0].t !== '+' && !/frac/.test(tex(up[0], o)) || up.length > 1; if (simple && p === O && up.length === 1) return sg + '\\frac{' + tex(up[0], o) + '}{' + q + '}'; if (simple && !up.every(function (m) { return !has(m); })) return sg + '\\frac{' + p + '}{' + q + '}' + product(up, o); }
        if (p !== O || !up.length) up.unshift(Q(p));
        if (q !== O) dn.unshift(Q(q));
        return sg + '\\frac{' + (up.length === 1 ? tex(up[0], o) : product(up, o)) + '}{' + (dn.length === 1 ? tex(dn[0], o) : product(dn, o)) + '}';
      case '^':
        if (n.b.t === 'q' && !o.raw) {
          if (n.b.p < Z) return '\\frac{1}{' + tex(pow(n.a, qmul(NEG, n.b)), o) + '}';
          if (n.b.q > O && (n.b.p === O || n.b.q === B(2))) { s = n.b.p === O ? n.a : n.b.p < n.b.q ? pow(n.a, Q(n.b.p)) : null; if (s) return '\\sqrt' + (n.b.q === B(2) ? '' : '[' + n.b.q + ']') + '{' + tex(s, o) + '}'; if (n.a.t !== 'q') return product([pow(n.a, Q(n.b.p / n.b.q)), pow(n.a, Q(n.b.p % n.b.q, n.b.q))], o); }
        }
        var nb = norm(n.b);
        if (n.a.t === 'f' && isInt(nb) && nb.p > Z && F[n.a.f] && F[n.a.f].tex && !n.a.b) return F[n.a.f].tex + '^{' + tex(n.b, o) + '}' + arg(n.a.u, o);
        if (n.a.t === 'f' && n.a.f === 'cbrt' && !o.raw && isInt(nb) && nb.p > Z) return '\\sqrt[3]{' + tex(pow(n.a.u, nb), o) + '}';      // (∛u)² viết ∛(u²)
        s = tex(n.a, o);
        if (/^[+*/^-]$/.test(n.a.t) || n.a.t === 'q' && (n.a.p < Z || /frac/.test(s)) || n.a.t === 'f' && !/^(abs|floor|ceil)$/.test(n.a.f)) s = wrap(s);
        return s + '^{' + tex(n.b, o) + '}';
      case 'f':
        s = tex(n.u, o);
        if (n.f === 'sqrt') return '\\sqrt{' + s + '}';
        if (n.f === 'cbrt') return '\\sqrt[3]{' + s + '}';
        if (n.f === 'root') return '\\sqrt[' + n.n + ']{' + s + '}';
        if (n.f === 'abs') return '\\left|' + s + '\\right|';
        if (n.f === 'floor') return '\\left\\lfloor ' + s + '\\right\\rfloor';
        if (n.f === 'ceil') return '\\left\\lceil ' + s + '\\right\\rceil';
        if (n.f === 'exp') return 'e^{' + s + '}';
        return F[n.f].tex + (n.b ? '_{' + tex(n.b, o) + '}' : '') + arg(n.u, o);
      case 'case':
        return '\\begin{cases}' + n.p.map(function (p) { return tex(p.e, o) + '&' + texCond(p.c); }).join('\\\\') + '\\end{cases}';
    }
  }
  function glueNum(on, s) { return on && /^\d/.test(s) ? '\\cdot ' + s : s; }
  function arg(u, o) { return u.t === 'v' || u.t === 'c' || u.t === 'q' && u.p >= Z && u.q === O || u.t === 'f' && /^(abs)$/.test(u.f) ? ' ' + tex(u, o) : wrap(tex(u, o)); }
  function texCond(c) {
    if (!c) return '\\text{otherwise}';
    if (c.eq) return 'x=' + tex(c.eq);
    if (c.ne) return 'x\\ne ' + tex(c.ne);
    return (c.lo && c.hi ? tex(c.lo) + (c.loIn ? '\\le ' : '<') + 'x' : c.lo ? 'x' + (c.loIn ? '\\ge ' : '>') + tex(c.lo) : 'x') + (c.hi ? (c.hiIn ? '\\le ' : '<') + tex(c.hi) : '');
  }

  return { parse: parse, fn: fn, evalErr: evalErr, norm: norm, diff: diff, tidy: tidy, expand: expand, gcd: gcd, subst: subst, tex: tex, has: has, anyDec: anyDec, key: key, part: part, inside: inside,
    Q: Q, qadd: qadd, qmul: qmul, qdiv: qdiv, qv: qv, isQ: isQ, isInt: isInt, guess: guess, num: num, add: add, mul: mul, pow: pow, call: call, sqrtQ: sqrtQ, polyDeg: polyDeg, F: F, E: E, PI: PI, ONE: ONE, ZERO: ZERO, NEG: NEG };
});
