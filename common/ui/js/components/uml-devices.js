/* components/uml-devices.js — hình của các máy trong bộ sơ đồ uml-*: chỉ vài nét, viền một cỡ, mỗi máy một chi tiết nhỏ mang màu của nó (--tone).
   Xuất (Kit.umlDevices):
   TONES  tên hình → tên màu (data-tone trong css/components/uml.css)
   SIZE   tên hình → [rộng, cao] của hình lớn
   draw(g, kind, x, y, k)   hình lớn, (x, y) là giữa cạnh đáy, k là tỉ lệ
   icon(g, kind, x, y, k)   hình nhỏ khoảng 24px, (x, y) là tâm */
Kit.define('uml-devices', function (Kit) {
  'use strict';
  var V = Kit.viz;
  var TONES = { person: 'person', watch: 'watch', phone: 'phone', camera: 'phone', server: 'server', web: 'web', health: 'person', chart: 'person' };
  var SIZE = { person: [54, 66], watch: [88, 132], phone: [104, 196], camera: [54, 38], server: [122, 138], web: [196, 138], health: [44, 40], chart: [72, 72] };
  /* Nét vẽ trong ô SIZE, gốc ở góc trên trái. "-" mở đầu: nét mang màu của máy. */
  var BARS = function (x, y, k) { return '-M' + [x, y] + 'v' + -14 * k + 'M' + [x + 14 * k, y] + 'v' + -30 * k + 'M' + [x + 28 * k, y] + 'v' + -21 * k; };
  var BIG = {
    person: ['M27,28a12,12 0 1 0 0,-24a12,12 0 0 0 0,24', 'M3,64c0,-32 48,-32 48,0'],
    watch: ['M24,1h40M21,24L24,1M67,24L64,1M24,131h40M21,108L24,131M67,108L64,131', 'M27,24h34a25,25 0 0 1 25,25v34a25,25 0 0 1 -25,25h-34a25,25 0 0 1 -25,-25v-34a25,25 0 0 1 25,-25z', '-M17,68h12l8,-19l11,35l8,-16h15'],
    phone: ['M25,1h54a24,24 0 0 1 24,24v146a24,24 0 0 1 -24,24h-54a24,24 0 0 1 -24,-24v-146a24,24 0 0 1 24,-24z', 'M44,15h16', BARS(38, 117, 1)],
    camera: ['M9,1h20a8,8 0 0 1 8,8v20a8,8 0 0 1 -8,8h-20a8,8 0 0 1 -8,-8v-20a8,8 0 0 1 8,-8z', 'M37,15l16,-9v26l-16,-9'],
    server: ['M1,19v100c0,24 120,24 120,0v-100', 'M1,19c0,-24 120,-24 120,0c0,24 -120,24 -120,0z', '-M1,52c0,24 120,24 120,0', '-M1,86c0,24 120,24 120,0'],
    web: ['M15,1h166a14,14 0 0 1 14,14v108a14,14 0 0 1 -14,14h-166a14,14 0 0 1 -14,-14v-108a14,14 0 0 1 14,-14z', 'M1,30h194M15,16h.1M25,16h.1M35,16h.1', BARS(77, 103, 1.5)],
    health: ['M22,39C-12,16 4,-6 22,9C40,-6 56,16 22,39z'],
    chart: ['M4,4v64h64', BARS(20, 56, 1.2)]
  };
  var SMALL = {
    person: ['M0,0a4.500,4.500 0 1 0 0,-9a4.500,4.500 0 0 0 0,9', 'M-8.500,10C-8.500,1.500 8.500,1.500 8.500,10'],
    watch: ['M-3.800,-7.500L-3,-12H3L3.800,-7.500M-3.800,7.500L-3,12H3L3.800,7.500', 'M-2.500,-7.500h5a4.500,4.500 0 0 1 4.500,4.500v6a4.500,4.500 0 0 1 -4.500,4.500h-5a4.500,4.500 0 0 1 -4.500,-4.500v-6a4.500,4.500 0 0 1 4.500,-4.500z'],
    phone: ['M-3,-11.500h6a3.500,3.500 0 0 1 3.500,3.500v16a3.500,3.500 0 0 1 -3.500,3.500h-6a3.500,3.500 0 0 1 -3.500,-3.500v-16a3.500,3.500 0 0 1 3.500,-3.500z', 'M-2,8H2'],
    camera: ['M-7.500,-7h8a3.500,3.500 0 0 1 3.500,3.500v7a3.500,3.500 0 0 1 -3.500,3.500h-8a3.500,3.500 0 0 1 -3.500,-3.500v-7a3.500,3.500 0 0 1 3.500,-3.500z', 'M4,-1.500L10.500,-5.500V5.500L4,1.500'],
    server: ['M-9,-7.500c0,-4.700 18,-4.700 18,0c0,4.700 -18,4.700 -18,0', 'M-9,-7.500V7.500C-9,12.200 9,12.200 9,7.500V-7.500M-9,0C-9,4.700 9,4.700 9,0'],
    web: ['M-8.500,-9.500h17a3.500,3.500 0 0 1 3.500,3.500v12a3.500,3.500 0 0 1 -3.500,3.500h-17a3.500,3.500 0 0 1 -3.500,-3.500v-12a3.500,3.500 0 0 1 3.500,-3.500z', 'M-12,-4.500H12'],
    health: ['M0,9C-16,-2 -7,-13 0,-5C7,-13 16,-2 0,9z'],
    chart: ['M-10,-10V10H10M-5,5V0M1,5V-6M7,5V-2']
  };
  function strokes(g, list) { list.forEach(function (d) { var tone = d[0] === '-'; V.el('path', { d: tone ? d.slice(1) : d, class: tone ? 'is-tone' : null }, g); }); return g; }
  return {
    TONES: TONES, SIZE: SIZE,
    draw: function (g, kind, x, y, k) {
      var s = SIZE[kind];
      return strokes(V.el('g', { class: 'k-uml__device', 'data-tone': TONES[kind], transform: 'translate(' + (x - s[0] * k / 2) + ',' + (y - s[1] * k) + ') scale(' + k + ')' }, g), BIG[kind]);
    },
    icon: function (g, kind, x, y, k) { return strokes(V.el('g', { class: 'k-uml__icon', 'data-tone': TONES[kind], transform: 'translate(' + x + ',' + y + ') scale(' + (k || 1) + ')' }, g), SMALL[kind]); }
  };
});
