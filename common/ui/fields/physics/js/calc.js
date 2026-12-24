/* fields/physics/js/calc.js — phần tính của mọi component Physics, không đụng DOM. Kit.physCalc.*; bài tự kiểm: node common/ui/fields/physics/tools/check.cjs
   Góc: độ, ngược chiều kim đồng hồ từ trục x. Đơn vị SI, trừ chỗ ghi khác.
   forces(d)       hệ lực lên một vật           shot(d)            ném xiên, không lực cản
   circuit(d)      mạch nối tiếp / song song    image(kind, f, d)  thấu kính mỏng, gương cầu (gần trục)
   motion(b), meet(a, b)   chuyển động thẳng theo đoạn, chỗ gặp nhau      wave.y / sum / envelope   sóng sin và chồng chất
   field(q), potential(q), fieldLines(q, box)   điện trường của điện tích điểm      profile(pts), ride(d)   đường trượt, cơ năng và nhiệt theo thời gian */
Kit.define('phys-calc', function () {
  'use strict';
  var RAD = Math.PI / 180, G = 9.8, KE = 8.9875517923e9;   // KE: hằng số Coulomb, N·m²/C²
  function sum(a) { return a.reduce(function (s, v) { return s + v; }, 0); }
  function zero(v, ref) { return Math.abs(v) < 1e-9 * ref ? 0 : v; }   // nhiễu làm tròn so với cỡ ref

  /* ---- Lực. d: {mass, g, incline, forces: [{kind: 'weight' | 'normal' | 'friction', magnitude: số | '?', angle, mu | static, kinetic, moving}]}
     Trục x dọc mặt đỡ (chỉ lên dốc), trục y vuông góc mặt đỡ. normal: vừa đủ để vật không xuyên mặt, không âm.
     friction: vật đang yên thì lực nghỉ cân bằng tới giới hạn static·N, quá thì trượt với kinetic·N; moving: 1 | -1 là đang trượt theo +x | −x.
     magnitude '?': một hoặc hai lực chưa biết, giải từ điều kiện cân bằng; có normal thì một ẩn, cân bằng dọc mặt đỡ (normal lo trục y).
     → {forces: [{mag, ang, x, y, …}], net: {x, y, mag, ang}, state: 'rest' | 'slides' | 'lifts' | null, dir: 1 | -1 (chiều trượt), solved: false khi không có nghiệm, a} */
  function forces(d) {
    var th = d.incline || 0, g = d.g == null ? G : d.g, state = null;
    var F = d.forces.map(function (f) {
      var o = Object.assign({}, f);
      if (f.kind === 'weight') { o.mag = f.magnitude == null ? d.mass * g : f.magnitude; o.ang = -90 - th; }
      else if (f.kind === 'normal') { o.mag = null; o.ang = 90; }
      else if (f.kind === 'friction') { o.mag = null; o.ang = 180; }
      else { o.mag = f.magnitude === '?' ? null : f.magnitude; o.ang = f.angle || 0; }
      return o;
    });
    function put(o) { o.x = zero(o.mag * Math.cos(o.ang * RAD), o.mag); o.y = zero(o.mag * Math.sin(o.ang * RAD), o.mag); }
    function known(k) { return sum(F.filter(function (o) { return o.mag != null; }).map(function (o) { return o[k]; })); }
    F.forEach(function (o) { if (o.mag != null) put(o); });
    var un = F.filter(function (o) { return o.mag == null && !o.kind; }), solved = true, N = F.filter(function (o) { return o.kind === 'normal'; })[0], f = F.filter(function (o) { return o.kind === 'friction'; })[0];
    if (un.length) {
      var bx = -known('x'), by = -known('y'), a = un[0].ang * RAD;
      if (N) { solved = un.length === 1 && Math.abs(Math.cos(a)) > 1e-9; un[0].mag = bx / Math.cos(a); }
      else if (un.length === 1) { un[0].mag = bx * Math.cos(a) + by * Math.sin(a); solved = Math.abs(bx * Math.sin(a) - by * Math.cos(a)) < 1e-6 * Math.max(1, Math.hypot(bx, by)); }
      else {
        var b = un[1].ang * RAD, D = Math.cos(a) * Math.sin(b) - Math.cos(b) * Math.sin(a);
        solved = un.length === 2 && Math.abs(D) > 1e-9;
        un[0].mag = (bx * Math.sin(b) - by * Math.cos(b)) / D; un[1].mag = (by * Math.cos(a) - bx * Math.sin(a)) / D;
      }
      un.forEach(function (o) { if (solved) put(o); else { o.mag = NaN; o.x = o.y = 0; } });
    }
    var big = Math.max.apply(null, F.map(function (o) { return Math.abs(o.mag) || 0; }));
    if (N) { N.mag = Math.max(0, zero(-known('y'), big)); put(N); }
    if (f) {
      var drive = zero(known('x'), big), n = N ? N.mag : 0, us = [f.static, f.mu, f.kinetic, 0].filter(function (v) { return v != null; })[0], uk = [f.kinetic, f.mu, f.static, 0].filter(function (v) { return v != null; })[0];
      state = f.moving || Math.abs(drive) > us * n + 1e-9 * big ? 'slides' : 'rest';
      f.mag = state === 'rest' ? Math.abs(drive) : uk * n;
      f.ang = (f.moving ? f.moving : drive) > 0 ? 180 : 0;
      f.limit = us * n;
      put(f);
    }
    var ref = Math.max.apply(null, F.map(function (o) { return Math.abs(o.mag) || 0; })), x = zero(known('x'), ref), y = zero(known('y'), ref), m = Math.hypot(x, y);
    if (N && y > 0) state = 'lifts';
    return { solved: solved, dir: f && f.moving || Math.sign(x), forces: F, net: { x: x, y: y, mag: m, ang: m ? Math.atan2(y, x) / RAD : 0 }, state: state, a: d.mass ? m / d.mass : null };
  }

  /* ---- Ném xiên. {speed, angle, height, g} → {T, R, H, tH, at(t), y(x)} */
  function shot(d) {
    var g = d.g == null ? G : d.g, h = d.height || 0, vx = d.speed * Math.cos(d.angle * RAD), vy = d.speed * Math.sin(d.angle * RAD);
    vx = zero(vx, d.speed); vy = zero(vy, d.speed);
    var T = (vy + Math.sqrt(vy * vy + 2 * g * h)) / g, tH = Math.max(0, vy / g);
    return { vx: vx, vy: vy, T: T, R: vx * T, tH: tH, H: h + vy * tH - g * tH * tH / 2,
      at: function (t) { return { x: vx * t, y: h + vy * t - g * t * t / 2, vx: vx, vy: vy - g * t }; },
      y: function (x) { var t = x / vx; return h + vy * t - g * t * t / 2; } };
  }

  /* ---- Mạch. d: {battery: {emf, internal}, circuit: nút}. Nút: {series: [...]}, {parallel: [...]}, {R}, {type: 'ammeter' | 'voltmeter' | 'switch', closed}.
     Ampe kế, dây, khoá đóng: 0 Ω; vôn kế, khoá mở: ∞. Nhiều nhánh cùng 0 Ω thì chia đều dòng. Đoản mạch với pin không có điện trở trong: I không xác định (NaN).
     → {R, I, U (áp hai cực), P, short, leaves: [nút lá, đã gắn .I .V .P]}. V của đoạn không xác định (hai chỗ hở nối tiếp) = null. */
  function res(n) {
    if (n.series) return sum(n.series.map(res));
    if (n.parallel) {
      var r = n.parallel.map(res);
      return r.some(function (v) { return v === 0; }) ? 0 : 1 / sum(r.map(function (v) { return 1 / v; }));
    }
    return n.type === 'switch' ? (n.closed === false ? Infinity : 0) : n.type === 'ammeter' ? 0 : n.type === 'voltmeter' ? Infinity : n.R;
  }
  function share(n, V, I, out) {
    n.V = V; n.I = I;
    if (n.series) {
      var open = n.series.filter(function (c) { return res(c) === Infinity; }).length;
      n.series.forEach(function (c) { var r = res(c); share(c, r === Infinity ? (open > 1 ? null : V) : r && I * r, I, out); });
    } else if (n.parallel) {
      var shorted = n.parallel.filter(function (c) { return res(c) === 0; }).length;
      n.parallel.forEach(function (c) { var r = res(c); share(c, V, shorted ? (r === 0 ? I / shorted : 0) : r === Infinity ? 0 : (V || 0) / r, out); });
    } else { n.P = V == null ? 0 : V * I; out.push(n); }
  }
  function circuit(d) {
    var E = d.battery.emf, r = d.battery.internal || 0, R = res(d.circuit), leaves = [], short = R + r === 0;
    var I = short ? Infinity : R === Infinity ? 0 : E / (R + r), U = short ? 0 : E - I * r;
    share(d.circuit, U, short ? NaN : I, leaves);
    return { R: R, I: I, U: U, P: short ? Infinity : E * I, short: short, leaves: leaves };
  }

  /* ---- Ảnh qua thấu kính mỏng, gương cầu (gần trục). Vật thật, cách d > 0; f: độ lớn tiêu cự.
     Quy ước "real is positive": ảnh thật di > 0, ảo di < 0; 1/f = 1/d + 1/di, m = −di/d. */
  var OPTICS = { 'converging-lens': 1, 'diverging-lens': -1, 'concave-mirror': 1, 'convex-mirror': -1 };
  function image(kind, f, d) {
    var F = OPTICS[kind] * Math.abs(f), gap = d - F, far = Math.abs(gap) < 1e-9 * d;
    var di = far ? Infinity : F * d / gap, m = far ? Infinity : -di / d;
    return { F: F, mirror: /mirror/.test(kind), di: di, m: m, real: !far && di > 0, far: far };
  }

  /* ---- Chuyển động thẳng theo đoạn. b: {x0, v0, segments: [{a, duration} | {v, duration}]}; {v}: đặt lại vận tốc, a = 0. Hết đoạn thì đi đều. */
  function motion(b) {
    var x = b.x0 || 0, v = b.v0 || 0, t = 0;
    var S = (b.segments || []).map(function (s) {
      if (s.v != null) v = s.v;
      var o = { t0: t, t1: t + s.duration, x0: x, v0: v, a: s.v != null ? 0 : s.a || 0 };
      x += v * s.duration + o.a * s.duration * s.duration / 2; v += o.a * s.duration; t = o.t1;
      return o;
    });
    S.push({ t0: t, t1: Infinity, x0: x, v0: v, a: 0 });
    function seg(q) { for (var i = 0; i < S.length - 1; i++) if (q < S[i].t1 - 1e-9) return S[i]; return S.length > 1 && q <= t + 1e-9 ? S[S.length - 2] : S[S.length - 1]; }
    function on(s, q) { var u = q - s.t0; return { t: q, x: s.x0 + s.v0 * u + s.a * u * u / 2, v: s.v0 + s.a * u, a: s.a }; }
    return { T: t, segs: S, at: function (q) { return on(seg(q), q); }, on: on,
      turns: S.map(function (s) { return s.a ? s.t0 - s.v0 / s.a : NaN; }).filter(function (q, i) { return q > S[i].t0 + 1e-9 && q < S[i].t1 - 1e-9; }) };
  }
  function meet(a, b, T) {
    var cut = [0, T].concat(a.segs.map(function (s) { return s.t0; }), b.segs.map(function (s) { return s.t0; })).filter(function (t) { return t <= T; }).sort(function (p, q) { return p - q; }), out = [];
    for (var i = 0; i + 1 < cut.length; i++) {
      var p = cut[i], q = cut[i + 1]; if (q - p < 1e-9) continue;
      var m = (p + q) / 2, A = a.at(m), B = b.at(m), u = m, c2 = (A.a - B.a) / 2, c1 = A.v - B.v, c0 = A.x - B.x;   // khai triển quanh giữa khoảng
      var D = c1 * c1 - 4 * c2 * c0, r = Math.abs(c2) < 1e-12 ? (Math.abs(c1) < 1e-12 ? [] : [-c0 / c1]) : D < 0 ? [] : [(-c1 - Math.sqrt(D)) / (2 * c2), (-c1 + Math.sqrt(D)) / (2 * c2)];
      r.map(function (s) { return s + u; }).forEach(function (s) { if (s >= p - 1e-7 && s <= q + 1e-7 && !out.some(function (o) { return Math.abs(o - s) < 1e-5; })) out.push(Math.max(0, s)); });
    }
    return out.sort(function (p, q) { return p - q; });
  }

  /* ---- Sóng sin: {amplitude, wavelength, frequency, phase (độ), direction: 1 | -1} → y = A sin(kx ∓ ωt + φ). */
  var wave = {
    y: function (w, x, t) { return w.amplitude * Math.sin(2 * Math.PI * (x / w.wavelength - (w.direction || 1) * w.frequency * t) + (w.phase || 0) * RAD); },
    sum: function (W, x, t) { return sum(W.map(function (w) { return wave.y(w, x, t); })); },
    /** Biên độ tổng hợp tại x; chỉ có nghĩa khi mọi sóng cùng tần số. */
    envelope: function (W, x) {
      var c = 0, s = 0;
      W.forEach(function (w) { var d = w.direction || 1, p = d * (2 * Math.PI * x / w.wavelength + (w.phase || 0) * RAD); c += w.amplitude * d * Math.cos(p); s += w.amplitude * d * Math.sin(p); });
      return Math.hypot(c, s);
    }
  };

  /* ---- Điện tích điểm: q (C), x, y (m). field → {x, y, mag} N/C; potential → V. */
  function field(Q, x, y) {
    var ex = 0, ey = 0;
    Q.forEach(function (c) { var dx = x - c.x, dy = y - c.y, r2 = dx * dx + dy * dy, k = KE * c.q / (r2 * Math.sqrt(r2) || 1e-30); ex += k * dx; ey += k * dy; });
    return { x: ex, y: ey, mag: Math.hypot(ex, ey) };
  }
  function potential(Q, x, y) { return sum(Q.map(function (c) { return KE * c.q / (Math.hypot(x - c.x, y - c.y) || 1e-30); })); }
  /* Đường sức: số đường tỉ lệ |q| (per: số đường của điện tích nhỏ nhất). Vẽ từ điện tích nhỏ trước (dương ra, âm ngược về); điện tích sau chỉ vẽ thêm số còn thiếu, vào khoảng góc trống nhất, nên số đường ở mỗi điện tích đúng tỉ lệ.
     o: {box: {x0, x1, y0, y1}, per, r (bán kính chấm), step}. → [{pts, from, to}] theo chiều của E. */
  function fieldLines(Q, o) {
    Q = Q.filter(function (c) { return c.q; });
    if (!Q.length) return [];
    var unit = Math.min.apply(null, Q.map(function (c) { return Math.abs(c.q); })), B = o.box, r = o.r, h = o.step || r / 2, M = 1.2 * Math.max(B.x1 - B.x0, B.y1 - B.y0), out = [];
    function dir(x, y, s) { var e = field(Q, x, y); return e.mag ? [s * e.x / e.mag, s * e.y / e.mag] : [0, 0]; }
    function trace(c, a, s) {
      var x = c.x + r * Math.cos(a), y = c.y + r * Math.sin(a), pts = [[x, y]], hit = null;
      for (var i = 0; i < 6000 && !hit; i++) {
        var k1 = dir(x, y, s), k2 = dir(x + h * k1[0] / 2, y + h * k1[1] / 2, s), k3 = dir(x + h * k2[0] / 2, y + h * k2[1] / 2, s), k4 = dir(x + h * k3[0], y + h * k3[1], s);
        x += h * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0]) / 6; y += h * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1]) / 6;
        pts.push([x, y]);
        if (x < B.x0 - M || x > B.x1 + M || y < B.y0 - M || y > B.y1 + M) break;
        Q.forEach(function (q) { if (q !== c && q.q * s < 0 && Math.hypot(x - q.x, y - q.y) < r) hit = q; });
      }
      return { pts: pts, hit: hit };
    }
    var end = new Map(Q.map(function (c) { return [c, []]; }));
    var big = Math.max.apply(null, Q.map(function (c) { return Math.abs(c.q); })), per = Math.min(o.per || 8, 72 * unit / big);   // chênh nhau quá nhiều: lớn nhất 72 đường, vẫn đúng tỉ lệ
    function want(c) { return Math.round(per * Math.abs(c.q) / unit); }
    function start(c) {   // góc đầu: hướng của trường do các điện tích khác, để hình đối xứng
      var e = field(Q.filter(function (q) { return q !== c; }), c.x, c.y);
      return e.mag > 1e-9 ? Math.atan2(e.y, e.x) : 0;
    }
    Q.slice().sort(function (p, q) { return Math.abs(p.q) - Math.abs(q.q) || q.q - p.q; }).forEach(function (c) {
      var A = end.get(c).sort(function (p, q) { return p - q; }), n = want(c) - A.length, a0 = start(c), s = Math.sign(c.q), L = [], T = 2 * Math.PI;
      if (n <= 0) return;
      /* gaps: các khoảng góc còn trống. Chia đều n đường; đường nào đâm vào điện tích đã đủ đường thì thu khoảng ấy lại rồi chia lại. */
      var gaps = A.length ? A.map(function (p, k) { return { a: p, w: k + 1 < A.length ? A[k + 1] - p : A[0] + T - p, e: 1 }; }) : [{ a: a0, w: T, e: 0 }];
      for (var round = 0; round < 6 && gaps.length; round++) {
        gaps.forEach(function (g) { g.n = 0; });
        for (var i = 0; i < n; i++) gaps.reduce(function (b, g) { return g.w / (g.n + 1) > b.w / (b.n + 1) + 1e-6 ? g : b; }).n++;
        var bad = 0; L = [];
        gaps.forEach(function (g) {
          var d = g.w / (g.n + (g.e ? 1 : 0)), R = [], lo = 0;
          for (var j = 0; j < g.n; j++) { var l = trace(c, g.a + d * (g.e ? j + 1 : j + .5), s); l.off = !!l.hit && end.get(l.hit).length >= want(l.hit); R.push(l); if (l.off) bad++; else L.push(l); }
          if (!R.some(function (l) { return l.off; })) return;
          if (!g.e) { while (!R[lo].off) lo++; g.a += d * (lo + .5); g.e = 1; R = R.slice(lo + 1).concat(R.slice(0, lo)); }   // cả vòng: cắt ở một đường bị loại
          for (lo = 0; lo < R.length && R[lo].off; lo++);
          for (var hi = R.length; hi > lo && R[hi - 1].off; hi--);
          g.a += d * lo; g.w = hi > lo ? g.w - d * (lo + R.length - hi) : 0;
        });
        if (!bad) break;
        gaps = gaps.filter(function (g) { return g.w > 0; });
      }
      L.forEach(function (l) {
        var p = l.pts[l.pts.length - 1];
        if (l.hit) end.get(l.hit).push(Math.atan2(p[1] - l.hit.y, p[0] - l.hit.x));
        end.get(c).push(0);   // đã vẽ: chỉ còn cần số lượng
        out.push(s > 0 ? { pts: l.pts, from: c, to: l.hit } : { pts: l.pts.reverse(), from: l.hit, to: c });
      });
    });
    return out;
  }

  /* ---- Đường trượt qua các điểm [x, h] (nội suy bậc ba đơn điệu, không vọt quá điểm đã cho) → {h(x), slope(x), x0, x1}. */
  function profile(P) {
    var n = P.length, D = [], m = [], i;
    for (i = 0; i < n - 1; i++) D.push((P[i + 1][1] - P[i][1]) / (P[i + 1][0] - P[i][0]));
    for (i = 0; i < n; i++) m.push(i === 0 ? D[0] : i === n - 1 ? D[n - 2] : D[i - 1] * D[i] <= 0 ? 0 : 2 * D[i - 1] * D[i] / (D[i - 1] + D[i]));
    function loc(x) { var k = 0; while (k < n - 2 && x > P[k + 1][0]) k++; var w = P[k + 1][0] - P[k][0]; return [k, (x - P[k][0]) / w, w]; }
    return { x0: P[0][0], x1: P[n - 1][0],
      h: function (x) { var l = loc(x), k = l[0], s = l[1], w = l[2], s2 = s * s, s3 = s2 * s; return P[k][1] * (2 * s3 - 3 * s2 + 1) + m[k] * w * (s3 - 2 * s2 + s) + P[k + 1][1] * (3 * s2 - 2 * s3) + m[k + 1] * w * (s3 - s2); },
      slope: function (x) { var l = loc(x), k = l[0], s = l[1], w = l[2]; return (6 * s * s - 6 * s) / w * (P[k][1] - P[k + 1][1]) + m[k] * (3 * s * s - 4 * s + 1) + m[k + 1] * (3 * s * s - 2 * s); } };
  }
  /* Xe trượt trên đường ấy. d: {mass, g, track, v0, friction (N, độ lớn không đổi), tmax}.
     → {S: [{t, x, h, v, d, K, U, Q}], E0, T, end: 'end' | 'rest' | 'time'}; v có dấu theo chiều đi, Q = friction × quãng đường. */
  function ride(d) {
    var g = d.g == null ? G : d.g, m = d.mass, f = d.friction || 0, tr = profile(d.track), dt = 1 / 480, S = [], end = 'time', tmax = d.tmax || 20;
    var x = tr.x0, v = d.v0 || 0, L = 0, t = 0, i = 0, E0 = m * v * v / 2 + m * g * tr.h(x);
    function push() { var h = tr.h(x); S.push({ t: t, x: x, h: h, v: v, d: L, K: m * v * v / 2, U: m * g * h, Q: f * L }); }
    function rate(x, v, s) { var p = tr.slope(x), c = Math.sqrt(1 + p * p); return [v / c, -g * p / c - s * f / m]; }
    push();
    while (t < tmax) {
      var p = tr.slope(x), pull = -g * p / Math.sqrt(1 + p * p);
      if (Math.abs(v) < 1e-9 && Math.abs(pull) <= f / m + 1e-9) { end = 'rest'; v = 0; break; }
      var s = Math.abs(v) < 1e-9 ? Math.sign(pull) : Math.sign(v), h = dt;
      var a = rate(x, v, s), b = rate(x + h * a[0] / 2, v + h * a[1] / 2, s), c = rate(x + h * b[0] / 2, v + h * b[1] / 2, s), e = rate(x + h * c[0], v + h * c[1], s);
      var nx = x + h * (a[0] + 2 * b[0] + 2 * c[0] + e[0]) / 6, nv = v + h * (a[1] + 2 * b[1] + 2 * c[1] + e[1]) / 6;
      if (nv * s < 0) { h = dt * v / (v - nv); nx = x + s * Math.abs(v) * h / 2 / Math.sqrt(1 + p * p); nv = 0; }   // dừng giữa bước: cắt bước đúng lúc v = 0
      if (nx >= tr.x1 || nx <= tr.x0 && nv < 0) { var B = nx >= tr.x1 ? tr.x1 : tr.x0, k = (B - x) / (nx - x); h *= k; nv = v + (nv - v) * k; nx = B; end = 'end'; }
      L += Math.abs(v + nv) / 2 * h; x = nx; v = nv; t += h; i++;
      if (end === 'end' || i % 8 === 0 || v === 0) push();
      if (end === 'end') break;
    }
    if (S[S.length - 1].t !== t) push();
    return { S: S, E0: E0, T: t, end: end, track: tr, f: f };
  }

  return { RAD: RAD, G: G, KE: KE, sum: sum, forces: forces, shot: shot, resistance: res, circuit: circuit, image: image, motion: motion, meet: meet, wave: wave,
    field: field, potential: potential, fieldLines: fieldLines, profile: profile, ride: ride };
});
