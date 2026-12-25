/* fields/biology/js/cycle.js — vòng đời: các giai đoạn trên một vòng, cung tô theo bộ nhiễm sắc thể (2n / n). figure.k-viz.k-bio-cycle.
   JSON: { "stages": [{ "name", "text"?, "ploidy"?: "2n" | "n", "next"?: "Meiosis" (chuyện xảy ra trước giai đoạn sau) }] } — 3 đến 8 giai đoạn, theo chiều kim đồng hồ từ trên đỉnh. */
Kit.define('bio-cycle', function (Kit) {
  'use strict';
  var V = Kit.viz, WORD = { '2n': 'diploid', n: 'haploid' };
  return Kit.dataFigure.module('k-bio-cycle', function (f) {
    var S = f.data.stages || [], n = S.length, cur = 0, items = [], hub;
    f.need(n >= 3 && n <= 8, '"stages" cần từ ba đến tám giai đoạn.');
    S.forEach(function (s) { f.need(!s.ploidy || WORD[s.ploidy], '"' + s.name + '": "ploidy" phải là "2n" hoặc "n".'); });
    var ploid = S.some(function (s) { return s.ploidy; });
    var info = f.info(S.map(function (s, i) { return { title: s.name, tag: (i + 1) + ' / ' + n + (s.ploidy ? ' · ' + s.ploidy : ''), text: (s.text || '') + (s.next ? ' Tiếp theo: ' + s.next.toLowerCase() + '.' : '') }; }));
    function halve(t) {      // tên dài: hai dòng cân nhau
      var a = t.split(' '), best = [t];
      for (var i = 1; i < a.length; i++) { var l = [a.slice(0, i).join(' '), a.slice(i).join(' ')]; if (Math.max(l[0].length, l[1].length) < Math.max.apply(null, best.map(function (x) { return x.length; }))) best = l; }
      return best;
    }
    function wide(l) { return Math.max.apply(null, l.map(function (t) { return t.length; })) * 7.4 + 34; }
    function go(k) { cur = (k + n) % n; paint(); }
    function btn(t, k) { return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { go(cur + k); } }, t); }
    var box = Kit.h('div', { class: 'k-bio-cyc' });
    f.stage.appendChild(box);
    if (ploid) f.stage.appendChild(Kit.h('ul', { class: 'k-legend k-legend--stage k-legend--center', lang: 'en' }, ['2n', 'n'].map(function (p) { return Kit.h('li', null, [Kit.h('i', { class: 'k-swatch', style: '--c: var(--viz-' + (p === 'n' ? 'hot' : 3) + ')', 'aria-hidden': 'true' }), p + ', ' + WORD[p]]); })));
    V.ui(f.fig, { head: Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': 'Stage' }, [btn('Back', -1), btn('Next', 1)]), ui: info });
    function paint() {
      items.forEach(function (g, i) { g.setAttribute('aria-pressed', String(i === cur)); });
      hub[0].textContent = S[cur].name; hub[1].textContent = S[cur].ploidy ? S[cur].ploidy + ', ' + WORD[S[cur].ploidy] : (cur + 1) + ' / ' + n;
      info.show(cur);
    }
    f.draw(function (w) {
      var slim = w < 480, names = S.map(function (s) { return slim && s.name.length * 7.4 + 34 > w * .42 ? halve(s.name) : [s.name]; }), tall = names.some(function (l) { return l.length > 1; }) ? 46 : 34, longest = Math.max.apply(null, S.map(function (s) { return s.name.length; })) * 7.4 + 34, rx = slim ? w / 2 - 44 : Math.min(w / 2 - longest / 2 - 4, 250), ry = slim ? Math.max(150, n * 36) : Math.max(118, n * 24), cx = w / 2, cy = ry + 7 + tall / 2, focus = items.indexOf(document.activeElement);
      function pt(t) { var a = -Math.PI / 2 + t / n * 2 * Math.PI; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; }
      function arc(a, b) { var p = pt(a), q = pt(b); return 'M' + p[0] + ' ' + p[1] + 'A' + rx + ' ' + ry + ' 0 0 1 ' + q[0] + ' ' + q[1]; }
      function tone(s) { return s.ploidy === 'n' ? ' is-n' : ''; }
      box.replaceChildren();
      var svg = V.svg(box, { w: w, h: 2 * ry + 14 + tall, label: 'Life cycle: ' + S.map(function (s) { return s.name; }).join(', then ') + ', then back to ' + S[0].name, minFont: true });
      S.forEach(function (s, i) {
        var nx = S[(i + 1) % n];
        V.el('path', { class: 'k-bio-cyc__a' + tone(s), d: arc(i, i + .52) }, svg);
        V.el('path', { class: 'k-bio-cyc__a' + tone(nx), d: arc(i + .5, i + 1) }, svg);
      });
      var at = S.map(function (s, i) { var p = pt(i), W = wide(names[i]); return { W: W, H: names[i].length > 1 ? 46 : 34, y: p[1], x: Math.max(W / 2 + 2, Math.min(w - W / 2 - 2, p[0])) }; });
      at.forEach(function (a, i) {      // hai viên cùng hàng chạm nhau (khung hẹp): đẩy ra hai bên
        at.slice(i + 1).forEach(function (b) {
          var gap = (a.W + b.W) / 2 + 6 - Math.abs(a.x - b.x), l = a.x < b.x ? a : b, r = l === a ? b : a;
          if (Math.abs(a.y - b.y) > 36 || gap <= 0) return;
          l.x = Math.max(l.W / 2 + 1, l.x - gap / 2); r.x = Math.min(w - r.W / 2 - 1, r.x + gap / 2);
        });
      });
      S.forEach(function (s, i) {
        var nx = S[(i + 1) % n], t = i + .5, p = pt(t), e = pt(t + .02), a = Math.atan2(e[1] - p[1], e[0] - p[0]) * 180 / Math.PI;
        if (s.next) {
          var W = s.next.length * 6.9 + 20, x = Math.max(W / 2 + 2, Math.min(w - W / 2 - 2, p[0])), g = V.el('g', { class: 'k-bio-cyc__c' }, svg);
          at.forEach(function (a) { var need = a.H / 2 + 15; if (Math.abs(a.x - x) < (a.W + W) / 2 + 2 && Math.abs(a.y - p[1]) < need) p[1] = a.y + (a.y < cy ? need : -need); });      // không nằm dưới viên giai đoạn
          V.el('rect', { x: x - W / 2, y: p[1] - 11, width: W, height: 22, rx: 11 }, g); V.text(g, x, p[1] + 4, s.next, { 'text-anchor': 'middle' });
        } else V.el('path', { class: 'k-bio-cyc__h' + tone(nx), d: 'M-6 -7L7 0L-6 7Z', transform: 'translate(' + p[0] + ' ' + p[1] + ') rotate(' + a + ')' }, svg);
      });
      var hy = cy, hw = Math.max.apply(null, S.map(function (s) { return s.name.length; })) * 10.5;
      if (at.some(function (a) { return Math.abs(a.y - cy) < 40 && Math.abs(a.x - cx) < (a.W + hw) / 2; })) hy = cy - Math.sin(2 * Math.PI / n) * ry / 2;      // tên ở giữa đụng hai viên ngang hàng: nhích lên khoảng trống
      hub = [V.text(svg, cx, hy - 2, '', { class: 'k-bio-cyc__big', 'text-anchor': 'middle' }), V.text(svg, cx, hy + 19, '', { class: 'k-t-muted', 'text-anchor': 'middle' })];
      items = S.map(function (s, i) {
        var W = at[i].W, Hh = at[i].H, L = names[i], p = [at[i].x, at[i].y], g = V.el('g', { class: 'k-bio-cyc__s' + tone(s) }, svg);
        f.hot(g, { label: 'Stage ' + (i + 1) + ', ' + s.name + (s.ploidy ? ', ' + WORD[s.ploidy] : ''), pressed: false, x: p[0], y: p[1], w: W, h: Hh, on: function () { go(i); } });
        V.el('rect', { class: 'k-bio-cyc__p', x: p[0] - W / 2, y: p[1] - Hh / 2, width: W, height: Hh, rx: 17 }, g);
        var dot = V.el('circle', { cx: p[0] - W / 2 + 15, cy: p[1], r: 4.5 }, g), T = L.map(function (t, k) { return V.text(g, p[0] + 8.5, p[1] + 4.5 + (k - (L.length - 1) / 2) * 15, t, { 'text-anchor': 'middle' }); });
        var tw = Math.max.apply(null, T.map(function (t) { return t.getComputedTextLength(); }));      // chấm và chữ cùng nằm giữa viên, theo bề rộng thật của chữ
        dot.setAttribute('cx', p[0] - (tw + 8) / 2);
        return g;
      });
      paint();
      if (focus >= 0) items[focus].focus({ preventScroll: true });
    }, { max: 640 });
  });
});
