/* pages/js/tennis-dashboard-arms.js — cẳng tay trong không gian: khuỷu ở tâm quả cầu, bàn tay đi trên mặt cầu. Phép tính ở TD.arm; canvas 2D thuần.
   U.arms(card, {label, h: px hoặc fn(w), still: bool}) → {update({hand, lines, at, back}), look('3d' | 'behind' | 'side' | 'above' | [quay, ngửa]), draw(), view}
     card: thẻ của U.card, hoặc {stage: phần tử}. still: khung nhỏ, không xoay, không bấm được vào cú.
     Line = {path, color: 'c1'…, dash, width, alpha, parts: [{from, to}] | null, stick, s: cú | null}. alpha dưới 0.5: đường nền, nằm ở lớp vẽ sẵn nên phát lại không phải vẽ lại.
     parts: đoạn tô đậm. Không có parts mà có at: phần đã đi qua đậm, phần chưa tới nhạt. back: vạch chỉ hướng mu bàn tay.
   Hình người chỉ làm mốc để nhận ra hướng nhìn, dáng suy từ hướng bàn tay ở giây 0; không phải số đo. Góc nhìn thẳng thì khoá; [quay, ngửa] và '3d' xoay được. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, A = TD.arm, START = [35, 22], FINE = 4, FAN = .12, fineOf = new WeakMap(), pathOf = new WeakMap();
  /* Vai cùng bên, vai kia, đầu, hông cùng bên, hông kia. Đơn vị: khuỷu tới bàn tay. Người thuận phải; thuận trái thì đổi dấu x. */
  var POSES = {
    open: { top: 1.62, low: 1, at: [[-.25, -.3, .78], [-1.4, -.3, .78], [-.82, -.22, 1.32], [-.5, -.32, -.85], [-1.15, -.32, -.85]] },
    across: { top: 1.62, low: 1, at: [[.3, -.22, .78], [.34, -1.35, .78], [.27, -.78, 1.32], [.32, -.48, -.85], [.32, -1.1, -.85]] },
    high: { top: 1, low: 1.22, at: [[-.74, -.2, -.36], [-1.85, -.34, -.5], [-1.32, -.2, .12], [-1, -.3, -2.1], [-1.6, -.36, -2.1]] }
  };

  U.armPath = function (s) { if (!pathOf.has(s)) pathOf.set(s, A.path(s)); return pathOf.get(s); };

  /** Thêm điểm giữa hai số đo để đường tròn trịa: Catmull-Rom qua đúng mọi điểm đo rồi đưa về mặt cầu. */
  function fine(p) {
    var f = fineOf.get(p), n = (p.n - 1) * FINE + 1, v = p.hand;
    if (f) return f;
    f = { n: n, v: new Float32Array(3 * n), t: function (i) { return p.from + i * p.step / FINE; } };
    for (var i = 0; i < n; i++) {
      var k = Math.min(p.n - 2, Math.floor(i / FINE)), w = i / FINE - k, q = [0, 0, 0], c;
      for (c = 0; c < 3; c++) {
        var b = v[3 * k + c], d = v[3 * k + 3 + c], a = k ? v[3 * k - 3 + c] : b, e = k < p.n - 2 ? v[3 * k + 6 + c] : d;
        q[c] = b + .5 * w * (d - a + w * (2 * a - 5 * b + 4 * d - e + w * (3 * (b - d) + e - a)));
      }
      var r = Math.hypot(q[0], q[1], q[2]) || 1;
      for (c = 0; c < 3; c++) f.v[3 * i + c] = q[c] / r;
    }
    fineOf.set(p, f);
    return f;
  }
  function pose(lines, hand) {
    var main = lines.filter(function (l) { return !faint(l); })[0] || lines[0], q = main && A.at(main.path, 0).hand;
    return !q ? POSES.open : q[2] > .72 ? POSES.high : q[0] * (hand === 'left' ? -1 : 1) < -.2 ? POSES.across : POSES.open;
  }
  function faint(l) { return l.alpha != null && l.alpha < .5; }

  U.arms = function (card, o) {
    var h = U.h, V = U.V, d = { hand: 'right', lines: [], at: null }, name = '3d', now = START.slice(), run = null, asked = 0, drag = null, stale = true;
    var host = h('div', { class: 'td-plot td-arms', role: 'group', tabindex: o.still ? null : '0', 'aria-label': o.label }), cv = null, tip, base = document.createElement('canvas'), body = POSES.open, g = null;
    card.stage.replaceChildren(host);
    cv = V.canvas(host, { h: 10, label: o.label });
    if (!o.still) tip = U.tip(host);
    cv.onResize = function () { stale = true; paint(); };
    new ResizeObserver(size).observe(host);
    function size() { var w = host.clientWidth, want = (typeof o.h === 'function' ? o.h(w) : o.h) + 'px'; if (w && cv.canvas.style.height !== want) cv.canvas.style.height = want; }
    function ask(again) { stale = stale || again; if (!asked) asked = requestAnimationFrame(function () { asked = 0; paint(); }); }

    /* ---------- góc nhìn ---------- */
    function mirror(x) { return d.hand === 'left' ? -x : x; }
    function goal(v) { return Array.isArray(v) ? v.slice() : v === '3d' ? [mirror(START[0]), START[1]] : A.VIEWS[v](d.hand); }
    function free() { return !o.still && (Array.isArray(name) || name === '3d'); }
    function look(v, still) {
      var a = now.slice(), b = goal(v), turn = ((b[0] - a[0] + 540) % 360 + 360) % 360 - 180;
      if (run) run.cancel();
      name = v; host.classList.toggle('is-free', free());
      function to(w) { now = [a[0] + turn * w, a[1] + (b[1] - a[1]) * w]; ask(true); }
      if (still || !cv.w) to(1); else run = V.tween(0, 1, 480, to);
    }
    function spin(yaw, pitch) { if (run) run.cancel(); now = [now[0] + yaw, U.Kit.clamp(now[1] + pitch, -20, 90)]; tip.hide(); ask(true); }

    /* ---------- chiếu ---------- */
    function geometry() {
      var v = A.view(now[0], now[1]), x = v(1, 0, 0), y = v(0, 1, 0), z = v(0, 0, 1), m = o.still ? 6 : 22, H = cv.h, W = cv.w, slim = !o.still && W < 480;
      var R = Math.min((H - 2 * m) / (body.top + body.low), (W - 2 * m) / (o.still ? 2.5 : slim ? 2.1 : 2.6)), head = body.at[2], hx = mirror(head[0]);
      var headAt = [hx * x[0] + head[1] * y[0] + head[2] * z[0], hx * x[1] + head[1] * y[1] + head[2] * z[1]], up = Math.max(1, headAt[1] + .3), low = body.low * z[1] + (1 - z[1]);
      var cx = W / 2 - .3 * U.Kit.clamp(headAt[0], -1.2, 1.2) * R, cy = H / 2 + (up - low) / 2 * R;
      if (slim) cx = U.Kit.clamp(cx, R + 26, W - R - 26);                                      // màn hẹp: quả cầu lớn, hình người được cắt bớt
      g = { ends: g ? g.ends : [], R: R, cx: cx, cy: cy, v: v, x: x, y: y, z: z, to: function (p) { var q = v(p[0], p[1], p[2]); return [cx + q[0] * R, cy - q[1] * R, q[2]]; } };
    }
    /** Toạ độ màn hình của mọi điểm trên một đường: ba số mỗi điểm, số thứ ba là độ xa. */
    function project(f) {
      var out = new Float32Array(3 * f.n), v = f.v, x = g.x, y = g.y, z = g.z;
      for (var i = 0; i < out.length; i += 3) {
        out[i] = g.cx + (v[i] * x[0] + v[i + 1] * y[0] + v[i + 2] * z[0]) * g.R;
        out[i + 1] = g.cy - (v[i] * x[1] + v[i + 1] * y[1] + v[i + 2] * z[1]) * g.R;
        out[i + 2] = v[i] * x[2] + v[i + 1] * y[2] + v[i + 2] * z[2];
      }
      return out;
    }
    /** Vẽ các đoạn mà keep(i) đúng; đoạn liền nhau thành một nét. */
    function strokeRuns(c, q, keep) {
      var on = false;
      c.beginPath();
      for (var i = 0; i < q.length / 3 - 1; i++) {
        if (!keep(i)) { on = false; continue; }
        if (!on) c.moveTo(q[3 * i], q[3 * i + 1]);
        c.lineTo(q[3 * i + 3], q[3 * i + 4]); on = true;
      }
      c.stroke();
    }
    function limb(c, a, ra, b, rb) {
      var t = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, s = Math.sin(t), k = Math.cos(t);
      c.beginPath(); c.moveTo(a[0] + ra * k, a[1] + ra * s); c.lineTo(b[0] + rb * k, b[1] + rb * s); c.arc(b[0], b[1], rb, t, t + Math.PI, true); c.lineTo(a[0] - ra * k, a[1] - ra * s); c.arc(a[0], a[1], ra, t + Math.PI, t, true); c.closePath();
    }

    /* ---------- lớp nền: hình người, quả cầu, các cú khác ---------- */
    function figure(c, col) {
      var R = g.R, p = body.at.map(function (q) { return g.to([mirror(q[0]), q[1], q[2]]); }), elbow = [g.cx, g.cy], tone = V.mix(col.bg, col.ink, .085), fade = c.createLinearGradient(0, g.cy + R * .55, 0, g.cy + R * 1.12);
      c.save();
      c.fillStyle = c.strokeStyle = tone; c.lineJoin = c.lineCap = 'round';
      c.lineWidth = .36 * R; c.beginPath(); c.moveTo(p[0][0], p[0][1]); [1, 4, 3].forEach(function (i) { c.lineTo(p[i][0], p[i][1]); }); c.closePath(); c.fill(); c.stroke();
      c.lineWidth = .22 * R; c.beginPath(); c.moveTo((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2); c.lineTo(p[2][0], p[2][1]); c.stroke();
      c.beginPath(); c.arc(p[2][0], p[2][1], .3 * R, 0, 7); c.fill();
      if (now[1] < 60) { c.globalCompositeOperation = 'destination-out'; fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); c.fillStyle = fade; c.fillRect(0, g.cy + R * .55, cv.w, cv.h); c.globalCompositeOperation = 'source-over'; }
      c.fillStyle = V.mix(col.bg, col.ink, .17); limb(c, p[0], .15 * R, elbow, .1 * R); c.fill();
      c.restore();
    }
    function globe(c, col) {
      var R = g.R, ring = { n: 73, v: new Float32Array(219) }, q, small = o.still;
      for (var i = 0; i < 73; i++) { ring.v[3 * i] = Math.sin(i * Math.PI / 36); ring.v[3 * i + 1] = Math.cos(i * Math.PI / 36); }
      q = project(ring);
      c.lineWidth = 1; c.strokeStyle = col.axis;
      c.beginPath(); c.arc(g.cx, g.cy, R, 0, 7); c.globalAlpha = .75; c.stroke();
      if (g.z[1] < .98) { c.beginPath(); for (i = 0; i < 73; i++) c.lineTo(q[3 * i], q[3 * i + 1]); c.fillStyle = col.ink; c.globalAlpha = .03; c.fill(); }
      c.globalAlpha = .9; strokeRuns(c, q, function (i) { return q[3 * i + 2] <= 0; });
      c.globalAlpha = .55; c.setLineDash([2, 4]); strokeRuns(c, q, function (i) { return q[3 * i + 2] > 0; }); c.setLineDash([]); c.globalAlpha = 1;
      c.font = col.mono; c.textAlign = 'center'; c.textBaseline = 'middle';
      [['ahead', [0, 1, 0]], ['right', [1, 0, 0]], ['up', [0, 0, 1]]].forEach(function (a) {
        var e = g.to(a[1].map(function (k) { return 1.1 * k; })), dx = e[0] - g.cx, dy = e[1] - g.cy, len = Math.hypot(dx, dy) || 1;
        if (len < .42 * R) return;                                                             // trục chĩa thẳng vào mắt: không nói được gì
        c.strokeStyle = col.ink3; c.lineWidth = 1; c.globalAlpha = .55; c.beginPath(); c.moveTo(g.cx, g.cy); c.lineTo(e[0], e[1]);
        c.moveTo(e[0] - (dx * 5 + dy * 3.5) / len, e[1] - (dy * 5 - dx * 3.5) / len); c.lineTo(e[0], e[1]); c.lineTo(e[0] - (dx * 5 - dy * 3.5) / len, e[1] - (dy * 5 + dx * 3.5) / len); c.stroke(); c.globalAlpha = 1;
        if (!small) g.ends.push([a[0], e[0], e[1], dx / len, dy / len]);
      });
    }
    /** Chữ rộng 2 × half đặt ở (x, y) có bị bàn tay nào che không. hands: chỗ của các bàn tay trên màn. */
    function clear(hands, x, y, half) { return hands.every(function (p) { return Math.hypot(Math.max(0, Math.abs(p[0] - x) - half), p[1] - y) > .072 * g.R + 9; }); }
    /** Bàn tay của mọi đường chính ở giây t. */
    function hands(main, t) { return t == null ? [] : main.map(function (m) { return g.to(A.at(m.l.path, t).hand); }); }
    /** Tên ba trục, ở lớp trên; tránh nhãn giờ (put) và bàn tay ở giây 0, nên đứng yên lúc phát. */
    function names(c, put, main, col) {
      var peaks = hands(main, 0);
      c.font = col.mono; c.textAlign = 'center'; c.textBaseline = 'middle';
      g.ends.forEach(function (a) {
        var x = a[1] + a[3] * (8 + 14 * Math.abs(a[3])), y = a[2] + a[4] * 10, half = a[0].length * 3.3;
        var at = [[0, 0], [0, 16], [0, -16], [22, 12], [-22, 12], [0, 32], [34, 0], [0, 44]].map(function (d) { return [U.Kit.clamp(x + d[0], half + 3, cv.w - half - 3), y + d[1]]; }).filter(function (q) {
          return clear(peaks, q[0], q[1], half) && put.every(function (p) { return Math.abs(p[0] - q[0]) > 24 + half || Math.abs(p[1] - q[1]) > 14; });
        })[0];
        if (at) words(c, a[0], at[0], at[1], col.ink3, col.bg);
      });
    }
    function words(c, text, x, y, color, bg) { c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = bg; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); }
    function ground(col) {
      var c = base.getContext('2d'), k = cv.canvas.width / cv.w;
      base.width = cv.canvas.width; base.height = cv.canvas.height;
      c.setTransform(k, 0, 0, k, 0, 0);
      g.ends = []; figure(c, col); globe(c, col);
      c.lineJoin = 'round';
      d.lines.filter(faint).forEach(function (l) {
        var q = project(fine(l.path));
        c.strokeStyle = tint(l, col); c.lineWidth = l.width || 1;
        c.globalAlpha = l.alpha * .4; strokeRuns(c, q, function (i) { return q[3 * i + 2] > 0; });
        c.globalAlpha = l.alpha; strokeRuns(c, q, function (i) { return q[3 * i + 2] <= 0; });
      });
      c.globalAlpha = 1;
    }
    function tint(l, col) { return l.color === 'ink' ? col.ink : l.color === 'ink-3' ? col.ink3 : col.v[l.color]; }

    /* ---------- lớp trên: đường chính và cẳng tay ở giây đang xem ---------- */
    function route(c, l, q, far, col) {
      var f = fine(l.path), k = tint(l, col), w = (l.width || 3) * (o.still ? Math.min(.7, g.R / 110) : 1), split = d.at != null && l.stick && !l.parts;
      function strong(i) { var t = (f.t(i) + f.t(i + 1)) / 2; return l.parts ? l.parts.some(function (p) { return t >= p.from && t <= p.to; }) : !split || t <= d.at; }
      function here(i) { return q[3 * i + 2] > 0 === far; }
      c.lineCap = l.dash ? 'butt' : 'round'; c.lineJoin = 'round';
      if (!far) { c.strokeStyle = col.bg; c.lineWidth = w + 3; c.lineCap = 'butt'; strokeRuns(c, q, here); c.lineCap = l.dash ? 'butt' : 'round'; }
      c.setLineDash(l.dash ? [2.2 * w + 2, 1.4 * w + 2] : []);
      [false, true].forEach(function (on) {
        c.strokeStyle = V.mix(k, col.bg, (on ? 0 : .5) + (far ? on ? .34 : .22 : 0)); c.lineWidth = w * (on ? 1 : .62) * (far ? .75 : 1);
        strokeRuns(c, q, function (i) { return here(i) && strong(i) === on; });
      });
      c.setLineDash([]);
    }
    /** Vệt quét của cẳng tay trong 0.12 giây vừa qua. */
    function fan(c, l, q, col) {
      var f = fine(l.path), on = false;
      c.beginPath(); c.moveTo(g.cx, g.cy);
      for (var i = 0; i < f.n; i++) if (f.t(i) > d.at - FAN && f.t(i) <= d.at) { c.lineTo(q[3 * i], q[3 * i + 1]); on = true; }
      var e = g.to(A.at(l.path, d.at).hand); c.lineTo(e[0], e[1]); c.closePath();
      if (on) { c.fillStyle = tint(l, col); c.globalAlpha = .13; c.fill(); c.globalAlpha = 1; }
    }
    function stick(c, l, col, thin) {
      var at = A.at(l.path, d.at), e = g.to(at.hand), R = g.R, k = V.mix(tint(l, col), col.bg, .3 * Math.max(0, e[2])), b;
      c.lineJoin = 'round'; c.strokeStyle = col.bg; c.lineWidth = 3;
      limb(c, [g.cx, g.cy], (thin ? .055 : .085) * R, e, (thin ? .028 : .045) * R); c.stroke(); c.fillStyle = k; c.fill();
      if (d.back) {
        b = g.to(at.hand.map(function (v, i) { return v + .3 * at.back[i]; }));
        c.lineCap = 'round'; c.lineWidth = o.still ? 5 : 7; c.beginPath(); c.moveTo(e[0], e[1]); c.lineTo(b[0], b[1]); c.stroke(); c.strokeStyle = k; c.lineWidth = o.still ? 2 : 3; c.stroke();
      }
      c.beginPath(); c.arc(e[0], e[1], Math.max(3.5, (thin ? .056 : .072) * R), 0, 7); c.strokeStyle = col.bg; c.lineWidth = 3; c.stroke(); c.fillStyle = k; c.fill();
      c.beginPath(); c.arc(g.cx, g.cy, Math.max(1.5, .03 * R), 0, 7); c.fillStyle = col.bg; c.fill();
    }
    /** Đầu mũi tên ở cuối đường: tay đi về phía nào. */
    function arrow(c, l, q, col) {
      var n = q.length - 3, dx = q[n] - q[n - 9], dy = q[n + 1] - q[n - 8], len = Math.hypot(dx, dy), s = o.still ? 5 : 8;
      if (len < 2) return;
      dx *= s / len; dy *= s / len;
      c.beginPath(); c.moveTo(q[n] + dx, q[n + 1] + dy); c.lineTo(q[n] - dx * .4 - dy * .8, q[n + 1] - dy * .4 + dx * .8); c.lineTo(q[n] - dx * .4 + dy * .8, q[n + 1] - dy * .4 - dx * .8); c.closePath();
      c.fillStyle = V.mix(tint(l, col), col.bg, q[n + 2] > 0 ? .6 : .3); c.fill();
    }
    /** Mốc giờ trên đường chính đầu tiên. */
    function marks(c, main, col) {
      var l = main[0].l, q = main[0].q, f = fine(l.path), put = [], now = hands(main, d.at);
      c.font = col.mono; c.textAlign = 'center'; c.textBaseline = 'middle';
      [0, -.4, -.2, .2].forEach(function (t) {
        var i = Math.round((t - l.path.from) / l.path.step * FINE), x = q[3 * i], y = q[3 * i + 1], far = q[3 * i + 2] > 0, dx, dy, r, a;
        if (i < 0 || i >= f.n) return;
        c.beginPath(); c.arc(x, y, t ? 2.6 : 4, 0, 7); c.fillStyle = col.bg; c.fill(); c.lineWidth = 1.8; c.strokeStyle = V.mix(tint(l, col), col.bg, far ? .45 : 0); c.stroke();
        dx = x - g.cx; dy = y - g.cy; r = Math.hypot(dx, dy) || 1; a = r < .25 * g.R ? [0, -1] : [dx / r, dy / r];
        x += a[0] * 27; y += a[1] * 17;
        if (put.some(function (p) { return Math.abs(p[0] - x) < 46 && Math.abs(p[1] - y) < 15; }) || !clear(now, x, y, 18)) return;
        put.push([x, y]); words(c, t ? (t < 0 ? '−' : '+') + Math.abs(t) + ' s' : 'peak', x, y, far ? col.ink3 : col.v.ink2, col.bg);
      });
      return put;
    }
    function paint() {
      if (cv.w < 2 || cv.h < 20) return;
      var c = cv.ctx, col = U.colors(cv.canvas), main, sticks;
      geometry();
      if (stale) { ground(col); stale = false; }
      c.save(); c.clearRect(0, 0, cv.w, cv.h); c.drawImage(base, 0, 0, cv.w, cv.h);
      main = d.lines.filter(function (l) { return !faint(l); }).map(function (l) { return { l: l, q: project(fine(l.path)) }; });
      sticks = d.at == null ? [] : main.filter(function (m) { return m.l.stick; }).map(function (m) { m.far = g.to(A.at(m.l.path, d.at).hand)[2]; return m; }).sort(function (a, b) { return b.far - a.far; });
      sticks.forEach(function (m) { fan(c, m.l, m.q, col); });
      main.forEach(function (m) { route(c, m.l, m.q, true, col); });
      sticks.forEach(function (m) { if (m.far > 0) stick(c, m.l, col, sticks.length > 1); });
      main.forEach(function (m) { route(c, m.l, m.q, false, col); });
      main.forEach(function (m) { arrow(c, m.l, m.q, col); });
      if (!o.still) names(c, main.length ? marks(c, main, col) : [], main, col);
      sticks.forEach(function (m) { if (m.far <= 0) stick(c, m.l, col, sticks.length > 1); });
      c.restore();
    }

    /* ---------- xoay, chọn cú ---------- */
    function point(e) { var r = cv.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
    function near(p) {
      var best = null, gap = 100;
      if (g) d.lines.forEach(function (l) {
        if (!l.s) return;
        var q = project(fine(l.path));
        for (var i = 0; i < q.length; i += 3) { var r = (q[i] - p[0]) * (q[i] - p[0]) + (q[i + 1] - p[1]) * (q[i + 1] - p[1]) + (q[i + 2] > 0 ? 30 : 0); if (r < gap) { gap = r; best = l.s; } }
      });
      return best;
    }
    if (!o.still) {
      cv.canvas.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { at: point(e), from: point(e), moved: false }; if (e.pointerType === 'mouse') cv.canvas.setPointerCapture(e.pointerId); });
      cv.canvas.addEventListener('pointermove', function (e) {
        var p = point(e), s, dx, dy;
        if (drag) {
          dx = Math.abs(p[0] - drag.from[0]); dy = Math.abs(p[1] - drag.from[1]);
          if (e.pointerType === 'mouse' ? dx + dy > 5 : dx > 6 && dx > dy) drag.moved = true;                 // ngón tay kéo dọc là đang cuộn trang
          if (drag.moved && free()) { host.classList.add('is-drag'); spin(-(p[0] - drag.at[0]) * .5, (p[1] - drag.at[1]) * .4); }
          drag.at = p; return;
        }
        if (!U.Kit.follow(e, cv.canvas)) return;
        s = near(p); host.classList.toggle('is-near', !!s);
        if (s) tip.show(p[0], p[1] - 6, U.stroke(s)); else tip.hide();
      });
      cv.canvas.addEventListener('pointerup', function (e) { var was = drag; drag = null; host.classList.remove('is-drag'); if (was && !was.moved) { var s = near(point(e)); if (s) TD.app.pick(s); } });
      cv.canvas.addEventListener('pointercancel', function () { drag = null; host.classList.remove('is-drag'); });
      cv.canvas.addEventListener('pointerleave', function () { tip.hide(); });
      host.addEventListener('keydown', function (e) {
        var k = { ArrowLeft: [15, 0], ArrowRight: [-15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
        if (e.key === 'Escape') { TD.app.pick(null); return; }
        if (!k || !free()) return;
        e.preventDefault(); spin(k[0], k[1]);
      });
    }
    look(name, true); size();
    return {
      update: function (next) {
        var turned = next.hand !== d.hand, same = next.lines === d.lines && !turned;
        d = next;
        if (!same) { body = pose(d.lines, d.hand); stale = true; }
        if (turned) look(name, true);
        ask();
      },
      look: look, draw: function () { size(); ask(true); }, get view() { return now.slice(); }
    };
  };
})();
