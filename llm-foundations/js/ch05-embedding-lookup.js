/* ch05-embedding-lookup.js — "Embedding = tra một hàng của E" (chương 05, mục #mechanism).
   Từ điển đồ chơi 5 token (ID 0–4), E là 5 × 2 lấy đúng các vector đặt tay của mục #embedding.
   Chọn một ID → o (one-hot, vẽ thành cột: mỗi số đứng cạnh hàng nó nhân) · E (5 × 2) = đúng hàng ID của E; dải nối hàng ấy sang thẻ e.
   Màu: thang ngọc / san hô theo dấu, chàm cho thứ đang chọn. Thêm máy tính số parameter V × d_model.
   Kiểm: 50,000 × 768 = 38,400,000 (Tự kiểm tra, câu 2); 50,257 × 12,288 = 617,558,016 ≈ 617.6 triệu (Deep dive, GPT-3). */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var fig = document.getElementById('viz-embedding-lookup');
  if (!fig) return;
  var V = Kit.viz, h = Kit.h;
  V.ui(fig, {
    head: V.ui.btns([{ label: 'Reset', act: 'reset', ghost: true }]),
    ui: [['div.k-controls', ['label.k-control', ['span.k-control__label', 'Size of E'], ['select.k-select', { 'data-size': '', 'aria-label': 'Embedding matrix size' },
      ['option', { value: 'toy' }, 'Toy: V = 5, d = 2'], ['option', { value: 'quiz' }, 'V = 50,000, d = 768'], ['option', { value: 'gpt3' }, 'GPT-3 175B: V = 50,257, d = 12,288']]]],
      V.ui.readouts([['id', 'Token → ID'], ['row', 'Row picked'], ['size', 'V × d'], ['params', 'Parameters']])]
  });
  var q = function (s) { return fig.querySelector(s); };
  var out = function (k) { return q('[data-k="' + k + '"]'); };
  var stage = q('[data-stage]');
  var TOK = ['vua', 'nữ hoàng', 'đàn ông', 'phụ nữ', 'quả táo'];
  var E = [[3, 3], [3, 1], [1, 3], [1, 1], [-2, -1]];
  var st = { id: 1 };

  var pick = h('div', { class: 'k-tokens k-mt-0 k-mb-0', role: 'group', 'aria-label': 'Pick a token' });
  var btns = TOK.map(function (t, i) {
    var b = h('button', { type: 'button', class: 'k-token k-token--plain', style: '--c: var(--c3)', 'aria-pressed': 'false' }, [t, h('small', null, 'ID ' + i)]);
    b.addEventListener('click', function () { st.id = i; paint(); });
    pick.appendChild(b);
    return b;
  });
  stage.appendChild(pick);
  var box = stage.appendChild(h('div', { style: 'margin-top: var(--s4)' })), TOP = 9;   // |số| ứng với màu đậm nhất của hàng mờ; hàng đang chọn dùng 4
  /* Cột one-hot o → hàng của E có khung → dải mở ra thẻ e. Vẽ ở bề rộng thật. */
  function draw() {
    var W = V.innerW(box, 240), slim = W < 520, tiny = W < 300, rh = 34, ch = 30, y0 = 34, i = st.id;
    var nameW = tiny ? 58 : slim ? 66 : 92, oW = tiny ? 24 : slim ? 28 : 36, cw = tiny ? 34 : slim ? 40 : 96, eW = tiny ? 36 : slim ? 42 : 72, g1 = tiny ? 14 : slim ? 20 : 34, flare = slim ? Math.max(24, W - (nameW + oW + g1 + 2 * cw + 24 + eW + 2)) : 150, eh = 44;
    var full = nameW + 10 + oW + g1 + 2 * cw + 14 + flare + eW, x = Math.max(0, (W - full - (slim ? 0 : 40)) / 2);
    V.clear(box);
    var svg = V.svg(box, { w: W, h: y0 + 5 * rh + 12, minFont: true, label: 'One-hot vector with a 1 at position ' + i + ' picks row ' + i + ' of E, so e = (' + E[i].join(', ') + ')' });
    Kit.snap(svg, rh);
    var xo = x + nameW + 10, xE = xo + oW + g1, xR = xE + 2 * cw + 8, xe = xR + 6 + flare, yi = y0 + i * rh, my = y0 + 2.5 * rh - 2, on = V.css('c3');
    var mid = { 'text-anchor': 'middle', 'pointer-events': 'none' }, put = function (tx, ty, t, cls, a) { return V.text(svg, tx, ty, t, Object.assign({ class: cls }, mid, a)); };
    function cell(cx, cy, w, hh, v, top, cls) {
      var fill = v == null ? V.colors(svg).grid : V.div(v / top, svg);
      V.el('rect', { class: 'k-cell', x: cx + 1.5, y: cy + 1.5, width: w - 3, height: hh - 3, rx: 5, fill: fill }, svg);
      put(cx + w / 2, cy + hh / 2 + 4.5, V.minus(String(v == null ? 0 : v)), 'k-t-mono', { style: { fill: V.inkOn(fill), fontSize: '13px', fontWeight: cls ? 700 : 500 } });
    }
    put(xo + oW / 2, 12, 'o', 'k-t-strong');
    put(xE + cw, 12, slim ? 'E · V × d' : 'E · V × d = 5 × 2', 'k-t-strong');
    put(xe + eW / 2, my - eh - 14, 'e', 'k-t-strong');
    [0, 1].forEach(function (d) { put(xE + (d + .5) * cw, 28, 'dim ' + (d + 1), 'k-t-muted'); });
    TOK.forEach(function (t, r) {
      var y = y0 + r * rh, sel = r === i;
      V.text(svg, x + nameW, y + ch / 2 + 5, t, { 'text-anchor': 'end', class: sel ? 'k-t-strong' : 'k-t-muted', style: sel ? { fill: V.textColor('c3') } : null });
      if (sel) { V.el('rect', { x: xo + 1.5, y: y + 1.5, width: oW - 3, height: ch - 1, rx: 5, fill: on }, svg); put(xo + oW / 2, y + ch / 2 + 5, '1', 'k-t-mono', { style: { fill: 'var(--viz-card)', fontSize: '13px', fontWeight: 700 } }); }
      else cell(xo, y, oW, ch + 2, null);
      E[r].forEach(function (v, d) { cell(xE + d * cw, y, cw, ch + 2, v, sel ? 4.5 : TOP, sel); });
    });
    V.bracket(svg, xE - 8, y0 - 3, 2 * cw + 16, 5 * rh + 4);
    V.el('path', { class: 'k-dash-flow', d: 'M' + (xo + oW + 2) + ',' + (yi + 16) + 'H' + (xE - 5), stroke: on, 'stroke-width': 1.5, 'stroke-dasharray': '3 3' }, svg);
    V.ribbon(svg, [xE + 2 * cw + 3, yi - 1, yi + ch + 3], [xe, my - eh - 5, my + eh + 5], { color: 'c3', from: .32, to: .07 });
    V.el('rect', { x: xE - 3, y: yi - 1, width: 2 * cw + 6, height: ch + 4, rx: 7, fill: 'none', stroke: on, 'stroke-width': 2.25 }, svg);
    V.card(svg, xe, my - eh - 5, eW, 2 * eh + 10, { stroke: 'c3', width: 1.5, r: 8 });
    E[i].forEach(function (v, d) { cell(xe + 5, my - eh + d * eh, eW - 10, eh, v, 4.5, true); if (!slim) V.text(svg, xe + eW + 8, my - eh + (d + .5) * eh + 4, 'dim ' + (d + 1), { class: 'k-t-muted' }); });
    /* Chạm vào hàng nào cũng chọn hàng ấy (bàn phím: các nút token phía trên). */
    TOK.forEach(function (_, r) {
      V.el('rect', { x: x, y: y0 + r * rh, width: xR - x, height: rh, fill: 'transparent', style: 'cursor: pointer' }, svg).addEventListener('click', function () { st.id = r; paint(); });
    });
  }

  var presets = {
    toy: { V: 5, d: 2 },
    quiz: { V: 50000, d: 768 },
    gpt3: { V: 50257, d: 12288 }
  };
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function human(n) {
    if (n >= 1e9) return V.fmt(n / 1e9, 2) + 'B';
    if (n >= 1e6) return V.fmt(n / 1e6, 1) + 'M';
    if (n >= 1e3) return V.fmt(n / 1e3, 1) + 'K';
    return String(n);
  }
  var sel = q('select[data-size]');
  function paint() {
    var i = st.id;
    draw();
    btns.forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i)); });
    out('id').textContent = TOK[i] + ' → ' + i;
    out('row').textContent = V.minus('E[' + i + ', :] = (' + E[i].join(', ') + ')');
    var p = presets[sel.value], n = p.V * p.d;
    out('size').textContent = group(p.V) + ' × ' + group(p.d);
    out('params').textContent = group(n) + (sel.value === 'gpt3' ? ' (~0.35% of 175B)' : n >= 1e3 ? ' ≈ ' + human(n) : '');
  }
  sel.addEventListener('change', paint);
  q('[data-act=reset]').addEventListener('click', function () { st.id = 1; sel.value = 'toy'; paint(); });
  paint();
  V.onResize(box, draw); V.onTheme(draw);
  V.hold(q('.k-readouts'), { id: 'nữ hoàng → 1', row: 'E[4, :] = (−2, −1)', size: '50,257 × 12,288', params: '617,558,016 (~0.35% of 175B)' });
});
