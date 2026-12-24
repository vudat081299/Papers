/* fields/chemistry/js/chem.js — phần tính hoá học dùng chung (không vẽ gì, trừ hai hàm viết công thức ra HTML / SVG). Kit.chemCore.
   parse('SO4^2-(aq)') → {counts, charge, state, parts}   parts: [['t' | 'b' | 'p', chữ]] = thường, chỉ số dưới, chỉ số trên. Hiểu ( ), [ ], hydrate "CuSO4.5H2O", điện tích ^2-, electron e^-.
   mass(counts) → khối lượng mol; usual(counts) → công thức hay viết; prose('H2SO4 đặc') → span; equation('CH4 + O2 -> CO2 + H2O') → {left, right, arrow}, mỗi chất có n (hệ số viết sẵn) và parse;
   balance(eq) → {n: hệ số nguyên nhỏ nhất} hoặc {error}. Cân cả nguyên tử lẫn điện tích, bằng khử Gauss trên phân số.
   shells(z) → [[n, l, số electron]…] đọc từ bảng NIST; madelung(z): theo quy tắc n + ℓ; ion(z, q): bỏ electron ở lớp ngoài cùng trước.
   pH(analyte, titrant, v): giải cân bằng điện tích bằng chia đôi, 25 °C, Kw = 1.0e-14, dùng nồng độ thay cho hoạt độ.
   html(s) → span; conf(chuỗi | shells) → span; svg(textNode, s): viết công thức vào <text>. */
Kit.define('chem-core', function (Kit) {
  'use strict';
  var E = Kit.chemElements, L = 'spdf';

  function Bad(msg) { return { bad: msg }; }
  function parse(src) {
    var s = String(src).trim(), state = null, charge = 0, parts = [], m;
    if ((m = /\(([a-z]+)\)$/.exec(s)) && !/^(s|l|g|aq|cr|gr)$/.test(m[1])) throw Bad('"' + src + '": trạng thái là (s), (l), (g) hoặc (aq), không phải (' + m[1] + ').');
    if ((m = /\s*\((s|l|g|aq|cr|gr)\)$/.exec(s))) { state = m[1]; s = s.slice(0, m.index); }
    else if ((m = /\s*([↑↓])$/.exec(s))) { state = m[1]; s = s.slice(0, m.index); }
    if ((m = /\^\s*(\d*)\s*([+\-−])$/.exec(s))) { charge = (m[1] ? +m[1] : 1) * (m[2] === '+' ? 1 : -1); s = s.slice(0, m.index); }
    var total = {}, i = 0, raw = s;
    if (/^e$/.test(s)) { parts.push(['t', 'e']); i = 1; }
    function add(to, from, k) { Object.keys(from).forEach(function (x) { to[x] = (to[x] || 0) + from[x] * k; }); }
    function count() { var d = /^\d+/.exec(s.slice(i)); if (!d) return 1; i += d[0].length; parts.push(['b', d[0]]); return +d[0]; }
    function group(end) {
      var g = {}, r;
      while (i < s.length && s[i] !== end) {
        if (s[i] === '(' || s[i] === '[') { var close = s[i] === '(' ? ')' : ']'; parts.push(['t', s[i]]); i++; var inner = group(close); if (s[i] !== close) throw Bad('"' + src + '": thiếu dấu ' + close); parts.push(['t', close]); i++; add(g, inner, count()); }
        else if (/[.·*•]/.test(s[i]) && !end) return g;
        else if ((r = /^[A-Z][a-z]?/.exec(s.slice(i)))) {
          var sym = E.by[r[0]] ? r[0] : r[0][0];
          if (!E.by[sym]) throw Bad('"' + src + '": không có nguyên tố ' + r[0] + '.');
          i += sym.length; parts.push(['t', sym]); var o = {}; o[sym] = 1; add(g, o, count());
        } else if (/[-–=≡]/.test(s[i]) && parts.length && /^[-–=≡][A-Z([]/.test(s.slice(i))) { parts.push(['t', s[i] === '-' ? '–' : s[i]]); i++; }      // liên kết viết rõ: CH2=CH2
        else throw Bad('"' + src + '": không đọc được "' + s.slice(i) + '".' + (/^[+\-−]/.test(s.slice(i)) ? ' Điện tích viết sau dấu ^ (Fe^3+); dấu + giữa hai chất cần dấu cách hai bên.' : ''));
      }
      return g;
    }
    while (i < s.length) {
      var k = 1;
      if (/[.·*•]/.test(s[i])) { i++; parts.push(['t', '·']); var d = /^\d+/.exec(s.slice(i)); if (d) { k = +d[0]; i += d[0].length; parts.push(['t', d[0]]); } }
      add(total, group(null), k);
    }
    if (charge) parts.push(['p', (Math.abs(charge) > 1 ? Math.abs(charge) : '') + (charge > 0 ? '+' : '−')]);
    if (!parts.length) throw Bad('Công thức trống: "' + src + '".');
    return { src: raw, counts: total, charge: charge, state: state, parts: parts };
  }
  function mass(c) { return Object.keys(c).reduce(function (m, k) { return m + E.by[k].a * c[k]; }, 0); }
  /** Công thức Hill: C, H rồi theo vần. */
  function hill(c) {
    var k = Object.keys(c).sort();
    if (c.C) k = ['C'].concat(c.H ? ['H'] : [], k.filter(function (x) { return x !== 'C' && x !== 'H'; }));
    return k.map(function (x) { return x + (c[x] > 1 ? c[x] : ''); }).join('');
  }

  /** Công thức hay viết: có C thì theo Hill; không có C thì độ âm điện tăng dần (H2SO4, PCl5), riêng N đứng trước H (NH3). */
  function usual(c) {
    if (c.C) return hill(c);
    var k = Object.keys(c).sort(function (a, b) { return (E.by[a].en || 0) - (E.by[b].en || 0) || (a < b ? -1 : 1); }), n = k.indexOf('N');
    if (n > 0 && k.length === 2 && k[0] === 'H') k = ['N', 'H'];
    return k.map(function (x) { return x + (c[x] > 1 ? c[x] : ''); }).join('');
  }
  /** Chữ thường có lẫn công thức ("H2SO4 đặc, 70 °C", "giấm ăn") → span: phần nào là công thức thì hạ chỉ số. */
  function prose(t) {
    return Kit.h('span', null, String(t).split(/([\s,;]+)/).map(function (w) { if (!/^[A-Z([].*[\d^]/.test(w)) return w; try { return html(w); } catch (e) { return w; } }));
  }

  function equation(src) {
    var p = String(src).split(/\s*(<=>|<->|⇌|-->|->|→)\s*/);
    if (p.length === 1) p = String(src).split(/\s*(=)\s*/);
    if (p.length !== 3 || !p[0] || !p[2]) throw Bad('Phương trình cần đúng một mũi tên: "A + B -> C" hoặc "A + B <=> C".');
    function side(t) {
      return t.split(/\s+\+\s+/).map(function (x) {
        if (/^[\d.]*[.\/,½¼¾]/.test(x.trim())) throw Bad('"' + x.trim() + '": hệ số phải là số nguyên; nhân cả phương trình lên.');
        var m = /^(\d+)\s*(?=[A-Z([e])/.exec(x.trim()), f = parse(m ? x.trim().slice(m[0].length) : x);
        f.n = m ? +m[1] : null;
        return f;
      });
    }
    return { left: side(p[0]), right: side(p[2]), arrow: /<|⇌/.test(p[1]) ? '⇌' : '→' };
  }
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { var t = a % b; a = b; b = t; } return a; }
  function balance(eq) {
    var all = eq.left.concat(eq.right), nl = eq.left.length, keys = {};
    all.forEach(function (f) { Object.keys(f.counts).forEach(function (k) { keys[k] = 1; }); });
    var rows = Object.keys(keys).map(function (k) { return all.map(function (f, j) { return (f.counts[k] || 0) * (j < nl ? 1 : -1); }); });
    rows.push(all.map(function (f, j) { return f.charge * (j < nl ? 1 : -1); }));
    var piv = [], r = 0, n = all.length;
    for (var c = 0; c < n && r < rows.length; c++) {       // khử Gauss bằng số nguyên, mỗi hàng chia cho ước chung
      var p = -1;
      for (var i = r; i < rows.length; i++) if (rows[i][c]) { p = i; break; }
      if (p < 0) continue;
      var t = rows[p]; rows[p] = rows[r]; rows[r] = t;
      for (i = 0; i < rows.length; i++) if (i !== r && rows[i][c]) {
        var a = rows[r][c], b = rows[i][c], g = 0;
        rows[i] = rows[i].map(function (v, j) { return v * a - rows[r][j] * b; });
        g = rows[i].reduce(function (x, y) { return gcd(x, y); }, 0) || 1;
        rows[i] = rows[i].map(function (v) { return v / g; });
      }
      piv.push(c); r++;
    }
    if (piv.length !== n - 1) return { error: piv.length === n ? 'none' : 'many' };
    var free = 0;
    while (piv.indexOf(free) >= 0) free++;
    var den = piv.reduce(function (l, c, i) { var d = Math.abs(rows[i][c]) / (gcd(rows[i][c], rows[i][free]) || 1); return l * d / gcd(l, d); }, 1);
    var x = all.map(function (_, j) { var i = piv.indexOf(j); return i < 0 ? den : -rows[i][free] * den / rows[i][j]; });
    if (x.every(function (v) { return v < 0; })) x = x.map(function (v) { return -v; });
    if (!x.every(function (v) { return v > 0; })) return { error: 'none' };
    var h = x.reduce(gcd);
    return { n: x.map(function (v) { return Math.round(v / h); }) };
  }

  /* ---- Cấu hình electron ---- */
  function read(conf) {
    var out = [], m = /^\[(\w+)\]/.exec(conf);
    if (m) out = read(E.by[m[1]].conf);
    return out.concat(conf.replace(/^\[\w+\]\s*/, '').split(' ').filter(Boolean).map(function (t) { return [+t[0], L.indexOf(t[1]), +t.slice(2)]; }));
  }
  var ORDER = [];
  for (var s = 1; s <= 8; s++) for (var l = Math.min(3, s - 1); l >= 0; l--) if (s - l > l && s - l <= 7) ORDER.push([s - l, l]);
  function madelung(z) {
    var out = [];
    ORDER.forEach(function (o) { if (z > 0) { var k = Math.min(z, 4 * o[1] + 2); out.push([o[0], o[1], k]); z -= k; } });
    return out;
  }
  function byShell(a) { return a.slice().sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }); }
  function byFill(a) { return a.slice().sort(function (p, q) { return p[0] + p[1] - q[0] - q[1] || p[0] - q[0]; }); }
  function shells(z) { return read(E.list[z - 1].conf); }
  /** Ion dương: lấy electron ở n lớn nhất trước, cùng n thì ℓ lớn trước; hết lớp ngoài lõi khí hiếm mới đụng tới lõi. Ion âm: thêm theo thứ tự n + ℓ. */
  function ion(z, q) {
    var a = shells(z).map(function (x) { return x.slice(); }), m = /^\[(\w+)\]/.exec(E.list[z - 1].conf), core = {};
    if (m) shells(E.by[m[1]].z).forEach(function (x) { core[x[0] + '.' + x[1]] = 1; });
    if (q < 0) return madelung(z - q);
    for (; q > 0; q--) { var o = byShell(a).filter(function (x) { return x[2]; }).sort(function (p, r) { return (core[p[0] + '.' + p[1]] || 0) - (core[r[0] + '.' + r[1]] || 0) || r[0] - p[0] || r[1] - p[1]; })[0]; if (o) o[2]--; }
    return a.filter(function (x) { return x[2]; });
  }
  function unpaired(a) { return a.reduce(function (n, x) { var k = 2 * x[1] + 1; return n + (x[2] <= k ? x[2] : 2 * k - x[2]); }, 0); }

  /* ---- Chuẩn độ: chất phân tích (axit hoặc bazơ, một hay nhiều nấc) + titrant mạnh ---- */
  var KW = 1e-14;
  function pH(an, ti, v) {
    var base = an.kind === 'base', V = an.v + v, ca = an.c * an.v / V, ct = ti.c * v / V * (ti.n || 1), n = an.n || 1;
    var K = (an.pKa || []).map(function (p) { return Math.pow(10, -p); });   // hằng số axit của dạng proton hoá nhiều nhất trở đi
    function dissociated(h) {      // số proton trung bình đã tách khỏi một phân tử
      if (!K.length) return n;
      var term = 1, sum = 1, w = 0;
      K.forEach(function (k, i) { term *= k / h; sum += term; w += (i + 1) * term; });
      return w / sum;
    }
    function net(p) {              // điện tích dư; giảm dần theo pH
      var h = Math.pow(10, -p), q = h - KW / h;
      return base ? q + ca * (K.length ? K.length - dissociated(h) : n) - ct : q + ct - ca * dissociated(h);
    }
    var lo = -2, hi = 16;
    for (var i = 0; i < 60; i++) { var m = (lo + hi) / 2; if (net(m) > 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  function html(f) {
    if (typeof f === 'string') f = parse(f);
    return Kit.h('span', { class: 'k-chem-f' }, f.parts.map(function (p) { return p[0] === 't' ? p[1] : Kit.h(p[0] === 'b' ? 'sub' : 'sup', null, p[1]); }).concat(f.state ? [Kit.h('small', null, /\w/.test(f.state) ? '(' + f.state + ')' : f.state)] : []));
  }
  /** Cấu hình electron ra HTML: conf('[Ar] 3d6 4s2') hoặc danh sách [[n, l, k]…]. */
  function conf(c) {
    var t = typeof c === 'string' ? c.split(' ') : c.map(function (x) { return x[0] + L[x[1]] + x[2]; });
    return Kit.h('span', { class: 'k-chem-conf' }, t.map(function (x) { return x[0] === '[' ? Kit.h('span', null, x) : Kit.h('span', null, [x.slice(0, 2), Kit.h('sup', null, x.slice(2))]); }));
  }
  /** Viết công thức vào một <text> bằng tspan (dy tính theo px của cỡ chữ size). */
  function svg(node, f, size) {
    if (typeof f === 'string') f = parse(f);
    var off = node.__off || 0, s = size || 13;
    f.parts.forEach(function (p) {
      var to = p[0] === 'b' ? s * .24 : p[0] === 'p' ? -s * .36 : 0;
      Kit.viz.el('tspan', { text: p[1], dy: +(to - off).toFixed(2) || null, style: p[0] === 't' ? null : 'font-size: ' + Math.max(11, s * .72).toFixed(1) + 'px' }, node);
      off = to;
    });
    node.__off = off;       // chữ nối sau phải kéo về đường chân: energy.js
    return node;
  }
  return { parse: parse, mass: mass, hill: hill, usual: usual, prose: prose, equation: equation, balance: balance, shells: shells, madelung: madelung, ion: ion, byShell: byShell, byFill: byFill, unpaired: unpaired, L: L, ORDER: ORDER, pH: pH, html: html, conf: conf, svg: svg };
});
