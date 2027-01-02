/* pages/js/tennis-dashboard-groups.js — gom các cú có đường cổ tay giống nhau (tennis-tracking/docs/SPEC.md, mục 7 "Nhóm cú"). Thuần tính toán, không ngẫu nhiên, chạy được bằng Node.
   TD.groups(các buổi, cũ trước) → [{hand, kind, state, groups: [Group], hold, odd: [cú], blind: [cú], n}], nhiều cú trước; người thuận trái và thuận phải không bao giờ chung một mục.
   Group = {id, letter, hand, kind, strokes, mean, measure: {speed, lift, way, pull}, spread: {speed, lift, way, pull}, name: [up | level | down, fast | slow, long | short]}. odd: cú lẻ, không giống nhóm nào. blind: không thấy giật nên không gom.
   state: split (tách rõ) | unsure (có dấu hiệu nhiều kiểu mà chưa tách rõ) | one (một kiểu) | few (dưới ENOUGH cú: chưa biết có mấy kiểu).
   Thuận tay, trái tay có thêm measure.height, measure.roll và hold: Map(cú → {height, roll}): cẳng tay chếch lên bao nhiêu độ, cổ tay xoay bao nhiêu độ so với mức giữa của nhóm đông nhất trong chính buổi ấy (đồng hồ mỗi buổi đeo lệch một chút).
   TD.groupOf(các buổi) → Map(cú → Group | 'odd' | 'blind'). Gọi lại với cùng danh sách buổi thì trả kết quả cũ.
   Hai nhóm chỉ được tách khi giữa chúng có chỗ thưa thật. Đọc các buổi theo thứ tự ngày, nên buổi mới không đổi chữ của nhóm cũ. */
(function (root) {
  'use strict';
  var TD = root.TD = root.TD || {}, W = TD.wrist, S = TD.stats, G = TD.grouping = {};
  G.SPLIT = .7; G.KEEP = .9;                                               // chỗ thưa giữa hai đám so với đỉnh của đám thấp hơn: dưới SPLIT thì tách, đã tách thì trên KEEP mới gộp lại
  G.HINT = .85;                                                            // không tách được mà chỗ thưa dưới mức này: chưa rõ là một kiểu hay hai
  G.MIN = 30; G.ENOUGH = 60;                                               // dưới MIN thì chưa thử tách. Không tách được mà dưới ENOUGH cú thì chưa nói lên điều gì
  G.SMALL = 10; G.SHARE = .03; G.LEAST = 8;                                // nhóm mới cần từng này cú và từng này phần; nhóm cũ còn dưới LEAST thì gộp lại
  G.MOST = 5;
  G.AGAIN = 1.25;                                                          // chỉ xét lại việc tách khi số cú đã tăng thêm một phần tư
  G.ODD = 2;                                                               // xa giữa nhóm gấp từng này lần khoảng cách thường gặp là cú lẻ
  G.AFTER = .5;                                                            // đoạn sau nhẹ hơn đoạn vào

  /* ---------- véctơ ---------- */
  function dot(a, b) { var s = 0; for (var j = 0; j < a.length; j++) s += a[j] * b[j]; return s; }
  function far(a, b) { var s = 0, j, d; for (j = 0; j < a.length; j++) { d = a[j] - b[j]; s += d * d; } return s; }
  function middle(list) {
    var m = new Float64Array(list[0].length), n = list.length, i, j, x;
    for (i = 0; i < n; i++) for (x = list[i], j = 0; j < m.length; j++) m[j] += x[j] / n;
    return m;
  }
  function median(v) { var a = Float64Array.from(v).sort(), k = a.length >> 1; return !a.length ? null : a.length % 2 ? a[k] : (a[k - 1] + a[k]) / 2; }
  /** Đường thành một dãy số: từng bước 0.04 giây của đoạn vào và đoạn sau. Bước chứ không phải vị trí, vì sai số của vị trí dồn lại theo giờ. */
  G.shape = function (p) {
    var out = [], a = W.index(p, W.INTO), b = W.index(p, W.AFTER), hop = Math.round(.04 / p.step), k, c;
    for (k = a; k + hop <= b; k += hop) for (c = 0; c < 3; c++) out.push((k < p.zero ? 1 : G.AFTER) * (p.p[3 * (k + hop) + c] - p.p[3 * k + c]));
    return Float64Array.from(out);
  };
  /** Ba hướng mà các đường khác nhau nhiều nhất (thành phần chính, lặp luỹ thừa từ cột lớn nhất nên lần nào cũng như nhau). */
  G.axes = function (list, count) {
    var m = middle(list), d = m.length, C = [], off = new Float64Array(d), out = [], a, b, q, it, i, x, u, row;
    for (a = 0; a < d; a++) C.push(new Float64Array(d));
    for (i = 0; i < list.length; i++) {                                    // chỗ tốn nhất của cả trang: mấy nghìn cú × 45 × 45, nên viết vòng lặp trần
      for (x = list[i], a = 0; a < d; a++) off[a] = x[a] - m[a];
      for (a = 0; a < d; a++) for (row = C[a], u = off[a], b = a; b < d; b++) row[b] += u * off[b];
    }
    for (a = 0; a < d; a++) for (b = 0; b < a; b++) C[a][b] = C[b][a];
    for (q = 0; q < count; q++) {
      var big = 0, v, w, size = 0;
      for (a = 1; a < d; a++) if (C[a][a] > C[big][big]) big = a;
      v = Float64Array.from(C[big]);
      for (it = 0; it < 200; it++) {
        w = Float64Array.from(C, function (row) { return dot(row, v); }); size = Math.sqrt(dot(w, w));
        if (!(size > 1e-12)) return out;
        for (a = 0; a < d; a++) w[a] /= size;
        b = far(w, v); v = w;
        if (b < 1e-14) break;
      }
      out.push(v);
      for (a = 0; a < d; a++) for (b = 0; b < d; b++) C[a][b] -= size * v[a] * v[b];
    }
    return out;
  };
  /** Chỗ thưa nhất của một dãy số, mỗi bên còn ít nhất `least` số: {ratio: độ dày ở đó so với đỉnh của bên thấp hơn, at}. ratio 1: không có chỗ thưa nào. */
  G.valley = function (values, least) {
    var s = Float64Array.from(values).sort(), n = s.length, m = 0, v = 0, best = { ratio: 1, at: 0 }, N = 256, f = new Float64Array(N), i, j, k = 0;
    s.forEach(function (x) { m += x / n; }); s.forEach(function (x) { v += (x - m) * (x - m) / n; });
    var wide = (s[Math.floor(.75 * n)] - s[Math.floor(.25 * n)]) / 1.349, sd = Math.min(Math.sqrt(v), wide || Infinity), h = .9 * sd * Math.pow(n, -.2);
    if (!(h > 1e-12)) return best;
    var lo = s[0] - 3 * h, step = (s[n - 1] + 3 * h - lo) / (N - 1), reach = Math.ceil(5 * h / step);
    var hop = step / h, bend = Math.exp(-hop * hop), mid, u, e, turn, to;
    for (j = 0; j < n; j++) {                                               // exp(−u²/2) ở các ô cách đều: ô sau là ô trước nhân một tỉ số, khỏi gọi exp mỗi ô
      mid = Math.round((s[j] - lo) / step); i = Math.max(0, mid - reach); to = Math.min(N - 1, mid + reach); u = (s[j] - lo - i * step) / h;
      for (e = Math.exp(-.5 * u * u), turn = Math.exp(u * hop - .5 * hop * hop); i <= to; i++) { f[i] += e; e *= turn; turn *= bend; }
    }
    var left = f.slice(), right = f.slice();
    for (i = 1; i < N; i++) left[i] = Math.max(left[i], left[i - 1]);
    for (i = N - 2; i >= 0; i--) right[i] = Math.max(right[i], right[i + 1]);
    for (i = 1; i < N - 1; i++) {
      while (k < n && s[k] < lo + i * step) k++;
      if (k < least || n - k < least) continue;
      var r = f[i] / Math.min(left[i], right[i]);
      if (r < best.ratio) best = { ratio: r, at: lo + i * step };
    }
    return best;
  };

  /* ---------- tách, gộp ---------- */
  function between(a, b) { var u = middle(a), v = middle(b); return u.map(function (x, j) { return x - v[j]; }); }
  function along(list, axis) { return list.map(function (x) { return dot(x, axis); }); }
  /** Tách một đám làm hai ở chỗ thưa nhất, rồi nắn lại hướng cắt theo hai nửa vừa có. null khi không có chỗ nào đủ thưa. */
  function cut(list, least) {
    var best = null, side, round;
    if (list.length < 2 * least) return null;
    G.axes(list, 3).forEach(function (axis) { var p = along(list, axis), v = G.valley(p, least); if (v.ratio < G.SPLIT && (!best || v.ratio < best.ratio)) best = { ratio: v.ratio, side: p.map(function (x) { return x > v.at; }) }; });
    if (!best) return null;
    function part(of) { return list.filter(function (_, i) { return best.side[i] === of; }); }
    for (round = 0; round < 10; round++) {
      var p = along(list, between(part(true), part(false))), v = G.valley(p, least);
      if (v.ratio >= G.SPLIT) break;
      side = p.map(function (x) { return x > v.at; });
      if (side.every(function (x, i) { return x === best.side[i]; })) break;
      best.side = side;
    }
    return [part(true), part(false)];
  }
  /** Đám này có dấu hiệu là hai đám không: chỗ thưa nhất trên ba hướng khác nhau nhiều nhất. */
  function hint(list) { return G.axes(list, 3).reduce(function (r, axis) { return Math.min(r, G.valley(along(list, axis), Math.max(G.SMALL, Math.ceil(G.SHARE * list.length))).ratio); }, 1); }
  function apart(a, b) { return G.valley(along(a.concat(b), between(a, b)), Math.min(G.LEAST, a.length, b.length)).ratio; }
  function nearest(x, groups) { var k = 0, d = Infinity, i, e; for (i = 0; i < groups.length; i++) if ((e = far(x, groups[i].center)) < d) { d = e; k = i; } return { k: k, d: Math.sqrt(d) }; }
  function share(list, groups) { groups.forEach(function (g) { g.own = []; }); list.forEach(function (x) { groups[nearest(x, groups).k].own.push(x); }); groups.forEach(function (g) { if (g.own.length) g.center = middle(g.own); }); return groups.filter(function (g) { return g.own.length; }); }
  /** Một lần xét lại: các nhóm cũ nhận cú mới, hai nhóm không còn cách nhau thì gộp vào nhóm có trước, rồi thử tách từng nhóm. */
  function look(list, groups, next) {
    var least = Math.max(G.SMALL, Math.ceil(G.SHARE * list.length)), i, j, again = true, two, big;
    if (!groups.length) groups = [{ letter: next(), center: middle(list) }];
    groups = share(list, groups);
    for (i = groups.length - 1; i > 0; i--) for (j = 0; j < i; j++) if (groups[i].own.length < G.LEAST || apart(groups[i].own, groups[j].own) > G.KEEP) {
      if (groups[i].own.length < G.LEAST) j = nearest(groups[i].center, groups.slice(0, i)).k;
      groups[j].own = groups[j].own.concat(groups[i].own); groups[j].center = middle(groups[j].own); groups.splice(i, 1); break;
    }
    while (again && groups.length < G.MOST) {
      again = false;
      for (i = 0; i < groups.length && !again; i++) if ((two = cut(groups[i].own, least))) {
        big = two[0].length >= two[1].length ? 0 : 1; again = true;
        groups[i].own = two[big]; groups[i].center = middle(two[big]);
        groups.push({ letter: next(), own: two[1 - big], center: middle(two[1 - big]) });
      }
    }
    for (i = 0; i < 3; i++) groups = share(list, groups);
    return groups;
  }
  /** shapes: dãy số của từng cú, theo thứ tự ngày; ends: số cú tính tới hết mỗi buổi. → {state, groups: [{letter, center, usual}]}; usual: khoảng cách thường gặp tới giữa nhóm. */
  G.learn = function (shapes, ends) {
    var groups = [], seen = 0, count = 0;
    function next() { return String.fromCharCode(65 + count++ % 26); }
    ends.forEach(function (end) { if (end >= G.MIN && end >= seen * G.AGAIN) { groups = look(shapes.slice(0, end), groups, next); seen = end; } });
    if (!groups.length && shapes.length) groups = [{ letter: next(), center: middle(shapes) }];
    groups.forEach(function (g) { g.own = []; g.away = []; });
    shapes.forEach(function (x) { var q = nearest(x, groups); groups[q.k].own.push(x); groups[q.k].away.push(q.d); });
    groups = groups.filter(function (g) { return g.own.length; });
    var clear = groups.every(function (g, i) { return groups.slice(0, i).every(function (h) { return apart(g.own, h.own) < G.SPLIT; }); });
    return { state: groups.length > 1 ? (clear ? 'split' : 'unsure') : shapes.length < G.ENOUGH ? 'few' : hint(shapes) < G.HINT ? 'unsure' : 'one', groups: groups.map(function (g) { return { letter: g.letter, center: g.center, usual: median(g.away) }; }) };
  };

  /* ---------- tên: chỉ những gì đo được ---------- */
  function names(groups) {
    function ends(key) { var v = groups.map(function (g) { return g.measure[key]; }), lo = Math.min.apply(null, v), hi = Math.max.apply(null, v); return function (g, less, more) { return groups.length < 2 || hi < 1.15 * lo ? [] : g.measure[key] === hi ? [more] : g.measure[key] === lo ? [less] : []; }; }
    var speed = ends('speed'), way = ends('way');
    groups.forEach(function (g) { g.name = [g.measure.lift > 10 ? 'up' : g.measure.lift < -10 ? 'down' : 'level'].concat(speed(g, 'slow', 'fast')); });
    groups.filter(function (g) { return groups.some(function (h) { return h !== g && h.name.join() === g.name.join(); }); }).forEach(function (g) { g.more = way(g, 'short', 'long'); });
    groups.forEach(function (g) { if (g.more) { g.name = g.name.concat(g.more); delete g.more; } });
  }
  /** Góc giữa của một dãy góc, độ. */
  G.heading = function (v) { var x = 0, y = 0; v.forEach(function (a) { x += Math.cos(a * Math.PI / 180); y += Math.sin(a * Math.PI / 180); }); return Math.atan2(y, x) * 180 / Math.PI; };
  /** Giao bóng, đập, vô lê: hai nửa mẫu của cùng một cú không khớp nhau, nên không có. Buổi có dưới 5 cú của nhóm đông nhất thì chưa biết mức giữa. */
  function holds(kind, groups, strokes) {
    var out = new Map(), mid;
    if (kind !== 'forehand' && kind !== 'backhand' || !groups.length) return out;
    mid = S.group(groups[0].strokes.filter(function (s) { return s.roll != null; }), function (s) { return s.s; });
    mid.forEach(function (list, session) { mid.set(session, list.length < 5 ? null : G.heading(list.map(function (s) { return s.roll; }))); });
    strokes.forEach(function (s) { var m = mid.get(s.s); if (s.height != null) out.set(s, { height: s.height, roll: m == null || s.roll == null ? null : ((s.roll - m + 180) % 360 + 360) % 360 - 180 }); });
    groups.forEach(function (g) { ['height', 'roll'].forEach(function (key) { var v = g.strokes.map(function (s) { return out.has(s) ? out.get(s)[key] : null; }).filter(function (x) { return x != null; }); g.measure[key] = v.length ? median(v) : null; }); });
    return out;
  }
  function kindOf(hand, kind, strokes, sessions) {
    var seen = strokes.filter(function (s) { return s.snap != null; }), shapes = seen.map(function (s) { return G.shape(W.path(s)); }), ends = [], n = 0, odd = [], learnt;
    sessions.forEach(function (s) { while (n < seen.length && seen[n].s === s) n++; if (n) ends.push(n); });
    var found = G.learn(shapes, ends);
    learnt = found.groups;
    learnt.forEach(function (g) { g.strokes = []; });
    shapes.forEach(function (x, i) { var q = nearest(x, learnt); (q.d > G.ODD * learnt[q.k].usual ? odd : learnt[q.k].strokes).push(seen[i]); });
    var groups = learnt.filter(function (g) { return g.strokes.length; }).map(function (g) {
      var each = g.strokes.map(function (s) { return W.measure(W.path(s)); }), half = {}, mid = {};
      ['speed', 'lift', 'way', 'pull'].forEach(function (key) { var v = each.map(function (m) { return m[key]; }); v = Float64Array.from(v).sort(); mid[key] = median(v); half[key] = (S.quantile(v, .75) - S.quantile(v, .25)) / 2; });
      return { id: [hand, kind, g.letter].join('-'), letter: g.letter, hand: hand, kind: kind, strokes: g.strokes, mean: W.mean(g.strokes), measure: mid, spread: half };
    }).sort(function (a, b) { return b.strokes.length - a.strokes.length || (a.letter < b.letter ? -1 : 1); });
    names(groups);
    return { hand: hand, kind: kind, state: found.state, groups: groups, hold: holds(kind, groups, seen), odd: odd, blind: strokes.filter(function (s) { return s.snap == null; }), n: strokes.length };
  }

  var kept = { key: null, got: null };
  TD.groups = function (sessions) {
    if (kept.key && kept.key.length === sessions.length && kept.key.every(function (s, i) { return s === sessions[i]; })) return kept.got;
    var by = new Map(), form = null;
    sessions.forEach(function (s) {
      var hand = s.hand === 'left' ? 'left' : 'right', w = s.wrists;
      if (!w) return;
      form = form || w;
      if (w.n !== form.n || w.from !== form.from || w.step !== form.step) return;
      s.strokes.forEach(function (k) { if (!W.has(k)) return; var key = hand + ' ' + k.kind; if (!by.has(key)) by.set(key, { hand: hand, kind: k.kind, strokes: [] }); by.get(key).strokes.push(k); });
    });
    var got = Array.from(by.values()).map(function (b) { return kindOf(b.hand, b.kind, b.strokes, sessions); }).sort(function (a, b) { return b.n - a.n; });
    kept = { key: sessions.slice(), got: got };
    return got;
  };
  TD.groupOf = function (sessions) {
    var of = new Map();
    TD.groups(sessions).forEach(function (k) { k.groups.forEach(function (g) { g.strokes.forEach(function (s) { of.set(s, g); }); }); k.odd.forEach(function (s) { of.set(s, 'odd'); }); k.blind.forEach(function (s) { of.set(s, 'blind'); }); });
    return of;
  };

  if (typeof module !== 'undefined') module.exports = TD;
})(typeof window === 'undefined' ? globalThis : window);
