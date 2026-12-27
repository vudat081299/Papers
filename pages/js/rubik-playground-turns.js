/* rubik-playground-turns.js — popup "Moves in 3D": vẽ khối từ hai phía (trước và sau, đủ sáu mặt) rồi quay thật lớp của nước đang chọn.
   Hình lấy toạ độ 3D, pháp tuyến và bảng xoay của RubikLab.engine, nên khớp với ma trận. Khối ở đây luôn là khối full: số trên ô = số của mặt ban đầu.
   Phép chiếu song song: trong một nhóm (lớp đang quay, phần còn lại) vẽ viên xa trước; nhóm nào ở phía sau mặt cắt thì vẽ trước.
   Lời: khối viz "turns-view" trong data/rubik-playground.json. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var Lab = window.RubikLab, E = Lab.engine, V = Kit.viz, h = Kit.h, fig = document.getElementById('turns-view'), dialog = document.getElementById('turns');
  if (!fig) return;
  var SCALE = 100, W = 520, H = 520, YAW = 35 * Math.PI / 180, PITCH = 28 * Math.PI / 180;
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function mix() { var o = [0, 0, 0]; for (var i = 0; i < arguments.length; i += 2) for (var k = 0; k < 3; k++) o[k] += arguments[i][k] * arguments[i + 1]; return o; }
  /* Quay v quanh n, góc t theo chiều kim đồng hồ khi nhìn từ ngoài vào mặt n (cùng chiều với engine). */
  function turn(v, n, t) { return mix(v, Math.cos(t), cross(v, n), Math.sin(t), n, dot(v, n) * (1 - Math.cos(t))); }

  /* Camera: hướng từ tâm khối tới mắt, trục ngang và trục dọc của màn. Nhìn sau là nhìn từ góc đối diện. */
  function camera(sign) {
    var c = [Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)].map(function (x) { return x * sign; });
    var right = cross([0, 1, 0], c), len = Math.sqrt(dot(right, right)); right = right.map(function (x) { return x / len; });
    var up = cross(c, right);
    return { eye: c, at: function (p) { return [W / 2 + SCALE * dot(p, right), H / 2 - SCALE * dot(p, up)]; } };
  }
  var cubies = [];
  for (var x = -1; x < 2; x++) for (var y = -1; y < 2; y++) for (var z = -1; z < 2; z++) if (x || y || z) cubies.push([x, y, z]);
  var spot = {}; E.STICKERS.forEach(function (s, i) { spot[s.pos.join() + '|' + s.n.join()] = i; });
  var START = E.solved();

  /** Vẽ khối lúc lớp của `m` đã quay góc `t` (radian, dương là theo chiều kim đồng hồ của mặt). arrow: có vẽ mũi tên chiều quay không. */
  function draw(svg, cam, m, t, arrow) {
    V.clear(svg);
    var n = E.FACES[m.face].n, facing = dot(n, cam.eye) > 0;
    function quad(centre, a, b, half) { return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(function (k) { return cam.at(mix(centre, 1, a, k[0] * half, b, k[1] * half)).map(function (v) { return v.toFixed(1); }).join(); }).join(' '); }
    function group(moving) {
      var spin = moving ? function (v) { return turn(v, n, t); } : function (v) { return v; };
      cubies.filter(function (p) { return (dot(p, n) === 1) === moving; }).map(function (p) { return { p: p, depth: dot(spin(p), cam.eye) }; }).sort(function (a, b) { return a.depth - b.depth; }).forEach(function (c) {
        E.FACES.forEach(function (f, fi) {
          var out = spin(f.n), i = spot[c.p.join() + '|' + f.n.join()], cut = i == null && Math.abs(dot(f.n, n)) === 1 && (moving ? dot(f.n, n) < 0 : dot(f.n, n) > 0 && dot(c.p, n) === 0);
          if ((i == null && !cut) || dot(out, cam.eye) < 1e-6) return;
          var centre = mix(spin(c.p), 1, out, .5), a = spin(f.right), b = spin(f.down);
          V.el('polygon', { points: quad(centre, a, b, .5), class: 'rk-3d__body' }, svg);
          if (i == null) return;
          var mid = i % 9 === 4;
          V.el('polygon', { points: quad(centre, a, b, .45), class: 'rk-3d__cell' + (moving ? ' is-moving' : '') + (mid ? ' is-center' : '') }, svg);
          var o = cam.at(centre), ax = cam.at(mix(centre, 1, a, 1)), by = cam.at(mix(centre, 1, b, 1));       // chữ nằm trên mặt ô: phép biến đổi affine theo hai cạnh ô
          V.el('text', { class: 'rk-3d__num' + (mid ? ' is-center' : ''), 'text-anchor': 'middle', y: mid ? 25 : 17, text: START[i],
            transform: 'matrix(' + [(ax[0] - o[0]) / 100, (ax[1] - o[1]) / 100, (by[0] - o[0]) / 100, (by[1] - o[1]) / 100, o[0], o[1]].map(function (v) { return v.toFixed(3); }).join(' ') + ')' }, svg);
        });
      });
    }
    group(!facing); group(facing);
    if (arrow && facing) {                                      // cung tròn quanh ô giữa, trên mặt đang quay
      var f = E.FACES[m.face], dir = m.quarter === 3 ? -1 : 1, sweep = (m.quarter === 2 ? 1.5 : .95) * Math.PI, from = -Math.PI / 2 - dir * sweep / 2, pts = [], k;
      var on = function (ang, r) { return cam.at(mix(n, 1.5, f.right, r * Math.cos(ang), f.down, r * Math.sin(ang))); };
      for (k = 0; k <= 40; k++) pts.push(on(from + dir * sweep * k / 40, .56).map(function (v) { return v.toFixed(1); }).join());
      var end = from + dir * sweep, tip = on(end + dir * .3, .56), l = on(end - dir * .06, .74), r = on(end - dir * .06, .38);
      V.el('polyline', { points: pts.join(' '), class: 'rk-3d__arrow' }, svg);
      V.el('polygon', { points: [tip, l, r].map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), class: 'rk-3d__head' }, svg);
    }
  }

  /* ---- Khung ---- */
  var views = [['Front view', 1, [0, 1, 2]], ['Back view', -1, [3, 4, 5]]].map(function (v) {
    var box = h('div', { class: 'rk-3d__view' }), names = v[2].map(function (i) { return (i + 1) + ' ' + E.FACES[i].name; }).join(' · ');
    var svg = V.svg(box, { w: W, h: H, label: v[0] + ': faces ' + names });
    box.appendChild(h('p', { class: 'rk-3d__label', lang: 'en' }, [h('b', null, v[0]), h('span', null, names)]));
    return { box: box, svg: svg, cam: camera(v[1]) };
  });
  var pads = h('div', { class: 'rk-3d__moves', lang: 'en', role: 'group', 'aria-label': 'Choose a move' }, E.FACES.map(function (f, i) {
    return h('div', null, [h('span', { class: 'rk-3d__face' }, [h('b', null, String(i + 1)), ' ' + f.name])].concat(E.MOVES.slice(i * 3, i * 3 + 3).map(function (m) { return h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': 'false', 'data-turn': m.name }, m.name); })));
  }));
  var replay = h('button', { class: 'k-btn k-btn--sm', type: 'button', lang: 'en' }, 'Replay'), say = h('div', { class: 'rk-3d__say', role: 'status' });
  V.ui(fig, { head: replay, ui: pads, say: say });
  fig.querySelector('[data-stage]').appendChild(h('div', { class: 'rk-3d' }, views.map(function (v) { return v.box; })));

  /* ---- Lời: lấy mẫu câu trong JSON, thay {…} bằng số tính từ bảng xoay ---- */
  function say3(m) {
    var goes = {}, i;                                             // mặt → mặt mà 3 ô của nó chuyển tới
    for (i = 0; i < 54; i++) { var to = Math.floor(i / 9), from = Math.floor(m.source[i] / 9); if (to !== from) goes[from + 1] = to + 1; }
    var first = +Object.keys(goes)[0], ring = [first], k = goes[first];
    while (k !== first) { ring.push(k); k = goes[k]; }
    var other = +Object.keys(goes).filter(function (q) { return ring.indexOf(+q) < 0; })[0];
    var words = { move: m.name, n: m.face + 1, name: E.FACES[m.face].name, ring: m.quarter === 2 ? first + ' ↔ ' + goes[first] + ', ' + other + ' ↔ ' + goes[other] : ring.concat(first).join(' → ') };
    var p = h('p', null, V.ui.text(fig, m.quarter === 1 ? 'clockwise' : m.quarter === 3 ? 'counter' : 'half')), walk = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) walk.currentNode.data = walk.currentNode.data.replace(/\{(\w+)\}/g, function (_, w) { return words[w]; });
    say.replaceChildren(p);
  }

  /* ---- Chọn và chạy ---- */
  var now = E.move('U'), turnId = 0;
  function paint(t, arrow) { views.forEach(function (v) { draw(v.svg, v.cam, now, t, arrow); }); }
  function play() {
    var id = ++turnId, end = (now.quarter === 3 ? -1 : now.quarter) * Math.PI / 2;
    paint(0, true);
    if (V.reduced) return;                                         // tắt chuyển động: giữ hình trước khi xoay, mũi tên và lời đã đủ nghĩa
    setTimeout(function () {
      if (id !== turnId) return;
      V.tween(0, end, now.quarter === 2 ? 1500 : 1000, function (t) { if (id === turnId) paint(t, true); });
    }, 600);
  }
  function choose(name) {
    now = E.move(name);
    Kit.$$('[data-turn]', pads).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.turn === name)); });
    say3(now); play();
  }
  pads.addEventListener('click', function (e) { var b = e.target.closest('[data-turn]'); if (b) choose(b.dataset.turn); });
  replay.addEventListener('click', play);
  Kit.on('modal', function (d) { if (d.el !== dialog) return; if (d.open) choose((Lab.app.exp.next() || now).move || now.name); else turnId++; });
  say3(now); paint(0, true);
  Lab.turns = { choose: choose, current: function () { return now.name; } };
});
