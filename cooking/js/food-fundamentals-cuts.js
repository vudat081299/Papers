/* cooking/js/food-fundamentals-cuts.js — bản đồ phần thịt lợn (#viz-pig) và bò (#viz-cow): bấm một vùng để xem miếng ấy.
   Chữ của từng miếng lấy từ bảng #cuts-pig, #cuts-cow ngay dưới hình; màu theo lượng mô liên kết (soft: 0 ít … 3 nhiều). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h;
  var ANIMALS = {
    pig: {
      body: 'M70 232 C60 214 70 186 96 176 C104 150 132 146 156 156 C210 138 320 128 440 130 C540 132 606 142 640 168 C666 188 664 216 642 232 C650 250 642 268 626 272 C540 288 400 292 268 288 C210 286 150 280 116 268 C96 262 80 252 74 242 C71 238 70 235 70 232 Z',
      far: [[214, 250, 30, 80], [506, 250, 30, 80]], near: [[138, 256, 34, 84], [590, 256, 34, 84]], leg: 7,
      cuts: [[1, 2, 118, 118, 88, 182, 162, 224], [2, 1, 206, 118, 120, 92, 266, 172], [3, 0, 326, 118, 150, 92, 400, 170], [4, 1, 344, 210, 132, 90, 410, 250], [5, 1, 476, 118, 176, 182, 562, 206], [6, 2, 206, 210, 138, 90, 274, 250], [7, 3, 0, 0, 0, 0, 607, 312]],
      lines: ['M150 156 C140 138 146 124 162 128 C172 140 168 154 158 162', 'M70 206 C56 210 56 232 72 238', 'M636 176 C666 168 674 148 656 142 C645 138 640 150 649 158'], dots: [[108, 196, 4.6], [74, 216, 2.4], [74, 227, 2.4]]
    },
    cow: {
      body: 'M64 236 C54 216 66 192 92 186 C98 160 128 156 150 166 C210 146 330 140 450 142 C560 144 626 152 660 176 C682 194 680 220 656 234 C662 252 654 268 638 270 C540 284 400 288 262 284 C206 282 150 278 118 268 C98 262 78 252 70 244 C67 240 65 238 64 236 Z',
      far: [[234, 250, 28, 82], [540, 250, 28, 82]], near: [[170, 256, 32, 86], [606, 256, 32, 86]], leg: 8,
      cuts: [[1, 2, 118, 118, 132, 94, 190, 184], [2, 1, 250, 118, 140, 94, 320, 178], [3, 0, 390, 118, 88, 94, 434, 176], [4, 0, 478, 118, 78, 94, 517, 176], [5, 1, 556, 118, 126, 182, 612, 208], [6, 3, 118, 212, 182, 88, 228, 248], [7, 2, 300, 212, 178, 88, 390, 248], [8, 2, 478, 212, 78, 88, 517, 246]],
      lines: ['M158 158 C150 142 156 130 172 134 C176 146 168 158 160 162', 'M138 156 C130 138 134 122 144 116', 'M64 214 C50 218 50 240 66 246', 'M658 178 C686 184 694 232 676 274 C671 286 661 282 666 268 C678 232 668 200 650 194'], dots: [[104, 204, 4.4], [74, 226, 2.6]]
    }
  };
  var FILL = ['var(--viz-1)', 'var(--viz-2)', 'var(--viz-3)', 'var(--viz-4)'], INK = ['var(--ink)', 'var(--ink)', 'var(--ink)', 'var(--on-accent)'];
  Object.keys(ANIMALS).forEach(function (id) {
    var fig = document.getElementById('viz-' + id), A = ANIMALS[id];
    if (!fig) return;
    var stage = fig.querySelector('[data-stage]'), rows = Kit.$$('#cuts-' + id + ' tbody tr'), heads = Kit.$$('#cuts-' + id + ' thead th'), on = 1, zones = [], rim = null;
    function name(n) { return Kit.$('strong, b', rows[n - 1].cells[1]).textContent; }
    var cards = rows.map(function (tr) {
      return h('div', { class: 'ff-cut' }, [h('p', { class: 'ff-cut__name' }, Array.prototype.map.call(tr.cells[1].childNodes, function (x) { return x.cloneNode(true); })),
        h('dl', null, [2, 3, 4].map(function (c) { return [h('dt', null, heads[c].textContent), h('dd', null, Array.prototype.map.call(tr.cells[c].childNodes, function (x) { return x.cloneNode(true); }))]; }))]);
    });
    var keys = h('div', { class: 'k-btns ff-keys', role: 'group', 'aria-label': 'Cuts' }, rows.map(function (tr, i) {
      return h('button', { class: 'k-btn', type: 'button', 'aria-pressed': 'false', 'aria-label': (i + 1) + '. ' + name(i + 1), onclick: function () { pick(i + 1); } }, String(i + 1));
    }));
    V.ui(fig, { ui: [keys, h('div', { class: 'ff-cuts', 'aria-live': 'polite' }, cards)] });
    function pick(n) {
      on = n;
      cards.forEach(function (c, i) { c.toggleAttribute('data-on', i === n - 1); });
      Kit.$$('button', keys).forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === n - 1)); });
      zones.forEach(function (z) { z.el.setAttribute('stroke', z.n === n ? 'var(--c2)' : 'var(--viz-card)'); z.el.setAttribute('stroke-width', z.n === n ? 8 : 3); if (z.n === n) z.el.parentNode.appendChild(z.el); });
      var c = A.cuts[n - 1];
      if (rim) { rim.el.setAttribute('visibility', c[4] ? 'visible' : 'hidden'); ['x', 'y', 'width', 'height'].forEach(function (a, i) { rim.box.setAttribute(a, c[i + 2]); }); }
    }
    function draw() {
      V.clear(stage); zones = [];
      var W = V.innerW(stage, 260, 640), X = 44, Y = 108, BW = 654, BH = 244, k = W / BW, svg = V.svg(stage, { w: W, h: BH * k + 30, label: rows.map(function (r, i) { return (i + 1) + ' ' + name(i + 1); }).join(', ') });
      var g = V.el('g', { transform: 'scale(' + k + ') translate(' + -X + ' ' + -Y + ')' }, svg), cid = Kit.uid('cut'), clip = V.el('clipPath', { id: cid }, V.el('defs', null, svg));
      V.el('path', { d: A.body }, clip);
      function leg(b, fill) { return V.el('rect', { x: b[0], y: b[1], width: b[2], height: b[3], rx: 14, fill: fill }, g); }
      function zone(el, n) { el.setAttribute('class', 'ff-zone'); el.addEventListener('click', function () { pick(n); }); V.el('title', null, el).textContent = n + '. ' + name(n); zones.push({ el: el, n: n }); }
      A.far.forEach(function (b) { leg(b, 'var(--viz-mute)'); });
      A.lines.forEach(function (d) { V.el('path', { d: d, fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 4, 'stroke-linecap': 'round' }, g); });
      var legs = V.el('g', null, g);
      A.near.forEach(function (b) { var r = leg(b, FILL[3]); legs.appendChild(r); zone(r, A.leg); });
      V.el('path', { d: A.body, fill: 'var(--viz-mute)' }, g);
      var body = V.el('g', { 'clip-path': 'url(#' + cid + ')' }, g);
      A.cuts.forEach(function (c) { if (c[4]) zone(V.el('rect', { x: c[2], y: c[3], width: c[4], height: c[5], fill: FILL[c[1]] }, body), c[0]); });
      /* viền của miếng đang chọn chạy theo lưng, bụng: đường thân, cắt theo ô của miếng */
      var rid = Kit.uid('rim'), box = V.el('rect', {}, V.el('clipPath', { id: rid }, svg.querySelector('defs')));
      rim = { box: box, el: V.el('path', { d: A.body, fill: 'none', stroke: 'var(--c2)', 'stroke-width': 4, 'clip-path': 'url(#' + rid + ')', 'pointer-events': 'none' }, g) };
      A.dots.forEach(function (d) { V.el('circle', { cx: d[0], cy: d[1], r: d[2], fill: 'var(--viz-ink)' }, g); });
      A.cuts.forEach(function (c) { V.text(svg, (c[6] - X) * k, (c[7] - Y) * k + 5, String(c[0]), { 'text-anchor': 'middle', class: 'k-t-strong ff-num', fill: INK[c[1]], style: 'fill:' + INK[c[1]] }); });
      /* thang màu */
      var y = BH * k + 14, w = 14;
      [0, 1, 2, 3].forEach(function (i) { V.el('rect', { x: W / 2 - 2 * w + i * w, y: y, width: w, height: 10, fill: FILL[i] }, svg); });
      V.text(svg, W / 2 - 2 * w - 8, y + 9, V.ui.text(fig, W < 480 ? 'lowShort' : 'low').textContent, { 'text-anchor': 'end', class: 'k-t-muted' });
      V.text(svg, W / 2 + 2 * w + 8, y + 9, V.ui.text(fig, W < 480 ? 'highShort' : 'high').textContent, { class: 'k-t-muted' });
      pick(on);
    }
    V.onResize(stage, draw);
  });
});
