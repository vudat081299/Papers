/* fields/cryptography/js/aes.js — AES state: trạng thái 4 × 4 trước và sau từng bước của từng vòng, đúng FIPS 197; bấm một ô để xem nó được tính thế nào. figure.k-viz.k-crypto-aes.
   JSON: { "key": hex 16 / 24 / 32 byte, "input": hex 16 byte | "text": 16 ký tự, "round"?: 1, "op"?: "SubBytes" | "ShiftRows" | "MixColumns" | "AddRoundKey", "cell"?: [hàng, cột] (từ 0) }
   Byte xếp theo cột như trong chuẩn: bốn byte đầu là cột 0. */
Kit.define('crypto-aes', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, OPS = ['SubBytes', 'ShiftRows', 'MixColumns', 'AddRoundKey'], M = [[2, 3, 1, 1], [1, 2, 3, 1], [1, 1, 2, 3], [3, 1, 1, 2]];
  var SAY = {
    SubBytes: 'Mỗi byte tra bảng S-box: hàng là chữ số hex đầu, cột là chữ số hex sau. Đây là bước phi tuyến duy nhất.',
    ShiftRows: 'Hàng r quay sang trái r ô. Bốn byte của một cột toả ra bốn cột khác nhau.',
    MixColumns: 'Mỗi cột nhân với một ma trận cố định trong GF(2⁸). Đổi một byte vào là đổi cả bốn byte ra. Vòng cuối bỏ bước này.',
    AddRoundKey: 'XOR với khoá của vòng, sinh ra từ khoá chính. Bước duy nhất dùng tới khoá.'
  };
  function hx(v) { return X.hex([v]); }

  return Kit.dataFigure.module('k-crypto-aes', function (f) {
    var d = f.data, key = C.bytes(f, { hex: d.key || '' }, 'key', [16, 24, 32]), input = d.input != null ? C.bytes(f, { hex: d.input }, 'input', 16) : C.bytes(f, d.text, 'text', 16);
    var T = X.trace(key, input), nr = T[T.length - 1].round, op = d.op || (d.round === 0 ? 'AddRoundKey' : 'SubBytes'), round = d.round == null ? 1 : d.round;
    f.need(OPS.indexOf(op) >= 0, '"op" là một trong ' + OPS.join(', ') + '.');
    function find(r, o) { for (var i = 0; i < T.length; i++) if (T[i].round === r && T[i].op === o) return i; return -1; }
    var cur = find(round, op);
    f.need(cur >= 0, 'Khoá ' + key.length * 8 + ' bit có vòng 0 tới ' + nr + '; vòng 0 chỉ có AddRoundKey, vòng ' + nr + ' không có MixColumns. Đang xin vòng ' + round + ', ' + op + '.');
    var sel = Array.isArray(d.cell) ? Kit.clamp(d.cell[0] | 0, 0, 3) + 4 * Kit.clamp(d.cell[1] | 0, 0, 3) : 0;

    var info = f.info(OPS.map(function (o) { return { title: o, text: SAY[o] }; }), '');
    var pick = f.choice({ label: 'Operation', options: OPS.map(function (o) { return [o, o]; }), value: op, onChange: function (o) { var i = find(T[cur].round, o); if (i < 0) pick.set(T[cur].op); else run.set(i); } });
    var how = h('p', { class: 'k-crypto-aes__how', role: 'status' });
    var run = C.steps(f, { n: T.length, value: cur, on: function (i) { cur = i; paint(); }, text: function (i) { return 'Round ' + T[i].round + ' of ' + nr + ', step ' + (i + 1) + ' / ' + T.length; } });
    var out = V.ui.readouts([['i', 'Input', X.hex(input)], ['o', 'Ciphertext', X.hex(T[T.length - 1].after)]]);
    pick.classList.add('k-btn-group--pairs');
    V.ui(f.fig, { head: run.btns, ui: [how, run.el, h('div', { class: 'k-crypto-aes__ops' }, pick), info, out] });

    var svg, W = 0, was = null, seen = -1;
    function tint(c) { return V.tint('viz-3', [10, 24, 38, 54][c]); }
    function sources(o, i) { return o === 'ShiftRows' ? [(i + 4 * (i % 4)) % 16] : o === 'MixColumns' ? [0, 1, 2, 3].map(function (k) { return i - i % 4 + k; }) : [i]; }
    function grid(x, y, q, vals, name, o) {
      var gc = Math.max(C.px(3), 2);
      V.text(svg, x + 2 * q, y - 9, name, { 'text-anchor': 'middle', class: 'k-t-strong' });
      vals.forEach(function (v, i) {
        var cx = x + (i >> 2) * q, cy = y + (i % 4) * q, on = o.on && o.on.indexOf(i) >= 0, g = V.el('g', { class: 'k-crypto-aes__cell' }, svg), sw = C.px(on ? 2 : 1) || 1;      // viền nằm trọn trong ô, đúng mép điểm ảnh
        V.el('rect', { x: cx + sw / 2, y: cy + sw / 2, width: q - gc - sw, height: q - gc - sw, rx: 5, style: { fill: on && o.out ? 'var(--viz-hot-soft)' : o.fill ? o.fill(i) : 'var(--viz-card)', stroke: on ? 'var(--c2)' : 'var(--viz-edge)', strokeWidth: sw } }, g);
        V.text(g, cx + (q - gc) / 2, cy + (q - gc) / 2 + 4.5, v, { 'text-anchor': 'middle', class: 'k-t-mono k-t-fixed', style: 'font-size: ' + (q >= 38 ? 14 : 12) + 'px; fill: var(--ink); font-weight: ' + (on ? 700 : 500) });
        if (o.hot) { g.setAttribute('data-i', o.hot + i); f.hot(g, { label: name + ', row ' + i % 4 + ', column ' + (i >> 2) + ': ' + v, pressed: on, x: cx + q / 2, y: cy + q / 2, w: q, h: q, on: function () { was = [cur, sel]; sel = o.pick ? o.pick(i) : i; paint(); was = null; } }); Kit.$('.k-hit', g).setAttribute('width', q); Kit.$('.k-hit', g).setAttribute('height', q); Kit.$('.k-hit', g).setAttribute('x', cx); Kit.$('.k-hit', g).setAttribute('y', cy); }
        if (o.from) slide(g, (o.from(i) >> 2) * q - (i >> 2) * q, 0);
      });
    }
    /** Vẽ từ chỗ (dx, dy) trượt về đúng chỗ. */
    function slide(el, dx, dy) { if (!dx && !dy) return; el.classList.add('k-crypto-slide'); el.style.setProperty('--dx', dx + 'px'); el.style.setProperty('--dy', dy + 'px'); }
    function arrow(x1, y1, x2, y2) { V.vector(svg, x1, y1, x2, y2, { color: 'viz-axis', width: 1.75 }); }
    function paint() {
      if (!W) return;
      var s = T[cur], o = s.op, src = sources(o, sel), wide = W >= 560, act = document.activeElement, had = svg && svg.contains(act) ? act.getAttribute('data-i') : null;
      var q = 4 * C.px((wide ? Math.min(46, (W - 130) / 12) : Math.min(44, (W - 34) / 8)) / 4), G = 4 * q, gap = wide ? Math.min(60, (W - 3 * G) / 2) : W - 2 * G > 60 ? 60 : W - 2 * G, H = wide ? G + 30 : 2 * G + 78;
      var x1 = C.px((W - (wide ? 3 * G + 2 * gap : 2 * G + gap)) / 2), x3 = x1 + C.px(wide ? 2 * G + 2 * gap : G + gap), x2 = wide ? x1 + G + C.px(gap) : C.px((W - G) / 2), y = 24, y2 = wide ? y : y + G + 48;
      f.stage.replaceChildren();
      svg = V.svg(f.stage, { w: W, h: H, label: 'AES state before and after ' + o + ', round ' + s.round });
      svg.style.width = W + 'px'; svg.style.maxWidth = 'none';      // tỉ lệ đúng 1: ô không lệch điểm ảnh
      svg.style.width = W + 'px'; svg.style.margin = '0 auto';      // đúng cỡ thật: không co giãn thì khe mới đều
      function col(i) { return tint(i >> 2); }
      grid(x1, y, q, s.before.map(hx), 'Before', { on: src, fill: col, hot: 'b', pick: function (i) { return o === 'ShiftRows' ? X.shift(V.range(16)).indexOf(i) : i; } });
      grid(x3, y, q, s.after.map(hx), 'After', { on: [sel], out: true, fill: function (i) { return col(sources(o, i)[0]); }, hot: 'a', from: o === 'ShiftRows' && seen >= 0 && seen !== cur ? function (i) { return sources(o, i)[0]; } : null });
      if (o === 'AddRoundKey') grid(x2, y2, q, s.key.map(hx), 'Round key ' + s.round, { on: [sel] });
      else if (o === 'MixColumns') grid(x2, y2, q, V.range(16).map(function (i) { return '0' + M[i % 4][i >> 2]; }), 'Matrix', { on: [0, 4, 8, 12].map(function (k) { return k + sel % 4; }) });
      else if (o === 'SubBytes') {
        var b = s.before[sel], u = G / 16, gp = C.px(u >= 9 ? 2 : 1) || 1;
        V.text(svg, x2 + G / 2, y2 - 9, 'S-box', { 'text-anchor': 'middle', class: 'k-t-strong' });
        X.SBOX.forEach(function (v, i) { V.el('rect', { x: x2 + (i & 15) * u, y: y2 + (i >> 4) * u, width: u - gp, height: u - gp, rx: 1.5, style: { fill: V.tint('viz-3', 8 + v / 255 * 72) } }, svg); });
        var pb = was && T[was[0]].op === o ? s.before[was[1]] : b;      // vạch dò trượt từ byte vừa xem
        slide(V.el('rect', { x: x2, y: y2 + (b >> 4) * u, width: G, height: u, rx: 2, style: { fill: 'none', stroke: 'var(--c2)' }, 'stroke-width': 1.25 }, svg), 0, ((pb >> 4) - (b >> 4)) * u);
        slide(V.el('rect', { x: x2 + (b & 15) * u, y: y2, width: u, height: G, rx: 2, style: { fill: 'none', stroke: 'var(--c2)' }, 'stroke-width': 1.25 }, svg), ((pb & 15) - (b & 15)) * u, 0);
        var tx = x2 + (b & 15) * u + u / 2, ty = y2 + (b >> 4) * u + u / 2;
        V.chip(svg, Kit.clamp(tx, x2 + 20, x2 + G - 20), ty < y2 + G / 2 ? ty + 21 : ty - 21, hx(X.SBOX[b]), { color: 'c2', solid: true });
        V.el('circle', { cx: tx, cy: ty, r: u / 2, style: { fill: 'var(--c2)' } }, svg);
      } else {
        V.text(svg, x2 + G / 2, y2 - 9, 'Rotate left', { 'text-anchor': 'middle', class: 'k-t-strong' });
        V.range(4).forEach(function (r) {
          var cy = y2 + q * (r + .5), on = r === sel % 4;
          V.text(svg, x2 + G - 4, cy + 4, r ? r + (r > 1 ? ' bytes' : ' byte') : 'stays', { 'text-anchor': 'end', class: 'k-t-fixed' + (on ? ' k-t-strong' : ''), style: 'font-size: 12px' });
          if (r) V.vector(svg, x2 + 8 + r * q * .62, cy, x2 + 4, cy, { color: on ? 'c2' : 'viz-4', width: 2 }); else V.el('circle', { cx: x2 + 10, cy: cy, r: 4, style: { fill: on ? 'var(--c2)' : 'var(--viz-4)' } }, svg);
        });
      }
      if (wide) { arrow(x1 + G + 7, y + G / 2, x2 - 7, y + G / 2); arrow(x2 + G + 7, y + G / 2, x3 - 7, y + G / 2); } else if (gap >= 26) arrow(x1 + G + 5, y + G / 2, x3 - 5, y + G / 2);
      seen = cur;
      how.replaceChildren.apply(how, formula(s, src));
      pick.set(o); pick.querySelectorAll('button').forEach(function (b, i) { b.setAttribute('aria-disabled', String(find(s.round, OPS[i]) < 0)); });
      info.show(OPS.indexOf(o));
      if (had) { var again = svg.querySelector('[data-i="' + had + '"]'); if (again) again.focus({ preventScroll: true }); }
    }
    /** Phép tính của ô đang chọn, bằng số thật. */
    function formula(s, src) {
      var v = hx(s.after[sel]), b = s.before, at = h('span', null, 'Row ' + sel % 4 + ', column ' + (sel >> 2)), body;
      if (s.op === 'SubBytes') body = 'S-box[' + hx(b[sel]) + '] = ' + v;
      else if (s.op === 'ShiftRows') body = v + ' comes from column ' + (src[0] >> 2);
      else if (s.op === 'AddRoundKey') body = hx(b[sel]) + ' ⊕ ' + hx(s.key[sel]) + ' = ' + v;
      else { var m = M[sel % 4]; body = m.map(function (k, i) { return '0' + k + '·' + hx(b[src[i]]); }).join(' ⊕ ') + ' = ' + m.map(function (k, i) { return hx(X.gmul(b[src[i]], k)); }).join(' ⊕ ') + ' = ' + v; }
      return [at, h('b', null, body)];
    }
    f.draw(function (w) { W = w; paint(); }, { max: 760 });
    run.start();
    V.hold(how, function (snap) { var was = how.innerHTML ? Array.from(how.childNodes) : []; how.replaceChildren(h('span', null, 'Row 0, column 0'), h('b', null, '02·d4 ⊕ 03·bf ⊕ 01·5d ⊕ 01·30 = b3 ⊕ da ⊕ 5d ⊕ 30 = 04')); snap(); how.replaceChildren.apply(how, was); });
  });
});
