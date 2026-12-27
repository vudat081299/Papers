/* masters-degree/big-data-storage-processing/js/football-data-platform-files.js — hình viz-small-files: gộp hàng nghìn file nhỏ thành vài chục file.
   Số file và dung lượng: bước nạp thật (results/pipeline/steps.csv). Mỗi file nhỏ hơn 128 MB nên là một block; NameNode nhớ một mục cho file, một mục cho block. RF 3. */
FDP.figure('viz-small-files', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, F = D.files, BLOCK = 128, k = 0, run = 0, box = h('div'), note = h('p', { class: 'fdp-note', 'aria-live': 'polite' }), n0 = function (v) { return Math.round(v).toLocaleString('en-US'); };
  V.ui(fig, { ui: [['div.k-btns', {}, ['div.k-btn-group', { role: 'group', 'aria-label': 'File layout' }, ['button.k-btn.k-btn--sm', { type: 'button', 'data-k': 0, 'aria-pressed': 'true' }, 'Để nguyên ' + n0(F.files) + ' file'], ['button.k-btn.k-btn--sm', { type: 'button', 'data-k': 1, 'aria-pressed': 'false' }, 'Gộp thành ' + F.packed + ' file']]]] });
  ctx.stage.append(box, note);
  var ROWS = [['Mục phải nhớ ở máy điều phối', 2 * F.files, 2 * F.packed, n0], ['Đĩa cho ba bản', F.mb * 3 / 1000, F.packedMb * 3 / 1000, function (v) { return v.toFixed(1) + ' GB'; }], ['Số file phải mở khi đọc', F.files, F.packed, n0]];
  function draw() {
    var w = V.innerW(box, 280, 720), wide = w > 560, side = wide ? 300 : w, gh = 172, H = wide ? 236 : 236 + 158;
    V.clear(box);
    var svg = V.svg(box, { w: w, h: H, minFont: true, label: k < .5 ? n0(F.files) + ' file nhỏ' : F.packed + ' file đã gộp' });
    var c = Math.ceil(Math.sqrt(F.files * side / gh)), s = side / c, C = 8, R = F.packed / C, gw = side / C, gr = gh / R, d = '', per = F.files / F.packed, inner = Math.ceil(Math.sqrt(per * 1.6));
    for (var i = 0; i < F.files; i++) {                                    // mỗi ô vuông là một file thật; khi gộp, ô bay về đúng gói của nó
      var g = Math.min(F.packed - 1, Math.floor(i / per)), j = i - Math.ceil(g * per), px = (gw - 12) / inner, py = (gr - 12) / Math.ceil(per / inner);
      var x = (i % c) * s, y = Math.floor(i / c) * s, X = (g % C) * gw + 6 + (j % inner) * px, Y = Math.floor(g / C) * gr + 6 + Math.floor(j / inner) * py;
      var a = s * .7 + (px - s * .7) * k, b = s * .7 + (py - s * .7) * k;
      d += 'M' + (x + (X - x) * k).toFixed(1) + ' ' + (18 + y + (Y - y) * k).toFixed(1) + 'h' + a.toFixed(2) + 'v' + b.toFixed(2) + 'h-' + a.toFixed(2) + 'z';
    }
    V.text(svg, 0, 11, FDP.text(fig, k < .5 ? 'each-raw' : 'each-packed', { n: Math.round(per) }).textContent, { class: 'k-t-muted' });
    for (i = 0; i < F.packed; i++) V.el('rect', { x: (i % C) * gw + 3, y: 18 + Math.floor(i / C) * gr + 3, width: gw - 6, height: gr - 6, rx: 4, fill: 'var(--viz-1)', stroke: 'var(--viz-4)', 'stroke-width': 1.25, opacity: k }, svg);
    V.el('path', { d: d, fill: k > .5 ? 'var(--viz-4)' : 'var(--viz-hot)' }, svg);
    var mb = (F.mb / F.files) * (1 - k) + (F.packedMb / F.packed) * k, by = 18 + gh + 14;
    V.el('rect', { x: 0, y: by, width: side, height: 14, rx: 3, fill: 'var(--viz-grid)' }, svg);
    V.el('rect', { x: 0, y: by, width: Math.max(4, side * mb / BLOCK), height: 14, rx: 3, fill: k > .5 ? 'var(--viz-4)' : 'var(--viz-hot)' }, svg);
    V.text(svg, 0, by + 30, 'Một ngăn chứa được ' + BLOCK + ' MB, file dùng ' + Math.round(mb) + ' MB', { class: 'k-t-muted' });
    var ox = wide ? side + 34 : 0, oy = wide ? 18 : 260, ow = w - ox;
    ROWS.forEach(function (r, i) {
      var v = r[1] + (r[2] - r[1]) * k, y = oy + i * (wide ? 66 : 48);
      V.text(svg, ox, y + 12, r[0], null);
      V.text(svg, w, y + 13, r[3](v), { class: 'fdp-big', 'text-anchor': 'end' });
      V.el('rect', { x: ox, y: y + 21, width: ow, height: 10, rx: 3, fill: 'var(--viz-grid)' }, svg);
      V.el('rect', { x: ox, y: y + 21, width: Math.max(2, ow * v / r[1]), height: 10, rx: 3, fill: k > .5 ? 'var(--viz-4)' : 'var(--viz-hot)' }, svg);
    });
  }
  function words(on) { ctx.say(note, on ? 'packed' : 'raw', { files: n0(F.files), packed: F.packed, big: F.maxMb, times: Math.round(F.files / F.packed) }); }
  Kit.$$('[data-k]', fig).forEach(function (b) { if (b.tagName !== 'BUTTON') return; b.addEventListener('click', function () {
    var to = +b.getAttribute('data-k'), me = ++run; Kit.$$('button[data-k]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); });
    words(to); V.tween(k, to, 700, function (v) { if (me === run) { k = v; draw(); } });
  }); });
  words(0); draw(); V.onResize(box, draw);
  V.hold(note, function (snap) { words(0); snap(); words(1); snap(); words(k > .5); });
});
