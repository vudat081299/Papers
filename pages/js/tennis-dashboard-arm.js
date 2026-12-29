/* pages/js/tennis-dashboard-arm.js — hướng cẳng tay quanh một cú (tennis-tracking/docs/SPEC.md, mục 4 và 7): giải nén, trung bình, chiếu. Thuần tính toán, chạy được bằng Node.
   Hệ trục của mỗi cú: x sang phải, y theo hướng tay đi lúc vung, z lên trời; không phải hướng lưới. Khuỷu tay ở gốc.
   TD.arm.path(cú) → {n, from, step, hand, back} hoặc null; hand, back: Float32Array 3 số mỗi điểm, vectơ đơn vị (khuỷu → bàn tay, và hướng ra khỏi mu bàn tay). Cú phải có .s (buổi).
   TD.arm.at(path, giây) → {hand: [x, y, z], back: [x, y, z]}, mượt giữa hai điểm. TD.arm.mean(các cú) → path thêm {count, off: [độ lệch thường gặp, độ]}. TD.arm.apart(path, path) → độ lệch từng điểm.
   TD.arm.view(quay, ngửa) → hàm (x, y, z) → [ngang, đứng lên, xa]; quay, ngửa: độ. TD.arm.VIEWS: behind, side, above; side nhận tay cầm vợt. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, A = TD.arm = {}, TURN = 2 * Math.PI / 256, DEG = 180 / Math.PI;

  /** base64 → byte có dấu, ba số mỗi điểm: ngang, ngẩng, lăn; mỗi bước 1/256 vòng. Hỏng thì null. */
  A.bytes = function (text) {
    var raw, out;
    if (typeof text !== 'string' || !text) return null;
    try { raw = atob(text); } catch (e) { return null; }
    if (raw.length % 3) return null;
    out = new Int8Array(raw.length);
    for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
    return out;
  };
  function fill(v, at, n, hand, back) {
    for (var k = 0; k < n; k++) {
      var az = v[at + 3 * k] * TURN, el = v[at + 3 * k + 1] * TURN, roll = v[at + 3 * k + 2] * TURN, sa = Math.sin(az), ca = Math.cos(az), se = Math.sin(el), ce = Math.cos(el), cr = Math.cos(roll), sr = Math.sin(roll), i = 3 * k;
      hand[i] = -sa * ce; hand[i + 1] = ca * ce; hand[i + 2] = se;                              // cr·u + sr·(tay × u), u: mu bàn tay ngửa hết mức
      back[i] = cr * sa * se + sr * ca; back[i + 1] = -cr * ca * se + sr * sa; back[i + 2] = cr * ce;
    }
  }
  A.has = function (s) { var a = s.s && s.s.arms; return !!a && a.has[s.i] === 1; };
  A.path = function (s) {
    if (!A.has(s)) return null;
    var a = s.s.arms, p = { n: a.n, from: a.from, step: a.step, hand: new Float32Array(3 * a.n), back: new Float32Array(3 * a.n) };
    fill(a.v, 3 * a.n * s.i, a.n, p.hand, p.back);
    return p;
  };
  function unit(v) { var d = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / d, v[1] / d, v[2] / d]; }
  A.at = function (p, t) {
    var q = Math.min(p.n - 1, Math.max(0, (t - p.from) / p.step)), i = Math.min(p.n - 2, Math.floor(q)), w = q - i;
    function mix(v) { return unit([0, 1, 2].map(function (c) { return v[3 * i + c] * (1 - w) + v[3 * i + 3 + c] * w; })); }
    return { hand: mix(p.hand), back: mix(p.back) };
  };
  function angle(a, b, i) { return Math.acos(Math.max(-1, Math.min(1, a[i] * b[i] + a[i + 1] * b[i + 1] + a[i + 2] * b[i + 2]))) * DEG; }
  A.apart = function (p, q) { var out = []; for (var k = 0; k < p.n; k++) out.push(angle(p.hand, q.hand, 3 * k)); return out; };
  /** Mọi cú phải cùng khuôn (n, from, step) với cú đầu; cú khác khuôn bị bỏ. */
  A.mean = function (strokes) {
    var ps = strokes.map(A.path).filter(Boolean), one = ps[0], m, k;
    ps = ps.filter(function (p) { return p.n === one.n && p.from === one.from && p.step === one.step; });
    if (!ps.length) return null;
    m = { n: one.n, from: one.from, step: one.step, hand: new Float32Array(3 * one.n), back: new Float32Array(3 * one.n), count: ps.length, off: [] };
    ['hand', 'back'].forEach(function (key) {
      ps.forEach(function (p) { for (k = 0; k < p[key].length; k++) m[key][k] += p[key][k]; });
      for (k = 0; k < one.n; k++) m[key].set(unit(m[key].subarray(3 * k, 3 * k + 3)), 3 * k);
    });
    for (k = 0; k < one.n; k++) {
      var d = ps.map(function (p) { return angle(p.hand, m.hand, 3 * k); }).sort(function (a, b) { return a - b; });
      m.off.push(d[d.length >> 1]);
    }
    return m;
  };

  /** quay 0, ngửa 0: đứng sau lưng nhìn theo hướng tay đi. quay > 0: người xem đi vòng sang phải; ngửa 90: nhìn thẳng từ trên xuống. */
  A.view = function (yaw, pitch) {
    var c = Math.cos(yaw / DEG), s = Math.sin(yaw / DEG), cp = Math.cos(pitch / DEG), sp = Math.sin(pitch / DEG);
    return function (x, y, z) { var u = x * c + y * s, far = y * c - x * s; return [u, z * cp + far * sp, far * cp - z * sp]; };
  };
  A.VIEWS = { behind: function () { return [0, 0]; }, side: function (hand) { return [hand === 'left' ? -90 : 90, 0]; }, above: function () { return [0, 90]; } };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
