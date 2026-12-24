/* fields/languages/js/verse.js — ngắt nhịp, luật thơ. figure.k-viz.k-lang-verse. Hai kiểu:
   Trọng âm: { "lang": "en", "lines": ["Shall *I | com-*pare | …"], "rhyme"?: "ABAB" }   * trước âm tiết nhấn, | giữa hai chân thơ, - giữa hai âm tiết của một từ. Tên chân, tên nhịp tự tính.
   Bằng trắc: { "lang": "vi", "form": "luc-bat", "lines": ["Trăm năm | trong cõi | người ta,", …] }   | chỗ ngắt nhịp. Thanh, vần, chỗ lệch luật tự tính từ dấu.
     Dòng "" là khoảng cách giữa hai khổ.
     Thể khác: bỏ "form", vần ghi "rhymes": [[[1, 7], [2, 7]], …] = [[dòng, tiếng], …] đếm từ 1. */
Kit.define('lang-verse', function (Kit) {
  'use strict';
  var V = Kit.viz, P = Kit.langParse;
  var FOOT = { iamb: 'nhẹ – nặng', trochee: 'nặng – nhẹ', spondee: 'nặng – nặng', pyrrhic: 'nhẹ – nhẹ', anapest: 'nhẹ – nhẹ – nặng', dactyl: 'nặng – nhẹ – nhẹ', amphibrach: 'nhẹ – nặng – nhẹ' };
  return Kit.dataFigure.module('k-lang-verse', function (f) {
    var d = f.data, tonal = d.mode ? d.mode === 'tone' : /^vi/.test(d.lang || '') , cur = null, facts = [], hots = [], cells = [];
    f.need(Array.isArray(d.lines) && d.lines.length, 'Cần "lines": mỗi dòng thơ một chuỗi.');
    f.need(!tonal || /^vi/.test(d.lang || 'vi'), 'Bằng trắc đọc từ dấu thanh tiếng Việt: cần "lang": "vi".');
    f.need(!d.form || (tonal && d.form === 'luc-bat'), '"form" hiện nhận "luc-bat", với "lang": "vi".');
    var gaps = {}, lines = [];
    d.lines.forEach(function (s) { var l = P.feet(s); if (l.length) lines.push(l); else gaps[lines.length] = 1; });
    f.need(lines.length, 'Mọi dòng trong "lines" đều trống.');
    f.need(tonal || lines.some(function (l) { return l.some(function (t) { return t.some(function (s) { return s.on; }); }); }), 'Chưa có âm tiết nhấn nào: đặt * trước âm tiết nhấn, | giữa hai chân thơ, ví dụ "Shall *I | com-*pare".');
    var metre = tonal ? null : P.metre(lines), syls = lines.map(function (l) { return [].concat.apply([], l); });
    function bare(t) { return t.replace(/[^\p{L}\p{M}'’]/gu, ''); }
    var words = syls.map(function (l) { return l.map(function (s) { return bare(s.t); }).filter(Boolean); });
    var rule = tonal && d.form === 'luc-bat' ? P.couplets(words) : null;
    var groups = rule ? rule.rhymes : (d.rhymes || []).map(function (g) { return g.map(function (p) { return [p[0] - 1, p[1] - 1]; }); });
    var odd = {}, free = {}, rhymeOf = {};
    /* Câu lục ngắt 3 | 3 (tiểu đối: Mai cốt cách, | tuyết tinh thần): tiếng 2 được trắc */
    if (rule) rule.odd = rule.odd.filter(function (p) { var l = lines[p[0]]; if (p[1] === 1 && l.length === 2 && l[0].length === 3 && l[1].length === 3) { free[p] = 1; return false; } odd[p] = 1; return true; });
    groups.forEach(function (g, k) { g.forEach(function (p) { f.need(syls[p[0]] && syls[p[0]][p[1]], '"rhymes": không có tiếng ' + (p[1] + 1) + ' ở dòng ' + (p[0] + 1) + '.'); rhymeOf[p] = k; }); });

    function hot(el, fact, set) {
      var i = facts.length; facts.push(fact); hots.push(set || [el]);
      el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.setAttribute('aria-pressed', 'false');
      function go() { cur = cur === i ? null : i; mark(); }
      el.addEventListener('click', go);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    }
    function mark() {
      Kit.$$('.is-on', body).forEach(function (n) { n.classList.remove('is-on'); });
      Kit.$$('[aria-pressed]', body).forEach(function (n) { n.setAttribute('aria-pressed', 'false'); });
      if (cur != null) hots[cur].forEach(function (n) { n.classList.add('is-on'); if (n.hasAttribute('aria-pressed')) n.setAttribute('aria-pressed', 'true'); });
      info.show(cur); link();
    }
    var body = Kit.h('div', { class: 'k-lang-verse__in' + (tonal ? ' is-tone' : ' is-stress'), lang: d.lang || null, style: '--no: ' + String((d.start || 1) + lines.length - 1).length }, lines.map(function (l, i) {
      var n = 0, row = Kit.h('p', { class: 'k-lang-verse__line' });
      l.forEach(function (foot, k) {
        var name = tonal ? '' : P.foot(foot), off = !tonal && name !== metre.foot;
        var box = Kit.h('span', { class: 'k-lang-verse__foot' + (off ? ' is-odd' : '') + (k ? ' is-next' : '') });
        foot.forEach(function (s, j) {
          var here = [i, n], t = tonal ? P.tone(bare(s.t)) : null, spot = tonal && (n % 2 === 1) && !!rule && !free[here];
          var c = Kit.h('span', { class: 'k-lang-verse__s' + (spot ? ' is-rule' : '') + (odd[here] ? ' is-off' : '') + (rhymeOf[here] != null ? ' is-rhyme' : ''), 'data-m': tonal ? (t.flat ? 'B' : 'T') : s.on ? '/' : '˘' }, s.t);
          (cells[i] = cells[i] || [])[n] = c;
          if ((k || j) && !s.glue) (j ? box : row).appendChild(document.createTextNode(' '));
          box.appendChild(c); n++;
        });
        if (!tonal) hot(box, { title: name || 'Foot', tag: foot.map(function (s) { return s.on ? '/' : '˘'; }).join(' '), text: (FOOT[name] || foot.length + ' âm tiết') + (off ? ': chân thay thế, phá nhịp ' + metre.foot + ' của bài.' : ': chân nền của bài.') });
        row.appendChild(box);
      });
      var last = l[l.length - 1], tail = d.rhyme && d.rhyme[i] ? Kit.h('span', { class: 'k-lang-verse__end', 'aria-label': 'rhyme ' + d.rhyme[i], lang: 'en' }, d.rhyme[i]) : null;
      return Kit.h('div', { class: 'k-lang-verse__row' + (i && gaps[i] ? ' is-gap' : '') }, [Kit.h('span', { class: 'k-lang-verse__no', 'aria-hidden': 'true' }, String((d.start || 1) + i)), row, tail]);
    }));
    if (tonal) syls.forEach(function (l, i) { l.forEach(function (s, n) {
      var w = bare(s.t), t = P.tone(w), k = rhymeOf[[i, n]], set = k == null ? [cells[i][n]] : groups[k].map(function (p) { return cells[p[0]][p[1]]; });
      hot(cells[i][n], { title: w, tag: 'thanh ' + t.name + ' · ' + (t.flat ? 'bằng' : 'trắc'), text: [k == null ? '' : 'Vần: ' + groups[k].map(function (p) { return bare(syls[p[0]][p[1]].t); }).join(' – ') + '.',
        free[[i, n]] ? 'Câu ngắt 3 | 3: tiếng 2 được là thanh trắc.' : rule && n % 2 ? 'Tiếng ' + (n + 1) + ' phải là thanh ' + (n === 3 ? 'trắc' : 'bằng') + (odd[[i, n]] ? ': chỗ này lệch luật.' : '.') : rule ? 'Tiếng ' + (n + 1) + ': bằng, trắc tự do.' : ''].join(' ').trim() }, set);
    }); });
    var info = f.info(facts, tonal ? (rule && rule.odd.length ? rule.odd.length + ' tiếng lệch luật. ' : '') + 'Bấm một tiếng để xem thanh, vần, luật.' : 'Bấm một chân thơ để xem tên.');
    var over = V.el('svg', { class: 'k-lang-verse__over', 'aria-hidden': 'true' });
    var jump = groups.some(function (g) { return g.some(function (p, i) { return i && p[0] - g[i - 1][0] > 1; }); });
    var frame = Kit.h('div', { class: 'k-lang-verse__frame' + (jump ? ' is-jump' : '') }, [over, body]), scroll = Kit.h('div', { class: 'k-lang-verse__scroll', 'data-k-scroll-x': '' }, frame);
    f.stage.appendChild(scroll);
    V.legend(f.stage, tonal ? [{ label: 'B bằng · T trắc', kind: 'none' }].concat(rule ? [{ label: 'vị trí có luật', kind: 'area', color: 'viz-3' }] : [], groups.length ? [{ label: 'vần', kind: 'line', color: 'c2' }] : [])
      : [{ label: '/ stressed · ˘ unstressed', kind: 'none' }].concat(Kit.$('.is-odd', body) ? [{ label: 'substitution', kind: 'area', color: 'viz-hot' }] : []));
    if (!tonal && metre.name) f.stage.insertBefore(Kit.h('p', { class: 'k-lang-verse__metre', lang: 'en' }, metre.name), scroll);
    V.ui(f.fig, { head: f.toggle({ label: tonal ? 'Tone marks' : 'Stress marks', on: true, onChange: function (v) { frame.classList.toggle('is-plain', !v); link(); } }), ui: info });
    /* Dây vần: nối chân tiếng trên với đầu tiếng dưới; cách một dòng trở lên thì vòng bên phải, không đè chữ ở giữa */
    function link() {
      V.clear(over);
      var o = frame.getBoundingClientRect(); if (!o.width) return;
      groups.forEach(function (g) {
        for (var i = 1; i < g.length; i++) {
          var a = cells[g[i - 1][0]][g[i - 1][1]].getBoundingClientRect(), b = cells[g[i][0]][g[i][1]].getBoundingClientRect(), on = cells[g[i][0]][g[i][1]].classList.contains('is-on');
          var x1 = a.left + a.width / 2 - o.left, y1 = a.bottom - o.top + 1, x2 = b.left + b.width / 2 - o.left, y2 = b.top - o.top + (tonal && !frame.classList.contains('is-plain') ? -19 : 1), m = (y1 + y2) / 2;
          var line = 'M' + x1 + ' ' + y1 + 'C' + x1 + ' ' + (m + 4) + ' ' + x2 + ' ' + (m - 4) + ' ' + x2 + ' ' + y2;
          if (g[i][0] - g[i - 1][0] > 1) {
            var far = Math.max(a.right, b.right);
            for (var r = g[i - 1][0] + 1; r < g[i][0]; r++) far = Math.max(far, cells[r][cells[r].length - 1].getBoundingClientRect().right);
            far += 16 - o.left; y1 = (a.top + a.bottom) / 2 - o.top; y2 = (b.top + b.bottom) / 2 - o.top;
            line = 'M' + (a.right - o.left) + ' ' + y1 + 'C' + far + ' ' + y1 + ' ' + far + ' ' + (y1 + 8) + ' ' + far + ' ' + (y1 + 20) + 'V' + (y2 - 20) + 'C' + far + ' ' + (y2 - 8) + ' ' + far + ' ' + y2 + ' ' + (b.right - o.left) + ' ' + y2;
          }
          V.el('path', { d: line, fill: 'none', stroke: V.css('c2'), 'stroke-width': on ? 2.8 : 1.6, 'stroke-linecap': 'round' }, over);
        }
      });
    }
    f.draw(link, { min: 1 });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(link);
  });
});
