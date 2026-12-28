/* fields/history/js/person.js — thẻ nhân vật: chân dung hoặc chữ viết tắt, lai lịch, dải cuộc đời có tuổi và giai đoạn, các mốc bấm được. figure.k-viz.k-hist-person.
   JSON: { "name", "native"?, "image"?, "alt"?, "born", "died"?, "summary"?, "facts"?: [["Known for", "…"]],
           "phases"?: [{ "name", "from", "to" }], "events": [{ "title", "date", "text"? }], "open"?: thứ tự mốc mở sẵn (từ 1), "hint"? }
   Tuổi được tính từ ngày sinh (js/years.js): chỉ biết năm thì ghi khoảng "38–39". Mốc sau khi mất: số năm sau khi mất. */
Kit.define('hist-person', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears;

  return Kit.dataFigure.module('k-hist-person', function (f) {
    var d = f.data, cur = null, date = function (v, what) { return f.need(Y.parse(v), what + ': ngày không đọc được.'); };
    f.need(d.name && d.born != null, 'Cần "name" và "born".');
    f.need(!d.image || d.alt, 'Ảnh cần "alt": mô tả bằng lời.');
    var born = date(d.born, '"born"'), died = d.died != null ? date(d.died, '"died"') : null;
    f.need(!died || died.t >= born.t, '"died" phải sau "born".');
    var ev = (d.events || []).map(function (e) { return { e: e, p: date(e.date, '"' + e.title + '"') }; }).sort(function (a, b) { return a.p.t - b.p.t; });
    f.need(ev.length, '"events" cần ít nhất một mốc.');
    var ph = (d.phases || []).map(function (e) { var a = date(e.from, '"' + e.name + '"'), b = date(e.to, '"' + e.name + '"'); f.need(b.t >= a.t, '"' + e.name + '": "from" phải trước "to".'); return { e: e, a: a, b: b }; });
    var ce = Y.crosses([born].concat(ev.map(function (e) { return e.p; }))), A = function (p) { return Y.toAstro(p.y) + (p.t - Math.floor(p.t)); };
    function posthumous(p) { return died && p.y !== died.y && p.t > died.t; }
    function when(p) { return posthumous(p) ? Y.distance({ y: died.y, t: died.t }, { y: p.y, t: p.t }) + ' after death' : p.t < born.t && p.y !== born.y ? 'before birth' : 'age ' + Y.ageText(d.born, p.src); }
    ev.forEach(function (e) { e.p.src = e.e.date; });

    var words = d.name.replace(/\b[IVX]+$/, '').trim().split(/\s+/), mono = words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '');
    var facts = [['Lived', Y.range({ y: born.y, approx: born.approx }, died ? { y: died.y, approx: died.approx } : null, ce)], died ? ['Died aged', Y.ageText(d.born, d.died)] : null].filter(Boolean).concat(d.facts || []);
    if (!died) facts[0] = ['Born', Y.fmt(born, ce)];
    f.stage.appendChild(Kit.h('div', { class: 'k-hist-person__top' }, [
      Kit.h('div', { class: 'k-hist-person__face' }, d.image ? Kit.h('img', { src: d.image, alt: d.alt, loading: 'lazy' }) : Kit.h('span', { 'aria-hidden': 'true' }, mono)),
      Kit.h('div', { class: 'k-hist-person__bio' }, [Kit.h('p', { class: 'k-hist-person__name' }, [Kit.h('b', null, d.name), d.native ? Kit.h('span', null, d.native) : null]), d.summary ? Kit.h('p', null, d.summary) : null,
        Kit.h('dl', null, facts.map(function (r) { return Kit.h('div', null, [Kit.h('dt', null, r[0]), Kit.h('dd', null, r[1])]); }))])]));
    var strip = Kit.h('div', { class: 'k-hist-person__life' }); f.stage.appendChild(strip);
    var rows = ev.map(function (e, i) {
      return Kit.h('button', { type: 'button', class: 'k-hist-person__ev', 'aria-pressed': 'false', onclick: function () { cur = cur === i ? null : i; paint(); } }, [Kit.h('i', { class: 'k-num k-num--sm k-num--solid', 'aria-hidden': 'true' }, String(i + 1)), Kit.h('span', null, [Kit.h('b', null, e.e.title), Kit.h('small', null, Y.fmt({ y: e.p.y, approx: e.p.approx }, ce) + ' · ' + when(e.p).replace('–', '\u2060–\u2060'))])]);
    });
    f.stage.appendChild(Kit.h('div', { class: 'k-hist-person__evs' }, rows));

    /* Dải đời: trục tuổi phía trên, giai đoạn xếp hàng, mốc đánh số; phần sau khi mất vẽ nét đứt. */
    var end = died || ev[ev.length - 1].p, a0 = A(born), a1 = Math.max(A(end), A(ev[ev.length - 1].p)), pins = [];
    ph.sort(function (p, q) { return p.a.t - q.a.t || q.b.t - p.b.t; });
    f.draw(function (w) {
      var L = 14, R = w - 14, life = A(end) - a0, X = function (a) { return L + (a - a0) / (a1 - a0 || 1) * (R - L); }, bar = 46, y1 = bar + 18, lanes = [];
      ph.forEach(function (p) {              // chữ vừa thanh thì nằm trong, không thì đứng cạnh; hàng nào còn chỗ cho cả thanh lẫn chữ thì vào hàng ấy
        var tw = p.e.name.length * 5.9 + 12;
        p.xa = X(A(p.a)); p.xb = Math.max(X(A(p.b)), p.xa + 6);
        p.at = tw <= p.xb - p.xa ? 0 : p.xb + tw < w ? 1 : p.xa - tw > 0 ? -1 : 2;            // 2: hai bên đều chật, chữ nằm dòng dưới thanh
        p.tx = Math.max(0, Math.min(p.xa, w - tw));
        var l = p.at === 2 ? p.tx : p.at < 0 ? p.xa - tw : p.xa, r = p.at === 2 ? Math.max(p.xb, p.tx + tw) : p.at > 0 ? p.xb + tw : p.xb;
        var two = p.at === 2;
        for (var k = 0; [k, k + 1].slice(0, two ? 2 : 1).some(function (j) { return lanes[j] != null && lanes[j] > l + .5; }); k++);
        lanes[k] = r; p.row = k;
        if (two) { for (var j = 0; j < k; j++) if (lanes[j] == null) lanes[j] = 0; lanes[k + 1] = r; }
      });
      var H = y1 + lanes.length * 26 + 6;
      strip.replaceChildren(); pins = [];
      var svg = V.svg(strip, { w: w, h: H, label: 'Life line of ' + d.name + ', ' + ev.length + ' events' });
      V.el('rect', { x: X(a0), y: bar - 4, width: X(A(end)) - X(a0), height: 8, rx: 4, fill: V.css('viz-2') }, svg);
      if (a1 > A(end) + .01) V.el('path', { d: 'M' + X(A(end)) + ' ' + bar + 'H' + X(a1), stroke: V.css('viz-axis'), 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, svg);
      var st = [5, 10, 20, 50].find(function (s) { return s / (a1 - a0) * (R - L) >= 56; }) || 50;
      for (var k = 0; k <= life; k += st) { var x = X(a0 + k); V.el('path', { d: 'M' + x + ' ' + (bar + 6) + 'v5', stroke: V.css('viz-axis') }, svg); V.text(svg, x, 13, k ? String(k) : 'Age 0', { 'font-size': 11, fill: V.css('ink-3'), 'text-anchor': k ? 'middle' : 'start', dx: k ? 0 : -8 }); }
      ph.forEach(function (p) {
        var y = y1 + p.row * 26;
        V.el('rect', { x: p.xa, y: y, width: p.xb - p.xa, height: 20, rx: 5, fill: V.css('viz-1'), stroke: V.css('viz-3') }, svg);
        V.text(svg, p.at === 2 ? p.tx : p.at ? (p.at > 0 ? p.xb + 6 : p.xa - 6) : (p.xa + p.xb) / 2, y + (p.at === 2 ? 36 : 14), p.e.name, { 'font-size': 11.5, fill: V.css(p.at ? 'ink-2' : 'viz-ink'), 'text-anchor': p.at ? (p.at > 0 ? 'start' : 'end') : 'middle' });
      });
      /* Hai mốc sát nhau: so le hai hàng. Từ ba mốc: cả nhóm lên hàng trên, dàn ra, mỗi số có vạch nối về đúng năm. */
      var groups = [];
      ev.forEach(function (e, i) {
        var q = { l: X(A(e.p)) - 9.5, r: X(A(e.p)) + 9.5, xs: [X(A(e.p))] }, p;
        while ((p = groups[groups.length - 1]) && p.r > q.l) {
          groups.pop(); q = { xs: p.xs.concat(q.xs) };
          var n = q.xs.length, c = (q.xs[0] + q.xs[n - 1]) / 2, half = n > 2 ? n * 10 : (q.xs[n - 1] - q.xs[0]) / 2 + 9.5;
          c = Kit.clamp(c, Math.min(half, w / 2), Math.max(w - half, w / 2)); q.l = c - half; q.r = c + half;
        }
        groups.push(q);
      });
      var at = [];
      groups.forEach(function (q) { var n = q.xs.length; q.xs.forEach(function (x, k) { at.push(n > 2 ? { x: x, cx: q.l + (k + .5) * (q.r - q.l) / n, up: true } : { x: x, cx: x, up: k === 1 }); }); });
      ev.forEach(function (e, i) {
        var x = at[i].cx, up = at[i].up;
        var g = V.el('g', { class: 'k-hist-person__pin' }, svg), cy = up ? bar - 20 : bar;
        if (up) V.el('path', { d: 'M' + at[i].x + ' ' + bar + 'L' + x + ' ' + (cy + 8), stroke: 'currentColor', 'stroke-width': 1.5 }, g);
        V.el('circle', { cx: x, cy: cy, r: 9, fill: 'currentColor', stroke: V.css('viz-card'), 'stroke-width': 2 }, g);
        V.text(g, x, cy + 4, String(i + 1), { 'font-size': 11, 'font-weight': 650, 'text-anchor': 'middle' });
        g.addEventListener('click', function () { cur = cur === i ? null : i; paint(); });
        pins.push(g);
      });
      paint();
    }, { min: 240, max: 1100 });

    var info = f.info(ev.map(function (e) { return { title: e.e.title, tag: Y.fmt(e.p, ce) + ' · ' + when(e.p), text: e.e.text }; }), d.hint || Kit.t('Choose an event to read about it.'));
    V.ui(f.fig, { ui: [info] });
    function paint() {
      if (!info) return;
      rows.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === cur)); });
      pins.forEach(function (g, i) { g.classList.toggle('is-on', i === cur); });
      info.show(cur);
    }
    if (d.open) cur = Kit.clamp(d.open - 1, 0, ev.length - 1);
    paint();
  });
});
