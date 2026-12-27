/* Hình lab-oracle: padding oracle trên AES-128-CBC thật (Kit.cryptoCalc). Kẻ địch chỉ gọi oracle(), không đọc khoá.
   Khoá và IV cố định; các byte chưa dò của khối giả lấy từ V.rng nên lần chạy nào cũng ra cùng số câu hỏi. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('lab-oracle');
  if (!fig) return;
  Kit.use('crypto-core').then(function () {
    var V = Kit.viz, X = Kit.cryptoCalc, stage = fig.querySelector('[data-stage]'), say = function (k) { return V.ui.text(fig, k).textContent; };
    var TEXT = 'CHUYEN 100000 CHO BOB', KEY = X.fromHex('2b7e151628aed2a6abf7158809cf4f3c'), IV = X.fromHex('b7e2915c0fd84a3361ce78f52a9d1406');
    var blocks = [IV].concat(X.chunks(X.cbc(KEY, IV, X.pad(X.utf8(TEXT))), 16)), N = blocks.length - 1, S, timer = null;
    /* Phía máy chủ: một bit trả lời. */
    function oracle(prev, c) { S.asked++; return X.unpad(X.uncbc(KEY, prev, c)) !== null; }
    function reset() { stop(); S = { asked: 0, last: 0, b: N, pos: 15, inner: V.range(N + 1).map(function () { return Array(16).fill(null); }), forged: blocks[N - 1].slice(), rnd: V.rng(11) }; draw(); }
    function next() {
      if (!S.b) return;
      var p = 16 - S.pos, inner = S.inner[S.b], before = S.asked, fake = V.range(16).map(function (i) { return i > S.pos ? inner[i] ^ p : Math.floor(S.rnd() * 256); }), hit = null;
      for (var g = 0; g < 256 && hit === null; g++) {
        fake[S.pos] = g;
        if (!oracle(fake, blocks[S.b])) continue;
        if (S.pos === 15) { var other = fake.slice(); other[14] ^= 1; if (!oracle(other, blocks[S.b])) continue; }      // loại trường hợp đệm 02 02, 03 03 03…
        hit = g;
      }
      inner[S.pos] = hit ^ p; S.forged = fake; S.last = S.asked - before; S.shown = [S.b, S.pos];
      if (--S.pos < 0) { S.b--; S.pos = 15; if (!S.b) stop(); }
      draw();
    }
    function stop() { if (timer) clearInterval(timer); timer = null; var b = fig.querySelector('[data-act=play]'); if (b) b.textContent = 'Play'; }
    V.ui(fig, {
      head: V.ui.btns([{ label: 'Next byte', act: 'next' }, { label: 'Play', act: 'play' }, { label: 'Reset', act: 'reset', ghost: true }]),
      ui: V.ui.readouts([['text', 'Message so far'], ['asked', 'Questions asked'], ['step', 'Last step']])
    });
    function plain(b) { return S.inner[b].map(function (v, i) { return v === null ? null : v ^ blocks[b - 1][i]; }); }
    function draw() {
      V.clear(stage);
      var at = S.shown || [N, 15], b = at[0], W = V.innerW(stage), cw = Math.min(40, Math.floor((W - 2) / 16)), x0 = Math.round((W - cw * 16) / 2), rowH = 56;
      var rows = [['Forged block before it, chosen by Eve', S.forged, true], ['D(k, c), worked out by Eve', S.inner[b]], ['Real block before it', blocks[b - 1]], ['Message = the two rows above, XORed', plain(b), true]];
      var svg = V.svg(stage, { w: W, h: rows.length * rowH + 24, minFont: true, label: fig.querySelector('.k-viz__title').lastChild.textContent });
      V.text(svg, x0, 14, 'Block ' + b + ' of ' + N, { class: 'k-t-strong' });
      rows.forEach(function (r, i) {
        var y = 24 + i * rowH;
        V.text(svg, x0, y + 14, r[0], { class: 'k-t-muted' });
        r[1].forEach(function (v, j) {
          var on = S.shown && j === at[1], known = v !== null;
          V.el('rect', { x: x0 + j * cw + 1, y: y + 20, width: cw - 2, height: 26, rx: 4, fill: on ? V.tint('c2', 24) : known && i % 2 ? V.tint('c1', 14) : V.css('viz-card'), stroke: V.css(on ? 'c2' : 'viz-edge') }, svg);
          var ch = !known ? '·' : i === 3 && v === 32 ? '␣' : i === 3 && v > 31 && v < 127 ? String.fromCharCode(v) : X.hex([v]);
          V.text(svg, x0 + (j + .5) * cw, y + 37, ch, { class: 'k-t-mono', 'text-anchor': 'middle' });
        });
      });
      fig.querySelector('[data-k=text]').textContent = V.range(N).map(function (i) { return plain(i + 1).map(function (v) { return v === null ? '·' : v > 31 && v < 127 ? String.fromCharCode(v) : '▯'; }).join(''); }).join('');
      fig.querySelector('[data-k=asked]').textContent = V.fmt(S.asked, 0);
      fig.querySelector('[data-k=step]').textContent = !S.shown ? say('idle') : !S.b ? say('done') : say('byte') + ' ' + (at[1] + 1) + ', ' + say('asked') + ' ' + S.last;
      ['next', 'play'].forEach(function (a) { fig.querySelector('[data-act=' + a + ']').disabled = !S.b; });
    }
    reset();
    V.onResize(stage, draw);
    V.hold(fig.querySelector('.k-readouts'), { text: 'CHUYEN 100000 CHO BOB▯▯▯▯▯▯▯▯▯▯▯', asked: '4,000', step: say('byte') + ' 16, ' + say('asked') + ' 256' });
    fig.querySelector('[data-act=next]').addEventListener('click', function () { stop(); next(); });
    fig.querySelector('[data-act=reset]').addEventListener('click', reset);
    fig.querySelector('[data-act=play]').addEventListener('click', function (e) {
      if (timer) return stop();
      e.currentTarget.textContent = 'Pause'; timer = setInterval(next, 220);
    });
  });
});
