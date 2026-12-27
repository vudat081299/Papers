/* masters-degree/big-data-storage-processing/js/football-data-platform-placement.js — hình viz-placement: dữ liệu nằm ở máy nào với một bản và ba bản; bấm một máy để tắt.
   Số: D.placement. blocks[i] = máy giữ khối i của file 1 GiB (S2); keys[n] = số khoá Cassandra trên máy n (S3). Ba bản trên ba máy: máy nào cũng đủ (S1, S3).
   Đo thật: tắt máy 2 của HDFS, tắt máy 3 của Cassandra; máy khác thì suy từ chỗ nằm, và hình nói rõ điều ấy. */
FDP.figure('viz-placement', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, P = D.placement, keys = [], kind = 'blocks', off = 2, TRUE = { blocks: 2, keys: 3 };
  P.keys.forEach(function (n, i) { for (var j = 0; j < n; j++) keys.push(i + 1); });
  V.ui(fig, { ui: [['div.k-btns', {}, ['div.k-btn-group', { role: 'group', 'aria-label': 'What is stored' }, ['button.k-btn.k-btn--sm', { type: 'button', 'data-s': 'blocks', 'aria-pressed': 'true' }, P.blocks.length + ' khối của một file, HDFS'], ['button.k-btn.k-btn--sm', { type: 'button', 'data-s': 'keys', 'aria-pressed': 'false' }, keys.length + ' khoá, Cassandra']]]] });
  var duo = h('div', { class: 'fdp-duo' }), note = h('p', { class: 'fdp-note' }), cells = [1, 3].map(function (rf) {
    var c = { rf: rf, team: h('p', { class: 'fdp-team' }), say: h('p', { class: 'fdp-say', 'aria-live': 'polite' }), box: h('div') };
    ctx.say(c.team, 'rf' + rf); duo.appendChild(h('div', null, [c.team, c.say, c.box])); return c;
  });
  ctx.stage.append(duo, note);
  function list() { return kind === 'blocks' ? P.blocks : keys; }
  function words() {
    var a = list(), lost = a.filter(function (m) { return m === off; }).length;
    cells.forEach(function (c) { var l = c.rf === 1 && off ? lost : 0; ctx.say(c.say, !off ? kind + '-all' : l ? kind + '-lost' : kind + '-safe', { n: a.length, lost: l, left: a.length - l, off: off }); c.say.classList.toggle('is-hot', l > 0); });
    ctx.say(note, !off ? 'note-all' : off === TRUE[kind] ? kind + '-real' : 'note-calc', { off: off });
  }
  function squares(g, ids, x, y, w, cols, size, gap, look) {
    ids.forEach(function (id, i) {
      var q = look(id), X = x + (i % cols) * (size + gap), Y = y + Math.floor(i / cols) * (size + gap);
      V.el('rect', { x: X, y: Y, width: size, height: size, rx: kind === 'blocks' ? 4 : 1.5, fill: q === 'lost' ? 'var(--viz-hot)' : q === 'gone' ? 'var(--viz-bg)' : kind === 'blocks' ? 'var(--viz-2)' : 'var(--viz-3)', stroke: q === 'gone' ? 'var(--viz-axis)' : 'none', 'stroke-dasharray': q === 'gone' ? '2 2' : null }, g);
      if (kind !== 'blocks') return;
      if (q === 'lost') V.el('path', { d: 'M' + (X + size * .3) + ' ' + (Y + size * .3) + 'l' + size * .4 + ' ' + size * .4 + 'm0 -' + size * .4 + 'l-' + size * .4 + ' ' + size * .4, stroke: 'var(--ink)', 'stroke-width': 2.25, 'stroke-linecap': 'round' }, g);
      else V.text(g, X + size / 2, Y + size / 2 + 4.3, String(id + 1), { class: q === 'gone' ? 'k-t-muted' : null, 'text-anchor': 'middle' });
    });
  }
  function draw() { cells.forEach(function (c) {
    var w = V.innerW(c.box, 250, 360), a = list(), all = a.map(function (_, i) { return i; }), H = 246, gap = 8, mw = (w - gap * 2) / 3, big = kind === 'blocks', svg;
    V.clear(c.box); svg = V.svg(c.box, { w: w, h: H, minFont: true, label: c.team.textContent + ' ' + c.say.textContent });
    [1, 2, 3].forEach(function (m) {
      var x = (m - 1) * (mw + gap), dead = m === off, mine = c.rf === 3 ? all : all.filter(function (i) { return a[i] === m; }), cols = big ? 3 : 8, sg = big ? 4 : 2, size = Math.min(big ? 24 : 9, (mw - 14 - sg * (cols - 1)) / cols), pad = (mw - cols * size - sg * (cols - 1)) / 2;
      var g = FDP.hit(svg, [x, 0, mw, 164], 'Máy ' + m + (dead ? ': đang tắt, bấm để bật' : ': bấm để tắt'), function () { off = dead ? 0 : m; words(); draw(); });
      g.setAttribute('aria-pressed', String(dead));
      g.insertBefore(V.el('rect', { x: x + 1, y: 1, width: mw - 2, height: 162, rx: 8, fill: dead ? 'var(--viz-bg)' : 'var(--viz-card)', stroke: dead ? 'var(--c2)' : 'var(--viz-edge)', 'stroke-width': dead ? 2 : 1.25, 'stroke-dasharray': dead ? '5 4' : null }), g.firstChild);
      V.text(g, x + mw / 2, 20, 'Máy ' + m, { class: dead ? 'k-t-muted' : 'k-t-strong', 'text-anchor': 'middle' });
      squares(g, mine, x + pad, 32, mw, cols, size, sg, function () { return dead ? 'gone' : 'ok'; });
      V.text(g, x + mw / 2, 153, dead ? 'tắt' : mine.length + (big ? ' khối' : ' khoá'), { class: 'k-t-muted', 'text-anchor': 'middle' });
    });
    V.text(svg, 0, 189, big ? 'Đọc lại cả file:' : 'Hỏi cả ' + a.length + ' khoá:', { class: 'k-t-strong' });
    var n = big ? 8 : 27, sg = big ? 5 : 2.5, size = Math.min(big ? 30 : 11, (w - sg * (n - 1)) / n);
    squares(svg, all, 0, 201, w, n, size, sg, function (i) { return c.rf === 1 && a[i] === off ? 'lost' : 'ok'; });
  }); }
  Kit.$$('button[data-s]', fig).forEach(function (b) { b.addEventListener('click', function () { kind = b.getAttribute('data-s'); off = TRUE[kind]; Kit.$$('button[data-s]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); }); words(); draw(); }); });
  words(); draw(); V.onResize(duo, draw);
  V.legend(ctx.stage, [{ label: 'Còn đọc được', color: 'viz-2' }, { label: 'Không máy nào còn', color: 'viz-hot' }]);
  V.hold([cells[0].say, cells[1].say, note], function (snap) { var a = kind, b = off; ['blocks', 'keys'].forEach(function (q) { [0, 1, 2, 3].forEach(function (o) { kind = q; off = o; words(); snap(); }); }); kind = a; off = b; words(); });
});
