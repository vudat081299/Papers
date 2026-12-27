/* masters-degree/big-data-storage-processing/js/football-data-platform-perf.js — hình viz-perf: đoán trước, đo sau; bốn phép đoán sai đứng đầu.
   Số: D.perf (trung vị các lần chạy trong results/bench/M*.csv), D.holds (đúng hay sai: summary.csv). Lời: texts "<mã>-q", "-bet", "-got", "-why".
   Mỗi phép: bars = [[nhãn, số, chữ]…]; bet = [hàng, số, chữ]: vạch đứt ở chỗ đã đoán; max: hết thang. */
FDP.figure('viz-perf', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, P = D.perf, on = 'M4', s1 = function (v) { return v.toFixed(v < 100 ? 1 : 0) + ' giây'; }, ms = function (v) { return Math.round(v) + ' ms'; }, vars;
  function sec(names, key) { return names.map(function (n, i) { return [n, P[key][i], s1(P[key][i])]; }); }
  var T = {
    M4: { bars: [['400 file nhỏ', P.M4[0], s1(P.M4[0])], ['4 file gộp', P.M4[1], s1(P.M4[1])]], bet: [0, P.M4[1] * 1.08, 'đoán: dài hơn 4 file gộp'] },
    M6: { bars: sec(['Ghép mọi cặp cùng hiệp', 'Chia ngăn 5 giây rồi ghép'], 'M6'), top: [['Cặp phải so, ghép thẳng', P.M6pairs[0], '400 triệu'], ['Cặp phải so, chia ngăn', P.M6pairs[1], (P.M6pairs[1] / 1e6).toFixed(1) + ' triệu']], bet: [1, null, ''] },
    M12: { bars: sec(['1 trận cùng lúc', '12 trận cùng lúc'], 'M12'), bet: [1, P.M12[0], 'đoán: bằng 1 trận'] },
    M2: { bars: sec(['1 máy làm', '2 máy làm', '3 máy làm'], 'M2'), bet: [2, P.M2[0] / 3, 'đoán: một phần ba'] },
    M3: { bars: sec(['JSON', 'Parquet'], 'M3'), bet: [1, P.M3[0] / 5, 'đoán: dưới một phần năm'] },
    M10: { bars: sec(['Spark, ba máy', 'DuckDB, một máy'], 'M10'), bet: [1, P.M10[0], 'đoán: ngắn hơn hẳn'] },
    M9: { bars: sec(['MapReduce', 'Spark'], 'M9'), bet: [1, P.M9[0], 'đoán: ngắn hơn, không xa'] },
    M14: { bars: sec(['Đọc lại đĩa mỗi vòng', 'Giữ trong RAM'], 'M14'), bet: [1, P.M14[0], 'đoán: ngắn hơn hẳn'] },
    M1: { bars: sec(['Một phần tư dữ liệu', 'Một nửa', 'Tất cả'], 'M1'), bet: null },
    M13: { bars: ['Màn trước trận', 'Từng pha làm chứng', 'Một trận theo phút'].map(function (n, i) { return [n, P.M13[i], ms(P.M13[i])]; }), max: 112, bet: [0, 100, 'đoán: dưới 100 ms'] },
    M11: { bars: P.M11.map(function (r) { return [r[0].toLocaleString('en-US') + ' khung mỗi giây', r[1], s1(r[1])]; }), bet: null }
  };
  var WRONG = ['M4', 'M6', 'M12', 'M2'], REST = ['M3', 'M10', 'M9', 'M14', 'M1', 'M13', 'M11'], btns = {};
  vars = { x2: (P.M2[0] / P.M2[2]).toFixed(1), eff: Math.round(P.M2[0] / P.M2[2] / 3 * 100), x4: (P.M4[1] / P.M4[0]).toFixed(1), l400: Math.round(P.M4load[0]), l4: Math.round(P.M4load[1]), pairs: Math.round(P.M6pairs[0] / P.M6pairs[1]), x6: (P.M6[0] / P.M6[1]).toFixed(1), x12: (P.M12[1] / P.M12[0]).toFixed(1), late: P.M12late[0].toFixed(1), late12: P.M12late[1].toFixed(1),
    x3: Math.round(P.M3[0] / P.M3[1]), x9: Math.round(P.M9[0] / P.M9[1]), x10: (P.M10[0] / P.M10[1]).toFixed(1), x14: (P.M14[0] / P.M14[1]).toFixed(1), x1: (P.M1[2] / P.M1[0]).toFixed(1), top: (Math.round(P.M11[2][0] / 100) * 100).toLocaleString('en-US'), max13: Math.round(Math.max.apply(0, P.M13)) };
  function pick(c) { on = c; Object.keys(btns).forEach(function (q) { btns[q].setAttribute('aria-pressed', String(q === c)); }); words(); draw(); }
  function row(c) {
    var bet = h('small'), got = h('small'), q = h('b');
    ctx.say(q, c + '-q', vars); ctx.say(bet, c + '-bet', vars); ctx.say(got, c + '-got', vars);
    btns[c] = h('button', { class: 'fdp-bet', type: 'button', 'aria-pressed': String(c === on) }, [q, h('span', null, [h('i', null, 'Đoán'), bet]), h('span', { class: 'is-got' }, [h('i', null, 'Đo'), got])]);
    btns[c].addEventListener('click', function () { pick(c); });
    return btns[c];
  }
  function chip(c) {
    btns[c] = h('button', { class: 'k-btn k-btn--sm', type: 'button', 'aria-pressed': String(c === on) }); ctx.say(btns[c], c + '-q', vars);
    btns[c].addEventListener('click', function () { pick(c); });
    return btns[c];
  }
  var q = h('p', { class: 'fdp-team' }), say = h('p', { class: 'fdp-say', 'aria-live': 'polite' }), box = h('div'), why = h('p', { class: 'fdp-note' }), right = h('p', { class: 'fdp-team' }), left = h('div', { class: 'fdp-bets' }, WRONG.map(row));
  ctx.say(right, 'right', vars);
  ctx.stage.append(h('div', { class: 'fdp-perf' }, [left, h('div', { class: 'k-viz__card' }, [q, say, box, why])]), right, h('div', { class: 'k-btns fdp-chips' }, REST.map(chip)));
  function words() { ctx.say(q, on + '-bet', vars); q.prepend('Đoán: '); ctx.say(say, on + '-got', vars); say.firstChild && (say.classList.toggle('is-hot', D.holds[on].indexOf('sai') === 0)); ctx.say(why, on + '-why', vars); }
  function bars(svg, list, w, y, max, bet, hot) {
    var X = V.linear([0, max], [0, w - 74]);
    list.forEach(function (b, i) {
      var by = y + i * 42 + 16, W = Math.max(2, X(b[1])), sel = hot === i, mine = bet && bet[0] === i && bet[1] != null;
      V.text(svg, 0, by - 4, b[0], null);
      V.el('rect', { x: 0, y: by, width: X(max), height: 17, rx: 3, fill: 'var(--viz-grid)', 'fill-opacity': .6 }, svg);
      V.el('rect', { x: 0, y: by, width: W, height: 17, rx: 3, fill: sel ? 'var(--viz-hot)' : 'var(--viz-3)' }, svg);
      V.text(svg, w, by + 14, b[2], { class: 'k-t-strong', 'text-anchor': 'end' });
      if (!mine) return;
      var x = X(bet[1]), end = x > w * .5;
      V.el('line', { x1: x, x2: x, y1: by - 5, y2: by + 22, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
      V.text(svg, x + 4, by - 7, bet[2], { class: 'k-t-muted k-t-halo', 'text-anchor': end ? 'end' : 'start' });
    });
  }
  function draw() {
    var t = T[on], w = V.innerW(box, 230, 460), bad = D.holds[on].indexOf('sai') === 0, hot = bad ? { M4: 1, M6: 1, M12: 1, M2: 2 }[on] : -1, m = function (l) { return Math.max.apply(0, l.map(function (b) { return b[1]; })); };
    V.clear(box);
    var svg = V.svg(box, { w: w, h: 178, minFont: true, label: (t.top || []).concat(t.bars).map(function (b) { return b[0] + ' ' + b[2]; }).join('; ') }), y = t.top ? 0 : t.bars.length === 2 ? 28 : 14;
    if (t.top) { bars(svg, t.top, w, 0, m(t.top), null, -1); y = 90; }
    bars(svg, t.bars, w, y, t.max || Math.max(m(t.bars), t.bet && t.bet[1] || 0) * 1.02, t.bet, hot);
  }
  words(); draw(); V.onResize(box, draw);
  V.hold([q, say, why], function (snap) { var a = on; Object.keys(T).forEach(function (c) { on = c; words(); snap(); }); on = a; words(); });
});
