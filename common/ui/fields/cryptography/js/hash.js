/* fields/cryptography/js/hash.js — Hash: SHA-256 tính thật (FIPS 180-4). Hai cách xem: hiệu ứng tuyết lở, và chuỗi Merkle–Damgård với length extension. figure.k-viz.k-crypto-hash.
   JSON: { "a": "…", "b": "…" }                                 so hai đầu vào: bao nhiêu trong 256 bit khác nhau
      hoặc { "message": "…", "secret"?: "…", "extend"?: "…" }   cắt khối 64 byte, đệm, xích qua hàm nén; extend: kẻ tấn công nối thêm chữ mà không biết secret */
Kit.define('crypto-hash', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X;

  /* ---- Tuyết lở ---- */
  function avalanche(f) {
    var d = f.data, text = [String(d.a == null ? '' : d.a), String(d.b)], out = [h('code'), h('code')], cells = V.range(256).map(function () { return h('i'); });
    var map = h('div', { class: 'k-crypto-hash__map', role: 'img' }, cells);
    f.draw(function (w) { C.cells(map, Math.min(w, 660), 32, w > 480 ? 3 : 2, 4, 40); }, { min: 180 });
    f.stage.append(h('div', { class: 'k-crypto-hash__ab' }, [0, 1].map(function (i) { return h('div', null, [h('p', { class: 'k-label' }, 'SHA-256 of ' + 'AB'[i]), out[i]]); })), map);
    V.legend(f.stage, [{ label: 'bit changed', kind: 'square', color: 'c2' }, { label: 'same, 1', kind: 'square', color: 'viz-3' }, { label: 'same, 0', kind: 'square', color: 'viz-mute' }]);
    var inputs = [0, 1].map(function (i) { return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Input ' + 'AB'[i]), h('input', { class: 'k-input', type: 'text', value: text[i], spellcheck: 'false', autocomplete: 'off', oninput: function (e) { text[i] = e.target.value; paint(); } })]); });
    var ro = V.ui.readouts([['o', 'Output bits changed'], ['i', 'Input bits changed']]), dd = Kit.$$('dd', ro), ctl = V.ui.controls(inputs);
    ctl.classList.add('k-controls--2');
    V.ui(f.fig, { ui: [ro, ctl] });
    function paint() {
      var b = text.map(X.utf8), H = b.map(X.sha), n = X.flips(H[0], H[1]), hex = H.map(function (x) { return X.hex(x); });
      out.forEach(function (c, i) { c.replaceChildren.apply(c, (hex[i].match(/.{8}/g)).map(function (w, k) { return h('span', null, w.split('').map(function (ch, j) { return hex[0][k * 8 + j] !== hex[1][k * 8 + j] ? h('b', null, ch) : ch; })); })); });
      cells.forEach(function (c, i) { var m = 128 >> (i & 7), p = H[0][i >> 3] & m, q = H[1][i >> 3] & m; c.className = !p !== !q ? 'is-diff' : p ? 'is-1' : ''; });
      map.setAttribute('aria-label', n + ' of 256 output bits differ');
      dd[0].textContent = n + ' of 256 (' + V.fmt(n / 2.56, 0) + '%)';
      dd[1].textContent = X.same(b[0], b[1]) ? 'none, inputs are identical' : b[0].length === b[1].length ? String(X.flips(b[0], b[1])) : 'lengths differ: ' + b[0].length + ' and ' + b[1].length + ' bytes';
    }
    paint();
    V.hold(ro, { o: '256 of 256 (100%)', i: 'lengths differ: 1000 and 1000 bytes' });
  }

  /* ---- Merkle–Damgård ---- */
  var KIND = { s: ['Secret', 'viz-5'], m: ['Message', 'viz-3'], p: ['Padding', 'viz-mute'], l: ['Length', 'c3'], x: ['Added by the attacker', 'c2'] };
  function chain(f) {
    var d = f.data, sec = X.utf8(String(d.secret || '')), msg = X.utf8(String(d.message)), add = X.utf8(String(d.extend || ''));
    f.need(sec.length + msg.length + add.length <= 230, 'Thông điệp dài quá: hình này vẽ được khoảng 230 byte.');
    function kinds(b, c) { return b.map(function () { return c; }); }
    function padK(n) { var p = X.shaPad(n); return kinds(p, 'p').map(function (c, i) { return i >= p.length - 8 ? 'l' : c; }); }
    var base = sec.concat(msg), glue = X.shaPad(base.length), full = base.concat(glue, add), kb = kinds(sec, 's').concat(kinds(msg, 'm')), n0 = (base.length + glue.length) / 64;
    var sets = [{ b: base, k: kb.concat(padK(base.length)) }].concat(add.length ? [{ b: full, k: kb.concat(padK(base.length), kinds(add, 'x'), padK(full.length)) }] : []).map(function (s) {
      var bl = X.shaBlocks(s.b), H = [X.shaIV]; bl.forEach(function (b) { H.push(X.compress(H[H.length - 1], b)); });
      return { blocks: bl, kinds: X.chunks(s.k, 64), H: H };
    });
    /* Kẻ tấn công: bắt đầu từ chính digest đã công bố, chỉ cần biết độ dài phần trước. */
    var forged = add.length ? X.out(X.chunks(add.concat(X.shaPad(full.length)), 64).reduce(X.compress, X.state(X.out(sets[0].H[n0])))) : null;
    var on = 0, sel = 0, N = sets[sets.length - 1].blocks.length, W = 0, svg, box = h('div', { class: 'k-crypto-hash__scroll', 'data-k-scroll-x': '' });
    var used = Object.keys(KIND).filter(function (k) { return sets.some(function (s) { return s.kinds.some(function (r) { return r.indexOf(k) >= 0; }); }); });
    var dump = h('div', { class: 'k-crypto-hash__dump', role: 'status' });
    f.stage.append(box);
    V.legend(f.stage, used.map(function (k) { return { label: KIND[k][0], kind: 'square', color: KIND[k][1] }; }));
    f.stage.append(dump);
    var info = f.info([
      { title: 'Blocks in a chain', text: 'Thông điệp được đệm một bit 1, các bit 0 và độ dài, rồi cắt thành khối 64 byte. Mỗi khối trộn vào trạng thái 256 bit của khối trước. Trạng thái cuối chính là mã băm.' },
      { title: 'Length extension', text: 'Mã băm công bố cũng là trạng thái để chạy tiếp. Biết nó và độ dài phần trước là tính được mã băm của thông điệp dài hơn, không cần secret. Vì vậy không dùng SHA-256(secret ‖ message) làm MAC; dùng HMAC.' }], '');
    var ro = V.ui.readouts([['d', 'Digest']].concat(add.length ? [['f', 'Forged without the secret']] : []));
    V.ui(f.fig, { head: add.length ? [f.choice({ label: 'View', options: [[0, 'Hash'], [1, 'Length extension']], value: d.view === 'extend' ? 1 : 0, onChange: function (v) { on = v; sel = v ? n0 : Math.min(sel, n0 - 1); paint(); } })] : [], ui: [ro, info] });
    if (d.view === 'extend' && add.length) { on = 1; sel = n0; }
    function short(H) { return X.hex(X.out(H).slice(0, 4)) + '…'; }
    function paint() {
      var s = sets[on], n = s.blocks.length, lead = 74, tail = 92, col = Math.max(150, Math.min(200, (W - lead - tail) / N)), w = Math.max(W, lead + tail + col * N), r = window.devicePixelRatio || 1, gp = Math.ceil(2 * r) / r, q = C.px(12), B = 8 * q - gp, y = C.px(27), my = 186, act = document.activeElement, had = svg && svg.contains(act) ? act.getAttribute('data-i') : null, left = box.scrollLeft;
      var x0 = (w - lead - tail - col * n) / 2 + lead;
      box.replaceChildren();
      svg = V.svg(box, { w: w, h: my + 42, label: 'SHA-256 as a chain of ' + n + ' blocks' });
      svg.style.width = w + 'px'; svg.style.maxWidth = 'none';      // tỉ lệ đúng 1: ô không lệch điểm ảnh
      s.blocks.forEach(function (b, i) {
        var x = C.px(x0 + col * (i + .5) - B / 2), cx = x + B / 2, extra = on && i >= n0, g = V.el('g', { 'data-i': i }, svg);
        V.text(g, cx, y - 12, 'Block ' + (i + 1), { 'text-anchor': 'middle', class: i === sel ? 'k-t-strong' : null });
        V.card(g, x - 6, y - 6, B + 12, B + 12, { stroke: i === sel ? 'c2' : null, width: i === sel ? 2 : 1 });
        s.kinds[i].forEach(function (k, j) { V.el('rect', { x: x + (j & 7) * q, y: y + (j >> 3) * q, width: q - gp, height: q - gp, rx: 2.5, style: { fill: 'var(--' + KIND[k][1] + ')' } }, g); });
        f.hot(g, { label: 'Block ' + (i + 1) + ', show its 64 bytes', pressed: i === sel, x: cx, y: y + B / 2, w: B + 12, h: B + 12, on: function () { sel = i; paint(); } });
        V.vector(svg, cx, y + B + 8, cx, my - 18, { color: extra ? 'c2' : 'viz-axis', width: 1.75 });
        var from = i ? cx - col + 26 : cx - 26 - 62;
        V.vector(svg, from, my, cx - 27, my, { color: extra ? 'c2' : 'viz-4', width: 2, dash: '5 3' });      // trạng thái chảy qua chuỗi
        V.el('rect', { x: cx - 26, y: my - 16, width: 52, height: 32, rx: 8, style: { fill: extra ? 'var(--c2)' : 'var(--viz-4)' } }, svg);
        V.text(svg, cx, my + 5, 'f', { 'text-anchor': 'middle', class: 'k-t-fixed', style: 'fill: var(--viz-card); font: italic 700 16px var(--sans)' });
        if (i) V.text(svg, cx - col / 2, my - 8, short(s.H[i]), { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed' });
        if (on && i === n0) V.text(svg, cx - col / 2, my + 32, 'published digest', { 'text-anchor': 'middle', class: 'k-t-c k-t-fixed', style: '--c: var(--c2); font-weight: 600' });
      });
      V.text(svg, x0 + col / 2 - 102, my + 4, 'IV', { 'text-anchor': 'middle', class: 'k-t-strong' });
      var ex = x0 + col * n - col / 2 + 26;
      V.vector(svg, ex, my, ex + 34, my, { color: on ? 'c2' : 'viz-4', width: 2, dash: '5 3' });
      V.chip(svg, ex + 34 + 42, my, short(s.H[n]), { color: on ? 'c2' : 'c1' });
      box.scrollLeft = left;
      if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(f.fig);
      dump.replaceChildren(h('p', { class: 'k-label' }, 'Block ' + (sel + 1) + ', 64 bytes'), h('div', { class: 'k-crypto-hash__bytes' }, s.blocks[sel].map(function (v, j) { var k = s.kinds[sel][j]; return h('span', { class: 'is-' + k }, k === 's' ? '••' : X.hex([v])); })),
        h('p', { class: 'k-crypto-hash__txt' }, X.text(s.blocks[sel]).split('').map(function (c, j) { return s.kinds[sel][j] === 's' ? '•' : c; }).join('')));
      Kit.$('[data-k=d]', ro).textContent = X.hex(X.out(s.H[n]));
      if (forged) Kit.$('[data-k=f]', ro).textContent = on ? X.hex(forged) + (X.same(forged, X.out(s.H[n])) ? ' ✓ same' : ' ✗') : '—';
      info.show(on);
      if (had != null) { var again = svg.querySelector('[data-i="' + had + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    f.draw(function (w) { W = w; C.cells(dump, w - 26, w > 560 ? 16 : 8, 2, 16, 38); dump.style.setProperty('--n', w > 560 ? 16 : 8); paint(); }, { min: 180 });
    V.hold(ro, { d: 'f'.repeat(64), f: 'f'.repeat(64) + ' ✓ same' });
  }

  return Kit.dataFigure.module('k-crypto-hash', function (f) {
    var d = f.data;
    f.need(d.message != null || d.b != null, 'Cần "a" và "b" để so hai đầu vào, hoặc "message" để xem chuỗi khối.');
    f.need(d.extend == null || d.message != null, '"extend" đi kèm "message".');
    if (d.message != null) { f.fig.classList.add('is-chain'); chain(f); } else avalanche(f);
  });
});
