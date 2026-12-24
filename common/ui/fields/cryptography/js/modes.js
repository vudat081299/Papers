/* fields/cryptography/js/modes.js — Block cipher modes: ECB, CBC, CTR, GCM với AES thật; bấm một khối để lật một bit và xem khối nào đổi. figure.k-viz.k-crypto-modes.
   JSON: { "text": "…" | "hex": "…", "key": hex 16 / 24 / 32 byte, "iv": hex 16 byte, "nonce"?: hex 12 byte, "aad"?: "…", "modes"?: ["ECB", "CBC", "CTR", "GCM"], "mode"?: "CBC",
           "direction"?: "encrypt" | "decrypt", "flip"?: số khối (từ 1), "bit"?: 7 }
   hoặc { "image": "ảnh.svg | png", "width"?: 160, "key", "iv", "modes"? }: mã hoá từng điểm ảnh, cho thấy ECB lộ hình.
   ECB, CBC đệm PKCS#7. iv dùng cho CBC và làm bộ đếm đầu của CTR; GCM dùng nonce (mặc định 12 byte đầu của iv). */
Kit.define('crypto-modes', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, ALL = ['ECB', 'CBC', 'CTR', 'GCM'], SUB = '₀₁₂₃₄₅₆₇₈₉';
  var SAY = {
    ECB: ['Mỗi khối mã hoá riêng, cùng một khoá. Hai khối bản rõ giống nhau cho hai khối bản mã giống nhau.', 'Chỉ đúng khối ấy đổi. Các khối khác không hề biết.', 'Mỗi khối giải mã riêng.', 'Khối ấy thành rác, các khối khác vẫn nguyên. Không có gì báo là bản mã đã bị sửa.'],
    CBC: ['Mỗi khối bản rõ XOR với khối bản mã đứng trước rồi mới mã hoá. Khối đầu dùng IV ngẫu nhiên.', 'Khối ấy và mọi khối phía sau (nếu có) đổi hết, vì khối sau xích vào khối trước.', 'Giải mã xong mới XOR với khối bản mã đứng trước.', 'Khối ấy thành rác, và khối kế tiếp (nếu có) đổi đúng một bit ở cùng vị trí. Kẻ tấn công sửa được có chủ đích.'],
    CTR: ['AES mã hoá bộ đếm để ra dòng khoá, dòng khoá XOR với bản rõ. Khối nào cũng tính được ngay, không cần đệm.', 'Đúng một bit đổi, ở đúng chỗ ấy. Dùng lại bộ đếm với cùng khoá thì XOR hai bản mã ra XOR hai bản rõ.', 'Giải mã làm y như mã hoá: vẫn chạy AES theo chiều xuôi.', 'Đúng một bit của bản rõ đổi theo. CTR không giữ được toàn vẹn.'],
    GCM: ['CTR cộng thêm một thẻ xác thực: GHASH gom mọi khối bản mã và dữ liệu kèm theo, rồi XOR với AES của counter 1 thành 16 byte. Không bao giờ dùng lại nonce với cùng khoá.', 'Bản mã đổi một bit, còn thẻ đổi hẳn.', 'Bên nhận tính lại thẻ từ bản mã và so trước khi dùng bản rõ.', 'Thẻ không khớp: bên nhận bỏ cả thông điệp, không trả bản rõ nào. Đó là AEAD.']
  };

  /* ---- Ảnh: bốn byte một điểm ảnh, mã hoá thẳng dữ liệu điểm ảnh ---- */
  function picture(f, d, key, iv, modes) {
    var box = h('div', { class: 'k-viz__panels k-crypto-modes__pics' }), pics = ['Original'].concat(modes).map(function (m) {
      var c = h('canvas', { role: 'img', 'aria-label': m === 'Original' ? 'Original picture' : 'The picture encrypted in ' + m + ' mode' });
      box.append(h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label' }, m), c]));
      return c;
    });
    var img = new Image(), w = Kit.clamp(Math.round((+d.width || 160) / 4) * 4, 32, 320);
    f.stage.append(box);
    img.onerror = function () { f.stage.replaceChildren(h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, [h('p', { class: 'k-callout__title', lang: 'en' }, 'Figure data problem'), h('p', null, 'Không mở được ảnh "' + d.image + '".')])); };
    img.onload = function () {
      var hh = Math.round(w * (img.naturalHeight || 3) / (img.naturalWidth || 4)), g = pics.map(function (c) { c.width = w; c.height = hh; return c.getContext('2d', { willReadFrequently: true }); });
      g[0].fillStyle = 'white'; g[0].fillRect(0, 0, w, hh); g[0].drawImage(img, 0, 0, w, hh);
      var px;
      try { px = g[0].getImageData(0, 0, w, hh); } catch (e) { img.onerror(); return; }      // ảnh từ trang khác: trình duyệt không cho đọc điểm ảnh
      var b = Array.from(px.data);
      while (b.length % 16) b.push(0);
      modes.forEach(function (m, i) {
        var ct = m === 'ECB' ? X.ecb(key, b) : m === 'CBC' ? X.cbc(key, iv, b) : X.ctr(key, iv, b), o = g[i + 1].createImageData(w, hh);
        for (var k = 0; k < o.data.length; k++) o.data[k] = k % 4 === 3 ? 255 : ct[k];      // độ đục chỉ để hiện hình
        g[i + 1].putImageData(o, 0, 0);
      });
    };
    img.src = d.image;
  }

  return Kit.dataFigure.module('k-crypto-modes', function (f) {
    var d = f.data, key = C.bytes(f, { hex: d.key || '' }, 'key', [16, 24, 32]), iv = d.iv != null ? C.bytes(f, { hex: d.iv }, 'iv', 16) : null;
    var modes = [].concat(d.modes || (d.image ? ['ECB', 'CBC'] : ALL)).map(function (m) { return String(m).toUpperCase(); });
    f.need(modes.length && modes.every(function (m) { return ALL.indexOf(m) >= 0; }), '"modes" chỉ gồm ' + ALL.join(', ') + '.');
    f.need(iv || modes.every(function (m) { return m === 'ECB'; }), 'Thiếu "iv": 16 byte viết bằng hex. CBC, CTR, GCM đều cần.');
    if (d.image) { f.need(modes.indexOf('GCM') < 0, 'Hình ảnh chỉ nhận ECB, CBC, CTR.'); f.fig.classList.add('is-image'); picture(f, d, key, iv, modes); return; }
    var msg = d.hex != null ? C.bytes(f, { hex: d.hex }, 'hex') : C.bytes(f, d.text, 'text');
    f.need(msg.length > 16 && msg.length <= 95, 'Thông điệp dài ' + msg.length + ' byte; hình này cần từ 17 tới 95 byte (2 tới 6 khối).');
    var nonce = d.nonce != null ? C.bytes(f, { hex: d.nonce }, 'nonce', 12) : iv && iv.slice(0, 12), aad = d.aad ? X.utf8(String(d.aad)) : [];
    var mode = modes.indexOf(String(d.mode || '').toUpperCase()) >= 0 ? String(d.mode).toUpperCase() : modes[0], dec = d.direction === 'decrypt', bit = Kit.clamp(Math.round(d.bit == null ? 7 : +d.bit || 0), 0, 127), max = Math.floor(msg.length / 16) + 1;
    var flip = d.flip >= 1 && d.flip <= max ? Math.round(d.flip) - 1 : null;

    function run(m, pt) {      // → {p, c, tag}
      if (m === 'GCM') { var g = X.gcm(key, nonce, pt, aad); return { p: pt, c: g.ct, tag: g.tag }; }
      return { p: pt, c: m === 'ECB' ? X.ecb(key, pt) : m === 'CBC' ? X.cbc(key, iv, pt) : X.ctr(key, iv, pt) };
    }
    function undo(m, ct) { return m === 'ECB' ? X.unecb(key, ct) : m === 'CBC' ? X.uncbc(key, iv, ct) : m === 'CTR' ? X.ctr(key, iv, ct) : X.ctr(key, X.inc32(nonce.concat([0, 0, 0, 1])), ct, X.inc32); }
    function now() {      // bản gốc và bản sau khi lật bit
      var pad = mode === 'ECB' || mode === 'CBC', a = run(mode, pad ? X.pad(msg) : msg), n = Math.ceil(a.p.length / 16), k = flip != null && flip < n && flip * 128 + bit < a.p.length * 8 ? flip : null, b = a;
      if (k != null) {
        if (!dec) b = run(mode, X.flip(a.p, k * 128 + bit));
        else { var ct = X.flip(a.c, k * 128 + bit); b = { c: ct, p: undo(mode, ct), tag: a.tag, seen: mode === 'GCM' ? X.gcmTag(key, nonce, ct, aad) : null }; }
      }
      return { a: a, b: b, n: n, k: k, pad: pad ? a.p[a.p.length - 1] : 0 };
    }

    var list = []; modes.forEach(function (m) { SAY[m].forEach(function (t, i) { list.push({ title: m + (i % 2 ? ', one bit flipped' : i ? ', decryption' : ', encryption'), text: t }); }); });
    var info = f.info(list, ''), dir = f.choice({ label: 'Direction', options: [['e', 'Encrypt'], ['d', 'Decrypt']], value: dec ? 'd' : 'e', onChange: function (v) { dec = v === 'd'; paint(); } });
    var box = h('div', { class: 'k-crypto-modes__scroll', 'data-k-scroll-x': '' });
    f.stage.append(box);
    V.ui(f.fig, { head: [dir], ui: [V.ui.controls([modes.length > 1 ? h('div', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Mode'), f.choice({ label: 'Mode', options: modes.map(function (m) { return [m, m]; }), value: mode, onChange: function (v) { mode = v; if (flip != null && flip >= now().n) { flip = null; pick.set(''); } paint(); } })]) : null,
      h('div', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, 'Flip one bit in'), f.choice({ label: 'Flip one bit in', options: [['', 'None']].concat(V.range(max).map(function (i) { return [String(i), 'Block ' + (i + 1)]; })), value: flip == null ? '' : String(flip), onChange: function (v) { if (v === '' || +v < now().n) flip = v === '' ? null : +v; else pick.set(flip == null ? '' : String(flip)); paint(); } })])].filter(Boolean)), info] });
    var pick = Kit.$$('.k-btn-group', f.fig).pop(), W = 0, gcm = modes.indexOf('GCM') >= 0;

    function word(b, old, plain, pad) {      // hai dòng, mỗi dòng tám byte: [{t, hot, mute}]
      return [0, 8].map(function (s) { return b.slice(s, s + 8).map(function (v, i) { var k = s + i; return { t: plain ? v === 32 ? '␣' : X.text([v]) : X.hex([v]), hot: old && old[k] !== v, mute: plain && (v < 32 || v > 126) }; }); });
    }
    function block(g, x, y, w, name, b, old, plain, o) {
      var n = X.flips(b, old), c = n ? 'c2' : null, gg = V.el('g', { class: 'k-crypto-modes__block' }, g);
      V.text(gg, x + 1, y - 6, name, { class: 'k-t-strong' });
      if (n || o.note) V.text(gg, x + w - 1, y - 6, n ? n + (n === 1 ? ' bit' : ' bits') : o.note, { 'text-anchor': 'end', class: n ? 'k-t-c' : 'k-t-muted', style: n ? '--c: var(--c2); font-weight: 600' : null });
      V.card(gg, x, y, w, 42, { fill: n ? 'viz-hot-soft' : plain ? null : 'viz-1', stroke: c || (plain ? null : 'viz-3') });
      word(b, old, plain).forEach(function (line, r) {
        var step = (w - 12) / 8;
        line.forEach(function (q, i) { V.text(gg, x + 6 + step * (i + .5), y + 17 + r * 16, q.t, { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed' + (q.hot ? ' k-t-c' : ''), style: q.hot ? '--c: var(--c2); font-weight: 700' : q.mute ? 'fill: var(--ink-4)' : null }); });
      });
      return gg;
    }
    function wire(g, pts, hot, head) {      // đường gấp khúc có mũi tên
      var e = pts[pts.length - 1], q = pts[pts.length - 2], c = hot ? 'var(--c2)' : 'var(--viz-axis)', a = Math.atan2(e[1] - q[1], e[0] - q[0]), s = 8, tip = head === false ? e : [e[0] - s * .8 * Math.cos(a), e[1] - s * .8 * Math.sin(a)];
      V.el('path', { d: 'M' + pts.slice(0, -1).concat([tip]).map(function (p) { return p.join(','); }).join('L'), fill: 'none', class: hot ? 'k-dash-flow' : null, 'stroke-dasharray': hot ? '5 3' : null, style: { stroke: c }, 'stroke-width': hot ? 2 : 1.5, 'stroke-linejoin': 'round' }, g);
      if (head !== false) V.el('path', { d: 'M' + e + 'L' + [e[0] - s * Math.cos(a - .45), e[1] - s * Math.sin(a - .45)] + 'L' + [e[0] - s * Math.cos(a + .45), e[1] - s * Math.sin(a + .45)] + 'Z', style: { fill: c } }, g);
    }
    function xor(g, x, y, hot) { V.el('circle', { cx: x, cy: y, r: 10, style: { fill: 'var(--viz-card)', stroke: hot ? 'var(--c2)' : 'var(--viz-4)' }, 'stroke-width': 1.6 }, g); V.el('path', { d: 'M' + (x - 10) + ',' + y + 'h20M' + x + ',' + (y - 10) + 'v20', style: { stroke: hot ? 'var(--c2)' : 'var(--viz-4)' }, 'stroke-width': 1.6 }, g); }
    function cipher(g, x, y, w, t, hot) { V.el('rect', { x: x - w / 2, y: y - 14, width: w, height: 28, rx: 7, style: { fill: hot ? 'var(--c2)' : 'var(--viz-4)' } }, g); V.text(g, x, y + 4, t, { 'text-anchor': 'middle', class: 'k-t-fixed', style: 'fill: var(--viz-card); font-size: 12px; font-weight: 700' }); }

    var svg;
    function paint() {
      var s = now(), n = s.n, col = Math.max(156, Math.min(190, W / max)), lead = 26, w = Math.max(W, col * max + lead), bw = col - 16, act = document.activeElement, had = svg && svg.contains(act) ? act.getAttribute('data-i') : null;
      var x0 = (w - col * n - lead) / 2 + lead, top = 20 + (gcm ? mode !== 'GCM' ? 31 : dec ? 62 : 0 : 0), y1 = top + 42, yb = top + 178, H = 250 + (gcm ? 62 : 0), scroll = box.scrollLeft;
      box.replaceChildren();
      svg = V.svg(box, { w: w, h: H, label: mode + (dec ? ' decryption' : ' encryption') + ' of ' + n + ' blocks' + (s.k != null ? ', one bit flipped in block ' + (s.k + 1) : '') });
      if (w > W) { svg.style.width = w + 'px'; svg.style.maxWidth = 'none'; }
      var stream = mode === 'CTR' || mode === 'GCM', T = dec ? 'c' : 'p', B = dec ? 'p' : 'c', A = s.a, Z = s.b;
      function part(r, k, i) { return r[k].slice(16 * i, 16 * i + 16); }
      function ch(k, i) { return X.flips(part(A, k, i), part(Z, k, i)) > 0; }
      var wires = V.el('g', null, svg);
      V.range(n).forEach(function (i) {
        var x = x0 + i * col, cx = x + bw / 2, vx = stream ? x + bw * .3 : cx, ex = x + bw * .74, ht = ch(T, i), hb = ch(B, i), prev = i ? ch('c', i - 1) : false, mid = top + 108;
        var same = !dec && mode === 'ECB' && s.k == null ? V.range(i).filter(function (j) { return X.same(part(A, 'c', i), part(A, 'c', j)); })[0] : null;
        if (stream) {
          wire(wires, [[vx, y1], [vx, mid - 11]], ht); wire(wires, [[vx, mid + 10], [vx, yb - 20]], hb);
          V.text(wires, ex, top + 63, mode === 'GCM' ? 'counter ' + (i + 2) : i ? 'counter + ' + i : 'counter', { 'text-anchor': 'middle', class: 'k-t-muted k-t-fixed' });
          wire(wires, [[ex, top + 68], [ex, mid - 15]]); wire(wires, [[ex - 26, mid], [vx + 11, mid]]);
          cipher(wires, ex, mid, 52, 'AES'); xor(wires, vx, mid, ht);
        } else if (mode === 'ECB') { wire(wires, [[cx, y1], [cx, mid - 15]], ht); wire(wires, [[cx, mid + 14], [cx, yb - 20]], hb); cipher(wires, cx, mid, 64, dec ? 'AES⁻¹' : 'AES', ht); }
        else {
          var yx = dec ? top + 134 : top + 72, ye = dec ? top + 82 : top + 124, link = prev && dec || (!dec && prev);
          wire(wires, [[cx, y1], [cx, dec ? ye - 15 : yx - 11]], ht);
          wire(wires, dec ? [[cx, ye + 14], [cx, yx - 11]] : [[cx, yx + 10], [cx, ye - 15]], dec ? ht : ht || prev);
          wire(wires, dec ? [[cx, yx + 10], [cx, yb - 20]] : [[cx, ye + 14], [cx, yb - 20]], hb);
          cipher(wires, cx, ye, 64, dec ? 'AES⁻¹' : 'AES', dec ? ht : hb);
          if (i) { var gx = x - 8, sy = dec ? y1 + 9 : yb - 28; wire(wires, [[x - col + bw / 2, sy], [gx, sy], [gx, yx], [cx - 11, yx]], link); V.el('circle', { cx: x - col + bw / 2, cy: sy, r: 2.6, style: { fill: link ? 'var(--c2)' : 'var(--viz-axis)' } }, wires); }
          else { wire(wires, [[x - 6, yx], [cx - 11, yx]]); V.text(wires, x - 10, yx + 4, 'IV', { 'text-anchor': 'end', class: 'k-t-strong' }); }
          xor(wires, cx, yx, ht && !dec || prev);
        }
        var g = block(svg, x, top, bw, T.toUpperCase() + SUB[i + 1], part(Z, T, i), part(A, T, i), !dec, {});
        g.setAttribute('data-i', i);
        f.hot(g, { label: (s.k === i ? 'Undo the flipped bit in ' : 'Flip one bit in ') + (dec ? 'ciphertext' : 'plaintext') + ' block ' + (i + 1), pressed: s.k === i, x: cx, y: top + 21, w: bw, h: 44, on: function () { flip = flip === i ? null : i; pick.set(flip == null ? '' : String(flip)); paint(); } });
        block(svg, x, yb, bw, B.toUpperCase() + SUB[i + 1], part(Z, B, i), part(A, B, i), dec, { note: same != null ? '= C' + SUB[same + 1] : null });
      });
      if (mode === 'GCM') {
        var bad = dec && s.k != null, moved = s.k != null, cy = dec ? 24 : yb + 84, L = x0, Rr = x0 + n * col - 16, tw = 92;
        V.range(n).forEach(function (i) { var cx = x0 + i * col + bw / 2; wire(wires, dec ? [[cx, top - 20], [cx, cy + 14]] : [[cx, yb + 42], [cx, cy - 15]], ch('c', i)); });
        V.card(svg, L, cy - 14, Rr - L - tw - 22, 28, { fill: 'viz-2', stroke: 'viz-4' });
        V.text(svg, (L + Rr - tw - 22) / 2, cy + 4, 'GHASH' + (aad.length ? ' + associated data' : ''), { 'text-anchor': 'middle', class: 'k-t-strong k-t-fixed' });
        wire(svg, [[Rr - tw - 22, cy], [Rr - tw, cy]], moved);
        V.card(svg, Rr - tw, cy - 14, tw, 28, { fill: moved ? 'viz-hot-soft' : null, stroke: moved ? 'c2' : null });
        V.text(svg, Rr - tw / 2, cy + 4, dec ? bad ? 'tag ≠ sent ✗' : 'tag matches ✓' : 'tag ' + X.hex(Z.tag.slice(0, 3)) + '…', { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed' + (moved ? ' k-t-c' : ''), style: moved ? '--c: var(--c2); font-weight: 600' : null });
      }
      Kit.$$('button', pick).forEach(function (b, i) { b.setAttribute('aria-disabled', String(i > n)); });      // CTR, GCM không đệm: có khi ít hơn một khối
      box.scrollLeft = scroll;
      if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(f.fig);
      info.show(modes.indexOf(mode) * 4 + (dec ? 2 : 0) + (s.k != null ? 1 : 0));
      if (had != null) { var again = svg.querySelector('[data-i="' + had + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    f.draw(function (w) { W = w; paint(); });
  });
});
