/* components/uml-map.js — bản đồ hệ thống: mỗi máy một thẻ, mỗi mũi tên có số; bấm mũi tên thì hiện gửi gì, bằng cách nào, khi nào; mở trang thì mũi tên 1 đã chọn sẵn. figure.k-viz.k-uml.k-uml-map.
   JSON: { "label", "hint"?, "rowGaps"?: khoảng cách dọc sau từng hàng, mặc định 18,
           "nodes": [ { "id", "name", "sub"?, "icon", "at": [cột, hàng, số hàng chiếm = 1], "slim": [cột, hàng], "small"?: thẻ thấp, "parts"?: [ "Auth" | { "text", "topic" }… ] } ],
           "links": [ { "from", "to", "text", "title"?, "facts": [["Gửi gì", "…"]…], "todo"?, "under"?: đi vòng bên dưới } ],
           "topics"?: [ { "id", "title", "tag"?, "facts", "links": [số mũi tên…] } ] }
   Mũi tên giữa hai máy tự giãn đều; hai máy lệch cả cột lẫn hàng thì đi ngang rồi dọc.
   topics: một việc nằm ở vài máy. Nhãn mang "topic" bấm được: mọi nhãn cùng topic và các mũi tên của nó cùng sáng.
   Khung hẹp: máy xếp theo slim, trên mũi tên chỉ còn số, tên nằm ở danh sách dưới hình; mũi tên nhảy qua một hàng chạy dọc mép phải. */
Kit.define('uml-map', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase, CHIP = { size: 12 };
  return Kit.dataFigure.module('k-uml-map', function (f) {
    var d = f.data, by = {}, paths = {}, stop = null, links = d.links || [], topics = d.topics || [];
    f.need(Array.isArray(d.nodes) && d.nodes.length > 1, '"nodes" cần ít nhất hai máy.');
    d.nodes.forEach(function (n) { f.need(U.TONES[n.icon], 'Máy "' + n.id + '": không có hình "' + n.icon + '".'); by[n.id] = n; n.parts = (n.parts || []).map(function (p) { return p.text ? p : { text: p }; }); });
    links.forEach(function (l, i) { f.need(by[l.from] && by[l.to], 'Mũi tên ' + (i + 1) + ': không có máy "' + (by[l.from] ? l.to : l.from) + '".'); l.id = 'l' + i; });
    function touches(l, n) { return l.from === n.id || l.to === n.id; }
    function pair(l, o) { return o.from === l.from && o.to === l.to || o.from === l.to && o.to === l.from; }
    function topicOf(l) { return topics.filter(function (t) { return (t.links || []).indexOf(links.indexOf(l) + 1) >= 0; }).map(function (t) { return t.id; }); }
    var items = links.map(function (l, i) { return { id: l.id, title: (i + 1) + ' · ' + (l.title || l.text), tag: by[l.from].name + ' → ' + by[l.to].name + (l.todo ? ' · ' + Kit.t('Not built') : ''), text: U.facts(l.facts || []) }; })
      .concat(topics.map(function (t) { return { id: t.id, title: t.title, tag: t.tag, text: U.facts(t.facts || []) }; }));

    /** Các nhãn trong thẻ, xếp hàng ngang rồi xuống dòng; trả về chỗ của từng nhãn và chiều cao. */
    function flow(n, w) {
      var px = 12, row = 0, out = n.parts.map(function (p) { var pw = U.width(p.text, { size: 12, bold: !!p.topic }) + (p.topic ? 36 : 16); if (px > 12 && px + pw > w - 8) { px = 12; row++; } var o = { p: p, x: px, y: row * 28, w: pw, h: 23 }; px += pw + 6; return o; });
      return { list: out, h: out.length ? row * 28 + 30 : 0 };
    }
    function label(s, n, p, x, y, w, h) {
      var g = V.el('g', { 'data-tone': U.TONES[n.icon] }, s.front), key = !!p.topic;
      U.box(g, x, y, w, h, { r: 7, cls: key ? 'is-main' : 'is-chip' });
      if (key) U.icon(g, 'chart', x + 16, y + h / 2, .62);
      U.text(g, x + w / 2 + (key ? 9 : 0), y + h / 2 - 8, p.text, { size: 12, bold: key, anchor: 'middle' });
      if (key) s.spot.hot(s.spot.add(g, [p.topic, n.id]), p.topic, { label: p.text + ', ' + n.name, x: x + w / 2, y: y + h / 2, w: w, h: h });
      else s.spot.add(g, near(n));
    }
    function near(n) { return [n.id].concat(links.filter(function (l) { return touches(l, n); }).map(function (l) { return l.id; }), n.parts.map(function (p) { return p.topic; }).filter(Boolean)); }
    /** Thẻ nằm: hình và tên ở một hàng, nhãn bên dưới. Thẻ đứng: mọi thứ căn giữa. */
    function lying(s, g, n, b) {
      var tile = b.w > 130 && U.width(n.name, { size: 14, bold: true }) + 60 < b.w, x = b.x + (tile ? 52 : 12);
      if (!n.parts.length) b = { x: b.x, y: b.y + (b.h - 56) / 2, w: b.w };      // không có nhãn: hình và tên đứng giữa thẻ
      if (tile) U.tile(g, n.icon, b.x + 28, b.y + 28, 16);
      U.text(g, x, b.y + (n.sub ? 10 : 19), n.name, { size: 14, bold: true }); if (n.sub) U.text(g, x, b.y + 29, n.sub, { size: 12, cls: 'is-soft' });
      flow(n, b.w).list.forEach(function (o) { label(s, n, o.p, b.x + o.x, b.y + 54 + o.y, o.w, o.h); });
    }
    function standing(s, g, n, b) {
      var cx = b.x + b.w / 2, top = b.y + (b.h - 86 - (n.sub ? 2 : -14) - n.parts.length * 30) / 2 + 4;
      U.tile(g, n.icon, cx, top + 21, 21); U.text(g, cx, top + 48, n.name, { size: 15, bold: true, anchor: 'middle' }); if (n.sub) U.text(g, cx, top + 68, n.sub, { size: 12, anchor: 'middle', cls: 'is-soft' });
      n.parts.forEach(function (p, i) { label(s, n, p, b.x + 12, top + (n.sub ? 92 : 76) + i * 30, b.w - 24, 25); });
    }

    function placeSlim(W) {
      var rows = [], y = 2, at = {}, rails = links.filter(far).sort(function (p, q) { return Math.abs(hop(p)) - Math.abs(hop(q)); }), room = rails.length ? 8 + 17 * rails.length : 0;
      function hop(l) { return by[l.to].slim[1] - by[l.from].slim[1]; }
      function far(l) { return Math.abs(hop(l)) > 1; }
      d.nodes.forEach(function (n) { var r = n.slim[1]; (rows[r] = rows[r] || []).push(n); });
      rows.forEach(function (r) {
        var w = (W - 4 - room - (r.length - 1) * 12) / r.length, h = Math.max.apply(null, r.map(function (n) { return 56 + flow(n, w).h; }));
        r.forEach(function (n) { at[n.id] = { x: 2 + n.slim[0] * (w + 12), y: y, w: w, h: h }; });
        y += h + 62;
      });
      /* Như ở uml-state: đường ngắn nằm trong; trên cạnh một thẻ, đường đi lên đứng trên, đường đi xuống đứng dưới. */
      function port(l, id) {
        function up(o) { return (o.from === id ? hop(o) : -hop(o)) < 0; }
        var list = rails.filter(function (o) { return o.from === id || o.to === id; }).sort(function (p, q) { return up(q) - up(p) || (up(p) ? 1 : -1) * (rails.indexOf(p) - rails.indexOf(q)); });
        return at[id].y + at[id].h / 2 + (list.indexOf(l) - (list.length - 1) / 2) * 16;
      }
      return { at: at, H: y - 62, rail: function (l) { var k = rails.indexOf(l); return k < 0 ? null : { x: W - room + 12 + 17 * k, y0: port(l, l.from), y1: port(l, l.to) }; } };
    }
    function placeWide(W) {
      function most(f) { return Math.max.apply(null, d.nodes.map(f)); }
      function gapAfter(r) { return (d.rowGaps || [])[r] || 18; }
      var at = {}, H = 0, cols = most(function (n) { return n.at[0]; }) + 1, rows = most(function (n) { return n.at[1] + (n.at[2] || 1); }), w = Math.min(146, (W - 4 - (cols - 1) * 84) / cols), gap = (W - 4 - cols * w) / Math.max(1, cols - 1), tall = Array(rows).fill(0), y = [2];
      function need(n) {
        var busy = Math.max.apply(null, d.nodes.map(function (o) { return o.at[0] === n.at[0] ? 0 : links.filter(function (l) { return !l.under && touches(l, n) && touches(l, o); }).length; }));
        return Math.max(n.small ? 56 : 104 + (n.sub ? 14 : 0) + n.parts.length * 30, busy * 58 + 8);
      }
      d.nodes.forEach(function (n) { if ((n.at[2] || 1) === 1) tall[n.at[1]] = Math.max(tall[n.at[1]], need(n)); });
      d.nodes.forEach(function (n) { var span = n.at[2] || 1, sum = 0, k; for (k = 0; k < span; k++) sum += tall[n.at[1] + k] + (k ? gapAfter(n.at[1] + k - 1) : 0); for (k = 0; k < span; k++) tall[n.at[1] + k] += Math.max(0, need(n) - sum) / span; });
      for (var r = 1; r <= rows; r++) y[r] = y[r - 1] + tall[r - 1] + gapAfter(r - 1);
      d.nodes.forEach(function (n) { var last = n.at[1] + (n.at[2] || 1) - 1, b = at[n.id] = { x: 2 + n.at[0] * (w + gap), y: y[n.at[1]], w: w }; b.h = y[last] + tall[last] - b.y; H = Math.max(H, b.y + b.h); });
      return { at: at, H: H };
    }
    /** Đường của một mũi tên: {pts, x, y: chỗ của số, text: chỗ của tên}. */
    function route(l, P, slim) {
      var a = P.at[l.from], b = P.at[l.to], same = links.filter(function (o) { return !o.under && pair(l, o); }), part = (same.indexOf(l) + .5) / same.length, rail = slim && P.rail(l), x, y, p, q, dn = b.y > a.y;
      if (rail) return { pts: [[a.x + a.w, rail.y0], [rail.x, rail.y0], [rail.x, rail.y1], [b.x + b.w + 1, rail.y1]], x: rail.x, y: (rail.y0 + rail.y1) / 2 };
      if (l.under && !slim) { p = a.x + a.w / 2; q = b.x + b.w / 2; y = P.H + 34; x = (p + q) / 2; return { pts: [[p, a.y + a.h], [p, y], [q, y], [q, b.y + b.h + 1]], x: x, y: y, text: [x + 18, y - 20, 'start', 400] }; }
      p = Math.max(a.x, b.x); q = Math.min(a.x + a.w, b.x + b.w);
      if (q > p) { x = p + (q - p) * part; y = dn ? (a.y + a.h + b.y) / 2 : (b.y + b.h + a.y) / 2; return { pts: [[x, dn ? a.y + a.h : a.y], [x, dn ? b.y - 1 : b.y + b.h + 1]], x: x, y: y, text: [x + 14, y - 9, 'start', 78] }; }
      var right = b.x > a.x, t = Math.max(a.y, b.y), u = Math.min(a.y + a.h, b.y + b.h), x0 = right ? a.x + a.w : a.x;
      if (u > t) { y = t + (u - t) * part + (u - t > 70 ? 8 : 0); q = right ? b.x - 1 : b.x + b.w + 1; x = (x0 + q) / 2; return { pts: [[x0, y], [q, y]], x: x, y: y, text: [x, y - 13, 'middle', Math.abs(q - x0) - 4] }; }
      x = b.x + b.w / 2; y = a.y + a.h / 2; return { pts: [[x0, y], [x, y], [x, dn ? b.y - 1 : b.y + b.h + 1]], x: (x0 + x) / 2, y: y, text: [(x0 + x) / 2, y - 13, 'middle', Math.abs(x - x0) - 20] };
    }

    var s = U.scene(f, function (s) {
      var slim = s.slim, P = slim ? placeSlim(s.W) : placeWide(s.W), low = P.H;
      paths = {};
      d.nodes.forEach(function (n) {
        var b = P.at[n.id], g = V.el('g', { 'data-tone': U.TONES[n.icon] }, s.front);
        U.box(g, b.x, b.y, b.w, b.h, { r: 14, cls: 'is-machine' });
        s.spot.add(g, near(n));
        (slim || n.small ? lying : standing)(s, g, n, b);
      });
      links.forEach(function (l, i) {
        var g = V.el('g', { class: 'k-uml__link' + (l.todo ? ' is-todo' : ''), 'data-tone': U.TONES[by[l.from].icon] }, s.back), r = route(l, P, slim);
        low = Math.max(low, l.under && !slim ? r.y + 12 : 0);
        V.el('path', { d: 'M' + r.pts.join('L'), class: 'k-uml__reach' }, g);
        paths[l.id] = U.arrow(g, r.pts, { todo: l.todo });
        U.badge(g, r.x, r.y, i + 1, slim ? 10 : 9);
        if (!slim) { var lines = U.wrap(l.text, r.text[3], CHIP); U.text(g, r.text[0], r.text[1] - (r.text[2] === 'middle' ? 16 * lines.length : 0), lines, { size: 12, anchor: r.text[2], halo: true }); }
        s.spot.hot(s.spot.add(g, [l.id, l.from, l.to].concat(topicOf(l))), l.id, { label: (i + 1) + ', ' + by[l.from].name + ' → ' + by[l.to].name + ': ' + l.text + (l.todo ? ', ' + Kit.t('Not built') : ''), x: slim ? r.x : null, y: r.y, w: 30, h: 30 });
      });
      return low + 4;
    }, {
      items: items, hint: d.hint || Kit.t('Choose an arrow to see what it carries.'), begin: links.length ? 'l0' : null,
      keys: links.map(function (l, i) { return { id: l.id, n: i + 1, text: l.text, todo: l.todo }; }),
      onPick: function (id) {
        if (stop) stop();
        stop = paths[id] ? U.travel(s.svg, paths[id]) : null;
      }
    });
  });
});
