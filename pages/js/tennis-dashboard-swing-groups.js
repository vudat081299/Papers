/* pages/js/tennis-dashboard-swing-groups.js — các nhóm cú của trang Swing: Forehand và Backhand cạnh nhau, mỗi nhóm một ô bấm được, các loại cú khác ở hàng dưới.
   U.swingGroups(chọn(View, Part, danh sách)) → {el, update([View]), mark(Part), draw()}. danh sách: 'group' | 'odd' | 'blind'.
     View = {entry: mục của TD.groups, hand, kind, parts: [Part], odd: [cú], blind: [cú], n}: như TD.groups nhưng chỉ còn các cú qua bộ lọc.
     Part = {group, strokes, mean, measure, color}; mean null khi còn dưới TD.grouping.LEAST cú.
   U.swingName(Part) → “Up, fast”. U.swingBadge(Part) → chữ của nhóm trong ô màu. U.groupColor(nhóm của TD.groups), U.tone(loại cú, thứ tự) → màu CSS. U.some(danh sách, n): rút đều tối đa n cú. U.lift(độ) → “37° up”. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, MAIN = ['forehand', 'backhand'], FEW = 40;
  var STATE = { unsure: 'Not clear yet', one: 'One way', few: 'Need more' };

  U.some = function (list, n) { var k = Math.max(1, list.length / n), out = []; for (var i = 0; i < list.length && out.length < n; i += k) out.push(list[Math.floor(i)]); return out; };
  U.swingName = function (p) { var s = p.group.name.join(', '); return s.charAt(0).toUpperCase() + s.slice(1); };
  /** Màu của nhóm là sắc độ của màu loại cú. Đậm nhạt cách nhau đủ để không cần thấy màu: A đúng màu, B sẫm, C nhạt, D sẫm hẳn, E nhạt hẳn. Hai đầu sẫm, nhạt: --td-deep, --td-pale trong tennis-dashboard-swing.css. */
  var TONES = [null, [54, 'td-deep'], [60, 'td-pale'], [34, 'td-deep'], [36, 'td-pale']];
  U.tone = function (kind, i) { var c = 'var(--' + U.KIND[kind].color + ')', t = TONES[i % TONES.length]; return t ? 'color-mix(in oklab, ' + c + ' ' + t[0] + '%, var(--' + t[1] + '))' : c; };
  U.groupColor = function (g) { return U.tone(g.kind, g.letter.charCodeAt(0) - 65); };
  /** Chữ trên nền sẫm hay nhạt của nhóm cần màu khác: '' | 'deep' | 'pale', có tiền tố. */
  U.badgeTone = function (letter, before) { var i = 'BDCE'.indexOf(letter); return i < 0 ? '' : before + (i < 2 ? 'deep' : 'pale'); };
  U.swingBadge = function (p) { return U.h('span', { class: 'td-badge' + U.badgeTone(p.group.letter, ' is-'), style: '--c: ' + p.color }, p.group.letter); };
  U.lift = function (v) { v = Math.round(v); return v ? Math.abs(v) + '° ' + (v > 0 ? 'up' : 'down') : 'level'; };

  /** Nhóm này khác nhóm đông nhất ở đâu: chỉ nói những chỗ khác rõ. */
  function differ(p, first) {
    var L = U.T.swing.differ, a = first.measure, b = p.measure, ratio = b.speed / a.speed - 1, way = b.way - a.way, out = [];
    function lift(v) { return U.say(v > 5 ? L.up : v < -5 ? L.down : L.level, { deg: Math.abs(v) }); }
    if (Math.abs(ratio) > .12) out.push(U.say(ratio < 0 ? L.slower : L.faster, { pct: Math.abs(ratio) * 100 }));
    if (Math.abs(way) > .12) out.push(U.say(way < 0 ? L.shorter : L.longer, { m: Math.abs(way).toFixed(1) }));
    if (Math.abs(b.lift - a.lift) > 10) out.push(U.say(L.lift, { now: lift(b.lift), then: lift(a.lift) }));
    return out.length ? U.say(L.start, { letter: first.group.letter, list: out.join(', ') }) : U.say(L.shape, { letter: first.group.letter });
  }

  U.swingGroups = function (choose) {
    var h = U.h, tiles = [], top = h('div', { class: 'td-hands' }), rest = h('div', { class: 'td-rest' }), other = h('h3', { class: 'td-rest__name', lang: 'en' }, 'Other strokes');
    var el = h('section', { class: 'td-block', 'aria-label': 'Your strokes' }, [h('div', { class: 'td-block__head' }, [h('p', { class: 'td-sub' }, U.T.swing.tiles), h('span', { class: 'td-ramp td-ramp--pull', lang: 'en' }, ['Gentle', h('i', { 'aria-hidden': 'true' }), 'Jolt'])]), top, other, rest]);
    new ResizeObserver(fit).observe(el);

    /** Cả hàng dùng chung một thước, nên cỡ của các đường so được với nhau. */
    function fit() {
      [true, false].forEach(function (small) {
        U.oneScale([].concat.apply([], tiles.filter(function (t) { return t.small === small; }).map(function (t) { return t.views; })));
      });
    }
    function facts(p) {
      var m = p.measure;
      return h('dl', { class: 'td-pairs', lang: 'en' }, [['Speed', m.speed.toFixed(1) + ' m/s'], ['Path in', m.way.toFixed(1) + ' m'], ['Direction', U.lift(m.lift)], ['Acceleration', Math.round(m.pull) + ' g']].map(function (f) { return h('div', null, [h('dt', null, f[0]), h('dd', null, f[1])]); }));
    }
    /** Vào sân bao nhiêu, cùng luật chấm với trang Questions. */
    function goes(view, p) {
      var known = new Set([].concat.apply([], Array.from(new Set(p.strokes.map(function (s) { return s.s; }))).map(TD.insight.known))), r = TD.insight.missRate(p.strokes.filter(function (s) { return known.has(s); }));
      return r.n >= TD.insight.MIN ? ' · ' + U.pct(1 - r.rate) + ' in' : '';
    }
    function tile(view, p, small) {
      var first = view.parts[0], only = view.parts.length === 1, paths = p.strokes.length ? U.some(p.strokes, FEW) : [], share = p.strokes.length / Math.max(1, view.n);
      var shown = view.parts.map(function (q) { return U.some(q.strokes, FEW); }).reduce(function (a, b) { return a.concat(b); }, []).map(U.wristPath);
      var views = (only && !small ? ['behind', 'above'] : ['behind']).map(function (v) {
        var box = h('span', { class: 'td-group__plot' }), tall = small ? 112 : 224;
        return { name: v, box: box, tall: tall, bounds: U.pathBounds(shown, TD.wrist.VIEWS[v](view.hand)), fig: U.paths(box, { still: true, h: tall, label: U.KIND[view.kind].label + ' ' + p.group.letter + ', wrist path seen from ' + v }) };
      });
      var lines = [p !== first && first.mean && !small ? { path: first.mean, color: 'ink-3', dim: true, dash: true, width: 2.4 } : null, p.mean ? { path: p.mean, width: small ? 4 : 6, arrow: true } : null].filter(Boolean);
      var count = h('span', { class: 'td-group__n', lang: 'en' }, (small || only ? U.count(p.strokes.length, 'stroke') : U.int(p.strokes.length)) + (!only ? ' · ' + U.pct(share) + ' of ' + (small ? 'them' : U.lowers(view.kind)) : small && STATE[view.entry.state] ? ' · ' + STATE[view.entry.state].toLowerCase() : '') + goes(view, p));
      var b = h('button', { class: 'td-group' + (only ? ' is-only' : ''), type: 'button', 'aria-pressed': 'false', onclick: function () { choose(view, p, 'group'); } }, [
        h('span', { class: 'td-group__plots' }, views.map(function (v) { return v.box; })),
        h('span', { class: 'td-group__text' }, [h('span', { class: 'td-group__name', lang: 'en' }, [U.swingBadge(p), h('b', null, small ? U.KIND[view.kind].label : U.swingName(p)), small ? null : count]),
          small ? count : facts(p),
          small ? h('span', { class: 'td-fine', lang: 'en' }, U.swingName(p) + ' · ' + p.measure.speed.toFixed(1) + ' m/s') : h('span', { class: 'td-fine' }, p === first ? says(view) : differ(p, first))])]);
      views.forEach(function (v) { v.fig.look(v.name, true); v.scene = { hand: view.hand, ghosts: paths, lines: lines, bounds: v.bounds }; });
      tiles.push({ part: p, el: b, small: small, views: views });
      return b;
    }
    function says(view) { var L = U.T.swing.state; return U.say(L[view.entry.state], { n: view.entry.n }); }
    function aside(view, name, list, one, what) { return list.length ? h('button', { class: 'td-aside', type: 'button', lang: 'en', onclick: function () { choose(view, view.parts[0], what); } }, U.count(list.length, one, name)) : null; }
    function column(view, both) {
      var label = U.KIND[view.kind].label + (both ? ', ' + view.hand + ' hand' : ''), chip = STATE[view.entry.state];
      return h('div', { class: 'td-hand' }, [
        h('div', { class: 'td-hand__head', lang: 'en' }, [h('h3', null, label), h('span', { class: 'td-mute' }, U.count(view.n, 'stroke')), chip ? h('span', { class: 'k-chip k-chip--outline' }, chip) : null,
          h('span', { class: 'td-hand__asides' }, [aside(view, 'one-offs', view.odd, 'one-off', 'odd'), aside(view, 'without a jolt', view.blind, 'without a jolt', 'blind')])]),
        view.parts.length ? h('div', { class: 'td-groups' }, view.parts.map(function (p) { return tile(view, p, false); })) : h('p', { class: 'td-none' }, U.T.noMatch)]);
    }
    return {
      el: el,
      update: function (views) {
        var both = new Set(views.map(function (v) { return v.hand; })).size > 1, main = views.filter(function (v) { return MAIN.indexOf(v.kind) >= 0; }).sort(function (a, b) { return (a.hand < b.hand) - (a.hand > b.hand) || MAIN.indexOf(a.kind) - MAIN.indexOf(b.kind); }), minor = views.filter(function (v) { return MAIN.indexOf(v.kind) < 0; });
        tiles = [];
        top.replaceChildren.apply(top, main.map(function (v) { return column(v, both); }));
        rest.replaceChildren.apply(rest, [].concat.apply([], minor.map(function (v) { return v.parts.map(function (p) { return tile(v, p, true); }); })));
        top.hidden = !main.length; other.hidden = rest.hidden = !rest.children.length;
        fit();
      },
      mark: function (p) { tiles.forEach(function (t) { t.el.setAttribute('aria-pressed', String(t.part === p)); }); },
      draw: fit
    };
  };
})();
