/* fields/chemistry/js/phase.js — Phase diagram: vùng rắn, lỏng, khí theo nhiệt độ và áp suất (trục áp suất log), điểm ba, điểm tới hạn, một điểm kéo được. figure.k-viz.k-chem-phase.
   JSON: { "substance": "water" | "carbon dioxide", "at"?: [°C, Pa], "points"?: [{ "label": "Pressure cooker", "at": [120, 200000], "text"?: "…" }] }
     chất khác: { "substance": "…", "triple": [K, Pa], "critical": [K, Pa], "sublimation" | "melting" | "vapour": [[K, Pa], …] theo nhiệt độ tăng (melting: áp suất tăng), "range": { "T": [°C, °C], "P": [Pa, Pa] } }
   Nguồn hai chất có sẵn: nước: IAPWS-95 (đường sôi), IAPWS R14-08(2011) (nóng chảy của băng Ih, thăng hoa); CO2: Span & Wagner 1996. Đường sôi tính bằng CoolProp.
   Giữa hai điểm: ln p tuyến tính theo 1/T (sôi, thăng hoa), T tuyến tính theo p (nóng chảy). */
Kit.define('chem-phase', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, ATM = 101325, K0 = 273.15;
  var DATA = {
    water: { formula: 'H2O', solid: 'Phân tử giữ chỗ cố định, chỉ rung. Khác phần lớn các chất, nước đá thưa hơn nước lỏng.', triple: [273.16, 611.657], critical: [647.096, 22.064e6], range: { T: [-100, 450], P: [10, 2e8] },
      sublimation: [[200, .1626], [210, .7017], [220, 2.654], [230, 8.947], [240, 27.27], [250, 76.01], [260, 195.8], [268, 396.6]],
      melting: [[272.5, 8.726e6], [271, 27.49e6], [269, 50.66e6], [266, 82.4e6], [263, 111.4e6], [260, 138.3e6], [257, 163.4e6], [254, 187.2e6], [251.165, 208.6e6]],
      vapour: [[280, 991.82], [290, 1920], [298.15, 3169.9], [320, 10546], [340, 27188], [360, 62194], [373.124, 101325], [400, 245770], [425, 500250], [450, 932200], [475, 1.616e6], [500, 2.6392e6], [525, 4.1019e6], [550, 6.1172e6], [575, 8.814e6], [600, 1.2345e7], [620, 1.5901e7], [635, 1.9086e7]] },
    'carbon dioxide': { formula: 'CO2', triple: [216.592, 517950], critical: [304.1282, 7.3773e6], range: { T: [-120, 80], P: [1e4, 1e8] },
      sublimation: [[150, 842.6], [160, 3148], [170, 9960], [180, 27560], [190, 68340], [194.686, 101325], [200, 155000], [210, 327100]],
      melting: [[217, 2.43e6], [219, 11.91e6], [222, 26.47e6], [226, 46.52e6], [231, 72.61e6], [237, 105.4e6], [245, 151.7e6], [255, 213.6e6]],
      vapour: [[220, 599130], [230, 892910], [240, 1.2825e6], [250, 1.785e6], [260, 2.4188e6], [270, 3.2033e6], [280, 4.1607e6], [290, 5.3177e6], [298.15, 6.4342e6]] }
  };
  var NAMES = ['Solid', 'Liquid', 'Gas', 'Supercritical fluid', 'Triple point'];
  var ABOUT = ['Hạt giữ chỗ cố định, chỉ rung.', 'Hạt sát nhau nhưng trượt qua nhau được: có thể tích riêng, không có hình riêng.', 'Hạt cách xa nhau, chiếm hết bình chứa.', 'Quá điểm tới hạn thì lỏng và khí không còn phân biệt: đặc gần như lỏng, lan toả như khí.', 'Rắn, lỏng, khí cùng tồn tại cân bằng.'];

  function pTxt(p) { return p < 1000 ? V.fmt(p, 0) + ' Pa' : p < 1e6 ? V.fmt(+(p / 1e3).toPrecision(3)) + ' kPa' : V.fmt(+(p / 1e6).toPrecision(3)) + ' MPa'; }

  return Kit.dataFigure.module('k-chem-phase', function (f) {
    var d = f.data, pre = DATA[String(d.substance || '').toLowerCase()], s = Object.assign({}, pre || {}, d);
    ['triple', 'critical', 'sublimation', 'melting', 'vapour', 'range'].forEach(function (k) { f.need(s[k], 'Có sẵn: ' + Object.keys(DATA).join(', ') + '. Chất khác thì cần "' + k + '".'); });
    var A = s.triple, B = s.critical, sub = s.sublimation.concat([A]), vap = [A].concat(s.vapour, [B]), mel = [A].concat(s.melting), T0 = s.range.T, P0 = s.range.P;
    [['sublimation', sub], ['vapour', vap]].forEach(function (c) { c[1].forEach(function (p, i) { f.need(!i || (p[0] > c[1][i - 1][0] && p[1] > c[1][i - 1][1]), '"' + c[0] + '": các điểm [K, Pa] phải tăng dần, nằm giữa điểm ba và điểm tới hạn.'); }); });
    mel.forEach(function (p, i) { f.need(!i || p[1] > mel[i - 1][1], '"melting": áp suất phải tăng dần từ điểm ba.'); });

    /** Nhiệt độ chuyển pha ở áp suất p trên một đường; ngoài đường thì null. Đường nóng chảy, thăng hoa được kéo dài theo đoạn cuối. */
    function tAt(c, p, lin) {
      var g = lin ? function (q) { return q[1]; } : function (q) { return Math.log(q[1]); }, v = g([0, p]), i = 1;
      while (i < c.length - 1 && g(c[i]) < v) i++;
      var a = c[i - 1], b = c[i], k = (v - g(a)) / (g(b) - g(a));
      return lin ? a[0] + (b[0] - a[0]) * k : 1 / (1 / a[0] + (1 / b[0] - 1 / a[0]) * k);
    }
    function cross(p) { return p < A[1] ? { sub: tAt(sub, p) } : { melt: tAt(mel, p, true), boil: p <= B[1] ? tAt(vap, p) : null }; }
    function phase(T, p) {
      if (Math.abs(T - A[0]) < .02 && Math.abs(p / A[1] - 1) < .003) return 4;
      var c = cross(p);
      if (p < A[1]) return T < c.sub ? 0 : 2;
      if (T < c.melt) return 0;
      return p > B[1] ? (T > B[0] ? 3 : 1) : T < c.boil ? 1 : 2;
    }

    var at = d.at ? [d.at[0] + K0, d.at[1]] : [298.15, ATM], pts = d.points || [], exact = null, note = null;
    f.need(at[0] >= T0[0] + K0 && at[0] <= T0[1] + K0 && at[1] >= P0[0] && at[1] <= P0[1], '"at": [°C, Pa] phải nằm trong "range".');
    function about(i) { return i ? ABOUT[i] : pre && pre.solid || ABOUT[0]; }
    var info = f.info(NAMES.map(function (n, i) { return { title: n, text: about(i) }; }).concat(pts.map(function (q) { return { title: q.label, tag: phase(q.at[0] + K0, q.at[1]) === 4 ? null : NAMES[phase(q.at[0] + K0, q.at[1])], text: q.text || about(phase(q.at[0] + K0, q.at[1])) }; })), '');
    var ctl = V.ui.controls([
      V.ui.range({ label: 'Temperature', min: T0[0], max: T0[1], step: 1, value: at[0] - K0 }),
      V.ui.range({ label: 'Pressure', min: Math.log10(P0[0]).toFixed(2), max: Math.log10(P0[1]).toFixed(2), step: .01, value: Math.log10(at[1]), attrs: { 'aria-label': 'Pressure, log scale' } })]), inp = Kit.$$('input', ctl);
    var chips = pts.map(function (q, i) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', onclick: function () { jump(q.at[0] + K0, q.at[1], i); } }, q.label); });
    var out = V.ui.readouts([['m', 'Melts at'], ['b', 'Boils at'], ['s', 'Sublimes at']]), dd = {};
    Kit.$$('dd', out).forEach(function (n) { dd[n.dataset.k] = n; });
    V.ui(f.fig, { ui: [ctl, chips.length ? h('div', { class: 'k-btns k-chem-phase__chips' }, chips) : null, info, out].filter(Boolean) });

    var W = 0, H = 0, svg, x, y, fr, live, names, nameY, sT, sP;
    function deg(T) { return T == null ? '—' : V.fmt(T - K0, 1) + ' °C'; }
    function read(p) { var c = cross(p); dd.m.textContent = deg(c.melt); dd.b.textContent = deg(c.boil); dd.s.textContent = deg(c.sub); }
    function jump(T, p, i) {
      exact = [Kit.clamp(T, T0[0] + K0, T0[1] + K0), Kit.clamp(p, P0[0], P0[1])]; at = exact.slice(); note = i == null ? null : i;
      sT.set(at[0] - K0); sP.set(Math.log10(at[1])); exact = null; move();
    }
    function paint() {
      f.stage.replaceChildren();
      svg = V.svg(f.stage, { w: W, h: H, label: 'Phase diagram of ' + s.substance });
      fr = V.frame(svg, { m: { t: 14, r: 14, b: 38, l: 62 } });
      x = V.linear([T0[0], T0[1]], [fr.x0, fr.x1]); y = V.log(P0, [fr.y0, fr.y1]);
      var X = function (T) { return x(T - K0); }, bg = V.clip(svg, fr);
      /* Đường cong dày điểm: nội suy đúng như phép tính, theo từng nấc áp suất */
      function trace(c, p1, p2, lin) { var o = []; for (var i = 0; i <= 60; i++) { var p = Math.pow(10, Math.log10(p1) + (Math.log10(p2) - Math.log10(p1)) * i / 60); o.push([X(tAt(c, p, lin)), y(p)]); } return o; }
      var top = P0[1], pl = Math.min(P0[0], A[1]), cs = trace(sub, pl, A[1]), cm = trace(mel, A[1], top, true), cv = trace(vap, A[1], B[1]), D = function (a) { return a.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join('L'); }, xc = X(B[0]), yc = y(B[1]);
      V.el('path', { class: 'k-chem-phase__zone is-solid', d: 'M' + fr.x0 + ' ' + fr.y0 + 'L' + D(cs) + 'L' + D(cm) + 'L' + fr.x0 + ' ' + fr.y1 + 'Z' }, bg);
      V.el('path', { class: 'k-chem-phase__zone is-liquid', d: 'M' + D(cm) + 'L' + xc + ' ' + fr.y1 + 'L' + xc + ' ' + yc + 'L' + D(cv.slice().reverse()) + 'Z' }, bg);
      V.el('path', { class: 'k-chem-phase__zone is-super', d: 'M' + xc + ' ' + yc + 'V' + fr.y1 + 'H' + fr.x1 + 'V' + yc + 'Z' }, bg);
      var ticks = [], step = Math.log10(P0[1] / P0[0]) > 5 ? 2 : 1;
      for (var e = Math.ceil(Math.log10(P0[0]) - 1e-9); e <= Math.log10(P0[1]) + 1e-9; e += step) ticks.push(Math.pow(10, e));
      V.axes(svg, { x: x, y: y, frame: fr, yTicks: ticks, fmtY: pTxt, xLabel: 'Temperature (°C)', yLabel: null });
      var g = V.clip(svg, fr);
      V.el('path', { class: 'k-chem-phase__soft', d: 'M' + xc + ' ' + fr.y1 + 'V' + yc + 'H' + fr.x1 }, g);
      [cs, cm, cv].forEach(function (c) { V.el('path', { class: 'k-chem-phase__line', d: 'M' + D(c) }, g); });

      /* Tên vùng: giữa vùng nhìn thấy */
      var sum = [0, 1, 2, 3].map(function () { return [0, 0, 0]; });
      for (var i = 0; i < 48; i++) for (var j = 0; j < 32; j++) { var qx = fr.x0 + fr.w * (i + .5) / 48, qy = fr.y1 + fr.h * (j + .5) / 32, c = sum[Math.min(3, phase(x.invert(qx) + K0, y.invert(qy)))]; c[0] += qx; c[1] += qy; c[2]++; }
      live = V.el('g', null, svg);
      names = sum.map(function (c, i) {
        var t = V.text(svg, c[2] ? c[0] / c[2] : 0, c[2] ? c[1] / c[2] + 5 : 0, '', { 'text-anchor': 'middle', class: 'k-chem-phase__name' }), w = i === 3 ? ['Super-', 'critical'] : [NAMES[i]];
        if (i < 3 && c[2] / 32 * fr.w / 48 < 60) t.setAttribute('transform', 'rotate(-90 ' + t.getAttribute('x') + ' ' + (t.getAttribute('y') - 5) + ')');      // vùng hẹp: viết dọc
        if (c[2] > 8 && (i < 3 || (fr.x1 - xc > 60 && yc - fr.y1 > 36))) w.forEach(function (s, k) { V.el('tspan', { text: s, x: t.getAttribute('x'), dy: k ? 16 : w.length > 1 ? -8 : null }, t); });
        return t;
      });
      nameY = names.map(function (t) { return +t.getAttribute('y'); });
      V.marker(svg, 'diamond', X(A[0]), y(A[1]), { r: 5.5, color: 'c3' }); V.marker(svg, 'dot', xc, yc, { r: 5, color: 'c3' });
      V.labels(svg, [{ key: 't', x: X(A[0]), y: y(A[1]), r: 8, text: W < 440 ? 'Triple' : 'Triple point', prefer: ['e', 'se'], color: 'c3' }, { key: 'c', x: xc, y: yc, r: 8, text: W < 440 ? 'Critical' : 'Critical point', prefer: ['s', 'se', 'sw', 'e'], color: 'c3' }], { box: fr });
      svg.style.touchAction = 'pan-y'; svg.classList.add('k-chem-phase__svg');
      function pick(ev) { if (ev.type === 'pointermove' && !ev.buttons) return; var q = V.point(svg, ev); if (q.x < fr.x0 || q.x > fr.x1 || q.y < fr.y1 || q.y > fr.y0) return; jump(x.invert(q.x) + K0, y.invert(q.y)); }
      svg.addEventListener('pointerdown', pick); svg.addEventListener('pointermove', pick);
      move();
    }
    function move() {
      var c = cross(at[1]), k = phase(at[0], at[1]);
      read(at[1]);
      info.show(note != null ? NAMES.length + note : k);
      chips.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === note)); });
      if (!live) return;
      var px = x(at[0] - K0), py = y(at[1]);
      V.clear(live);
      V.el('line', { class: 'k-chem-phase__iso', x1: fr.x0, x2: fr.x1, y1: py, y2: py }, live);
      [c.sub, c.melt, c.boil].forEach(function (T) { var q = T == null ? -1 : x(T - K0); if (q >= fr.x0 && q <= fr.x1) V.marker(live, 'ring', q, py, { r: 4, color: 'c2' }); });
      V.marker(live, 'dot', px, py, { r: 6, color: 'c2', halo: true });
      names.forEach(function (n, i) {
        n.classList.toggle('is-on', i === k);
        if (i < 3 && !n.hasAttribute('transform')) { var m = nameY[i] - 5; n.setAttribute('y', Math.abs(m - py) < 14 ? (m < py ? py - 10 : py + 20) : nameY[i]); }   // tránh vạch áp suất
      });
    }
    f.draw(function (w) { W = w; H = Math.round(Kit.clamp(w * .58, 300, 400)); paint(); });
    V.hold(out, function (snap) { V.range(25).forEach(function (i) { read(Math.pow(10, Math.log10(P0[0]) + Math.log10(P0[1] / P0[0]) * i / 24)); snap(); }); read(at[1]); });
    exact = at.slice();
    sT = V.bind(inp[0], function (v) { if (exact) return; at[0] = v + K0; note = null; move(); }, { fmt: function (v) { var T = exact ? exact[0] : v + K0; return V.fmt(T - K0, Math.abs(T - K0 - Math.round(T - K0)) < 5e-3 ? 0 : 2) + ' °C' + (W < 440 ? '' : ' · ' + V.fmt(T, 0) + ' K'); } });
    sP = V.bind(inp[1], function (v) { if (exact) return; at[1] = Math.pow(10, v); note = null; move(); }, { fmt: function (v) { var p = exact ? exact[1] : Math.pow(10, v), a = p / ATM; return pTxt(p) + (W < 440 ? '' : ' · ' + V.fmt(+a.toPrecision(3)) + ' atm'); } });
    exact = null;
  });
});
