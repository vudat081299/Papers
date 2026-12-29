/* pages/js/tennis-tracking-place.js — viz-place: hai chỗ đặt iPhone, máy thấy gì và chỗ đứng tính ra sai bao nhiêu.
   Hình: tính từ góc máy, ống kính 1×, góc nhìn ngang 68°, 1920 × 1080. Sai số: chép từ bảng mô phỏng ở tennis-tracking/docs/SPEC.md mục “Chỗ đặt máy”,
   không tính lại ở đây, để trang và app chỉ có một bộ số. verify-tennis-tracking.py so SETUPS với bảng ấy.
   Toạ độ: góc sân phía người chơi là gốc, x dọc sân tới lưới, y ngang sân, z lên. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, T = window.TENNIS, h = Kit.h, fig = document.getElementById('viz-place');
  if (!fig) return;
  var NET = T.L / 2, F = 960 / Math.tan(34 * Math.PI / 180), TALL = 1.75, YOU = [-0.9, 4.6];
  var AT = { corner: { at: [-6, 0], aim: [4, 5.5, 0.8] }, net: { at: [NET, -0.9], aim: [0, 5.6, 0.6] } };
  var SETUPS = [
    { label: 'Corner, 2 m', place: 'corner', high: 2, mid: '0.11–0.12', p95: '0.37–0.39', zone: '12%', note: 'corner' },
    { label: 'Net, 1 m', place: 'net', high: 1.07, mid: '0.36–0.65', p95: '1.1–2.1', zone: '37–55%', note: 'low' },
    { label: 'Net, 2 m', place: 'net', high: 2, mid: '0.19–0.35', p95: '0.6–1.1', zone: '21–37%', note: 'net' },
    { label: 'Net, 3 m', place: 'net', high: 3, mid: '0.13–0.24', p95: '0.4–0.8', zone: '14–27%', note: 'high' }
  ], now = SETUPS[0];
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function unit(a) { var n = Math.sqrt(dot(a, a)); return a.map(function (v) { return v / n; }); }
  function camera(o) {
    var p = AT[o.place], c = [p.at[0], p.at[1], o.high], z = unit([p.aim[0] - c[0], p.aim[1] - c[1], p.aim[2] - c[2]]), x = unit(cross(z, [0, 0, 1])), y = cross(z, x);
    /** Điểm (x, y, z) mét → [ngang, dọc] điểm ảnh, xa bao nhiêu mét. */
    return { at: c, z: z, see: function (q) { var d = [q[0] - c[0], q[1] - c[1], (q[2] || 0) - c[2]], far = dot(d, z); return [F * dot(d, x) / far + 960, F * dot(d, y) / far + 540, far]; } };
  }
  V.ui(fig, { ui: [V.ui.controls([V.ui.btns(SETUPS.map(function (o, i) { return { label: o.label, pressed: !i, attrs: { 'data-setup': i } }; }))]),
    V.ui.readouts([['tall', 'Your size'], ['mid', 'Typical error'], ['p95', 'Bad case'], ['zone', 'Wrong zone']])] });
  var stage = fig.querySelector('[data-stage]'), pic = h('div'), top = h('div'), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' });
  stage.appendChild(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, [['In the picture', pic], ['From above', top]].map(function (p) { return h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label', lang: 'en' }, p[0]), p[1]]); })));
  V.legend(stage, [{ label: 'You', kind: 'dot', color: 'c2' }, { label: 'iPhone and its view', kind: 'dot', color: 'c1' }]);
  stage.appendChild(note);
  function put(k, v) { fig.querySelector('[data-k=' + k + ']').textContent = v; }
  function line(g, pts, o) { if (pts.length > 1) V.el('polyline', Object.assign({ points: pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), fill: 'none', stroke: 'var(--ink-3)', 'stroke-width': 1.5 }, o || {}), g); }
  function picture(cam) {
    var w = Math.max(240, Math.round(pic.clientWidth)), s = w / 1920, H = Math.round(1080 * s), corner = now.place === 'corner';
    V.clear(pic);
    var svg = V.svg(pic, { w: w, h: H, label: V.ui.text(fig, 'picture').textContent });
    V.card(svg, 0.5, 0.5, w - 1, H - 1, { r: 6 });
    var g = V.clip(svg, { x: 1, y: 1, width: w - 2, height: H - 2 }, svg, 6);
    function run(a, b, z, o) { var pts = []; for (var i = 0; i <= 80; i++) { var k = i / 80, q = cam.see([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, z]); if (q[2] > 0.8) pts.push([q[0] * s, q[1] * s]); } line(g, pts, o); }
    T.LINES.forEach(function (l) { run(l[0], l[1], 0); });
    if (corner) run([NET, -0.9], [NET, T.W + 0.9], 1, { stroke: 'var(--ink-2)', 'stroke-width': 2.5 });
    var foot = cam.see([YOU[0], YOU[1], 0]), head = cam.see([YOU[0], YOU[1], TALL]), r = Math.max(3, (foot[1] - head[1]) * s * 0.11);
    V.el('rect', { x: foot[0] * s - r, y: head[1] * s, width: 2 * r, height: (foot[1] - head[1]) * s, rx: r, fill: 'var(--c2)' }, g);
    var labels = [{ key: 'you', x: foot[0] * s, y: (head[1] + foot[1]) / 2 * s, r: r + 5, text: 'You', prefer: ['e', 'w'] }];
    if (corner) { var n = cam.see([NET, T.W * 0.75, 1]); labels.push({ key: 'net', x: n[0] * s, y: n[1] * s, r: 5, text: 'Net', prefer: ['n', 'ne'] }); }
    V.labels(svg, labels, { box: { x0: 4, y0: 4, x1: w - 4, y1: H - 4 } });
  }
  function above(cam) {
    var w = Math.max(240, Math.round(top.clientWidth)), X0 = -7.5, X1 = 25, Y0 = -2.4, Y1 = 13.2, s = w / (X1 - X0), H = Math.round((Y1 - Y0) * s);
    function p(x, y) { return [(x - X0) * s, (Y1 - y) * s]; }   // y hướng lên: cùng chiều trái phải với hình máy thấy
    V.clear(top);
    var svg = V.svg(top, { w: w, h: H, label: V.ui.text(fig, 'above').textContent }), g = V.clip(svg, { x: 0, y: 0, width: w, height: H }, svg, 6), c = cam.at, a = Math.atan2(cam.z[1], cam.z[0]), half = 34 * Math.PI / 180, me = p(c[0], c[1]);
    V.el('polygon', { points: [me].concat([-1, 0, 1].map(function (k) { return p(c[0] + 60 * Math.cos(a + k * half), c[1] + 60 * Math.sin(a + k * half)); })).join(' '), fill: 'var(--c1)', 'fill-opacity': 0.14 }, g);
    T.LINES.forEach(function (l) { line(g, [p(l[0][0], l[0][1]), p(l[1][0], l[1][1])]); });
    line(g, [p(NET, -0.9), p(NET, T.W + 0.9)], { stroke: 'var(--ink-2)', 'stroke-width': 2.5 });
    var you = p(YOU[0], YOU[1]);
    V.marker(svg, 'dot', you[0], you[1], { r: 5, color: 'c2' }); V.marker(svg, 'dot', me[0], me[1], { r: 6, color: 'c1' });
    V.labels(svg, [{ key: 'you', x: you[0], y: you[1], r: 8, text: 'You', prefer: ['w', 's'] }, { key: 'cam', x: me[0], y: me[1], r: 9, text: 'iPhone', prefer: ['e', 's'] }], { box: { x0: 2, y0: 2, x1: w - 2, y1: H - 2 } });
  }
  function draw() { var cam = camera(now); picture(cam); above(cam); }
  function tell() {
    var cam = camera(now);
    put('tall', Math.round((cam.see([YOU[0], YOU[1], 0])[1] - cam.see([YOU[0], YOU[1], TALL])[1]) / 10.8) + '%');
    put('mid', now.mid + ' m'); put('p95', now.p95 + ' m'); put('zone', now.zone);
    note.replaceChildren(V.ui.text(fig, now.note));
  }
  Kit.$$('[data-setup]', fig).forEach(function (b, i) {
    b.addEventListener('click', function () {
      now = SETUPS[i];
      Kit.$$('[data-setup]', fig).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      draw(); tell();
    });
  });
  tell();
  V.hold(note, SETUPS.map(function (o) { return V.ui.text(fig, o.note).textContent; }));
  V.onResize(stage, draw);
});
