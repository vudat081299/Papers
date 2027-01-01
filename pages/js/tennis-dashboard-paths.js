/* pages/js/tennis-dashboard-paths.js — vẽ đường cổ tay (TD.wrist) trên canvas 2D: xoay được, hoặc khung nhỏ đứng yên. Mọi đường đặt trùng nhau ở lúc giật.
   U.paths(chỗ đặt, {label, h: px hoặc fn(w), still}) → {update(cảnh), look('3d' | 'behind' | 'side' | 'above', ngay?), draw(), name}
     cảnh = {hand, ghosts: [cú], lines: [Line], bounds: U.pathBounds(…), scale: px mỗi mét (bỏ trống: vừa khung; bounds có view thì vừa đúng góc nhìn ấy), mark: {t, text} | null}
     Line = {path, color: token hay màu CSS | null (null: tô theo độ giật), dash, width, dim, edge: viền màu chữ, arrow: có mũi tên tiếp tuyến, parts: [{from, to}] đoạn được tô nền, s: cú}
     ghosts: từng cú, nét mảnh. mark: ở giây t nối hai đường đầu tiên bằng một vạch có chữ.
   U.wristPath(cú): W.path, giữ lại. U.pathBounds(các path, view?) → {mid: [x, y, z], r, low, w, h}: khung chứa gần hết các đường; w, h: bề rộng, cao khi nhìn từ view. U.heat(phần tử) → dãy màu từ nhạt tới chỗ giật.
   Chỉ vẽ đoạn còn tin được, W.INTO tới W.AFTER. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, W = TD.wrist, START = [38, 24], FINE = 3, LEVELS = 41, BINS = 5, kept = new WeakMap(), smooth = new WeakMap();

  U.wristPath = function (s) { if (!kept.has(s)) kept.set(s, W.path(s)); return kept.get(s); };
  /** Màu theo độ giật: xám lam → lam → cam → đỏ. */
  U.heat = function (el) {
    var V = U.V, c = V.colors(el), stops = [V.mix(c.bg, c.c5, .3), c.c5, V.mix(V.resolve('cover-sun', el), c.c2, .35), c.c2, c.c2], out = [];
    for (var i = 0; i < LEVELS; i++) out.push(V.ramp(stops, i / (LEVELS - 1)));
    return out;
  };
  /** Thêm điểm giữa hai số đo cho đường tròn trịa (Catmull-Rom, qua đúng mọi điểm đo). */
  function fine(p) {
    var f = smooth.get(p), a = W.index(p, W.INTO), b = W.index(p, W.AFTER), n = (b - a) * FINE + 1, heat, i, c;
    if (f) return f;
    heat = W.heat(p); f = { n: n, v: new Float32Array(3 * n), heat: new Uint8Array(n), zero: (p.zero - a) * FINE, from: p.from + a * p.step, step: p.step / FINE };
    function q(k, c) { return p.p[3 * Math.min(p.n - 1, Math.max(0, k)) + c]; }
    for (i = 0; i < n; i++) {
      var k = Math.min(b - 1, a + Math.floor(i / FINE)), w = a + i / FINE - k;
      for (c = 0; c < 3; c++) { var u = q(k - 1, c), v = q(k, c), x = q(k + 1, c), y = q(k + 2, c); f.v[3 * i + c] = v + .5 * w * (x - u + w * (2 * u - 5 * v + 4 * x - y + w * (3 * (v - x) + y - u))); }
      f.heat[i] = Math.round((heat[k] * (1 - w) + heat[k + 1] * w) * (LEVELS - 1));
    }
    smooth.set(p, f);
    return f;
  }
  U.pathBounds = function (paths, view) {
    var all = [[], [], []], look = view && W.view(view[0], view[1]), far = [], side;
    paths.forEach(function (p) { for (var k = W.index(p, W.INTO); k <= W.index(p, W.AFTER); k += 2) for (var c = 0; c < 3; c++) all[c].push(p.p[3 * k + c]); });
    side = all.map(function (v) { var s = v.slice().sort(function (a, b) { return a - b; }); return [Math.min(0, s[Math.floor(.02 * s.length)]), Math.max(0, s[Math.ceil(.98 * s.length) - 1])]; });
    var mid = side.map(function (s) { return (s[0] + s[1]) / 2; });
    all[0].forEach(function (x, i) { far.push(Math.hypot(x - mid[0], all[1][i] - mid[1], all[2][i] - mid[2])); });
    far.sort(function (a, b) { return a - b; });
    var half = side.map(function (s) { return (s[1] - s[0]) / 2; }), box = look && [look(1, 0, 0), look(0, 1, 0), look(0, 0, 1)];
    function across(k) { return 2 * half.reduce(function (sum, v, c) { return sum + v * Math.abs(box[c][k]); }, 0); }
    return { mid: mid, r: far[Math.floor(.98 * far.length)] || .5, low: side[2][0], w: box ? across(0) : 0, h: box ? across(1) : 0 };
  };

  U.paths = function (stage, o) {
    var h = U.h, V = U.V, d = { hand: 'right', ghosts: [], lines: [], bounds: { mid: [0, 0, 0], r: .8, low: -.5 } }, name = '3d', now = START.slice(), run = null, asked = 0, drag = null, cloud = null, g = null, tip = null, turning = 0;
    var host = h('div', { class: 'td-plot td-paths', role: 'group', tabindex: o.still ? null : '0', 'aria-label': o.label });
    stage.replaceChildren(host);
    var cv = V.canvas(host, { h: 10, label: o.label });
    if (!o.still) tip = U.tip(host);
    cv.onResize = paint;
    new ResizeObserver(size).observe(host);
    function size() { var w = host.clientWidth, want = (typeof o.h === 'function' ? o.h(w) : o.h) + 'px'; if (w && cv.canvas.style.height !== want) cv.canvas.style.height = want; }
    function ask() { if (!asked) asked = requestAnimationFrame(function () { asked = 0; paint(); }); }

    /* ---------- góc nhìn ---------- */
    /** Hình ba chiều nhìn chếch từ phía không có đường, nên cú thuận và cú trái đều mở ra trước mắt. */
    function goal(v) { return v === '3d' ? [d.bounds.mid[0] > 0 ? -START[0] : START[0], START[1]] : W.VIEWS[v](d.hand); }
    function look(v, still) {
      var a = now.slice(), b = goal(v), turn = ((b[0] - a[0] + 540) % 360 + 360) % 360 - 180;
      if (run) run.cancel();
      name = v;
      function to(w) { now = [a[0] + turn * w, a[1] + (b[1] - a[1]) * w]; ask(); }
      if (still || o.still || !cv.w) to(1); else run = V.tween(0, 1, 480, to);
    }
    function spin(yaw, pitch) { if (run) run.cancel(); name = '3d'; now = [now[0] + yaw, U.Kit.clamp(now[1] + pitch, -10, 90)]; tip.hide(); if (o.onSpin) o.onSpin(); clearTimeout(turning); turning = setTimeout(function () { turning = 0; ask(); }, 180); ask(); }

    /* ---------- chiếu ---------- */
    function geometry() {
      var v = W.view(now[0], now[1]), x = v(1, 0, 0), y = v(0, 1, 0), z = v(0, 0, 1), m = d.bounds.mid, k = d.scale || (d.bounds.w ? Math.min((cv.w - 24) / (d.bounds.w + .15), (cv.h - 24) / (d.bounds.h + .15)) : 0) || (Math.min(cv.w, cv.h) - (o.still ? 16 : 52)) / 2 / d.bounds.r;
      var cx = cv.w / 2 - k * (m[0] * x[0] + m[1] * y[0] + m[2] * z[0]), cy = cv.h / 2 + k * (m[0] * x[1] + m[1] * y[1] + m[2] * z[1]);
      g = { k: k, x: x, y: y, z: z, to: function (p) { return [cx + k * (p[0] * x[0] + p[1] * y[0] + p[2] * z[0]), cy - k * (p[0] * x[1] + p[1] * y[1] + p[2] * z[1]), p[0] * x[2] + p[1] * y[2] + p[2] * z[2]]; } };
      g.all = function (v) {
        var out = new Float32Array(v.length), a = k * x[0], b = k * y[0], c = k * z[0], e = k * x[1], f = k * y[1], q = k * z[1];
        for (var i = 0; i < v.length; i += 3) { out[i] = cx + a * v[i] + b * v[i + 1] + c * v[i + 2]; out[i + 1] = cy - e * v[i] - f * v[i + 1] - q * v[i + 2]; out[i + 2] = v[i] * x[2] + v[i + 1] * y[2] + v[i + 2] * z[2]; }
        return out;
      };
    }

    /* ---------- nền: mặt sàn, trục, thước ---------- */
    function line(c, a, b) { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }
    function floor(c, col) {
      var m = d.bounds.mid, r = Math.ceil(d.bounds.r * 4 + .5) / 4, x = Math.round(m[0] * 4) / 4, y = Math.round(m[1] * 4) / 4, z = d.bounds.low - .1, i, deep = Math.min(1, Math.max(0, now[1]) / 12);
      if (o.still || deep < .05) { var e = g.to([0, 0, 0]); c.strokeStyle = col.grid; c.lineWidth = 1; c.beginPath(); line(c, [0, e[1]], [cv.w, e[1]]); line(c, [e[0], 0], [e[0], cv.h]); c.stroke(); return; }
      c.strokeStyle = col.grid; c.lineWidth = 1; c.globalAlpha = deep; c.beginPath();
      for (i = -r; i <= r + .01; i += .25) { line(c, g.to([x + i, y - r, z]), g.to([x + i, y + r, z])); line(c, g.to([x - r, y + i, z]), g.to([x + r, y + i, z])); }
      c.stroke();
      d.lines.forEach(function (l) {
        var f = fine(l.path), q = f.v.slice(), k;
        for (k = 2; k < q.length; k += 3) q[k] = z;
        q = g.all(q); c.beginPath(); for (k = 0; k < q.length; k += 3) c.lineTo(q[k], q[k + 1]);
        c.strokeStyle = col.ink; c.globalAlpha = .07 * deep; c.lineWidth = 7; c.lineJoin = c.lineCap = 'round'; c.stroke();
      });
      c.globalAlpha = 1;
    }
    function words(c, text, x, y, color, bg) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = bg; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); }
    function axes(c, col, put) {
      var from = g.to([0, 0, 0]);
      c.font = col.mono; c.textAlign = 'center'; c.textBaseline = 'middle';
      [['Right', [1, 0, 0]], ['Ahead', [0, 1, 0]], ['Up', [0, 0, 1]]].forEach(function (a) {
        var e = g.to(a[1].map(function (v) { return .26 * v; })), dx = e[0] - from[0], dy = e[1] - from[1], len = Math.hypot(dx, dy);
        if (len < .1 * g.k) return;                                                           // trục chĩa vào mắt: không nói được gì
        c.strokeStyle = col.ink3; c.lineWidth = 1.2; c.beginPath(); line(c, from, e); c.stroke();
        put.push([a[0], e[0] + dx / len * 20, e[1] + dy / len * 11, dx / len, dy / len]);
      });
    }
    function ruler(c, col) {
      if (o.still && cv.w < 130) return;
      var w = .5 * g.k, x = o.still ? 8 : 16, y = cv.h - (o.still ? 8 : 16);
      c.strokeStyle = col.ink3; c.lineWidth = 1.2; c.beginPath(); line(c, [x, y - 3], [x, y + 3]); line(c, [x, y], [x + w, y]); line(c, [x + w, y - 3], [x + w, y + 3]); c.stroke();
      c.font = col.mono; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; words(c, '0.5 m', x, y - 7, col.ink3, col.bg);
    }

    /* ---------- từng cú: gộp theo màu, mỗi màu một nét; đang xoay thì vẫn đủ mọi cú, chỉ nối các điểm đo, bỏ điểm làm tròn thêm, cho mượt ---------- */
    function gather() {
      var fs = d.ghosts.map(function (s) { return fine(U.wristPath(s)); }), n = fs.reduce(function (a, f) { return a + f.n; }, 0), at = 0;
      cloud = { n: n, v: new Float32Array(3 * n), bin: new Int8Array(n), who: new Uint16Array(n), starts: [] };
      fs.forEach(function (f, j) {
        cloud.v.set(f.v, 3 * at); cloud.starts.push(at);
        for (var i = 0; i < f.n; i++) { cloud.bin[at + i] = i === f.n - 1 ? -1 : Math.floor(f.heat[i] * BINS / LEVELS) + (i < f.zero ? 0 : BINS); cloud.who[at + i] = j; }
        at += f.n;
      });
    }
    function ghosts(c, tones) {
      if (!cloud.n) return;
      var q = g.all(cloud.v), soft = Math.min(.55, Math.max(.16, 14 / d.ghosts.length)) * (d.lines.some(function (l) { return l.edge; }) ? .6 : 1), step = turning ? FINE : 1, bin, i, j, end, on;
      if (!d.lines.length) soft = .8;
      c.lineWidth = d.lines.length ? 1 : 1.6; c.lineJoin = 'round';
      for (bin = 2 * BINS - 1; bin >= 0; bin--) {
        c.beginPath();
        for (j = 0; j < cloud.starts.length; j++) {
          on = false; end = (j + 1 < cloud.starts.length ? cloud.starts[j + 1] : cloud.n) - 1;
          for (i = cloud.starts[j]; i < end; i += step) { if (cloud.bin[i] !== bin) { on = false; continue; } if (!on) c.moveTo(q[3 * i], q[3 * i + 1]); c.lineTo(q[3 * (i + step)], q[3 * (i + step) + 1]); on = true; }
        }
        c.strokeStyle = tones[Math.round((bin % BINS) / (BINS - 1) * (LEVELS - 1))]; c.globalAlpha = bin < BINS ? soft : soft * .5; c.stroke();
      }
      c.globalAlpha = 1; cloud.q = q;
    }

    /* ---------- đường chính ---------- */
    function tint(l) { return V.resolve(l.color, cv.canvas); }
    function route(c, l, col, tones) {
      var f = fine(l.path), q = g.all(f.v), w = l.width || 6, r = d.bounds.r, i, a, b, k;
      function run(from, to) { c.beginPath(); for (var j = from; j <= to; j++) c.lineTo(q[3 * j], q[3 * j + 1]); c.stroke(); }
      c.lineJoin = 'round'; c.lineCap = 'round';
      (l.parts || []).forEach(function (p) { a = Math.max(0, Math.round((p.from - .02 - f.from) / f.step)); b = Math.min(f.n - 1, Math.round((p.to + .02 - f.from) / f.step)); c.strokeStyle = col.v.hot; c.globalAlpha = .28; c.lineWidth = w + 16; run(a, b); c.globalAlpha = 1; });
      if (l.edge && l.dash) { beads(c, l, f, q, w, col, tones); return { l: l, f: f, q: q }; }
      if (!l.dash) { c.strokeStyle = l.edge ? col.ink : col.bg; k = l.edge ? 3.4 : 4; c.lineWidth = w * .5 + k; run(f.zero, f.n - 1); c.lineWidth = w + k; run(0, f.zero); }
      if (l.dash) { c.lineCap = 'butt'; c.setLineDash([1.9 * w, 1.1 * w]); }                    // khe hở để lộ đường nằm dưới
      if (l.color) {
        c.strokeStyle = V.mix(tint(l), col.bg, l.dim ? .55 : .3); c.lineWidth = w * .5; run(f.zero, f.n - 1);
        c.strokeStyle = V.mix(tint(l), col.bg, l.dim ? .45 : 0); c.lineWidth = w; run(0, f.zero);
      } else for (i = f.n - 2; i >= 0; i--) {                                                  // vẽ ngược để đoạn vào nằm trên đoạn sau
        c.strokeStyle = V.mix(tones[f.heat[i]], col.bg, (i < f.zero ? 0 : .3) + (l.dim ? .3 : 0));
        c.lineWidth = w * (i < f.zero ? 1 : .5) * (1 - .22 * U.Kit.clamp(q[3 * i + 2] / r, -1, 1)); c.beginPath(); line(c, [q[3 * i], q[3 * i + 1]], [q[3 * i + 3], q[3 * i + 4]]); c.stroke();
      }
      c.setLineDash([]);
      return { l: l, f: f, q: q };
    }
    /** Nét đứt có viền mà vẫn đổi màu dọc đường: tự ngắt theo độ dài trên màn. */
    function beads(c, l, f, q, w, col, tones) {
      var long = 0, on = [], i;
      for (i = 0; i < f.n - 1; i++) { on.push(long % (4 * w) < 2.4 * w); long += Math.hypot(q[3 * i + 3] - q[3 * i], q[3 * i + 4] - q[3 * i + 1]); }
      c.lineCap = 'butt';
      [true, false].forEach(function (under) { for (i = 0; i < f.n - 1; i++) if (on[i]) { c.strokeStyle = under ? col.ink : tones[f.heat[i]]; c.lineWidth = w * (i < f.zero ? 1 : .5) + (under ? 3.4 : 0); c.beginPath(); line(c, [q[3 * i], q[3 * i + 1]], [q[3 * i + 3], q[3 * i + 4]]); c.stroke(); } });
    }
    /** Tiếp tuyến ở lúc giật: tay đang đi về phía nào. */
    function arrow(c, l, col) {
      var p = l.path, z = 3 * p.zero, v = [0, 1, 2].map(function (i) { return p.p[z + i] - p.p[z - 9 + i]; }), long = Math.hypot(v[0], v[1], v[2]) || 1, reach = (o.still ? .3 : .36) / long, a = g.to(v.map(function (x) { return -.12 / long * x; })), b = g.to(v.map(function (x) { return reach * x; })), dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy), s = o.still ? 7 : 10, k = l.color ? tint(l) : l.dim ? col.ink3 : col.ink;
      if (len < 10) return null;
      dx /= len; dy /= len;
      c.lineCap = 'butt';
      [[col.bg, 5, []], [k, o.still ? 1.6 : 2, [6, 4]]].forEach(function (n) { c.strokeStyle = n[0]; c.lineWidth = n[1]; c.setLineDash(n[2]); c.beginPath(); line(c, a, [b[0] - dx * s, b[1] - dy * s]); c.stroke(); });
      c.setLineDash([]); c.fillStyle = k; c.beginPath(); c.moveTo(b[0], b[1]); c.lineTo(b[0] - dx * s - dy * s * .5, b[1] - dy * s + dx * s * .5); c.lineTo(b[0] - dx * s + dy * s * .5, b[1] - dy * s - dx * s * .5); c.closePath(); c.fill();
      return [b[0], b[1], dx, dy];
    }
    /** Chữ đặt cạnh điểm, tránh chữ đã đặt. */
    function place(c, col, list) {
      var done = [];
      c.textAlign = 'center'; c.textBaseline = 'middle';
      list.forEach(function (n) {
        c.font = n[5] ? '600 12px ' + getComputedStyle(host).fontFamily : col.mono;
        var half = c.measureText(n[0]).width / 2 + 3, at = [[0, 0], [0, 15], [0, -15], [half + 8, 0], [-half - 8, 0], [half, 20], [-half, 20], [half, -20], [-half, -20], [0, 30], [0, -30]].map(function (m) { return [U.Kit.clamp(n[1] + m[0], half + 2, cv.w - half - 2), U.Kit.clamp(n[2] + m[1], 9, cv.h - 9)]; }).filter(function (p) { return done.every(function (q) { return Math.abs(p[0] - q[0]) > half + q[2] || Math.abs(p[1] - q[1]) > 15; }); })[0];
        if (!at) return;
        done.push([at[0], at[1], half]); words(c, n[0], at[0], at[1], n[5] ? col.ink : col.ink3, col.bg);
      });
    }
    /** Hướng ra ngoài hình ở một điểm, để đặt chữ. */
    function out(p, by) { var dx = p[0] - cv.w / 2, dy = p[1] - cv.h / 2, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * by * 1.5, p[1] + dy / l * by]; }
    function paint() {
      if (cv.w < 2 || cv.h < 20) return;
      var c = cv.ctx, col = U.colors(cv.canvas), tones = U.heat(cv.canvas), names = [], put = [], jolt, main, e;
      if (!cloud) gather();
      geometry(); jolt = g.to([0, 0, 0]);
      c.save(); c.clearRect(0, 0, cv.w, cv.h);
      floor(c, col); ghosts(c, tones);
      if (!o.still) axes(c, col, put);
      main = d.lines.map(function (l) { return route(c, l, col, tones); });
      d.lines.forEach(function (l) { if (l.arrow) arrow(c, l, col); });
      if (d.lines.length || d.ghosts.length) { c.beginPath(); c.arc(jolt[0], jolt[1], o.still ? 5 : 7.5, 0, 7); c.fillStyle = col.v.c2; c.fill(); c.lineWidth = 2; c.strokeStyle = col.bg; c.stroke(); }
      if (d.mark && main.length > 1) names.push(bridge(c, main, col));
      if (!o.still) {
        if (main[0]) {
          e = out(jolt, 22); names.push(['jolt', e[0], jolt[1] + 17, 0, 0, true]);
          [[0, 4, '−' + Math.abs(W.INTO) + ' s'], [main[0].f.n - 1, main[0].f.n - 5, '+' + W.AFTER + ' s']].forEach(function (m) { var q = main[0].q, x = q[3 * m[0]], y = q[3 * m[0] + 1], dx = x - q[3 * m[1]], dy = y - q[3 * m[1] + 1], l = Math.hypot(dx, dy) || 1; names.push([m[2], x + dx / l * 28, y + dy / l * 16]); });
        }
        place(c, col, names.concat(put));
      }
      ruler(c, col);
      c.restore();
    }
    function bridge(c, main, col) {
      var p = main.slice(0, 2).map(function (m) { var i = U.Kit.clamp(Math.round((d.mark.t - m.f.from) / m.f.step), 0, m.f.n - 1); return [m.q[3 * i], m.q[3 * i + 1]]; }), at = out([(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], 30);
      c.strokeStyle = col.ink; c.lineWidth = 2; c.beginPath(); line(c, p[0], p[1]); c.stroke();
      p.forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], 4.5, 0, 7); c.fillStyle = col.bg; c.fill(); c.lineWidth = 2; c.stroke(); });
      return [d.mark.text, at[0], at[1], 0, 0, true];
    }

    /* ---------- xoay, chọn cú ---------- */
    function point(e) { var r = cv.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function near(p) {
      var best = null, gap = 110, q = cloud && cloud.q, i, r;
      if (q) for (i = 0; i < cloud.n; i++) { r = (q[3 * i] - p[0]) * (q[3 * i] - p[0]) + (q[3 * i + 1] - p[1]) * (q[3 * i + 1] - p[1]); if (r < gap) { gap = r; best = d.ghosts[cloud.who[i]]; } }
      return best;
    }
    if (!o.still) {
      cv.canvas.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { at: point(e), from: point(e), moved: false }; if (e.pointerType === 'mouse') cv.canvas.setPointerCapture(e.pointerId); });
      cv.canvas.addEventListener('pointermove', function (e) {
        var p = point(e), s, dx, dy;
        if (drag) {
          dx = Math.abs(p[0] - drag.from[0]); dy = Math.abs(p[1] - drag.from[1]);
          if (e.pointerType === 'mouse' ? dx + dy > 5 : dx > 6 && dx > dy) drag.moved = true;    // ngón tay kéo dọc là đang cuộn trang
          if (drag.moved) { host.classList.add('is-drag'); spin(-(p[0] - drag.at[0]) * .5, (p[1] - drag.at[1]) * .4); }
          drag.at = p; return;
        }
        if (!U.Kit.follow(e, cv.canvas)) return;
        s = near(p); host.classList.toggle('is-near', !!s);
        if (s) tip.show(p[0], p[1] - 6, U.stroke(s)); else tip.hide();
      });
      cv.canvas.addEventListener('pointerup', function (e) { var was = drag, s; drag = null; host.classList.remove('is-drag'); if (was && !was.moved && (s = near(point(e)))) TD.app.pick(s); });
      cv.canvas.addEventListener('pointercancel', function () { drag = null; host.classList.remove('is-drag'); });
      cv.canvas.addEventListener('pointerleave', function () { tip.hide(); });
      host.addEventListener('keydown', function (e) {
        var k = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
        if (e.key === 'Escape') { TD.app.pick(null); return; }
        if (k) { e.preventDefault(); spin(k[0], k[1]); }
      });
    }
    size();
    return {
      update: function (next) {
        var turned = next.hand !== d.hand || name === '3d' && next.bounds.mid[0] > 0 !== d.bounds.mid[0] > 0;
        if (next.ghosts !== d.ghosts) cloud = null;
        d = next;
        if (turned) look(name, true);
        size(); ask();
      },
      look: look, draw: function () { size(); ask(); }, get name() { return name; }
    };
  };
})();
