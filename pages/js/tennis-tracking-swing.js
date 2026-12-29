/* pages/js/tennis-tracking-swing.js — viz-swing: 88 cú thuận tay thật của một người, canh ở đỉnh xoay hoặc ở lúc giật, để chung hoặc gom nhóm.
   Dữ liệu: pages/data/tennis-tracking-swing.json, mỗi cú một đường cho mỗi cách canh. Gom nhóm, trung bình, nét vẽ là của Tennis Dashboard (tennis-dashboard-groups, -wrist, -paths).
   Nhóm luôn tìm trên đường canh ở lúc giật; đổi cách canh thì vẫn là những cú ấy. */
(window.KIT_READY = window.KIT_READY || []).push((function () {
  'use strict';
  var FILE = new URL('../data/tennis-tracking-swing.json', document.currentScript.src).href;
  return function (Kit) {
    var V = Kit.viz, TD = window.TD, W = TD.wrist, h = Kit.h, fig = document.getElementById('viz-swing'), VIEWS = ['side', 'above'], COLORS = ['var(--c5)', 'color-mix(in oklab, var(--c5) 52%, var(--ink))'], NAMES = { side: 'From the side', above: 'From above' };
    if (!fig) return;
    TD.ui.init(Kit, {});
    var at = 'jolt', show = 'groups', made = null;
    function btns(key, items, now) { return V.ui.btns(items.map(function (b) { return { label: b[1], pressed: b[0] === now, attrs: { 'data-set': key, 'data-to': b[0] } }; })); }
    V.ui(fig, { ui: [V.ui.controls([btns('at', [['peak', 'Line up at fastest turn'], ['jolt', 'Line up at jolt']], at), btns('show', [['all', 'All strokes'], ['groups', 'By group']], show)]), V.ui.readouts([['gap', 'Usual gap from the average'], ['pull', 'Top pull of the average']])] });
    var stage = fig.querySelector('[data-stage]'), note = h('p', { class: 'k-muted', 'aria-live': 'polite', style: 'margin: var(--s2) 0 0' }), key = V.legend(null, []);
    var boxes = VIEWS.map(function () { return h('div', { style: 'min-height: 280px' }); });
    stage.append(h('div', { class: 'k-viz__panels', style: '--k-panel-min: 260px' }, VIEWS.map(function (v, i) { return h('div', { class: 'k-viz__panel' }, [h('p', { class: 'k-label', lang: 'en' }, NAMES[v]), boxes[i]]); })), key.el, note);
    var plots = VIEWS.map(function (v, i) { var p = TD.ui.paths(boxes[i], { still: true, h: 280, label: 'Wrist paths of 88 forehands, ' + NAMES[v].toLowerCase() }); p.look(v, true); return p; });

    /** Các buổi như trang web đọc từ file xuất. */
    function sessions(d, way) {
      var by = [];
      d.strokes.forEach(function (s, i) { (by[s.session] = by[s.session] || []).push({ id: String(i), t: i * 5, kind: 'forehand', snap_s: way === 'jolt' ? 0 : null, wrist: s[way] }); });
      return by.map(function (list, i) { var s = TD.row({ session_id: 's' + i, started_at: '2024-01-0' + (i + 1) + 'T00:00:00Z', racket_hand: 'right', wrist_from_s: d.from_s, wrist_step_s: d.step_s, strokes: list }, 0); s.strokes.forEach(function (q) { q.s = s; }); return s; });
    }
    /** Nửa số cú cách trung bình không quá bao nhiêu cm: lấy trên đoạn vào và đoạn sau, bỏ ba điểm quanh chỗ canh vì ở đó trùng nhau do cách đặt. */
    function gap(m) { var sum = 0, n = 0; for (var k = W.index(m, W.INTO); k <= W.index(m, W.AFTER); k++) if (Math.abs(k - m.zero) > 1) { sum += m.off[k]; n++; } return 100 * sum / n; }
    function top(m) { return Math.max.apply(null, m.pull); }
    function build(d) {
      var jolt = sessions(d, 'jolt'), groups = TD.groups(jolt)[0].groups, all = {}, paths = [];
      ['jolt', 'peak'].forEach(function (way) {
        var list = [].concat.apply([], (way === 'jolt' ? jolt : sessions(d, way)).map(function (s) { return s.strokes; }));
        function part(ids) { var own = list.filter(function (s) { return ids.has(s.id); }); return { mean: W.mean(own), n: own.length }; }
        all[way] = { strokes: list, all: [part(new Set(list.map(function (s) { return s.id; })))], groups: groups.map(function (g) { return part(new Set(g.strokes.map(function (s) { return s.id; }))); }) };
        paths = paths.concat(list.map(W.path));
      });
      all.bounds = VIEWS.map(function (v) { return TD.ui.pathBounds(paths, W.VIEWS[v]('right')); });
      return all;
    }
    function put(name, v) { fig.querySelector('[data-k=' + name + ']').textContent = v; }
    function draw() {
      var now = made[at], parts = now[show], two = show === 'groups', color = COLORS;
      var lines = parts.map(function (p, i) { return { path: p.mean, color: two ? color[i] : null, dash: i > 0, width: 6, arrow: true }; });
      plots.forEach(function (p, i) { p.update({ hand: 'right', ghosts: now.strokes, lines: lines, bounds: made.bounds[i] }); });
      function each(fn, unit) { return parts.map(function (p, i) { return (two ? 'AB'.charAt(i) + ' ' : '') + Math.round(fn(p.mean)); }).join(' · ') + ' ' + unit; }
      put('gap', each(gap, 'cm')); put('pull', each(top, 'g'));
      key.update(parts.map(function (p, i) { return { label: (two ? 'Group ' + 'AB'.charAt(i) : 'Average') + ' (' + p.n + ')', kind: i ? 'dash' : 'line', color: two ? color[i] : 'c2' }; }).concat({ label: at === 'jolt' ? 'Jolt' : 'Fastest turn', kind: 'dot', color: 'c2' }));
      note.replaceChildren(V.ui.text(fig, at + '-' + show));
    }
    Kit.$$('[data-set]', fig).forEach(function (b) {
      b.addEventListener('click', function () {
        if (b.dataset.set === 'at') at = b.dataset.to; else show = b.dataset.to;
        Kit.$$('[data-set=' + b.dataset.set + ']', fig).forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
        if (made) draw();
      });
    });
    V.hold(note, ['jolt-groups', 'jolt-all', 'peak-groups', 'peak-all'].map(function (k) { return V.ui.text(fig, k).textContent; }));
    fetch(FILE).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).then(function (d) { made = build(d); draw(); V.onTheme(draw); }).catch(function (e) { note.textContent = V.ui.text(fig, 'failed').textContent; console.error(e); });
  };
})());
