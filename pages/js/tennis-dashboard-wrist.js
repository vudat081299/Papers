/* pages/js/tennis-dashboard-wrist.js — đường đi của cổ tay quanh một cú (tennis-tracking/docs/SPEC.md, mục 4 "Đường cổ tay" và mục 7): giải nén, trung bình, số đo, chiếu. Thuần tính toán, chạy được bằng Node.
   Đơn vị mét. Gốc là lúc giật (cú không thấy giật: lúc cổ tay xoay nhanh nhất); y là hướng cổ tay đi ngay trước đó, z lên trời, x sang phải. Không phải hướng lưới. Người thuận trái không bị lật gương.
   W.path(cú) → {n, from, step, zero, p, pull, snap} hoặc null; p: Float32Array 3 số mỗi điểm, pull: gia tốc (g) mỗi điểm, zero: điểm ở gốc, snap: có thấy giật không. Cú phải có .s (buổi).
   W.at(path, giây) → {p: [x, y, z], pull}. W.mean(các cú) → path thêm {count, off: [khoảng cách thường gặp tới trung bình, m]}. W.apart(path, path) → [m]. W.measure(path) → {speed, lift, way, pull}. W.pull(cú) → gia tốc ấy, g, hoặc null khi không có đường. W.heat(path) → [0–1] để tô màu. W.turn(cú) → tốc độ xoay lúc vào bóng, °/s, hoặc null.
   W.watch(các cú) → {face, crown, top: [x, y, z] dài 1, n, off: nửa số cú lệch dưới từng này độ, steady} hoặc null khi dưới LEAST cú có số đo. steady false: mỗi cú một hướng, không có hướng chung để vẽ.
   W.angle(a, b) → độ giữa hai hướng. W.aim(path) → hướng tay đi ngay trước lúc giật. W.side(hướng) → 'Down and right'.
   W.view(quay, ngửa) → hàm (x, y, z) → [ngang, đứng lên, xa]; W.VIEWS: behind, side, above; side nhận tay cầm vợt. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, W = TD.wrist = {}, METRE = .004, PULL = .2, DEG = 180 / Math.PI;
  W.INTO = -.4; W.AFTER = .2;                                               // đoạn vào và đoạn sau, giây: trong khoảng này đường còn tin được
  W.AIM = .06;                                                             // giây cuối trước gốc: hướng và tốc độ của cổ tay

  /** base64 → {p, pull}: mỗi điểm bốn byte, ba bước có dấu (4 mm) rồi gia tốc (0.2 g). Hỏng thì null. */
  W.unpack = function (text, zero) {
    var raw, n, p, pull, sum = [0, 0, 0], k, c;
    if (typeof text !== 'string' || !text) return null;
    try { raw = atob(text); } catch (e) { return null; }
    n = raw.length / 4;
    if (n % 1 || !(zero >= 0 && zero < n)) return null;
    p = new Float32Array(3 * n); pull = new Float32Array(n);
    for (k = 0; k < n; k++) {
      for (c = 0; c < 3; c++) { sum[c] += raw.charCodeAt(4 * k + c) << 24 >> 24; p[3 * k + c] = sum[c]; }
      pull[k] = raw.charCodeAt(4 * k + 3) * PULL;
    }
    var at = [p[3 * zero], p[3 * zero + 1], p[3 * zero + 2]];
    for (k = 0; k < p.length; k++) p[k] = (p[k] - at[k % 3]) * METRE;
    return { p: p, pull: pull };
  };
  W.has = function (s) { var w = s.s && s.s.wrists; return !!w && w.has[s.i] === 1; };
  W.path = function (s) {
    if (!W.has(s)) return null;
    var w = s.s.wrists, i = s.i * w.n;
    return { n: w.n, from: w.from, step: w.step, zero: w.zero, p: w.p.subarray(3 * i, 3 * (i + w.n)), pull: w.pull.subarray(i, i + w.n), snap: s.snap != null };
  };
  /** Điểm ứng với một giây; ngoài đường thì lấy đầu mút. */
  W.index = function (p, t) { return Math.min(p.n - 1, Math.max(0, Math.round((t - p.from) / p.step))); };
  W.at = function (p, t) {
    var q = Math.min(p.n - 1, Math.max(0, (t - p.from) / p.step)), i = Math.min(p.n - 2, Math.floor(q)), w = q - i;
    return { p: [0, 1, 2].map(function (c) { return p.p[3 * i + c] * (1 - w) + p.p[3 * i + 3 + c] * w; }), pull: p.pull[i] * (1 - w) + p.pull[i + 1] * w };
  };
  function gap(a, b, k, m) { var x = a[k] - b[m], y = a[k + 1] - b[m + 1], z = a[k + 2] - b[m + 2]; return Math.sqrt(x * x + y * y + z * z); }
  W.apart = function (p, q) { var out = []; for (var k = 0; k < p.n; k++) out.push(gap(p.p, q.p, 3 * k, 3 * k)); return out; };
  /** Mọi cú phải cùng khuôn với cú đầu; cú khác khuôn bị bỏ. */
  W.mean = function (strokes) {
    var ps = strokes.map(W.path).filter(Boolean), one = ps[0], m, k;
    ps = ps.filter(function (p) { return p.n === one.n && p.from === one.from && p.step === one.step; });
    if (!ps.length) return null;
    m = { n: one.n, from: one.from, step: one.step, zero: one.zero, p: new Float32Array(3 * one.n), pull: new Float32Array(one.n), snap: ps.some(function (p) { return p.snap; }), count: ps.length, off: [] };
    var many = ps.length, d = new Float64Array(many), i, p;                 // vòng lặp trần: nhóm đông nhất có thể tới chục nghìn cú
    for (i = 0; i < many; i++) { p = ps[i]; for (k = 0; k < m.p.length; k++) m.p[k] += p.p[k] / many; for (k = 0; k < m.n; k++) m.pull[k] += p.pull[k] / many; }
    for (k = 0; k < one.n; k++) { for (i = 0; i < many; i++) d[i] = gap(ps[i].p, m.p, 3 * k, 3 * k); d.sort(); m.off.push(d[many >> 1]); }
    return m;
  };
  /** speed: m/s ngay trước gốc. lift: tay đi lên bao nhiêu độ lúc ấy, âm là đi xuống. way: đoạn vào dài bao nhiêu mét. pull: gia tốc lớn nhất quanh lúc giật, g; chỉ để tham khảo, đừng dùng để kết luận cú nào mạnh hơn (SPEC, mục 4 “Đường cổ tay”). */
  W.measure = function (p) {
    var z = 3 * p.zero, a = z - 3 * Math.round(W.AIM / p.step), long = 0, k;
    for (k = W.index(p, W.INTO); k < p.zero; k++) long += gap(p.p, p.p, 3 * k, 3 * k + 3);
    return { speed: gap(p.p, p.p, a, z) / W.AIM, lift: Math.atan2(p.p[z + 2] - p.p[a + 2], Math.hypot(p.p[z] - p.p[a], p.p[z + 1] - p.p[a + 1])) * DEG, way: long, pull: peak(p) };
  };

  /** Gia tốc lớn nhất quanh gốc; cú không thấy giật thì của cả đường. */
  function peak(p) {
    var near = Math.round(.04 / p.step), top = 0, k;
    for (k = p.snap ? p.zero - near : 0; k <= (p.snap ? p.zero + near : p.n - 1); k++) top = Math.max(top, p.pull[k] || 0);
    return top;
  }
  W.pull = function (s) { var p = W.path(s); return p && peak(p); };
  /** Màu chỉ CHỖ giật trong chính cú ấy: 1 là mức quanh gốc. Không so được giữa hai cú, vì cú giật ngắn hơn khoảng cách hai mẫu và nhiều cảm biến chạm trần. */
  W.heat = function (p) {
    var top = peak(p);
    return Array.from(p.pull, function (v) { return top ? Math.min(1, v / top) : 0; });
  };
  /** Tốc độ xoay cổ tay ngay trước lúc giật, từ đường cong: trung bình bốn điểm từ −0.08 tới −0.02 giây; giao bóng, đập: lớn nhất từ −0.2 tới −0.02. Vô lê, chưa rõ loại, không thấy giật: null. */
  W.turn = function (s) {
    var c = s.s && s.s.curves, serve = s.kind === 'overhead', got = [], k, q, i, a, b;
    if (!c || s.snap == null || !serve && s.kind !== 'forehand' && s.kind !== 'backhand') return null;
    for (k = serve ? 10 : 4; k >= 1; k--) {
      q = (s.snap - .02 * k - s.s.curveFrom) / s.s.curveStep; i = Math.min(c.n - 2, Math.max(0, Math.floor(q)));
      a = c.v[s.i * c.n + i]; b = c.v[s.i * c.n + i + 1];
      if (a < 0 || b < 0) return null;
      got.push(a + (b - a) * (q - i));
    }
    return serve ? Math.max.apply(null, got) : got.reduce(function (x, y) { return x + y; }, 0) / got.length;
  };

  /** quay 0, ngửa 0: đứng sau lưng nhìn theo hướng tay đi. quay > 0: người xem đi vòng sang phải; ngửa 90: nhìn thẳng từ trên xuống. */
  W.view = function (yaw, pitch) {
    var c = Math.cos(yaw / DEG), s = Math.sin(yaw / DEG), cp = Math.cos(pitch / DEG), sp = Math.sin(pitch / DEG);
    return function (x, y, z) { var u = x * c + y * s, far = y * c - x * s; return [u, z * cp + far * sp, far * cp - z * sp]; };
  };
  W.VIEWS = { behind: function () { return [0, 0]; }, side: function (hand) { return [hand === 'left' ? -90 : 90, 0]; }, above: function () { return [0, 90]; } };

  /* ---------- đồng hồ quay về phía nào ngay trước lúc giật (SPEC, mục 4 “Đường cổ tay”): cùng trục với đường ---------- */
  var LEAST = 8, LOOSE = 45, SIDES = [['Right', 'Left'], ['Ahead', 'Backward'], ['Up', 'Down']];
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var l = Math.sqrt(dot(a, a)) || 1; return a.map(function (v) { return v / l; }); }
  function less(a, b, k) { return a.map(function (v, i) { return v - k * b[i]; }); }
  function frame(face, top) { face = unit(face); top = unit(less(top, face, dot(top, face))); return { face: face, top: top, crown: cross(top, face) }; }
  /** Xoay bao nhiêu độ thì từ tư thế này sang tư thế kia. */
  function turn(a, b) { return Math.acos(Math.max(-1, Math.min(1, (dot(a.face, b.face) + dot(a.top, b.top) + dot(a.crown, b.crown) - 1) / 2))) * DEG; }

  W.watch = function (strokes) {
    var all = strokes.filter(function (s) { return s.face && s.top; }).map(function (s) { return frame(s.face, s.top); }), sum = { face: [0, 0, 0], top: [0, 0, 0] }, mean, off;
    if (all.length < LEAST) return null;
    all.forEach(function (f) { ['face', 'top'].forEach(function (k) { sum[k] = less(sum[k], f[k], -1); }); });
    mean = frame(sum.face, sum.top);
    off = all.map(function (f) { return turn(f, mean); }).sort(function (a, b) { return a - b; });
    // Nửa kia quay ngược hẳn lại thì số giữa vẫn nhỏ, nên hỏi cả phần năm xa nhất.
    return Object.assign(mean, { n: all.length, off: off[all.length >> 1], steady: off[all.length >> 1] <= LOOSE && off[Math.floor(.8 * all.length)] <= 2 * LOOSE });
  };
  W.angle = function (a, b) { return Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) * DEG; };
  W.aim = function (p) { var z = 3 * p.zero, a = z - 3 * Math.round(W.AIM / p.step); return unit([0, 1, 2].map(function (c) { return p.p[z + c] - p.p[a + c]; })); };
  /** Một hoặc hai phía rõ nhất. */
  W.side = function (v) {
    var got = v.map(function (x, i) { return [Math.abs(x), SIDES[i][x < 0 ? 1 : 0]]; }).sort(function (a, b) { return b[0] - a[0]; });
    return got[0][1] + (got[1][0] > .42 ? ' and ' + got[1][1].toLowerCase() : '');
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
