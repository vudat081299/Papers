/* components/uml-map.js — bản đồ hệ thống: các máy đứng thành hàng, dữ liệu là nét đứt chảy từ máy này sang máy kia. figure.k-viz.k-uml.k-uml-map.
   JSON: { "label", "hint"?, "side"?: ô đọc đứng cạnh hình, "scale"?: cỡ hình máy so với cỡ thường, "begin"?: [từ, tới] đường chọn sẵn, "legend"?: chú giải hai kiểu nét,
           "contract"?: file dữ liệu (js/components/contract.js): bấm một đường thì dưới hình là bảng dữ liệu của đường ấy, "cases"?: { tên use case: link },
           "nodes": [ { "id", "name", "sub"?, "icon": máy, "info"?, "at": [cột, hàng], "slim": [cột, hàng] } ],
           "links": [ { "from", "to", "text", "title", "facts": [ [nhãn, lời]… ], "todo"?, "href"?, "more"?: link cuối ô đọc và chữ của nó, "sides"?, "slimSides"?, "nudge"?, "slimNudge"?: [x, y] dời chữ } ] }
   at: cột, hàng đếm từ 0. slim (khung hẹp): cột 0 ở giữa, -1 bên trái, 1 bên phải.
   Các link cùng from, to, todo gộp thành một đường; bấm đường ấy thì ô đọc kể từng link. Chiều đi nằm trên (phải), chiều về nằm dưới (trái).
   sides, slimSides: "right left" là ra ở cạnh phải của from, vào ở cạnh trái của to; mỗi cạnh thêm được số px lệch: "right:20 left:-10". Chỉ cần khi máy không tự đoán được. */
Kit.define('uml-map', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, D = Kit.umlDevices, h = Kit.h;
  var OUT = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };
  /** Mỗi link một cột: tên, rồi các dòng [nhãn, lời]. */
  function facts(list, one) {
    return h('span', { class: 'k-uml__links' + (one ? ' is-one' : '') }, list.map(function (l) {
      return h('span', { class: 'k-uml__link-info' }, [one ? null : h('b', { class: 'k-uml__link-t' }, l.title)].concat((l.facts || []).map(function (x) { return h('span', { class: 'k-uml__fact' }, [h('b', null, x[0]), x[1]]); }), l.href ? h('span', { class: 'k-uml__more' }, h('a', { href: l.href }, l.more || Kit.t('Full specification'))) : null));
    }));
  }
  function legend() {
    return h('ul', { class: 'k-uml__legend' }, [
      h('li', null, [V.ui.lit(['i.k-uml__sample']), h('span', { class: 'is-moving' }, Kit.t('moving dashes, in the direction of the data: exists')), h('span', { class: 'is-still' }, Kit.t('solid line: exists'))]),
      h('li', null, [V.ui.lit(['i.k-uml__sample.is-todo']), h('span', null, Kit.t('orange, standing still: not built'))])]);
  }
  return Kit.dataFigure.module('k-uml-map', function (f) {
    var d = f.data, by = {}, lines = [];
    f.need(Array.isArray(d.nodes) && d.nodes.length > 1, '"nodes" cần ít nhất hai máy.');
    f.need(Array.isArray(d.links) && d.links.length, '"links" cần một danh sách.');
    d.nodes.forEach(function (n) { f.need(D.SIZE[n.icon], 'Máy "' + n.id + '": không có hình "' + n.icon + '".'); f.need(n.at && n.slim, 'Máy "' + n.id + '" cần "at" và "slim".'); by[n.id] = n; });
    d.links.forEach(function (l, i) {
      f.need(by[l.from] && by[l.to], 'Đường ' + (i + 1) + ': không có máy "' + (by[l.from] ? l.to : l.from) + '".');
      var same = lines.filter(function (x) { return x.from === l.from && x.to === l.to && !x.todo === !l.todo; })[0];
      if (!same) lines.push(same = { id: 'l' + lines.length, from: l.from, to: l.to, todo: l.todo, links: [], sides: l.sides, slimSides: l.slimSides, nudge: l.nudge, slimNudge: l.slimNudge, slot: lines.filter(function (x) { return x.from === l.from && x.to === l.to; }).length });
      same.links.push(l);
    });
    function words(l) { return (l.todo ? Kit.t('Not built') + ': ' : '') + l.links.map(function (x) { return x.text; }).join(', '); }
    function pair(l) { return by[l.from].name + ' → ' + by[l.to].name; }
    var items = lines.map(function (l) { var one = l.links.length === 1; return { id: l.id, title: one ? l.links[0].title : pair(l), tag: [one && pair(l), l.todo && Kit.t('Not built')].filter(Boolean).join(' · '), text: facts(l.links, one) }; })
      .concat(d.nodes.map(function (n) { return { id: n.id, title: n.name, tag: n.sub, text: n.info || '' }; }));
    var first = d.begin && lines.filter(function (l) { return l.from === d.begin[0] && l.to === d.begin[1]; })[0] || lines[0];

    var panel = d.contract ? data() : null;
    var scene = U.scene(f, function (s) {
      var cols = 1 + Math.max.apply(null, d.nodes.map(function (n) { return n.at[0]; })), slim = s.slim || s.W < cols * 245 * Math.max(.75, d.scale || 1), W = slim ? Math.min(s.W, 460) : s.W, tiny = W < 320, k = (d.scale || 1) * (slim ? tiny ? .58 : .72 : 1), at = {}, used = {}, size = tiny ? 11.500 : slim ? 12.500 : 14, arcs = lines.some(function (l) { return /^r\S* r/.test(l.slimSides || ''); }), sided = slim && d.nodes.some(function (n) { return n.slim[0]; }), big = { size: tiny ? 14 : slim ? 15 : 17, bold: true }, small = { size: slim ? 12 : 13.500 }, H;
      if (W < s.W) [s.back, s.front].forEach(function (g) { g.setAttribute('transform', 'translate(' + (s.W - W) / 2 + ' 0)'); });      // nhiều máy quá thì khung vừa cũng dùng bố cục dọc, đứng giữa
      function spot(n) { return slim ? n.slim : n.at; }
      function rowOf(r) { return d.nodes.filter(function (n) { return spot(n)[1] === r; }); }
      var rows = 1 + Math.max.apply(null, d.nodes.map(function (n) { return spot(n)[1]; })), cx = [];
      if (!slim) {
        /* Khe giữa các cột rộng bằng nhau. */
        var cw = []; for (var c = 0; c < cols; c++) cw[c] = Math.max.apply(null, d.nodes.filter(function (n) { return n.at[0] === c; }).map(function (n) { return Math.max(D.SIZE[n.icon][0] * k, U.width(n.name, big)); }).concat(40));
        /* Lời phụ rộng hơn máy thì chừa thêm ở hai mép. */
        function rim(c) { return Math.max.apply(null, d.nodes.filter(function (n) { return n.at[0] === c && n.sub; }).map(function (n) { return (Math.min(150, U.width(n.sub, small)) - cw[c]) / 2; }).concat(0)) + 4; }
        var free = (W - rim(0) - rim(cols - 1) - cw.reduce(function (p, q) { return p + q; }, 0)) / Math.max(1, cols - 1), x = rim(0);
        cw.forEach(function (w, i) { cx[i] = x + w / 2; x += w + free; });
      }
      /* Hình đứng trên một đường ngang chung, tên ở dưới; khung hẹp: máy ở cột giữa có tên bên phải nếu bên ấy trống. */
      var y = lines.some(over) ? 50 : 4;
      for (var r = 0; r < rows; r++) {
        var list = rowOf(r), tall = Math.max.apply(null, list.map(function (n) { return D.SIZE[n.icon][1] * k; }).concat(0)), low = 0;
        list.forEach(function (n) {
          var w = D.SIZE[n.icon][0] * k, hh = D.SIZE[n.icon][1] * k, px = slim ? W / 2 + n.slim[0] * (W / 2 - 52) : cx[n.at[0]], beside = slim && !n.slim[0] && !list.some(function (o) { return o.slim[0] > 0; }) && !lines.some(function (l) { return l.to === n.id && /right\S*$/.test(l.slimSides || '') || l.from === n.id && /^right/.test(l.slimSides || '') && spot(by[l.to])[0] > 0; });
          var top = slim ? y + (tall - hh) / 2 : y + tall - hh, b = at[n.id] = { x: px, y: top + hh / 2, w: w, h: hh, top: top, left: px - w / 2, right: px + w / 2, bottom: top + hh, n: n };
          var g = V.el('g', { class: 'k-uml__node' }, s.front), near = [n.id], t, sub, room;
          lines.forEach(function (l) { if (l.from === n.id || l.to === n.id) near.push(l.id, l.from, l.to); });
          V.el('rect', { x: b.left - 4, y: top - 4, width: w + 8, height: hh + 8, fill: 'transparent' }, g);
          D.draw(g, n.icon, px, top + hh, k);
          if (beside) {
            room = W - b.right - 24; sub = n.sub ? U.even(n.sub, room, small) : [];
            t = U.pill(g, b.right + 18, b.y - 10 - sub.length * 8, n.name, big); if (sub.length) U.text(g, b.right + 18, b.y + 12 - sub.length * 8, sub, { size: 12, cls: 'is-soft' });
          } else {
            room = slim ? 104 : Math.max(w, 150); sub = n.sub ? U.even(n.sub, room, small) : [];
            t = U.pill(g, px, b.bottom + 9, U.even(n.name, room, big), Object.assign({ anchor: 'middle' }, big)); if (sub.length) U.text(g, px, t.y + t.h + 1, sub, { size: small.size, cls: 'is-soft', anchor: 'middle' });
            b.bottom = t.y + t.h + (sub.length ? sub.length * U.lh(small) + 3 : 0);
          }
          low = Math.max(low, b.bottom);
          s.spot.hot(s.spot.add(g, near), n.id, { label: n.name + (n.sub ? ', ' + n.sub : ''), x: px, y: b.y, w: w, h: hh });
        });
        H = low; y = low + (tiny ? 92 : slim ? 78 : 50);
      }
      function row(l) { return spot(by[l.from])[1] === spot(by[l.to])[1]; }
      function gap(l, i) { return Math.abs(spot(by[l.from])[i] - spot(by[l.to])[i]); }
      function over(l) { return !(slim ? l.slimSides : l.sides) && row(l) && gap(l, 0) > 1; }
      function port(b, side) { var q = side.split(':'), o = OUT[q[0]], off = +q[1] || 0; return { o: o, p: [o[0] ? b.x + o[0] * (b.w / 2 + 11) : b.x + off, o[1] ? (o[1] < 0 ? b.top - 9 : b.bottom + 8) : b.y + off] }; }
      lines.forEach(function (l) {
        var a = at[l.from], b = at[l.to], g = V.el('g', { class: 'k-uml__link' + (l.todo ? ' is-todo' : '') }, s.back), o = { todo: l.todo, flow: !l.todo }, said = words(l), ts = { size: size, cls: l.todo ? 'is-hot' : '' }, mid, t, P, Q, sides = slim ? l.slimSides : l.sides, go, up, m, room;
        if (!sides && row(l) && gap(l, 0) === 1) {
          /* Hai máy cạnh nhau: đi ở trên, về ở dưới. */
          go = b.x > a.x ? 1 : -1; m = Math.max(a.bottom - a.h < b.bottom - b.h ? b.y : a.y, 0); m = (a.h < b.h ? a : b).y;
          up = go > 0 ? -1 : 1; var way = l.from + '>' + l.to, y0 = m + up * (15 + (used[way] || 0)), x0 = go > 0 ? a.right + 11 : a.left - 11, x1 = go > 0 ? b.left - 11 : b.right + 11, bow = y0 + up * 11;
          mid = U.curve(g, [x0, y0], [x0 + (x1 - x0) * .3, bow], [x1 - (x1 - x0) * .3, bow], [x1, y0], o);
          room = Math.abs(x1 - x0) - 8; said = U.even(said, room, ts);
          t = U.pill(g, mid[0], up < 0 ? mid[1] - 9 - said.length * U.lh(ts) : mid[1] + 9, said, Object.assign({ anchor: 'middle' }, ts));
          used[way] = (used[way] || 0) + said.length * U.lh(ts) + 28;      // đường sau của cùng chiều nằm ngoài chữ của đường trước
        } else if (!sides && !row(l) && Math.abs(a.x - b.x) < 2 && gap(l, 1) === 1) {
          /* Hai máy trên dưới: đi xuống ở bên phải, đi lên ở bên trái. */
          go = b.y > a.y ? 1 : -1; var xx = a.x + go * (12 + l.slot * 15), ya = go > 0 ? a.bottom + 7 : a.top - 9, yb = go > 0 ? b.top - 9 : b.bottom + 7;
          mid = U.curve(g, [xx, ya], [xx + go * 9, ya + (yb - ya) * .3], [xx + go * 9, yb - (yb - ya) * .3], [xx, yb], o);
          room = W / 2 - (slim ? (go < 0 ? sided && spot(by[l.from])[1] + spot(by[l.to])[1] === 1 : arcs) ? 78 : go > 0 && d.nodes.some(function (n) { return n.slim[0] > 0 && n.slim[1] >= Math.min(spot(by[l.from])[1], spot(by[l.to])[1]); }) ? 92 : 46 : 0); if (slim && sided && go < 0 && spot(by[l.from])[1] + spot(by[l.to])[1] === 1) room = Math.min(room, 116); said = U.even(said, room, ts); var many = lines.filter(function (x) { return x.from === l.from && x.to === l.to; }).length, lift = many > 1 ? (l.slot ? 1 : -1) * (said.length * U.lh(ts) / 2 + 4) : 0;
          t = U.pill(g, mid[0] + go * (14 + (many > 1 && !l.slot ? 15 : 0)), mid[1] + lift - said.length * U.lh(ts) / 2, said, Object.assign({ anchor: go > 0 ? 'start' : 'end' }, ts));
        } else {
          var q = (sides || (row(l) ? 'top top' : slim ? 'right right' : 'right left')).split(' '), nd = (slim ? l.slimNudge : l.nudge) || [0, 0], arc = slim && /^r.* r/.test(q.join(' '));
          P = port(a, q[0]); Q = port(b, q[1]);
          var reach = Math.hypot(P.p[0] - Q.p[0], P.p[1] - Q.p[1]) * .42, c1 = [P.p[0] + P.o[0] * reach, P.p[1] + P.o[1] * reach], c2 = [Q.p[0] + Q.o[0] * reach, Q.p[1] + Q.o[1] * reach];
          if (q[0][0] === 't' && q[1][0] === 't') { c1[1] = c2[1] = Math.min(P.p[1], Q.p[1]) - 42; c1[0] += (Q.p[0] - P.p[0]) * .12; c2[0] -= (Q.p[0] - P.p[0]) * .12; }      // vòng qua trên đầu máy ở giữa
          if (arc) c1[0] = c2[0] = (8 * (W - 5) - P.p[0] - Q.p[0]) / 6;      // vòng sát mép phải
          mid = U.curve(g, P.p, c1, c2, Q.p, o);
          room = l.links[0].room || 200; var flat = slim && row(l);
          said = U.even(said, slim ? Math.min(room, flat ? Math.abs(P.p[0] - Q.p[0]) + 10 : 76) : room, ts);
          var stand = Math.abs(P.p[0] - Q.p[0]) < 2;      // đường ngắn: chữ đứng cạnh đường, không đè lên
          t = U.pill(g, arc ? W - 2 : mid[0] + nd[0] + (stand ? 20 : 0), mid[1] + nd[1] - said.length * U.lh(ts) * (flat ? 1 : .5) - (flat ? 7 : 0), said, Object.assign({ anchor: arc ? 'end' : stand ? 'start' : 'middle' }, ts));
        }
        V.el('path', { d: g.querySelector('path').getAttribute('d'), class: 'k-uml__reach' }, g);
        s.spot.hot(s.spot.add(g, [l.id, l.from, l.to]), l.id, { label: pair(l) + ': ' + words(l), x: t.x + t.w / 2, y: t.y + t.h / 2, w: t.w, h: t.h });
      });
      return H + 6;
    }, { items: items, panel: panel, hint: d.hint || Kit.t('Choose an arrow to see what it carries.'), side: d.side, begin: first.id });
    /* Bảng dữ liệu: đường của hình ghép với "paths" của file theo hai máy (id hoặc tên) và use case. */
    function data() {
      var box = h('div', { class: 'k-uml__data', 'aria-live': 'polite' }), ready = null, want = null, M = null;
      function same(x, id) { x = String(x).toLowerCase(); return x === id.toLowerCase() || x === by[id].name.toLowerCase(); }
      /** Mỗi path của file nằm ở đúng một đường: cùng hai máy và cùng use case; không có đường cùng chiều thì nằm ở đường chiều kia. "also" của link: use case đi cùng mà không ghi trên hình. */
      function home(p) {
        function match(l, a, b) { return same(p.from, l[a]) && same(p.to, l[b]) && l.links.some(function (k) { return k.text.split(', ').concat(k.also || []).indexOf(p.use_case) >= 0; }); }
        var free = lines.filter(function (l) { return !l.todo === !!(p.structures && p.structures.length); });
        return free.filter(function (l) { return match(l, 'from', 'to'); })[0] || free.filter(function (l) { return match(l, 'to', 'from'); })[0];
      }
      function entries(l) {
        var mine = M.paths.filter(function (p) { return p.structures && p.structures.length && home(p) === l; }), order = [], out = [];
        mine.forEach(function (p) { if (order.indexOf(p.use_case) < 0) order.push(p.use_case); });
        order.forEach(function (u) {
          var seen = {};
          mine.filter(function (p) { return p.use_case === u; }).forEach(function (p) { M.roots(p.structures).forEach(function (s) { if (!seen[s]) { seen[s] = true; out.push({ structure: s, path: p, turned: same(p.from, l.from) ? null : by[l.to].name + ' → ' + by[l.from].name }); } }); });
        });
        return out;
      }
      function none(l) { return [h('p', { class: 'k-contract__none' }, [h('b', null, Kit.t('No format yet')), '. '].concat(l.links.filter(function (x) { return x.href; }).map(function (x) { return h('a', { href: x.href }, l.links.length > 1 ? x.text : x.more || Kit.t('Full specification')); }).reduce(function (p, a) { return p.concat(p.length ? [' · ', a] : [a]); }, [])))]; }
      function show(id, at) {
        want = id; if (!ready) return;
        var l = lines.filter(function (x) { return x.id === id; })[0], n = by[id];
        if (l && l.todo) ready.show([{ note: none(l) }], { title: pair(l), tag: Kit.t('Not built') });
        else if (l) { var e = entries(l); ready.show(e.length ? e : [{ note: [facts(l.links, l.links.length === 1)] }], { title: pair(l) }, Math.max(0, e.map(function (x) { return x.structure; }).indexOf(at))); }
        else ready.show([], n ? { title: n.name, tag: n.sub, note: h('p', null, n.info || '') } : { title: '', note: h('p', null, d.hint || Kit.t('Choose an arrow to see what it carries.')) });
      }
      f.fig.classList.add('has-contract');
      Kit.use('contract').then(function () { return Kit.contract.load(d.contract); }).then(function (m) {
        M = m; ready = Kit.contract.viewer(m, { links: d.cases || {}, home: true }); box.replaceChildren(ready.el); show(want);
        m.paths.forEach(function (p) { if (Kit.lint && !home(p)) Kit.lint('uml-map', 'path "' + p.id + '" (' + p.from + ' → ' + p.to + ', ' + p.use_case + ') is not drawn', f.fig); });
        Kit.contract.follow(m, ready, function (id) {
          var hit = null;
          lines.some(function (l) { return !l.todo && entries(l).some(function (e) { var r = m.reach(e.structure, id); if (r && (!hit || r.length < hit.r.length)) hit = { l: l, s: e.structure, r: r }; return r && !r.length; }); });
          if (hit) { scene.spot.begin(hit.l.id); show(hit.l.id, hit.s); return hit.r; }
          scene.spot.begin(null); ready.show([{ structure: id }], null);
        });
      }).catch(function (e) { console.error(e); box.replaceChildren(h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, h('p', null, Kit.t('Could not load the data description.')))); });
      return { el: box, show: show };
    }
    if (d.legend) V.ui(f.fig, { head: [legend()] });
  });
});
