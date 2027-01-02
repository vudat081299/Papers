/* pages/js/tennis-tracking-phone-film.js — cảnh vẽ thay cho video của viz-phone-app: P.still (một hình), P.view (hình camera để vẽ vạch), P.clip (hình chạy, nút điều khiển, đường tốc độ).
   Sân nhìn qua đúng góc máy của bản thử, người chạy đúng đoạn đã đo; hình dạng đường tốc độ từ TENNIS_MEASURED.strokes. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, T = window.TENNIS, M = window.TENNIS_MEASURED, D = T.device, P = T.phone, R = M.court.rows, CAM = T.CAMERA, L = T.L, W = T.W, END = 0.72;
  if (!P) return;
  var CURVE = { forehand: 'Forehand', backhand: 'Backhand', fvolley: 'Forehand volley', bvolley: 'Backhand volley', overhead: 'Serve', unknown: 'Backhand volley' };
  /* Ngón tay đang giữ trên hình. Hết cú thì hình được dựng lại, nên phải nhớ ở ngoài P.clip. */
  var held = false, was = false, rest = 0, lift = function () {};
  ['pointerup', 'pointercancel'].forEach(function (name) { document.addEventListener(name, function () { lift(); }); });
  function speeds(s) { return M.strokes.cls[CURVE[s.kind]].med; }
  /** Tốc độ xoay của một cú ở giây t: hình dạng của loại ấy, phóng tới đỉnh của cú, nhanh chậm mỗi cú một khác. */
  P.wrist = function (s, t) {
    var at = M.strokes.t, v = speeds(s), top = Math.max.apply(null, v), hit = at[v.indexOf(top)], u = hit + (t - hit) * (({ B: 0.72, odd: 0.55 }[s.way] || 1) + 0.13 * Math.sin(s.id * 2.4 + s.dps)), i = (u - at[0]) / (at[1] - at[0]), j = Kit.clamp(Math.floor(i), 0, v.length - 2);
    return (v[j] + (v[j + 1] - v[j]) * Kit.clamp(i - j, 0, 1)) / top * s.dps;
  };
  /** Đỉnh của cú cách giờ của cú bao nhiêu giây. */
  P.peakAt = function (s) { var v = speeds(s); return M.strokes.t[v.indexOf(Math.max.apply(null, v))]; };
  function jolt(s) { return P.peakAt(s) + s.snap; }
  /** Cú này được xem cạnh những cú nào: cùng loại, cùng kiểu. → null khi chưa rõ loại; {odd} khi không giống kiểu nào;
      {peers: các cú trong buổi, lines: tối đa năm cú trước đó, letter: chỉ khi đủ cú để tách kiểu, count: mọi buổi}. */
  P.company = function (s) {
    if (s.kind === 'unknown') return null;
    if (s.way === 'odd') return { odd: true, peers: [], lines: [] };
    var split = P.st.many && s.kind === 'forehand', peers = P.S.filter(function (x) { return x.kind === s.kind && x.way !== 'odd' && (!split || x.way === s.way); });
    var old = P.st.many ? V.range(5).map(function (i) { return { id: 140 + i, kind: s.kind, way: s.way, snap: (i - 2) * 0.01, dps: Math.round((s.way === 'B' ? 860 : 1180) * (0.92 + 0.07 * i)) }; }) : [];
    return { peers: peers, lines: old.concat(peers.filter(function (x) { return x.t < s.t; })).slice(-5), letter: split ? s.way : null, count: peers.length + (P.st.many ? split ? s.way === 'B' ? 49 : 296 : 272 : 0) };
  };

  /* ---------- Sân ---------- */
  function px(x, y) { return T.apply(CAM, [x, y]); }
  function depth(x, y) { return CAM[2][0] * x + CAM[2][1] * y + CAM[2][2]; }
  function up(x, y, z) { var p = px(x, y); return [p[0], p[1] - 1800 * z / depth(x, y)]; }
  function points(a) { return a.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  function poly(svg, a, color, opacity) { V.el('polygon', { points: points(a), fill: 'var(--tt-' + color + ')', 'fill-opacity': opacity }, svg); }
  function court(svg) {
    var a = px(-6.4, 0), b = px(-6.4, W), slope = (b[1] - a[1]) / (b[0] - a[0]), N = L / 2;      // chân rào sau nửa sân xa
    function fence(x) { return a[1] + (x - a[0]) * slope; }
    V.el('rect', { x: -900, y: -400, width: 3720, height: 1900, fill: 'var(--tt-film-ground)' }, svg);
    poly(svg, [[-900, fence(-900)], [2820, fence(2820)], [2820, -400], [-900, -400]], 'film-fence');
    V.range(15).forEach(function (i) { V.el('ellipse', { cx: i * 142 - 30, cy: 10 + i * 37 % 40, rx: 120, ry: 74 + i * 29 % 34, fill: 'var(--tt-film-' + (i % 3 ? 'tree' : 'leaf') + ')' }, svg); });
    poly(svg, [px(0, 0), px(0, W), px(L, W), px(L, 0)], 'film-court');
    T.LINES.forEach(function (l) {
      var far = px(l[0][0], l[0][1]), near = px(l[1][0], l[1][1]), wa = 45 / depth(l[0][0], l[0][1]) + 1, wb = 45 / depth(l[1][0], l[1][1]) + 1, d = Math.hypot(near[0] - far[0], near[1] - far[1]), nx = -(near[1] - far[1]) / d, ny = (near[0] - far[0]) / d;
      poly(svg, [[far[0] + nx * wa, far[1] + ny * wa], [near[0] + nx * wb, near[1] + ny * wb], [near[0] - nx * wb, near[1] - ny * wb], [far[0] - nx * wa, far[1] - ny * wa]], 'white', 0.92);
    });
    poly(svg, [px(N, -0.9), px(N, W + 0.9), up(N, W + 0.9, 1), up(N, -0.9, 1)], 'black', 0.42);
    poly(svg, [up(N, -0.9, 0.94), up(N, W + 0.9, 0.94), up(N, W + 0.9, 1.05), up(N, -0.9, 1.05)], 'white');
  }

  /* ---------- Người chơi ---------- */
  /* Vung tới đâu (0…1): diện tích dưới đường tốc độ xoay tới lúc t. */
  function swing(s, t) { var v = speeds(s), i, a = 0, all = 0; for (i = 12; i < 36; i++) { all += v[i]; if (M.strokes.t[i] <= t) a += v[i]; } return V.ease.inOut(a / all); }
  function player(g, s, t) {
    var k = s.row + t / 0.2, a = R[Math.floor(k)], b = R[Math.ceil(k)], f = k - Math.floor(k), p = a.length > 2 && b.length > 2 ? [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] : [s.x, s.y], foot = px(p[0], p[1]);
    V.clear(g);
    figure(g, foot[0], foot[1], 1800 * 1.78 / depth(p[0], p[1]), swing(s, t), Math.sin(k * 1.8) * 0.09, s.kind);
  }
  function figure(g, x, y, H, w, stride, kind) {
    var side = kind === 'backhand' || kind === 'bvolley' ? -1 : 1, high = kind === 'overhead', lift = high ? 1 : 0.55, angle = high ? 2.7 - w * 3.1 : side > 0 ? 0.35 + w * 2.5 : 2.8 - w * 2.5, dx = Math.cos(angle), dy = Math.sin(angle) * lift;
    function at(a, b) { return [x + H * a, y - H * b]; }
    var hip = at(0, 0.5), neck = at(-0.03, 0.82), arm = [neck[0] + side * H * 0.05, neck[1] + H * 0.05], hand = [arm[0] + dx * H * 0.3, arm[1] + H * 0.14 - dy * H * 0.3], tip = [hand[0] + dx * H * 0.2, hand[1] - dy * H * 0.2 - H * 0.05], head = [tip[0] + dx * H * 0.08, tip[1] - dy * H * 0.08 - H * 0.01];
    function limb(a, width, color) { V.el('polyline', { points: points(a), fill: 'none', stroke: 'var(--tt-' + color + ')', 'stroke-width': H * width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, g); }
    function dot(p, r, color) { V.el('circle', { cx: p[0], cy: p[1], r: H * r, fill: 'var(--tt-' + color + ')' }, g); }
    V.el('ellipse', { cx: x + H * 0.12, cy: y + H * 0.005, rx: H * 0.34, ry: H * 0.045, fill: 'var(--tt-black)', 'fill-opacity': 0.3 }, g);
    [-1, 1].forEach(function (d) {
      limb([hip, at(d * (0.1 + stride), 0.27), at(d * (0.145 + stride * 1.5), 0.05)], 0.105, 'white');
      limb([at(d * (0.145 + stride * 1.5), 0.015), at(d * (0.145 + stride * 1.5) + 0.05, 0.01)], 0.045, 'film-shoe');
    });
    limb([neck, [neck[0] - side * H * 0.14, neck[1] + H * 0.17], [neck[0] - side * H * 0.06, neck[1] + H * 0.27]], 0.05, 'film-skin');
    limb([[neck[0], neck[1] + H * 0.06], at(0, 0.53)], 0.17, 'film-shirt');
    limb([arm, [(arm[0] + hand[0]) / 2, (arm[1] + hand[1]) / 2 + H * 0.05], hand], 0.05, 'film-skin');
    limb([hand, tip], 0.02, 'case');
    V.el('ellipse', { cx: head[0], cy: head[1], rx: H * 0.1, ry: H * 0.072, fill: 'var(--tt-white)', 'fill-opacity': 0.22, stroke: 'var(--tt-case)', 'stroke-width': H * 0.018, transform: 'rotate(' + (-Math.atan2(dy, dx) * 57.3).toFixed(1) + ' ' + head[0].toFixed(1) + ' ' + head[1].toFixed(1) + ')' }, g);
    dot([neck[0] - H * 0.055, neck[1] - H * 0.15], 0.042, 'film-hair'); dot([neck[0] - H * 0.008, neck[1] - H * 0.105], 0.068, 'film-hair'); dot([neck[0] + H * 0.014, neck[1] - H * 0.08], 0.056, 'film-skin');
  }

  /* ---------- Khung hình ---------- */
  /* Vùng quanh người, tỷ lệ ngang trên dọc là ratio, cao bằng size lần người. */
  function near(s, ratio, size) {
    var c = px(s.x, s.y), H = 1800 * 1.78 / depth(s.x, s.y), tall = H * size, wide = tall * ratio;
    return [c[0] - wide * 0.5 + H * 0.12, c[1] - tall * 0.66, wide, tall].map(Math.round).join(' ');
  }
  function scene(box, s, view, label) {
    var svg = V.svg(box, { w: 1920, h: 1080, label: label || 'Player' });
    svg.setAttribute('viewBox', view); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    if (!label) { svg.removeAttribute('role'); svg.removeAttribute('aria-label'); svg.setAttribute('aria-hidden', 'true'); }
    court(svg);
    return svg;
  }
  /** Các chấm kéo vạch, trên sân: hai đầu vạch cuối, hai đầu vạch giao bóng phía người chơi, rồi hai góc xa. */
  P.CORNERS = [[L, 0], [L, W], [L - 5.485, 1.372], [L - 5.485, W - 1.372], [0, 0], [0, W]];
  /** Hình camera để vẽ vạch sân lên. o.view: viewBox, o.fit: 'meet' để thấy cả viền đen. lines(chấm): vẽ lại vạch qua các chấm, theo thứ tự P.CORNERS;
      bốn chấm thì chỉ vẽ nửa sân người chơi. far(chấm): hai góc xa mà bốn chấm ấy chỉ tới. */
  P.view = function (label, o) {
    var box = h('div', { class: 'tt-view' }), svg = scene(box, P.S[0], (o && o.view) || '0 0 1920 1080', label), path;
    if (o && o.fit) { svg.setAttribute('preserveAspectRatio', 'xMidYMid ' + o.fit); box.classList.add('tt-view--board'); }
    player(V.el('g', null, svg), P.S[0], 0);
    if (o && o.view) {      // ngoài hình chỉ có nền đen
      var frame = V.el('path', { d: 'M-9000 -9000H11000V11000H-9000ZM0 0V1080H1920V0Z', fill: 'var(--tt-black)' }, svg);
      frame.setAttribute('fill-rule', 'evenodd');
    }
    function lines(corners) {
      var H = T.homography(P.CORNERS.slice(0, corners.length), corners), net = L / 2, half = corners.length > 4 ? T.LINES : T.LINES.filter(function (l) { return Math.max(l[0][0], l[1][0]) > net; }).map(function (l) { return l.map(function (p) { return [Math.max(p[0], net), p[1]]; }); });
      if (!H) return;
      var d = half.map(function (l) { return 'M' + points(l.map(function (p) { return T.apply(H, p); })).replace(' ', 'L'); }).join('');
      if (!path) path = V.el('path', { fill: 'none', stroke: 'var(--tt-ball)', 'stroke-width': o && o.view ? 12 : 8 }, svg);
      path.setAttribute('d', d);
    }
    return { box: box, svg: svg, lines: lines, far: function (corners) { var H = T.homography(P.CORNERS.slice(0, 4), corners); return P.CORNERS.slice(4).map(function (p) { return T.apply(H, p); }); } };
  };
  P.still = function (s) { var box = h('span', { class: 'tt-still' }), svg = scene(box, s, near(s, 1.65, 2.3)); player(V.el('g', null, svg), s, 0); return box; };

  /** Hình chạy của một cú. o.close: mở ra đã phóng gần; Giữ ngón tay trên hình thì chạy nhanh gấp đôi. o.onEnd: hết cú thì gọi (chờ thêm o.grace giây), không có thì chạy lại từ đầu.
      → {picture, controls, moment(), curve()}: moment() là dải số Watch đo lúc này; curve() dựng đường tốc độ, cũng là thanh tua. */
  P.clip = function (s, o) {
    var on = !V.reduced, slow = false, close = !!o.close, t = -END, pins = [];
    var box = h('div', { class: 'tt-film' }), svg = scene(box, s, '0 0 1920 1080', 'Player on court, seen from the phone'), g = V.el('g', null, svg);
    function put() { player(g, s, Math.min(t, END)); pins.forEach(function (f) { f(t); }); }
    function hold(v) { t = v; on = false; face(); put(); }
    function key(name, icon, fn, more) { return D.btn('tt-key', icon, fn, name, more); }
    var play = key('play', '', function () { on = !on; face(); if (on) P.loop.start(); }), zoom = key('zoom', '', function () { close = !close; frame(); });
    play.classList.add('tt-key--main');
    function face() { play.replaceChildren(D.icon(on ? 'pause' : 'play', 22, 2.6)); play.setAttribute('aria-label', on ? 'Tạm dừng' : 'Phát'); }
    function frame() {
      svg.setAttribute('viewBox', close ? near(s, 1.78, 2) : '0 0 1920 1080');
      svg.setAttribute('preserveAspectRatio', 'xMidYMid ' + (close ? 'slice' : 'meet'));
      zoom.replaceChildren(D.icon(close ? 'wider' : 'closer', 19)); zoom.setAttribute('aria-label', close ? 'Xem cả hình' : 'Phóng to');
    }
    var controls = h('div', { class: 'tt-keys' }, [
      key('slow', '¼×', function (e) { slow = !slow; e.currentTarget.setAttribute('aria-pressed', String(slow)); }, { 'aria-label': 'Xem chậm bốn lần', 'aria-pressed': 'false' }),
      h('span', null, [key('stepback', D.icon('stepback', 19), function () { hold(Math.max(-END, t - 1 / 60)); }, { 'aria-label': 'Lùi một khung hình' }), play, key('step', D.icon('step', 19), function () { hold(Math.min(END, t + 1 / 60)); }, { 'aria-label': 'Tiến một khung hình' })]), zoom]);
    var badge = h('span', { class: 'tt-fast' }, '2×');
    box.append(badge);
    function speed() { badge.hidden = !held; if (held) on = true; face(); if (on) P.loop.start(); }
    box.addEventListener('pointerdown', function () { clearTimeout(rest); rest = setTimeout(function () { was = on; held = true; speed(); }, 350); });
    box.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    lift = function () { clearTimeout(rest); if (held) { held = false; on = was; speed(); } };
    P.play = function (dt) { if (!on) return false; t += dt * (held ? 2 : slow ? 0.25 : 1); if (t > END + (o.grace || 0)) { if (o.onEnd) return o.onEnd(), false; t = -END; } put(); };
    if (o.onTime) pins.push(o.onTime);
    speed(); frame(); put();
    return { picture: box, controls: controls, moment: function () { return moment(s, t, pins); }, curve: function () { return curve(s, t, hold, pins); } };
  };

  function moment(s, now, pins) {
    var now3 = ['Tim', 'Cổ tay', 'Phút'].map(function (name) { return h('span', null, [name + ' ', h('b')]); }), box = h('div', { class: 'tt-moment tt-num' }, now3);
    function put(t) { [P.bpm(s.t + t), D.count(Math.round(P.wrist(s, t) / 10) * 10) + ' °/s', D.clock(s.t + t)].forEach(function (v, i) { now3[i].lastChild.textContent = v; }); }
    pins.push(put); put(now);
    return box;
  }
  /* Đường tốc độ của cú, trên nền các cú cùng kiểu: tất cả đặt chồng nhau ở lúc giật (nét đứt); dải xám là một nửa số cú cùng kiểu của buổi. */
  function curve(s, now, hold, pins) {
    var w = 320, H = 96, c = P.company(s) || { peers: [], lines: [] }, snap = c.odd || s.kind === 'unknown' ? null : jolt(s), top = Math.max.apply(null, P.S.concat(c.lines).map(function (x) { return x.dps; })), at = V.range(73).map(function (i) { return -END + i * 0.02; }), x = V.linear([-END, END], [0, w]), y = V.linear([0, top], [H, 22]), box = h('div', { class: 'tt-curve' });
    var svg = V.svg(box, { w: w, h: H, label: 'Wrist rotation during this stroke, peak ' + D.count(s.dps) + ' degrees per second, with ' + c.lines.length + ' earlier strokes laid on it at the jolt' }), pts = at.map(function (t) { return [t, P.wrist(s, t)]; }), peak = pts.reduce(function (a, p) { return p[1] > a[1] ? p : a; });
    function beside(q, t) { return P.wrist(q, t - snap + jolt(q)); }
    if (snap != null && c.peers.length >= P.ENOUGH) {
      var mid = at.map(function (t) { var v = c.peers.map(function (q) { return beside(q, t); }); return [t, T.quantile(v, 0.25), T.quantile(v, 0.75)]; });
      V.el('path', { d: V.path(mid.map(function (m) { return [m[0], m[2]]; }), x, y) + 'L' + mid.slice().reverse().map(function (m) { return x(m[0]).toFixed(1) + ',' + y(m[1]).toFixed(1); }).join('L') + 'Z', fill: 'var(--tt-faint)', 'fill-opacity': 0.16 }, svg);
    }
    if (snap != null) V.el('path', { d: 'M' + x(snap).toFixed(1) + ' 0V' + H, stroke: 'var(--tt-faint)', 'stroke-dasharray': '3 3' }, svg);
    c.lines.forEach(function (q) { V.el('path', { d: V.path(at.map(function (t) { return [t, beside(q, t)]; }), x, y), fill: 'none', stroke: 'var(--tt-faint)', 'stroke-opacity': 0.42, 'stroke-width': 1 }, svg); });
    V.el('path', { d: V.path(pts, x, y) + 'L' + w + ',' + H + 'L0,' + H + 'Z', fill: 'var(--tt-jade)', 'fill-opacity': 0.14 }, svg);
    V.el('path', { d: V.path(pts, x, y), fill: 'none', stroke: 'var(--tt-jade)', 'stroke-width': 2.4, 'stroke-linejoin': 'round' }, svg);
    var m = D.mark(s.kind, 12), over = Math.max(1, y(peak[1]) - 17); m.setAttribute('x', x(peak[0]) - 6); m.setAttribute('y', over); svg.appendChild(m);
    V.text(svg, x(peak[0]) + 11, over + 11, D.count(s.dps) + ' °/s', { 'font-size': 12.5, 'font-weight': 650 });
    var pin = V.el('g', null, svg), tool = h('input', { type: 'range', min: -END, max: END, step: 0.02, value: now, 'aria-label': 'Tua video', 'data-key': 'scrub' });
    V.el('line', { y1: 2, y2: H, stroke: 'var(--tt-ink)', 'stroke-width': 2 }, pin); V.el('circle', { cy: H - 6, r: 6, fill: 'var(--tt-ink)' }, pin);
    function put(t) { pin.setAttribute('transform', 'translate(' + x(t).toFixed(1) + ' 0)'); tool.value = t; }
    tool.addEventListener('input', function () { hold(+tool.value); });
    pins.push(put); put(now); box.append(tool);
    return box;
  }
});
