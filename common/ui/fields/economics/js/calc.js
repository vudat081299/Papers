/* fields/economics/js/calc.js — phần tính của mọi component Economics, không đụng DOM. Kit.econCalc.*; bài tự kiểm: node common/ui/fields/economics/tools/check.cjs
   market(d)     cung, cầu tuyến tính: cân bằng, thuế, trợ cấp, giá trần, giá sàn, thặng dư, tổn thất vô ích
   frontier(e), standing(f, x, y), specialise(fs, X)   đường giới hạn khả năng sản xuất, chi phí cơ hội
   firm(d)       chi phí bậc ba, giá cho sẵn hoặc đường cầu của người độc quyền: sản lượng tốt nhất
   game(d)       best response, chiến lược trội, cân bằng Nash thuần và hỗn hợp, kết cục kém cả hai
   lorenz(s)     điểm của đường Lorenz, hệ số Gini
   statement(d)  báo cáo tài chính: tổng nhóm, tổng luỹ kế, đối chiếu hai vế
   cash(d), irr(flows)   quy dòng tiền về hôm nay hoặc về cuối kỳ
   circular(d)   tiền vào, tiền ra của từng khu vực */
Kit.define('econ-calc', function () {
  'use strict';
  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  function tidy(v) { return Math.abs(v) < 1e-9 ? 0 : v; }

  /* ---- Cung, cầu. Đường: {intercept, slope} của giá theo lượng P = intercept + slope·Q, hoặc {points: [[Q, P], [Q, P]]}.
     d: {demand, supply, shift: {demand, supply} (theo lượng: ở mọi mức giá, thêm ngần ấy), policy: {kind: 'none' | 'tax' | 'subsidy' | 'ceiling' | 'floor', amount}}.
     Giá trần, sàn chỉ có tác dụng khi thấp, cao hơn giá cân bằng. Khi thiếu hàng: coi như người mua trả giá cao nhất được mua; khi thừa: người bán chi phí thấp nhất được bán.
     Đường cung dưới 0 thì tính là 0. Hai điểm cùng lượng: đường thẳng đứng (co giãn 0). Trợ cấp lớn tới mức người mua trả 0: dừng ở lượng cầu khi giá bằng 0. → {Q, P, buyers, sellers (giá mỗi bên), Qd, Qs, cs, ps, gov, dwl, total, binding, free: {Q, P}, D(q), S(q), qd(p), qs(p)} */
  function curve(c, shift, side) {
    var a = c.intercept, b = c.slope;
    if (c.points) {
      var p = c.points, dq = p[1][0] - p[0][0], up = Math.abs(p[1][1] - p[0][1]);
      if (!dq) { var q = p[0][0] + (shift || 0); b = side * 1e7 * (up || 1) / Math.max(1e-9, Math.abs(p[0][0])); return { a: -b * q, b: b, q: q }; }   // thẳng đứng: đường rất dốc qua (q, 0)
      b = (p[1][1] - p[0][1]) / dq; a = p[0][1] - b * p[0][0];
    }
    return { a: a - b * (shift || 0), b: b };
  }
  function at(c) { return function (q) { return c.a + c.b * q; }; }
  function floor0(c) { return function (q) { return Math.max(0, c.a + c.b * q); }; }
  /** ∫ (f − g) từ q0 tới q1, đúng tuyệt đối với đường gãy khúc tại các mốc brk. */
  function area(f, g, q0, q1, brk) {
    if (q1 <= q0) return 0;
    var x = [q0].concat(brk.filter(function (q) { return q > q0 && q < q1; }).sort(function (a, b) { return a - b; }), q1);
    return sum(x.slice(1).map(function (b, i) { var a = x[i]; return (f(a) - g(a) + f(b) - g(b)) / 2 * (b - a); }));
  }
  function market(d) {
    var sh = d.shift || {}, D = curve(d.demand, sh.demand, -1), S = curve(d.supply, sh.supply, 1), pol = d.policy || {}, k = pol.kind || 'none', m = pol.amount || 0;
    var fd = at(D), fs = floor0(S), brk = [S.b ? -S.a / S.b : 0, D.b ? -D.a / D.b : 0];
    function qd(p) { return D.b ? Math.max(0, (p - D.a) / D.b) : p > D.a ? 0 : Infinity; }
    function qs(p) { return S.b ? Math.max(0, (p - S.a) / S.b) : p < S.a ? 0 : Infinity; }
    function cross(wedge) {                       // lượng mà cầu cao hơn cung đúng wedge
      var q = Math.max(0, (D.a - S.a - wedge) / (S.b - D.b));
      if (S.a + S.b * q < 0) q = Math.max(0, D.b ? (wedge - D.a) / D.b : 0);   // người bán chỉ cần 0: cầu dừng ở mức giá = wedge
      if (wedge < 0 && D.b && D.a + D.b * q < 0) q = Math.max(0, -D.a / D.b);
      [D, S].forEach(function (c) { if (c.q > 0 && Math.abs(q - c.q) < 1e-5 * c.q) q = c.q; });
      return tidy(q);
    }
    var Q0 = cross(0), P0 = Math.max(0, D.q ? fs(Q0) : fd(Q0)), r = { Q: Q0, buyers: P0, sellers: P0, gov: 0, binding: false };
    if (!Q0) r.buyers = r.sellers = P0 = fs(0);
    if (k === 'tax' || k === 'subsidy') {
      var w = k === 'tax' ? m : -m;
      r.Q = cross(w); r.buyers = Math.max(0, D.q && r.Q ? fs(r.Q) + w : fd(r.Q)); r.sellers = r.buyers - w; r.binding = m > 0;
      if (k === 'subsidy' && r.buyers === 0) r.sellers = Math.min(r.sellers, fs(r.Q));   // không cần trả hết mức trợ cấp
      r.gov = (r.buyers - r.sellers) * r.Q;
      if (!r.Q) { r.buyers = fd(0); r.sellers = fs(0); }
    } else if (k === 'ceiling' && m < P0) { r.Q = Math.min(qs(m), qd(m)); r.buyers = r.sellers = m; r.binding = true; }
    else if (k === 'floor' && m > P0) { r.Q = Math.min(qd(m), qs(m)); r.buyers = r.sellers = m; r.binding = true; }
    r.P = r.buyers;
    r.Qd = qd(r.buyers); r.Qs = qs(r.sellers);
    [['Qd', D], ['Qs', S]].forEach(function (x) { if (x[1].q && r[x[0]] > 0) r[x[0]] = x[1].q; });
    r.cs = D.q && r.Q ? Infinity : tidy(area(fd, function () { return r.buyers; }, 0, r.Q, brk)); r.ps = tidy(area(function () { return r.sellers; }, fs, 0, r.Q, brk));
    if (S.q) r.ps = tidy(r.sellers * r.Q);
    r.dwl = r.Q === Q0 ? 0 : D.q && r.Q < Q0 ? Infinity : tidy(r.Q < Q0 ? area(fd, fs, r.Q, Q0, brk) : area(fs, function (q) { return Math.max(0, fd(q)); }, Q0, r.Q, brk));
    r.total = tidy(r.cs + r.ps + r.gov);
    r.free = { Q: Q0, P: P0 }; r.D = fd; r.S = fs; r.qd = qd; r.qs = qs; r.demand = D; r.supply = S;
    r.elastic = { demand: D.b ? qe(r.buyers, r.Q, D.b) : -Infinity, supply: S.b ? qe(r.sellers, r.Q, S.b) : Infinity };
    if (D.q) r.elastic.demand = 0; if (S.q) r.elastic.supply = 0;
    return r;
  }
  function qe(p, q, b) { return q ? p / q / b : NaN; }   // độ co giãn tại điểm: (dQ/dP)·(P/Q)

  /* ---- PPF. e: {max: [X, Y], bow} đường (x/X)^bow + (y/Y)^bow = 1 (bow 1: thẳng, 2: cung elip), hoặc {points: [[x, y]…]} nối các điểm đã cho.
     → {X, Y, y(x), cost(x): số Y phải bỏ để thêm một X từ chỗ ấy, back(x): số X phải bỏ để thêm một Y (khác nhau ở chỗ gãy khúc; NaN, ∞ khi không thêm được), pts} */
  function frontier(e, grow) {
    var g = grow || [1, 1];
    if (e.points) {
      var p = e.points.map(function (q) { return [q[0] * g[0], q[1] * g[1]]; }).sort(function (a, b) { return a[0] - b[0]; }), n = p.length;
      var seg = function (x) { for (var i = 1; i < n - 1; i++) if (x < p[i][0] - 1e-9) return i; return n - 1; };
      var sl = function (i) { return (p[i][1] - p[i - 1][1]) / (p[i][0] - p[i - 1][0]); };
      return { X: p[n - 1][0], Y: p[0][1], pts: p, y: function (x) { var i = seg(x); return p[i - 1][1] + sl(i) * (x - p[i - 1][0]); }, cost: function (x) { return x >= p[n - 1][0] - 1e-9 ? NaN : tidy(-sl(seg(x))); }, back: function (x) { if (x <= p[0][0] + 1e-9) return NaN; for (var i = 1; i < n - 1; i++) if (x <= p[i][0] + 1e-9) break; return -1 / sl(i); } };
    }
    var X = e.max[0] * g[0], Y = e.max[1] * g[1], b = e.bow || 1;
    function cost(x) { if (b === 1) return Y / X; var u = x / X; return u >= 1 ? Infinity : Y / X * Math.pow(u, b - 1) * Math.pow(1 - Math.pow(u, b), 1 / b - 1); }
    return { X: X, Y: Y, y: function (x) { return Y * Math.pow(Math.max(0, 1 - Math.pow(x / X, b)), 1 / b); },
      cost: cost, back: function (x) { return 1 / cost(x); } };
  }
  /** 'on' trên đường, 'in' bên trong (còn dư nguồn lực), 'out' ngoài tầm. tol: sai số theo phần của Y. */
  function standing(f, x, y, tol) {
    if (x > f.X * (1 + 1e-9)) return 'out';
    var k = y - f.y(x), t = (tol || 1e-6) * f.Y;
    return Math.abs(k) <= t ? 'on' : k < 0 ? 'in' : 'out';
  }

  /** Phân công theo lợi thế so sánh: giữ nguyên tổng X, giao X cho nơi có chi phí cơ hội thấp nhất trước → [x của từng nền kinh tế]. Chỉ đúng khi đường thẳng (chi phí không đổi). */
  function specialise(fs, totalX) {
    var out = fs.map(function () { return 0; }), left = totalX;
    fs.map(function (f, i) { return i; }).sort(function (a, b) { return fs[a].cost(0) - fs[b].cost(0); }).forEach(function (i) { out[i] = Math.min(fs[i].X, left); left = tidy(left - out[i]); });
    return out;
  }

  /* ---- Hãng. d.cost {fixed, linear, quadratic, cubic}: TC = F + a·Q + b·Q² + c·Q³ (c ≥ 0). Giá cho sẵn: d.price; độc quyền: d.demand {intercept, slope} (P = A + B·Q, B < 0).
     Tối ưu: MR = MC ở nhánh MC đang lên, rồi so với đóng cửa (P < AVC thì Q = 0). → {Q, P, mc, atc, avc, mr, d (hàm), profit, state: 'profit' | 'break-even' | 'loss' | 'shut', minAvc, minAtc, comp (độc quyền: Q khi P = MC), waste(q), dwl = waste(Q)} */
  function firm(d) {
    var c = d.cost, F = c.fixed || 0, a = c.linear || 0, b = c.quadratic || 0, k = c.cubic || 0, mono = !!d.demand;
    var A = mono ? d.demand.intercept : d.price, B = mono ? d.demand.slope : 0;
    var o = { mono: mono, fixed: F,
      vc: function (q) { return a * q + b * q * q + k * q * q * q; }, tc: function (q) { return F + o.vc(q); },
      mc: function (q) { return a + 2 * b * q + 3 * k * q * q; }, avc: function (q) { return a + b * q + k * q * q; }, atc: function (q) { return q > 0 ? F / q + o.avc(q) : Infinity; }, afc: function (q) { return q > 0 ? F / q : Infinity; },
      p: function (q) { return A + B * q; }, mr: function (q) { return A + 2 * B * q; } };
    function root(m) {                            // MC(q) = A + m·B·q, nghiệm lớn
      var u = 3 * k, v = 2 * b - m * B, w = a - A;
      if (!u) return v > 0 ? Math.max(0, -w / v) : 0;
      var disc = v * v - 4 * u * w;
      return disc < 0 ? 0 : Math.max(0, (-v + Math.sqrt(disc)) / (2 * u));
    }
    o.profit = function (q) { return o.p(q) * q - o.tc(q); };
    o.qAvc = k ? Math.max(0, -b / (2 * k)) : 0; o.minAvc = o.avc(o.qAvc);
    var lo = Math.max(1e-6, o.qAvc), hi = Math.max(1, lo);
    while (o.mc(hi) < o.atc(hi) && hi < 1e9) hi *= 2;   // đáy ATC: MC cắt ATC
    for (var i = 0; i < 100; i++) { var m = (lo + hi) / 2; if (o.mc(m) < o.atc(m)) lo = m; else hi = m; }
    o.qAtc = F || k ? (lo + hi) / 2 : 0; o.minAtc = o.qAtc ? o.atc(o.qAtc) : a;
    var q = root(2);
    if (q > 0 && o.p(q) < o.avc(q) - 1e-9) q = 0;
    o.Q = q; o.P = q || !mono ? o.p(q) : NaN; o.best = o.profit(q);
    o.state = !q ? 'shut' : Math.abs(o.best) < 1e-6 * Math.max(1, o.tc(q)) ? 'break-even' : o.best > 0 ? 'profit' : 'loss';
    if (mono) {
      o.comp = root(1);
      o.waste = function (x) { return tidy((o.p(x) + o.p(o.comp)) / 2 * (o.comp - x) - (o.vc(o.comp) - o.vc(x))); };   // ∫ (cầu − MC) từ x tới comp
      o.dwl = o.waste(q);
    }
    return o;
  }

  /* ---- Trò chơi hai người. d: {payoffs: [[[a, b]…]…]} hàng là chiến lược của người 1. a, b càng lớn càng tốt.
     → {brRow[r][c], brCol[r][c] (ô ấy là phản ứng tốt nhất), nash: [[r, c]…], domRow, domCol (chiến lược trội chặt, hoặc −1), weakRow, weakCol (trội yếu: không bao giờ kém, có lúc hơn mỗi chiến lược khác; −1 khi đã có trội chặt), better: [[r, c] cả hai cùng lợi hơn Nash duy nhất], mixed: {p, q, row, col} | null (2 × 2)} */
  function game(d) {
    var M = d.payoffs, R = M.length, C = M[0].length, eps = 1e-9, r, c;
    var brRow = M.map(function (row, r) { return row.map(function (x, c) { return M.every(function (o) { return o[c][0] <= x[0] + eps; }); }); });
    var brCol = M.map(function (row) { return row.map(function (x) { return row.every(function (o) { return o[1] <= x[1] + eps; }); }); });
    var nash = [];
    for (r = 0; r < R; r++) for (c = 0; c < C; c++) if (brRow[r][c] && brCol[r][c]) nash.push([r, c]);
    function dom(n, m, u, weak) {
      for (var i = 0; i < n; i++) {
        var ok = true;
        for (var j = 0; j < n && ok; j++) if (j !== i) {
          var more = 0, less = 0;
          for (var k = 0; k < m; k++) { var v = u(i, k) - u(j, k); if (v > eps) more++; else if (v < -eps) less++; }
          ok = weak ? more > 0 && !less : more === m;
        }
        if (ok) return i;
      }
      return -1;
    }
    function ur(i, k) { return M[i][k][0]; }
    function uc(i, k) { return M[k][i][1]; }
    var out = { brRow: brRow, brCol: brCol, nash: nash, domRow: dom(R, C, ur), domCol: dom(C, R, uc), better: [], mixed: null };
    out.weakRow = out.domRow < 0 ? dom(R, C, ur, true) : -1; out.weakCol = out.domCol < 0 ? dom(C, R, uc, true) : -1;
    if (nash.length === 1) for (r = 0; r < R; r++) for (c = 0; c < C; c++) {
      var n = M[nash[0][0]][nash[0][1]], x = M[r][c];
      if (x[0] > n[0] + eps && x[1] > n[1] + eps) out.better.push([r, c]);
    }
    if (R === 2 && C === 2) {   // p: xác suất hàng 1 làm người 2 thấy hai cột như nhau; q: xác suất cột 1 làm người 1 thấy hai hàng như nhau
      var dq = M[0][0][0] - M[1][0][0] - M[0][1][0] + M[1][1][0], dp = M[0][0][1] - M[0][1][1] - M[1][0][1] + M[1][1][1];
      var q = (M[1][1][0] - M[0][1][0]) / dq, p = (M[1][1][1] - M[1][0][1]) / dp;
      if (dq && dp && p > eps && p < 1 - eps && q > eps && q < 1 - eps)
        out.mixed = { p: p, q: q, row: q * M[0][0][0] + (1 - q) * M[0][1][0], col: p * M[0][0][1] + (1 - p) * M[1][0][1] };
    }
    return out;
  }

  /* ---- Lorenz. s: {shares: [phần của từng nhóm bằng nhau, nghèo → giàu]} hoặc {values: [thu nhập từng người, hộ]}; tax: phần thu rồi chia đều (0…1).
     Gini = 1 − 2·diện tích dưới đường gấp khúc. Dữ liệu theo nhóm: chênh lệch trong nhóm bị bỏ qua nên là cận dưới. → {pts: [[p, L]…], gini, at(p), shares} */
  function lorenz(s, tax) {
    var v = (s.shares || s.values).slice().sort(function (a, b) { return a - b; }), T = sum(v), n = v.length, t = tax || 0, acc = 0, pts = [[0, 0]];
    var sh = v.map(function (x) { return (1 - t) * x / T + t / n; });
    sh.forEach(function (x, i) { acc += x; pts.push([(i + 1) / n, acc]); });
    pts[n][1] = 1;
    var A = sum(sh.map(function (_, i) { return (pts[i][1] + pts[i + 1][1]) / 2 / n; }));
    return { pts: pts, shares: sh, n: n, gini: tidy(1 - 2 * A), at: function (p) { var i = Math.min(n - 1, Math.floor(p * n + 1e-9)); return pts[i][1] + (p * n - i) * sh[i]; } };
  }

  /* ---- Báo cáo tài chính. Dòng: {label, values: [mỗi kỳ một số]} | {label, items: [dòng…]} (tổng của các dòng con) | {total: 'Tên'} (cộng dồn mọi dòng cùng cấp phía trên).
     d.lines: một báo cáo cộng dồn. d.sides: hai dòng có items phải bằng nhau (bảng cân đối). Chi phí ghi số âm.
     → {rows: [{id, label, depth, values, from, to (mỗi kỳ: dòng này đưa tổng luỹ kế từ đâu tới đâu), kind: 'line' | 'group' | 'total', parent, feeds: [id…]}], diff: [vế 1 − vế 2 mỗi kỳ] | null} */
  function statement(d) {
    var rows = [], n = d.periods.length;
    function add(a, b) { return a.map(function (v, i) { return tidy(v + b[i]); }); }
    function zero() { return Array.apply(null, Array(n)).map(function () { return 0; }); }
    function walk(list, depth, parent, off) {
      var run = zero(), ids = [];
      list.forEach(function (it) {
        var row = { id: rows.length, depth: depth, parent: parent, note: it.note };
        rows.push(row);
        if (it.total != null) { row.kind = 'total'; row.label = it.total; row.values = run.slice(); row.feeds = ids.slice(); row.from = off; row.to = add(off, run); return; }
        row.label = it.label;
        if (it.items) { var g = walk(it.items, depth + 1, row.id, add(off, run)); row.kind = 'group'; row.values = g.run; row.feeds = g.ids; }
        else { row.kind = 'line'; row.values = it.values.slice(); row.feeds = []; }
        row.from = add(off, run); run = add(run, row.values); row.to = add(off, run); ids.push(row.id);
      });
      return { run: run, ids: ids };
    }
    var ends = [];
    (d.sides || []).forEach(function (s) { var i = rows.length; walk([s], 0, null, zero()); rows[i].side = true; ends.push(rows[i].values); });
    if (d.lines) walk(d.lines, 0, null, zero());
    return { rows: rows, diff: ends.length === 2 ? ends[0].map(function (v, i) { return tidy(+(v - ends[1][i]).toFixed(6)); }) : null };
  }

  /* ---- Dòng tiền. d: {flows: [số của kỳ 0, 1, 2…], rate (mỗi năm), compounding (số lần nhập lãi mỗi kỳ, mặc định 1), at: 'start' | 'end'}.
     → {rows: [{t, flow, factor, value}], total, growth (1 + lãi thực mỗi kỳ), irr, irrs (mọi mức lãi suất làm NPV = 0), changes (số lần đổi dấu)} */
  function cash(d) {
    var m = d.compounding || 1, g = Math.pow(1 + d.rate / m, m), T = d.flows.length - 1, end = d.at === 'end';
    var rows = d.flows.map(function (c, t) { var k = end ? Math.pow(g, T - t) : Math.pow(g, -t); return { t: t, flow: c, factor: k, value: c * k }; });
    var s = d.flows.filter(Boolean).map(Math.sign);
    return { rows: rows, total: sum(rows.map(function (r) { return r.value; })), growth: g, irr: irr(d.flows), irrs: irrs(d.flows), changes: s.filter(function (v, i) { return i && v !== s[i - 1]; }).length };
  }
  /** Lãi suất làm NPV = 0; null khi dòng tiền không đổi dấu, hoặc đổi dấu nhiều hơn một lần (có thể có nhiều nghiệm). */
  function irr(f) {
    var s = f.filter(Boolean).map(Math.sign);
    if (s.filter(function (v, i) { return i && v !== s[i - 1]; }).length !== 1) return null;
    function npv(r) { return sum(f.map(function (c, t) { return c * Math.pow(1 + r, -t); })) * s[0]; }
    var lo = -.99, hi = 1;
    while (npv(hi) < 0 && hi < 1e6) hi *= 2;
    if (npv(lo) > 0) return null;
    for (var i = 0; i < 200; i++) { var m = (lo + hi) / 2; if (npv(m) < 0) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }

  /** Mọi IRR > −100%, tăng dần. NPV là đa thức của x = 1 / (1 + r): giữa hai cực trị liền nhau có nhiều nhất một nghiệm. */
  function irrs(f) {
    var big = Math.max.apply(null, f.map(Math.abs));
    function roots(p) {   // nghiệm dương của p[0] + p[1]x + …
      while (p.length > 1 && !p[p.length - 1]) p = p.slice(0, -1);
      while (p.length > 1 && !p[0]) p = p.slice(1);
      if (p.length < 2) return [];
      function v(x) { return p.reduceRight(function (s, c) { return s * x + c; }, 0); }
      var top = 1 + Math.max.apply(null, p.slice(0, -1).map(function (c) { return Math.abs(c / p[p.length - 1]); }));
      var x = [0].concat(roots(p.slice(1).map(function (c, i) { return c * (i + 1); })), top), out = [];
      for (var i = 1; i < x.length; i++) {
        var a = x[i - 1], b = x[i], s = v(a);
        if (i < x.length - 1 && Math.abs(v(b)) < 1e-9 * big) { out.push(b); continue; }   // chạm trục ở cực trị: nghiệm kép
        if (!s || s * v(b) >= 0 || i > 1 && Math.abs(s) < 1e-9 * big) continue;
        for (var k = 0; k < 200; k++) { var m = (a + b) / 2; if (v(m) * s > 0) a = m; else b = m; }
        out.push((a + b) / 2);
      }
      return out;
    }
    return big ? roots(f).map(function (x) { return 1 / x - 1; }).sort(function (a, b) { return a - b; }) : [];
  }

  /* ---- Vòng chu chuyển. flows: [{from, to, value}] (chỉ dòng tiền). → {tên: {in, out, net}} */
  function circular(names, flows) {
    var o = {};
    names.forEach(function (n) { o[n] = { in: 0, out: 0, net: 0 }; });
    flows.forEach(function (f) { if (typeof f.value !== 'number') return; o[f.from].out += f.value; o[f.to].in += f.value; });
    names.forEach(function (n) { o[n].net = tidy(o[n].in - o[n].out); });
    return o;
  }

  return { sum: sum, market: market, frontier: frontier, standing: standing, specialise: specialise, firm: firm, game: game, lorenz: lorenz, statement: statement, cash: cash, irr: irr, irrs: irrs, circular: circular };
});
