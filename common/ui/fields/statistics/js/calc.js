/* fields/statistics/js/calc.js — phần tính của bộ Statistics, không đụng DOM: Kit.statCalc. So với scipy: node common/ui/fields/statistics/tools/check.cjs
   C.dist(tên, tham số) → {id, name, discrete, lo, hi, mean, sd, f(x), tails(x), inv(p, q), P(kiểu, a, b), cut(kiểu, p), open(kiểu, {a, b, p})}; ném {bad: 'câu báo'} khi tham số sai.
     tails(x) = [P(X ≤ x), P(X > x)], mỗi đuôi tính riêng nên đuôi xa vẫn đủ chữ số. inv(p, q): x nhỏ nhất có P(X ≤ x) ≥ p (q = 1 − p, đưa vào khi biết chính xác).
     kiểu: 'left' P(X ≤ b) · 'right' P(X ≥ a) · 'between' P(a ≤ X ≤ b) · 'outside' P(X ≤ a) + P(X ≥ b). Q(kiểu, a, b) = 1 − P, tính riêng nên không mất chữ số. cut: [a, b] ứng với xác suất p, outside chia đều hai đuôi.
     Rời rạc hiếm khi có đúng p: left, right, outside lấy vùng lớn nhất có xác suất ≤ p (mỗi đuôi ≤ p / 2 với outside), between lấy khoảng có xác suất ≥ p.
     open: [a, b] lúc mở hình; thiếu cả a, b, p thì giữa 95% hoặc đuôi 5%. Đầu không dùng (a của left, b của right) chỉ để điền ô, không được đổi đầu đang dùng.
   C.DISTS   danh mục: {id: {name, params: [{key, label, value, min, max, step, int}], …}}
   C.sampler(d) → rút(u): phân vị nhanh để mô phỏng, u ngẫu nhiên trong (0, 1)
   C.known(obj, [tên…], chỗ): ném {bad} khi có trường không biết, để gõ nhầm tên thì hình báo chứ không lặng lẽ dùng mặc định
   C.summary(mảng) → {n, mean, sd, median, min, max}; C.quantile(mảng đã xếp, p) kiểu 7 (như R, NumPy). C.scores(n): vị trí Q–Q (như ppoints của R)
   C.test(dữ liệu) → kết quả kiểm định t, hai tỉ lệ, chi-square, ANOVA (dạng ở js/test.js). C.power, C.sampleSize: kiểm định z hai đường H0, H1.
   C.betaPost, C.normalPost: cập nhật Bayes. C.wald, C.wilson: khoảng cho tỉ lệ. */
Kit.define('stat-calc', function () {
  'use strict';
  var C = {}, LN2PI = Math.log(2 * Math.PI), EPS = 2.3e-16;
  function bad(msg) { throw { bad: msg }; }
  function num(v) { return typeof v === 'number' && isFinite(v); }
  C.isNum = num;
  C.known = function (o, keys, where) {
    if (o == null) return;
    if (typeof o !== 'object' || Array.isArray(o)) bad(where + ' cần là một nhóm trường trong { }.');
    Object.keys(o).forEach(function (k) { if (keys.indexOf(k) < 0) bad(where + ': không có "' + k + '". Dùng: ' + keys.join(', ') + '.'); });
  };

  /* ---------- Hàm đặc biệt. Tiền tố tính theo cách của Loader (stirlerr, bd0) để tham số lớn không mất chữ số. ---------- */
  var LZ = [57.156235665862923517, -59.597960355475491248, 14.136097974741747174, -.49191381609762019978, .33994649984811888699e-4, .46523628927048575665e-4, -.98374475304879564677e-4,
    .15808870322491248884e-3, -.21026444172410488319e-3, .21743961811521264320e-3, -.16431810653676389022e-3, .84418223983852743293e-4, -.26190838401581408670e-4, .36899182659531541362e-5];
  function lgamma(x) {
    var t = x + 5.2421875, s = .99999999999999709182;
    for (var j = 0; j < 14; j++) s += LZ[j] / (x + j + 1);
    return (x + .5) * Math.log(t) - t + Math.log(2.5066282746310005 * s / x);
  }
  C.lgamma = lgamma;
  /** ln Γ(x + 1) − [(x + ½) ln x − x + ½ ln 2π] */
  function stirlerr(x) {
    if (x < 16) return lgamma(x + 1) - (x + .5) * Math.log(x) + x - LN2PI / 2;
    var y = x * x;
    return (1 / 12 - (1 / 360 - (1 / 1260 - (1 / 1680 - 1 / 1188 / y) / y) / y) / y) / x;
  }
  /** x ln(x / m) + m − x, không mất chữ số khi x gần m. */
  function bd0(x, m) {
    if (Math.abs(x - m) < .1 * (x + m)) {
      var v = (x - m) / (x + m), s = (x - m) * v, e = 2 * x * v, v2 = v * v;
      for (var j = 1; j < 1000; j++) { e *= v2; var s1 = s + e / (2 * j + 1); if (s1 === s) return s1; s = s1; }
    }
    return x * Math.log(x / m) + m - x;
  }
  /** ln của e^−m m^x / Γ(x + 1), x thực. */
  function lpois(x, m) { return x <= 0 ? (x === 0 ? -m : -Infinity) : m <= 0 ? -Infinity : -stirlerr(x) - bd0(x, m) - .5 * (LN2PI + Math.log(x)); }
  /** ln của Γ(n+1) / Γ(x+1) Γ(n−x+1) · p^x q^(n−x), x thực. */
  function lbinom(x, n, p, q) {
    if (p <= 0) return x === 0 ? 0 : -Infinity;
    if (q <= 0) return x === n ? 0 : -Infinity;
    if (x < 0 || x > n) return -Infinity;
    if (x === 0) return n === 0 ? 0 : p < .1 ? -bd0(n, n * q) - n * p : n * Math.log(q);
    if (x === n) return q < .1 ? -bd0(n, n * p) - n * q : n * Math.log(p);
    return stirlerr(n) - stirlerr(x) - stirlerr(n - x) - bd0(x, n * p) - bd0(n - x, n * q) + .5 * (Math.log(n) - LN2PI - Math.log(x) - Math.log(n - x));
  }
  /** Gamma không đầy đủ, chuẩn hoá: [P(a, x), Q(a, x)]. */
  function igamma(a, x) {
    if (!(x > 0)) return [0, 1];
    if (x === Infinity) return [1, 0];
    var pre = Math.exp(lpois(a, x)), s, t, i;
    if (x < a + 1) {
      s = t = 1;
      for (i = 1; i < 1e5; i++) { t *= x / (a + i); s += t; if (t < s * EPS) break; }
      s *= pre; return [s, 1 - s];
    }
    var b = x + 1 - a, c = 1e300, d = 1 / b, h = d;
    for (i = 1; i < 1e5; i++) {
      var an = -i * (i - a); b += 2;
      d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300;
      d = 1 / d; t = d * c; h *= t; if (Math.abs(t - 1) < EPS * 2) break;
    }
    h *= pre * a; return [1 - h, h];
  }
  function betacf(a, b, x) {
    var c = 1, d = 1 - (a + b) * x / (a + 1), h;
    if (Math.abs(d) < 1e-300) d = 1e-300; d = 1 / d; h = d;
    for (var m = 1; m < 1e5; m++) {
      var m2 = 2 * m, k = m * (b - m) * x / ((a + m2 - 1) * (a + m2));
      d = 1 + k * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + k / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; h *= d * c;
      k = -(a + m) * (a + b + m) * x / ((a + m2) * (a + m2 + 1));
      d = 1 + k * d; if (Math.abs(d) < 1e-300) d = 1e-300; c = 1 + k / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; k = d * c; h *= k;
      if (Math.abs(k - 1) < EPS * 2) break;
    }
    return h;
  }
  /** Beta không đầy đủ, chuẩn hoá: [I_x(a, b), 1 − I_x(a, b)]; y = 1 − x đưa vào riêng để x gần 1 không mất chữ số. */
  function ibeta(a, b, x, y) {
    if (!(x > 0)) return [0, 1];
    if (!(y > 0)) return [1, 0];
    var pre = Math.exp(lbinom(a, a + b, x, y)) * (a * b / (a + b)), v;
    if (x < (a + 1) / (a + b + 2)) { v = pre * betacf(a, b, x) / a; return [v, 1 - v]; }
    v = pre * betacf(b, a, y) / b; return [1 - v, v];
  }
  C.igamma = igamma; C.ibeta = ibeta;
  function znorm(z) { if (!z) return [.5, .5]; var g = igamma(.5, z * z / 2), s = g[1] / 2; return z > 0 ? [.5 + g[0] / 2, s] : [s, .5 + g[0] / 2]; }

  /* ---------- Phân phối ---------- */
  function P(key, label, value, o) { return Object.assign({ key: key, label: label, value: value, step: 1 }, o); }
  var pos = { gt: 0 }, prob = { min: 0, max: 1, step: .05 }, cnt = { min: 1, max: 1e6, int: true };
  function df(k, l, v) { return P(k, l, v, { gt: 0, max: 1e7 }); }
  C.DISTS = {
    normal: { name: 'Normal', params: [P('mean', 'Mean μ', 0), P('sd', 'SD σ', 1, pos)], make: function (q) {
      var m = q.mean, s = q.sd;
      return { lo: -Infinity, hi: Infinity, mean: m, sd: s, f: function (x) { var u = (x - m) / s; return Math.exp(-u * u / 2 - LN2PI / 2) / s; }, tails: function (x) { return znorm((x - m) / s); } };
    } },
    t: { name: 'Student’s t', params: [df('df', 'df', 9)], make: function (q) {
      var v = q.df, l0 = -tconst(v);
      return { lo: -Infinity, hi: Infinity, mean: v > 1 ? 0 : NaN, sd: v > 2 ? Math.sqrt(v / (v - 2)) : v > 1 ? Infinity : NaN,
        f: function (x) { x = Math.abs(x); return Math.exp(l0 - (v + 1) / 2 * (x > 1e100 ? 2 * Math.log(x) - Math.log(v) : Math.log1p(x * x / v))); },
        tails: function (x) {
          if (!x) return [.5, .5];
          var r = x * x / v, b = Math.abs(x) < 1e100 ? ibeta(v / 2, .5, 1 / (1 + r), r / (1 + r)) : [2 * Math.exp(l0 + (v + 1) / 2 * Math.log(v) - Math.log(v) - v * Math.log(Math.abs(x))), 1];   // đuôi luỹ thừa, x² tràn số
          return x > 0 ? [.5 + b[1] / 2, b[0] / 2] : [b[0] / 2, .5 + b[1] / 2];
        } };
    } },
    chi2: { name: 'Chi-square', params: [df('df', 'df', 4)], make: function (q) {
      var v = q.df, a = v / 2;
      return { lo: 0, hi: Infinity, mean: v, sd: Math.sqrt(2 * v), f: function (x) { return x < 0 ? 0 : !x ? (v < 2 ? Infinity : v === 2 ? .5 : 0) : Math.exp(lpois(a, x / 2)) * a / x; }, tails: function (x) { return igamma(a, x / 2); } };
    } },
    f: { name: 'F', params: [df('df1', 'df₁', 3), df('df2', 'df₂', 20)], make: function (q) {
      var a = q.df1, b = q.df2;
      function split(x) { var r = a / b * x; return isFinite(r) ? [1 / (1 + r), r / (1 + r)] : [0, 1]; }
      return { lo: 0, hi: Infinity, mean: b > 2 ? b / (b - 2) : Infinity, sd: b > 4 ? Math.sqrt(2 * b * b * (a + b - 2) / (a * (b - 2) * (b - 2) * (b - 4))) : b > 2 ? Infinity : NaN,
        f: function (x) { if (x < 0) return 0; if (!x) return a < 2 ? Infinity : a === 2 ? 1 : 0; var s = split(x), h = a / 2 + b / 2; return Math.exp(lbinom(a / 2, h, s[1], s[0])) * (a * b / 4 / h) / x; },
        tails: function (x) { if (!(x > 0)) return [0, 1]; var s = split(x), i = ibeta(b / 2, a / 2, s[0], s[1]); return [i[1], i[0]]; } };
    } },
    binomial: { name: 'Binomial', discrete: true, params: [P('n', 'Trials n', 20, cnt), P('p', 'Success p', .5, prob)], make: function (q) {
      var n = q.n, p = q.p;
      return { lo: 0, hi: n, mean: n * p, sd: Math.sqrt(n * p * (1 - p)), f: function (k) { return Math.exp(lbinom(k, n, p, 1 - p)); }, tails: function (k) { return k < 0 ? [0, 1] : k >= n ? [1, 0] : ibeta(n - k, k + 1, 1 - p, p); } };
    } },
    poisson: { name: 'Poisson', discrete: true, params: [P('mean', 'Mean λ', 4, { gt: 0, max: 1e6 })], make: function (q) {
      var m = q.mean;
      return { lo: 0, hi: Infinity, mean: m, sd: Math.sqrt(m), f: function (k) { return k < 0 ? 0 : Math.exp(lpois(k, m)); }, tails: function (k) { if (k < 0) return [0, 1]; var g = igamma(k + 1, m); return [g[1], g[0]]; } };
    } },
    geometric: { name: 'Geometric', discrete: true, params: [P('p', 'Success p', .2, { gt: 0, max: 1, step: .05 })], make: function (q) {
      var p = q.p, l = Math.log1p(-p);
      return { lo: 1, hi: p === 1 ? 1 : Infinity, mean: 1 / p, sd: Math.sqrt(1 - p) / p, f: function (k) { return k < 1 ? 0 : p === 1 ? (k === 1 ? 1 : 0) : p * Math.exp((k - 1) * l); }, tails: function (k) { return k < 1 ? [0, 1] : p === 1 ? [1, 0] : [-Math.expm1(k * l), Math.exp(k * l)]; } };
    } },
    negbinomial: { name: 'Negative binomial', discrete: true, params: [P('r', 'Successes r', 3, cnt), P('p', 'Success p', .4, { gt: 0, max: 1, step: .05 })], make: function (q) {
      var r = q.r, p = q.p;   // số lần thử tới lần thành công thứ r
      return { lo: r, hi: p === 1 ? r : Infinity, mean: r / p, sd: Math.sqrt(r * (1 - p)) / p, f: function (k) { return k < r ? 0 : Math.exp(lbinom(r, k, p, 1 - p)) * r / k; }, tails: function (k) { return k < r ? [0, 1] : p === 1 ? [1, 0] : ibeta(r, k - r + 1, p, 1 - p); } };
    } },
    hypergeometric: { name: 'Hypergeometric', discrete: true, params: [P('N', 'Population N', 50, { min: 1, max: 1e5, int: true }), P('K', 'Successes K', 12, { min: 0, max: 1e5, int: true }), P('n', 'Draws n', 10, { min: 1, max: 1e5, int: true })], make: function (q) {
      var N = q.N, K = q.K, n = q.n, p = n / N, lo = Math.max(0, n + K - N), hi = Math.min(n, K), cum, up;
      if (K > N || n > N) bad('Hypergeometric: "K" và "n" không được lớn hơn "N".');
      function f(k) { return k < lo || k > hi ? 0 : Math.exp(lbinom(k, K, p, 1 - p) + lbinom(n - k, N - K, p, 1 - p) - lbinom(n, N, p, 1 - p)); }
      function build() { var i, s = 0; cum = []; up = []; for (i = lo; i <= hi; i++) cum.push(s += f(i)); for (i = hi, s = 0; i >= lo; i--) { up[i - lo] = s; s += f(i); } }
      return { lo: lo, hi: hi, mean: n * K / N, sd: N > 1 ? Math.sqrt(n * K / N * (1 - K / N) * (N - n) / (N - 1)) : 0, f: f, tails: function (k) { if (k < lo) return [0, 1]; if (k >= hi) return [1, 0]; if (!cum) build(); return [cum[k - lo], up[k - lo]]; } };
    } },
    exponential: { name: 'Exponential', params: [P('rate', 'Rate λ', 1, { gt: 0, step: .1 })], make: function (q) {
      var r = q.rate;
      return { lo: 0, hi: Infinity, mean: 1 / r, sd: 1 / r, f: function (x) { return x < 0 ? 0 : r * Math.exp(-r * x); }, tails: function (x) { return x <= 0 ? [0, 1] : [-Math.expm1(-r * x), Math.exp(-r * x)]; } };
    } },
    uniform: { name: 'Uniform', params: [P('min', 'Minimum', 0), P('max', 'Maximum', 1)], make: function (q) {
      var a = q.min, b = q.max; if (!(b > a)) bad('Uniform: "max" phải lớn hơn "min".');
      return { lo: a, hi: b, mean: (a + b) / 2, sd: (b - a) / Math.sqrt(12), f: function (x) { return x < a || x > b ? 0 : 1 / (b - a); }, tails: function (x) { return x <= a ? [0, 1] : x >= b ? [1, 0] : [(x - a) / (b - a), (b - x) / (b - a)]; } };
    } },
    gamma: { name: 'Gamma', params: [P('shape', 'Shape k', 3, pos), P('rate', 'Rate λ', 1, { gt: 0, step: .1 })], make: function (q) {
      var a = q.shape, r = q.rate;
      return { lo: 0, hi: Infinity, mean: a / r, sd: Math.sqrt(a) / r, f: function (x) { return x < 0 ? 0 : !x ? (a < 1 ? Infinity : a === 1 ? r : 0) : Math.exp(lpois(a, r * x)) * a / x; }, tails: function (x) { return igamma(a, r * x); } };
    } },
    beta: { name: 'Beta', params: [P('a', 'Shape α', 3, pos), P('b', 'Shape β', 5, pos)], make: function (q) {
      var a = q.a, b = q.b, n = a + b;
      return { lo: 0, hi: 1, mean: a / n, sd: Math.sqrt(a * b / (n + 1)) / n,
        f: function (x) { if (x < 0 || x > 1) return 0; if (!x) return a < 1 ? Infinity : a === 1 ? b : 0; if (x === 1) return b < 1 ? Infinity : b === 1 ? a : 0; return Math.exp(lbinom(a, n, x, 1 - x)) * (a * b / n) / x / (1 - x); },
        tails: function (x) { return ibeta(a, b, x, 1 - x); } };
    } },
    lognormal: { name: 'Lognormal', params: [P('mu', 'Mean of ln X', 0), P('sigma', 'SD of ln X', .5, { gt: 0, step: .1 })], make: function (q) {
      var m = q.mu, s = q.sigma, v = Math.exp(m + s * s / 2);
      return { lo: 0, hi: Infinity, mean: v, sd: v * Math.sqrt(Math.expm1(s * s)), f: function (x) { if (x <= 0) return 0; var u = (Math.log(x) - m) / s; return Math.exp(-u * u / 2 - LN2PI / 2) / (s * x); }, tails: function (x) { return x <= 0 ? [0, 1] : znorm((Math.log(x) - m) / s); } };
    } }
  };
  /** −ln của hằng số chuẩn hoá mật độ t; v lớn thì hiệu hai lgamma mất chữ số nên dùng chuỗi của Γ(x + ½) / Γ(x). */
  function tconst(v) {
    var x = v / 2, r = 1 / x, g = v <= 100 ? lgamma(x + .5) - lgamma(x) : .5 * Math.log(x) + r * (-1 / 8 + r * r * (1 / 192 + r * r * (-1 / 640 + r * r * 17 / 14336)));
    return .5 * Math.log(v * Math.PI) - g;
  }

  C.dist = function (id, q) {
    var D = C.DISTS[id]; if (!D) bad('Không có phân phối "' + id + '". Chọn: ' + Object.keys(C.DISTS).join(', ') + '.');
    var v = {}; C.known(q, D.params.map(function (p) { return p.key; }), D.name);
    D.params.forEach(function (p) {
      var x = v[p.key] = (q || {})[p.key] == null ? p.value : q[p.key];
      var ok = num(x) && (p.gt == null || x > p.gt) && (p.min == null || x >= p.min) && (p.max == null || x <= p.max) && (!p.int || x === Math.round(x));
      if (!ok) bad(D.name + ': "' + p.key + '" cần ' + (p.int ? 'số nguyên' : 'số') + (p.gt != null ? ' lớn hơn ' + p.gt : p.min != null ? ' từ ' + p.min : '') + (p.max != null ? (p.gt != null ? ', tối đa ' : ' tới ') + p.max : '') + '.');
    });
    var d = D.make(v), disc = !!D.discrete, tails0 = d.tails;
    d.id = id; d.name = D.name; d.discrete = disc; d.params = v;
    if (disc) d.tails = function (x) { return tails0(Math.floor(x + 1e-9)); };
    /** x nhỏ nhất có P(X ≤ x) ≥ p; so ở đuôi nhỏ hơn. */
    d.inv = function (p, q) {
      if (q == null) q = 1 - p;
      if (p <= 0) return d.lo; if (q <= 0) return d.hi;
      var low = p <= q, slack = disc ? 1e-13 : 0;
      function reach(x) { var t = d.tails(x); return low ? t[0] >= p * (1 - slack) : t[1] <= q * (1 + slack); }
      var a, b, m, i, c = num(d.mean) ? d.mean : 0, step = num(d.sd) && d.sd > 0 ? d.sd : 1;
      if (disc) {
        a = d.lo - 1; b = isFinite(d.hi) ? d.hi : Math.max(d.lo, Math.ceil(c));
        while (!reach(b)) { a = b; b += Math.ceil(step); step *= 2; }
        while (b - a > 1) { m = Math.floor((a + b) / 2); if (reach(m)) b = m; else a = m; }
        return b;
      }
      if (d.lo === 0) {      // miền dương: chia đôi theo tỉ lệ, để phân vị rất nhỏ vẫn đủ chữ số
        b = c > 0 ? c : 1; a = b;
        while (!reach(b) && b < 1e300) { a = b; b *= 2; if (d.hi === 1 && b >= 1) { b = 1; break; } }
        while (reach(a) && a > 1e-300) { b = a; a /= 2; }
      } else {
        a = b = Math.min(d.hi, Math.max(d.lo, c));
        while (!reach(b) && b < d.hi) { a = b; b = Math.min(d.hi, b + step); step *= 2; }
        step = num(d.sd) && d.sd > 0 ? d.sd : 1;
        while (reach(a) && a > d.lo) { b = a; a = Math.max(d.lo, a - step); step *= 2; }
      }
      for (i = 0; i < 200; i++) { m = a + (b - a) / 2; if (m <= a || m >= b) break; if (reach(m)) b = m; else a = m; }
      return Math.abs(b) < 1e-15 * step && d.lo < 0 ? 0 : b;   // trung vị của phân phối đối xứng quanh 0
    };
    function below(x) { return disc ? d.tails(Math.ceil(x - 1e-9) - 1) : d.tails(x); }   // [P(X < x), P(X ≥ x)]
    d.P = function (kind, a, b) {
      if (kind === 'left') return d.tails(b)[0];
      if (kind === 'right') return below(a)[1];
      if (b < a) return kind === 'between' ? 0 : 1;
      if (kind === 'between') { var u = below(a), v = d.tails(b); return Math.max(0, u[0] > .5 ? u[1] - v[1] : v[0] - u[0]); }
      return Math.min(1, d.tails(a)[0] + below(b)[1]);
    };
    d.Q = function (kind, a, b) {
      if (kind === 'left') return d.tails(b)[1];
      if (kind === 'right') return below(a)[0];
      if (b < a) return kind === 'between' ? 1 : 0;
      if (kind === 'between') return Math.min(1, below(a)[0] + d.tails(b)[1]);
      var u = d.tails(a), v = below(b); return Math.max(0, u[0] > .5 ? u[1] - v[1] : v[0] - u[0]);
    };
    d.cut = function (kind, p) {
      function up(q) { var x = d.inv(1 - q, q); return disc && d.P('right', x) > q * (1 + 1e-12) ? x + 1 : x; }   // ngưỡng nhỏ nhất có P(X ≥ x) ≤ q
      function down(q) { var x = d.inv(q); return disc && d.tails(x)[0] > q * (1 + 1e-12) ? x - 1 : x; }          // ngưỡng lớn nhất có P(X ≤ x) ≤ q
      if (kind === 'left') return [null, down(p)];
      if (kind === 'right') return [disc ? up(p) : d.inv(1 - p, p), null];
      if (kind === 'between') { var h = (1 - p) / 2; return [d.inv(h), d.inv(1 - h, h)]; }
      return [down(p / 2), up(p / 2)];
    };
    d.open = function (kind, o) {
      var two = kind === 'between' || kind === 'outside', c = d.cut(kind, o.p != null ? o.p : kind === 'left' || kind === 'between' ? .95 : .05);
      function end(i, k, q) { return o.p != null && c[i] != null ? c[i] : o[k] != null ? o[k] : c[i] != null ? c[i] : d.inv(q); }
      var a = end(0, 'a', .025), b = end(1, 'b', .975);
      return !two || a <= b ? [a, b] : o.a != null ? [a, a] : [b, b];
    };
    return d;
  };
  /** Mô phỏng cần hàng trăm nghìn phân vị: liên tục thì nội suy bảng 2,048 ô, hai đầu 1% vẫn tính đủ; rời rạc thì tìm trong bảng cộng dồn. */
  C.sampler = function (d) {
    var N = 2048, t = null, lo, hi, i;
    if (d.discrete) {
      lo = d.inv(1e-12); hi = d.inv(1 - 1e-12, 1e-12);
      if (hi - lo > 2e4) return function (u) { return d.inv(u); };
      t = []; for (i = lo; i <= hi; i++) t.push(d.tails(i)[0]);
      return function (u) { var a = 0, b = t.length - 1; while (a < b) { var m = (a + b) >> 1; if (t[m] >= u) b = m; else a = m + 1; } return lo + a; };
    }
    return function (u) {
      if (u < .01 || u > .99) return d.inv(Math.max(1e-12, Math.min(1 - 1e-12, u)));
      if (!t) { t = []; for (i = 20; i < N - 19; i++) t[i] = d.inv(i / N); }
      i = Math.floor(u * N); return t[i] + (u * N - i) * (t[i + 1] - t[i]);
    };
  };
  var Z = C.dist('normal');
  C.z = Z;

  /* ---------- Số tóm tắt ---------- */
  C.sum = function (a) { return a.reduce(function (s, x) { return s + x; }, 0); };
  C.quantile = function (s, p) { var h = (s.length - 1) * p, i = Math.floor(h); return i + 1 < s.length ? s[i] + (h - i) * (s[i + 1] - s[i]) : s[i]; };
  C.median = function (a) { return C.quantile(a.slice().sort(function (x, y) { return x - y; }), .5); };
  C.summary = function (a) {
    var n = a.length, m = C.sum(a) / n; m += C.sum(a.map(function (x) { return x - m; })) / n;   // lượt hai bỏ sai số làm tròn
    var ss = C.sum(a.map(function (x) { return (x - m) * (x - m); })), s = a.slice().sort(function (x, y) { return x - y; });
    return { n: n, mean: m, sd: n > 1 ? Math.sqrt(ss / (n - 1)) : NaN, ss: ss, median: C.quantile(s, .5), min: s[0], max: s[n - 1] };
  };
  C.scores = function (n) { var a = n <= 10 ? 3 / 8 : .5; return Array.apply(null, Array(n)).map(function (_, i) { return Z.inv((i + 1 - a) / (n + 1 - 2 * a)); }); };

  /* ---------- Khoảng cho tỉ lệ ---------- */
  C.wald = function (k, n, conf) { var p = k / n, h = Z.inv(1 - (1 - conf) / 2, (1 - conf) / 2) * Math.sqrt(p * (1 - p) / n); return [p - h, p + h]; };
  C.wilson = function (k, n, conf) {
    var z = Z.inv(1 - (1 - conf) / 2, (1 - conf) / 2), p = k / n, z2 = z * z / n, c = (p + z2 / 2) / (1 + z2), h = z * Math.sqrt(p * (1 - p) / n + z2 / n / 4) / (1 + z2);
    return [k === 0 ? 0 : c - h, k === n ? 1 : c + h];
  };

  /* ---------- Kiểm định ---------- */
  /** p và khoảng tin cậy của ước lượng có phân phối đối xứng (t, z). tail: two, greater, less; một phía thì khoảng cũng một phía. */
  function location(r, d, se, null0, conf, tail) {
    var a = 1 - conf, t = r.value, s = d.tails(t), c = tail === 'two' ? d.inv(1 - a / 2, a / 2) : d.inv(1 - a, a);
    r.p = tail === 'two' ? Math.min(1, 2 * Math.min(s[0], s[1])) : tail === 'greater' ? s[1] : s[0];
    r.crit = c; r.dist = d; r.tail = tail;
    r.ci = tail === 'two' ? [r.est - c * se, r.est + c * se] : tail === 'greater' ? [r.est - c * se, Infinity] : [-Infinity, r.est + c * se];
    r.se = se; r.null0 = null0;
    return r;
  }
  function sample(g, name) {   // mảng số, hoặc {n, mean, sd}
    if (Array.isArray(g)) { if (g.length < 2 || !g.every(num)) bad(name + ': cần ít nhất hai số (dùng dấu chấm thập phân, không đặt trong ngoặc kép).'); return Object.assign(C.summary(g), { raw: g }); }
    if (!g || !num(g.n) || g.n < 2 || g.n !== Math.round(g.n) || !num(g.mean) || !num(g.sd) || g.sd < 0) bad(name + ': cần một danh sách số, hoặc {"n", "mean", "sd"} với n ≥ 2, sd ≥ 0.');
    return { n: g.n, mean: g.mean, sd: g.sd, ss: g.sd * g.sd * (g.n - 1) };
  }
  C.sample = sample;
  function spread(s) { if (!(s > 0)) bad('Mọi số trong nhóm bằng nhau: phương sai bằng 0, không tính được t.'); return s; }
  var T = {};
  T.one = function (d, o) {
    var g = sample(d.sample || d.data, '"sample"'), mu = d.mu == null ? 0 : d.mu, se = spread(g.sd) / Math.sqrt(g.n);
    if (!num(mu)) bad('"mu" cần là số: trung bình nêu trong H₀.');
    return location({ stat: 't', value: (g.mean - mu) / se, df: [g.n - 1], est: g.mean, groups: [g], effect: ['Cohen’s d', (g.mean - mu) / g.sd] }, C.dist('t', { df: g.n - 1 }), se, mu, o.conf, o.tail);
  };
  T.paired = function (d, o) {
    var a = d.before, b = d.after;
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) bad('"before" và "after" cần hai danh sách dài bằng nhau: số thứ i của hai bên là của cùng một đối tượng.');
    sample(a, '"before"'); sample(b, '"after"');
    var diff = b.map(function (x, i) { return +(x - a[i]).toPrecision(12); }), r = T.one({ sample: diff, mu: d.mu || 0 }, o);
    r.diff = diff; return r;
  };
  T.welch = function (d, o) {
    var G = d.groups; if (!Array.isArray(G) || G.length !== 2) bad('"groups" cần đúng hai nhóm.');
    var a = sample(G[0], 'Nhóm 1'), b = sample(G[1], 'Nhóm 2'), va = a.sd * a.sd / a.n, vb = b.sd * b.sd / b.n, sp = Math.sqrt((a.ss + b.ss) / (a.n + b.n - 2)), pooled = d.equalVariance === true, se = pooled ? sp * Math.sqrt(1 / a.n + 1 / b.n) : Math.sqrt(va + vb);
    spread(se);
    var v = pooled ? a.n + b.n - 2 : (va + vb) * (va + vb) / (va * va / (a.n - 1) + vb * vb / (b.n - 1)), mu = d.mu || 0;
    return location({ stat: 't', value: (a.mean - b.mean - mu) / se, df: [v], est: a.mean - b.mean, groups: [a, b], effect: ['Cohen’s d', (a.mean - b.mean) / sp], pooled: pooled }, C.dist('t', { df: v }), se, mu, o.conf, o.tail);
  };
  T.proportions = function (d, o) {
    var k = d.successes, n = d.trials;
    if (![k, n].every(function (v) { return Array.isArray(v) && v.length === 2 && v.every(function (x) { return num(x) && x >= 0 && x === Math.round(x); }); }) || k.some(function (x, i) { return n[i] < 1 || x > n[i]; })) bad('"successes" và "trials" cần mỗi bên hai số nguyên không âm, số thành công không lớn hơn số lần thử.');
    var p = [k[0] / n[0], k[1] / n[1]], pool = (k[0] + k[1]) / (n[0] + n[1]), se0 = Math.sqrt(pool * (1 - pool) * (1 / n[0] + 1 / n[1])), se1 = Math.sqrt(p[0] * (1 - p[0]) / n[0] + p[1] * (1 - p[1]) / n[1]);
    if (!(se0 > 0)) bad('Cả hai nhóm đều 0% hoặc đều 100%: không so sánh được bằng kiểm định z.');
    var r = location({ stat: 'z', value: (p[0] - p[1]) / se0, df: [], est: p[0] - p[1], props: p, k: k, n: n, pool: pool, effect: ['Cohen’s h', 2 * Math.asin(Math.sqrt(p[0])) - 2 * Math.asin(Math.sqrt(p[1]))] }, Z, se1, 0, o.conf, o.tail);
    r.se0 = se0;
    r.ci = [Math.max(-1, r.ci[0]), Math.min(1, r.ci[1])];
    r.expected = [[n[0] * pool, n[0] * (1 - pool)], [n[1] * pool, n[1] * (1 - pool)]];
    r.fisher = n[0] + n[1] <= 1e5 ? C.fisher(k[0], n[0] - k[0], k[1], n[1] - k[1], o.tail) : null;   // mẫu lớn: z đủ chính xác
    return r;
  };
  /** Fisher chính xác cho bảng 2 × 2 [[a, b], [c, d]]; hai phía: cộng mọi bảng khó hơn hoặc bằng bảng đã thấy (như R, SciPy). */
  C.fisher = function (a, b, c, d, tail) {
    var h = C.dist('hypergeometric', { N: a + b + c + d, K: a + c, n: a + b }), p0 = h.f(a), s = 0;
    if (tail === 'greater') return h.P('right', a);
    if (tail === 'less') return h.P('left', null, a);
    for (var i = h.lo; i <= h.hi; i++) { var p = h.f(i); if (p <= p0 * (1 + 1e-7)) s += p; }
    return Math.min(1, s);
  };
  T.chi2 = function (d) {
    var O = d.observed, fit = Array.isArray(O) && O.every(num), R, rows, cols, E, n;
    function count(v) { return num(v) && v >= 0; }
    if (Array.isArray(O) && [].concat.apply([], O).some(function (v) { return count(v) && v !== Math.round(v); })) bad('"observed" cần số đếm nguyên (số người, số vật), không phải phần trăm hay trung bình.');
    if (fit) {
      if (O.length < 2 || !O.every(count)) bad('"observed" cần ít nhất hai số đếm không âm.');
      n = C.sum(O); if (!n) bad('Tổng số đếm bằng 0: chưa có gì để kiểm định.');
      var q = d.expected || O.map(function () { return 1; });
      if (!Array.isArray(q) || q.length !== O.length || !q.every(function (v) { return num(v) && v > 0; })) bad('"expected" cần ' + O.length + ' số dương: tỉ lệ, phần trăm hoặc số kỳ vọng của từng nhóm.');
      var tot = C.sum(q); E = [q.map(function (v) { return n * v / tot; })]; R = [O]; rows = 1; cols = O.length;
      var v = O.length - 1 - (d.estimated || 0); if (v < 1) bad('Bậc tự do phải ít nhất là 1: bớt "estimated" hoặc thêm nhóm.');
    } else {
      if (!Array.isArray(O) || O.length < 2 || !O.every(function (r) { return Array.isArray(r) && r.length === O[0].length && r.length > 1 && r.every(count); })) bad('"observed" cần bảng số đếm không âm, ít nhất 2 hàng × 2 cột, các hàng dài bằng nhau.');
      R = O; rows = O.length; cols = O[0].length;
      var rs = O.map(C.sum), cs = O[0].map(function (_, j) { return C.sum(O.map(function (r) { return r[j]; })); }); n = C.sum(rs);
      if (rs.concat(cs).some(function (x) { return !x; })) bad('Có hàng hoặc cột toàn số 0: bỏ hàng, cột ấy đi rồi tính.');
      E = rs.map(function (a) { return cs.map(function (b) { return a * b / n; }); }); v = (rows - 1) * (cols - 1);
    }
    var x2 = 0, res = R.map(function (r, i) { return r.map(function (o, j) { var e = E[i][j]; x2 += (o - e) * (o - e) / e; return (o - e) / Math.sqrt(e); }); });
    var D = C.dist('chi2', { df: v }), out = { stat: 'χ²', value: x2, df: [v], p: D.tails(x2)[1], dist: D, tail: 'upper', observed: R, expected: E, residuals: res, n: n, fit: fit,
      effect: fit ? ['Cohen’s w', Math.sqrt(x2 / n)] : ['Cramér’s V', Math.sqrt(x2 / n / Math.min(rows - 1, cols - 1))] };
    if (!fit && rows === 2 && cols === 2 && n <= 1e5) out.fisher = C.fisher(O[0][0], O[0][1], O[1][0], O[1][1], 'two');
    return out;
  };
  T.anova = function (d) {
    var G = d.groups; if (!Array.isArray(G) || G.length < 2) bad('"groups" cần ít nhất hai nhóm.');
    var g = G.map(function (x, i) { return sample(x, 'Nhóm ' + (i + 1)); }), N = C.sum(g.map(function (x) { return x.n; })), m = C.sum(g.map(function (x) { return x.n * x.mean; })) / N, k = g.length;
    var sb = C.sum(g.map(function (x) { return x.n * (x.mean - m) * (x.mean - m); })), sw = C.sum(g.map(function (x) { return x.ss; }));
    if (!(sw > 0)) bad('Mọi số trong từng nhóm bằng nhau: phương sai trong nhóm bằng 0, không tính được F.');
    var msb = sb / (k - 1), msw = sw / (N - k), D = C.dist('f', { df1: k - 1, df2: N - k }), F = msb / msw;
    return { stat: 'F', value: F, df: [k - 1, N - k], p: D.tails(F)[1], dist: D, tail: 'upper', groups: g, grand: m, ssb: sb, ssw: sw, msb: msb, msw: msw, effect: ['η²', sb / (sb + sw)] };
  };
  C.TESTS = Object.keys(T);
  C.test = function (d) {
    var conf = d.confidence == null ? .95 : d.confidence, tail = d.tail || 'two';
    if (!T[d.test]) bad('"test" cần là một trong: ' + C.TESTS.join(', ') + '.');
    if (!num(conf) || conf < .5 || conf > .999) bad('"confidence" cần số từ 0.5 tới 0.999, ví dụ 0.95.');
    if (['two', 'greater', 'less'].indexOf(tail) < 0) bad('"tail" cần là two, greater hoặc less.');
    var r = T[d.test](d, { conf: conf, tail: tail });
    r.test = d.test; r.conf = conf; r.alpha = 1 - conf;
    if (r.crit == null) r.crit = r.dist.inv(conf, 1 - conf);
    return r;
  };

  /* ---------- Power của kiểm định z. shift = (μ₁ − μ₀) / SE ---------- */
  C.power = function (shift, alpha, tail) {
    if (tail === 'two') { var c = Z.inv(1 - alpha / 2, alpha / 2); return Z.tails(c - shift)[1] + Z.tails(-c - shift)[0]; }
    var z = Z.inv(1 - alpha, alpha); return tail === 'greater' ? Z.tails(z - shift)[1] : Z.tails(-z - shift)[0];
  };
  /** n nhỏ nhất đạt power; d = (μ₁ − μ₀) / σ; groups 2: SE = σ √(2 / n), n là cỡ mỗi nhóm. */
  C.sampleSize = function (d, alpha, tail, target, groups) {
    if (tail !== 'two' && (tail === 'greater' ? d <= 0 : d >= 0) || !d) return Infinity;
    function pw(n) { return C.power(d * Math.sqrt(n / (groups || 1)), alpha, tail); }
    var a = 0, b = 1; while (pw(b) < target) { a = b; b *= 2; if (b > 1e12) return Infinity; }
    while (b - a > 1) { var m = Math.floor((a + b) / 2); if (pw(m) >= target) b = m; else a = m; }
    return b;
  };

  /* ---------- Bayes ---------- */
  C.betaPost = function (a, b, k, n) { return { a: a + k, b: b + n - k }; };
  /** Prior N(m0, s0²), dữ liệu trung bình m của n số có σ đã biết. */
  C.normalPost = function (m0, s0, m, sigma, n) { var w0 = 1 / (s0 * s0), w = n / (sigma * sigma), v = 1 / (w0 + w); return { mean: v * (w0 * m0 + w * m), sd: Math.sqrt(v), weight: w * v }; };
  return C;
});
