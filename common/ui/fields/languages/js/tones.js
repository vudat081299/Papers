/* fields/languages/js/tones.js — đường thanh điệu trên thang Chao 1–5, mỗi thanh một ô; chọn một thanh thì nó hiện nét đứt ở các ô khác để so. figure.k-viz.k-lang-tones.
   JSON: { "lang": "zh-CN", "tones": [{ "name": "Tone 3", "syllable": "mǎ", "word"?: "{马|mǎ}", "contour": "214" | ["35", "214"] (nhiều âm tiết), "gloss"?: "ngựa", "text"?: "mô tả", "say"?: "马" }], "compare"?: tên thanh chọn sẵn }
   contour: chữ số Chao, 5 cao nhất; ˀ (hoặc ?) giữa hai số là chỗ thanh hầu tắc, ở cuối là âm bị ngắt. */
Kit.define('lang-tones', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse, B = Kit.langBase;

  /** Đường trơn qua các bậc: hai bậc là đoạn thẳng, đổi chiều ở giữa thì đáy (đỉnh) tròn. Trả {d: [đường từng đoạn liền], cuts: [điểm tắc], end} */
  function curve(c, x0, x1, y) {
    var L = c.levels, n = L.length, xs = L.map(function (_, i) { return x0 + (x1 - x0) * (n === 3 && L[1] < L[0] && L[1] < L[2] ? [0, .42, 1][i] : i / (n - 1)); }), ys = L.map(y);
    var m = ys.map(function (v, i) {
      if (!i) return (ys[1] - v) / (xs[1] - xs[0]);
      if (i === n - 1) return (v - ys[i - 1]) / (xs[i] - xs[i - 1]);
      var a = v - ys[i - 1], b = ys[i + 1] - v; return a * b <= 0 ? 0 : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1]);
    });
    function at(i, t) { var h = xs[i + 1] - xs[i], t2 = t * t, t3 = t2 * t; return [xs[i] + h * t, (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1]]; }
    var parts = [], run = [], cuts = [];
    for (var i = 0; i < n - 1; i++) for (var s = 0; s <= 16; s++) {
      if (i && !s) continue;
      var t = s / 16, cut = c.breaks.indexOf(i) >= 0;
      if (cut && t > .4 && t < .6) { if (run.length) { parts.push(run); run = []; } if (s === 8) cuts.push(at(i, .5)); continue; }
      run.push(at(i, t));
    }
    parts.push(run);
    return { d: parts.map(function (r) { return 'M' + r.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L'); }), cuts: cuts, end: [xs[n - 1], ys[n - 1]] };
  }

  return Kit.dataFigure.module('k-lang-tones', function (f) {
    var d = f.data, cur = null, svg;
    f.need(Array.isArray(d.tones) && d.tones.length, 'Cần "tones": danh sách thanh điệu.');
    f.need(d.tones.every(function (t) { return t && (t.name || t.syllable); }), 'Mỗi thanh cần "name" hoặc "syllable".');
    function title(t) { return t.name || t.syllable; }
    var tones = d.tones.map(function (t) {
      var cs = [].concat(t.contour == null ? '' : t.contour).map(P.contour);
      return { o: t, c: cs, num: [].concat(t.contour).join(' ').replace(/\?/g, 'ˀ') };
    });
    if (d.compare != null) d.tones.forEach(function (t, i) { if (t.name === d.compare) cur = i; });
    var info = f.info(d.tones.map(function (t, i) { return { title: title(t), tag: tones[i].num, text: [t.word || t.gloss ? (t.word ? P.plain(t.word) : t.syllable || t.name) + (t.gloss ? ' “' + t.gloss + '”' : '') + '.' : '', t.text || ''].join(' ').trim() }; }), 'Bấm một thanh để so với các thanh khác.');
    var says = Kit.h('div', { class: 'k-lang-tones__says' }, d.tones.map(function (t) { return B.say(t.say || P.plain(t.word || t.syllable || t.name), d.lang, 'Listen: ' + title(t)); }));
    var foot = Kit.h('div', { class: 'k-lang-tones__foot' }, [info, says]);
    V.ui(f.fig, { ui: foot });
    var W = 0;
    function paint() {
      var n = tones.length, most = Math.max.apply(null, tones.map(function (t) { return t.c.length; })), minW = most > 1 ? 100 : 84, ax = 22, gap = 14;
      var per = n; while (per > 1 && (W - ax - gap * (per - 1)) / per < minW) per--;
      if (per < n && per > n / 2) per = Math.ceil(n / 2);
      var pw = Math.min(190, (W - ax - gap * (per - 1)) / per), ph = 104, rowH = ph + 78, rows = Math.ceil(n / per), x00 = ax + (W - ax - (pw * per + gap * (per - 1))) / 2, H = rows * rowH + 6;
      var had = svg && svg.contains(document.activeElement) ? +document.activeElement.getAttribute('data-i') : null;
      if (svg) svg.remove();
      svg = V.svg(f.stage, { w: W, h: H, label: 'Tone contours: ' + tones.map(function (t) { return title(t.o) + ' ' + t.num; }).join(', '), minFont: true });
      tones.forEach(function (t, i) {
        var col = i % per, x = x00 + col * (pw + gap), top = 8 + Math.floor(i / per) * rowH, on = cur === i, y = function (v) { return top + 12 + (5 - v) * (ph - 24) / 4; };
        if (!col) [1, 3, 5].forEach(function (v) { V.text(svg, x - 9, y(v) + 4, String(v), { 'text-anchor': 'end', class: 'k-t-muted' }); });
        var g = V.el('g', { class: 'k-lang-tones__cell' + (on ? ' is-on' : ''), 'data-i': i }, svg);
        V.el('rect', { x: x, y: top, width: pw, height: ph, rx: 10 }, g);
        [1, 2, 3, 4, 5].forEach(function (v) { V.el('path', { d: 'M' + (x + 1) + ' ' + y(v) + 'H' + (x + pw - 1), stroke: V.css('viz-grid'), 'stroke-width': v === 3 ? 1.6 : 1 }, g); });
        function draw(tt, o) {
          var m = tt.c.length, a = x + 14, sp = (pw - 28 - (m - 1) * 14) / m;
          tt.c.forEach(function (c, k) {
            var q = curve(c, a + k * (sp + 14), a + k * (sp + 14) + sp * (c.stop ? .62 : 1), y);   // âm bị ngắt thì ngắn
            q.d.forEach(function (p) { V.el('path', { d: p, fill: 'none', stroke: V.css(o.color), 'stroke-width': o.w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': o.dash || null }, g); });
            if (o.dash) return;
            q.cuts.forEach(function (p) { V.text(g, p[0] + (c.levels[0] > c.levels[1] ? 6 : -6), p[1] - 7, 'ʔ', { 'text-anchor': 'middle', class: 'k-lang-tones__q' }); });
            if (c.stop) V.el('path', { d: 'M' + (q.end[0] + 5) + ' ' + (q.end[1] - 8) + 'v16', stroke: V.css(o.color), 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g);
          });
        }
        if (cur != null && !on && tones[cur].c.length === t.c.length) draw(tones[cur], { color: 'c2', w: 2, dash: '2 5' });
        draw(t, { color: on ? 'c2' : 'c1', w: 4 });
        V.text(g, x + pw / 2, top + ph + 27, t.o.syllable || '', { 'text-anchor': 'middle', class: 'k-lang-tones__syl', lang: d.lang || null });
        V.text(g, x + pw / 2, top + ph + 47, t.o.name || '', { 'text-anchor': 'middle', class: 'k-lang-tones__name' });
        V.text(g, x + pw / 2, top + ph + 63, t.num, { 'text-anchor': 'middle', class: 'k-t-mono' });
        f.hot(g, { label: [t.o.name, t.o.syllable].filter(Boolean).join(', ') + ', contour ' + t.num, pressed: on, x: x + pw / 2, y: top + (ph + 68) / 2, w: pw, h: ph + 68, on: function () { cur = on ? null : i; paint(); } });
        if (had === i) g.focus({ preventScroll: true });
      });
      info.show(cur); Kit.$$('.k-lang-say', says).forEach(function (b, i) { b.classList.toggle('is-cur', i === cur); });
    }
    f.draw(function (w) { W = w; paint(); }, { max: 900 });
  });
});
