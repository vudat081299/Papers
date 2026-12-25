/* viz/token-steps.js — hàng token theo thời gian: dãy token đang có ở một bước, và bậc thang các bước × các token (sinh token, KV cache).
   V.tokenRow(svg, n, at, {y, width}): dãy n token trên một hàng, at(i) → [chữ, trạng thái]. Hết chỗ thì phần đầu gộp thành một ô "+k", token mới nhất luôn hiện.
     Trạng thái: 'now' đang tính (màu điểm c2), 'cached' đã có sẵn (ngọc), 'new' vừa sinh (viền đứt), 'idle' chưa tới lượt. 'now', 'cached' có vạch màu dưới ô. Cao 32px kể từ y (mặc định 2).
   V.tokenSteps(svg, {prompt, steps, at, from, y, height, maxRow, maxCell}) → {bottom}: hàng = bước (1…steps), cột = token; ở bước r chuỗi vào có prompt + r − 1 token.
     at: bước đang đứng, hàng sau nó để trống. from(r, len) → cột đầu tiên phải tính ở bước r, mặc định như KV cache: bước 1 tính cả prompt, sau đó chỉ token cuối; () => 0: tính lại hết.
     Ô màu điểm: tính ở bước ấy (bước càng mới càng đậm); ô ngọc: đọc lại (càng đậm: đã đọc càng nhiều lần). Ô nhỏ quá thì vẽ đoạn liền thay cho từng ô.
     y: đỉnh bậc thang (chữ "step" nằm ngay trên), height: chiều cao tối đa của các hàng, maxRow (18), maxCell (40): cỡ ô lớn nhất; dưới đó cần 34px cho hai nhãn prompt, generated.
   Chú giải: V.legend với màu c2, viz-3 và {kind: 'masked', color: 'viz-3'} cho 'new'.
   Gọi sau V.svg(…, {minFont: true}), vẽ theo bề rộng svg.W; đổi cỡ, đổi bước: V.clear rồi gọi lại. */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  var LOOK = { idle: ['viz-card', 'viz-edge', 'ink'], now: ['viz-hot-soft', 'c2', 'c2'], cached: ['viz-1', 'viz-3', 'viz-4'], 'new': ['viz-card', 'viz-4', 'ink'] };

  V.tokenRow = function (svg, n, at, o) {
    o = Object.assign({ y: 2, width: svg.W }, o);
    var g = V.el('g', null, svg), k = V.fontK(svg), PAD = 7, GAP = 4, H = 24, items = [], used = 0, x = 0, i, c;
    function chip(text, s) {
      var e = V.el('g', null, g), tx = V.text(e, 0, 0, text, { 'text-anchor': 'middle', class: 'k-t-mono', style: 'font-weight: 600; fill: ' + (LOOK[s][2] === 'ink' ? 'var(--ink-2)' : V.textColor(LOOK[s][2])) });
      return { g: e, t: tx, s: s, w: Math.max(18, V.textBox(tx).w + 2 * PAD) };
    }
    for (i = n - 1; i >= 0; i--) {      // từ token mới nhất ngược về đầu, chừa chỗ cho ô "+k"
      c = chip.apply(null, at(i));
      if (used + c.w + (i ? 2 * PAD + 8 * k * (String(i).length + 1) + GAP : 0) + 1 > o.width) { c.g.remove(); break; }
      items.unshift(c); used += c.w + GAP;
    }
    if (i >= 0) items.unshift(chip('+' + (i + 1), at(0)[1]));
    items.forEach(function (c) {
      var L = LOOK[c.s], fresh = c.s === 'new';
      c.g.insertBefore(V.card(c.g, x + 1, o.y, c.w - 1, H, { r: 6, shadow: false, fill: L[0], stroke: L[1], width: c.s === 'idle' ? 1 : 1.25, dash: fresh ? '4 3' : null, class: fresh ? 'k-dash-flow' : null }), c.t);
      c.t.setAttribute('x', x + c.w / 2); c.t.setAttribute('y', o.y + H / 2 + V.textBox(c.t).dy);
      if (c.s === 'now' || c.s === 'cached') V.el('rect', { x: x + 4, y: o.y + H + 4, width: c.w - 7, height: 3.5, rx: 1.75, fill: V.css(L[1]) }, c.g);
      x += c.w + GAP;
    });
    return g;
  };

  V.tokenSteps = function (svg, o) {
    o = Object.assign({ prompt: 1, steps: 1, y: 18, height: 128, maxRow: 18, maxCell: 40 }, o);
    var first = o.from || function (r, len) { return r > 1 ? len - 1 : 0; };
    var P = o.prompt, T = o.steps, t = o.at == null ? T : o.at, Y = o.y;
    var g = V.el('g', null, svg), k = V.fontK(svg), L = 8 + 20 * k, n = P + T - 1, W = Math.min(svg.W - L, n * o.maxCell), cw = W / n, rh = Math.min(o.height / T, o.maxRow);
    var fine = cw >= 6 && rh >= 4.5;                    // đủ chỗ vẽ từng ô: bước nguyên điểm ảnh
    if (fine) { cw = Kit.px(cw); rh = Kit.px(rh); W = n * cw; }
    var gx = fine ? Math.min(3, cw * .16) : 0, gy = fine ? Math.min(3, rh * .2) : -.4, rx = fine ? Math.min(3, cw / 4, rh / 4) : 0;
    var none = { fill: V.tint('viz-grid', 75) }, jade = ['viz-1', 'viz-2', 'viz-3', 'viz-4'];
    function heat(a) { var u = Kit.clamp(a, 0, 1) * 2.2 + .6, i = Math.min(2, Math.floor(u)); return 'color-mix(in oklab, ' + V.css(jade[i + 1]) + ' ' + Math.round((u - i) * 100) + '%, ' + V.css(jade[i]) + ')'; }
    function rect(a, b, r, attrs) { if (b > a) V.el('rect', Object.assign({ x: (L + a * cw).toFixed(2), y: (Y + r * rh).toFixed(2), width: Math.max(.6, (b - a) * cw - gx).toFixed(2), height: Math.max(.6, rh - gy).toFixed(2), rx: rx }, attrs), g); }
    for (var r = 0; r < T; r++) {
      var len = P + r, from = first(r + 1, len), on = r < t, hot = { fill: V.tint('c2', Math.round(42 + 58 * Math.pow((r + 1) / Math.max(1, t), 2))) };
      if (!fine) {
        if (!on) { rect(0, n, r, none); continue; }
        rect(0, from, r, { fill: V.grad(g, [[0, heat(1)], [1, heat(0)]], [L, 0, L + (P + t) * cw, 0]) }); rect(len, n, r, none); rect(Math.min(from, len - 2 / cw), len, r, hot);
      } else for (var i = 0; i < n; i++) rect(i, i + 1, r, !on || i >= len ? none : i >= from ? hot : { fill: heat((r - Math.max(0, i - P + 1)) / Math.max(4, T - 1)) });
    }
    [1, t > 1 + 11 * k / rh && t < T - 11 * k / rh ? t : 0, T].filter(function (v, i, a) { return v && a.indexOf(v) === i; }).forEach(function (v) {
      V.text(g, L - 6, Y + (v - .5) * rh + 4 * k, v, { 'text-anchor': 'end', class: 'k-t-mono' + (v === t ? ' k-t-c' : ''), style: v === t ? '--c: var(--c2); font-weight: 650' : null });
    });
    /* Dưới bậc thang: phần nào của chuỗi là prompt, phần nào sinh ra. */
    var yb = Y + rh * T + 5, xp = L + P * cw - gx / 2;
    [[L, xp - 2, Kit.t('prompt')], [xp + 2, L + W - gx, Kit.t('generated')]].forEach(function (s) {
      if (s[1] - s[0] < 3) return;
      V.el('path', { d: 'M' + s[0] + ',' + yb + 'v3H' + s[1] + 'v-3', fill: 'none', stroke: 'var(--viz-axis)' }, g);
      var mid = (s[0] + s[1]) / 2, tx = V.text(g, mid, yb + 7 + 10 * k, s[2], { 'text-anchor': 'middle', class: 'k-t-muted' }), w = V.textBox(tx).w / 2;
      tx.setAttribute('x', Kit.clamp(mid, L + w - 14, svg.W - w));
    });
    V.text(g, 0, Y - 7, Kit.t('step'), { class: 'k-t-muted' });
    return { bottom: Y + rh * T };
  };
})(window.Kit);
