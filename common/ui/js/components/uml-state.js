/* components/uml-state.js — state diagram: mỗi trạng thái một ô, mỗi lần chuyển một mũi tên có số; bấm để xem vì sao chuyển. figure.k-viz.k-uml.k-uml-state.
   JSON: { "label", "hint"?, "icon": máy, "states": [ { "id", "name", "sub"?, "at": [cột, hàng], "first"?: trạng thái bắt đầu, "main"?: trạng thái chính, "info"? } ],
           "moves": [ { "from", "to", "text", "info"?, "via"?, "shift"?: [đầu, cuối], "nudge"?: [x, y] của chữ, "left"?: chữ bên trái đường, "y"?: id ô mà mũi tên rời khung ở ngang hàng } ],
           "frames"?: [ { "title", "ids": [ … ], "id"?: để một mũi tên đi ra từ cả khung } ] khung bao các trạng thái con }
   via: bỏ trống là thẳng, hoặc ngang rồi dọc; "v" dọc rồi ngang; "over", "under" đi vòng trên, dưới. shift dời điểm ra và điểm vào dọc theo cạnh, tính bằng px.
   Khung hẹp: các ô xếp dọc theo thứ tự khai, đường nhảy cóc chạy ở bên phải, tên của mũi tên nằm ở danh sách dưới hình. */
Kit.define('uml-state', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase;
  return Kit.dataFigure.module('k-uml-state', function (f) {
    var d = f.data, by = {}, paths = {}, stop = null, items, whole = {};      // whole: các khung có id, đi ra được như một trạng thái
    f.need(Array.isArray(d.states) && d.states.length > 1, '"states" cần ít nhất hai trạng thái.');
    d.states.forEach(function (q) { f.need(!by[q.id], 'Hai trạng thái cùng id "' + q.id + '".'); by[q.id] = q; });
    (d.frames || []).forEach(function (fr) { if (fr.id) whole[fr.id] = by[fr.id] = { id: fr.id, name: fr.title, ids: fr.ids, at: by[fr.ids[0]].at }; });
    (d.moves || []).forEach(function (m, i) { f.need(by[m.from] && by[m.to], 'Mũi tên ' + (i + 1) + ': không có trạng thái "' + (by[m.from] ? m.to : m.from) + '".'); m.id = 'm' + i; });
    var tone = U.TONES[d.icon] || 'person';
    items = d.states.map(function (q) { return { id: q.id, title: q.name, tag: q.sub, text: q.info || '' }; }).concat(d.moves.map(function (m, i) { return { id: m.id, title: (i + 1) + ' · ' + m.text, tag: by[m.from].name + ' → ' + by[m.to].name, text: m.info || '' }; }));
    var s = U.scene(f, function (s) {
      var slim = s.slim, W = s.W, at = {}, H = 0, edge = 0, frames = V.el('g', null, s.back);
      paths = {};
      if (slim) {
        var w = Math.min(184, W * .56), y = 4;
        d.states.forEach(function (q) {
          var inner = (d.frames || []).filter(function (r) { return r.ids[0] === q.id; })[0];
          if (inner) y += 24;
          if (q.first) y += 32;
          var ports = ends(q.id).length, h = Math.max(tall(q, w), 15 * ports + 6);
          at[q.id] = { x: 8 + w / 2, y: y + h / 2, w: w, h: h }; y += h + 42; H = y - 38;
        });
      } else {
        var C = Math.max.apply(null, d.states.map(function (q) { return q.at[0]; })) + 1, R = Math.max.apply(null, d.states.map(function (q) { return q.at[1]; })) + 1; edge = (d.frames || []).length ? 16 : 3; var cw = Math.min(180, (W - 2 * edge - (C - 1) * 74) / C), gap = C > 1 ? (W - 2 * edge - C * cw) / (C - 1) : 0, hs = [], ys = [], top = d.states.some(function (q) { return q.first && q.at[1] < 1; }) || d.moves.some(function (m) { return m.via === 'over' && by[m.from].at[1] < 1; }) ? 42 : (d.frames || []).some(function (r) { return r.ids.some(function (i) { return by[i].at[1] < 1; }); }) ? 34 : 4;
        for (var r = 0; r < R; r++) { hs[r] = Math.max.apply(null, d.states.filter(function (q) { return Math.round(q.at[1]) === r; }).map(function (q) { return tall(q, cw); }).concat(50)); ys[r] = top + hs[r] / 2; top += hs[r] + (d.rowGap || 72); }
        d.states.forEach(function (q) { var r = Math.floor(q.at[1]), y = ys[r] + (q.at[1] - r) * ((ys[r + 1] || ys[r]) - ys[r]); at[q.id] = { x: edge + cw / 2 + q.at[0] * (cw + gap), y: y, w: cw, h: hs[Math.round(q.at[1])] }; });
        H = top - (d.rowGap || 72) + (d.moves.some(function (m) { return m.via === 'under' && Math.max(by[m.from].at[1], by[m.to].at[1]) >= R - 1; }) ? 42 : (d.frames || []).length ? 18 : 4);
      }
      function tall(q, w) { return Math.max(50, 24 + 19 + (q.sub ? U.wrap(q.sub, w - 20, { size: 12 }).length * 16 : 0)); }
      /* Khung hẹp: mũi tên sang ô kế tiếp đi thẳng xuống, các mũi tên khác vòng ra bên phải. Đường ngắn nằm trong, đường dài nằm ngoài;
         trên cạnh một ô, đường đi lên đứng trên, đường đi xuống đứng dưới, nhờ vậy chúng không cắt nhau. */
      function row(id) { return d.states.indexOf(whole[id] ? by[whole[id].ids[whole[id].ids.length - 1]] : by[id]); }
      function jump(m) { return row(m.to) - row(m.from); }
      function ends(id) { return d.moves.filter(function (m) { return (m.from === id || m.to === id) && jump(m) !== 1; }); }
      function other(m, id) { return row(m.from === id ? m.to : m.from) - row(id); }
      function slot(m, id) {
        var list = ends(id).sort(function (p, q) { var a = other(p, id), b = other(q, id); return (a > 0) - (b > 0) || (a < 0 ? p.track - q.track : q.track - p.track); });
        return (list.indexOf(m) - (list.length - 1) / 2) * 15;
      }
      /** Chỗ của số trên đường dọc: ở giữa, hoặc lệch đi nếu đúng chỗ ấy có đường ngang khác cắt qua. */
      function free(y0, y1, m) {
        var cross = d.moves.filter(function (o) { return o !== m && jump(o) !== 1 && o.track > m.track; }).reduce(function (l, o) { return l.concat(at[o.from].y + slot(o, o.from), at[o.to].y + slot(o, o.to)); }, []);
        var best = [.5, .36, .64, .25, .75].filter(function (k) { return cross.every(function (c) { return Math.abs(c - y0 - (y1 - y0) * k) > 12; }); })[0];
        return y0 + (y1 - y0) * (best || .5);
      }
      if (slim) {
        var tracks = [];
        d.moves.filter(function (m) { return jump(m) !== 1; }).sort(function (p, q) { return Math.abs(jump(p)) - Math.abs(jump(q)); }).forEach(function (m) {
          var lo = Math.min(row(m.from), row(m.to)), hi = Math.max(row(m.from), row(m.to)), k = 0;
          while ((tracks[k] || []).some(function (o) { return lo < o[1] && hi > o[0]; })) k++;
          (tracks[k] = tracks[k] || []).push([lo, hi]); m.track = k;
        });
      }
      (d.frames || []).forEach(function (fr) {
        var b = fr.ids.map(function (i) { return at[i]; }), p = slim ? 7 : 14, x = Math.min.apply(null, b.map(function (o) { return o.x - o.w / 2; })) - p, x2 = Math.max.apply(null, b.map(function (o) { return o.x + o.w / 2; })) + p, y = Math.min.apply(null, b.map(function (o) { return o.y - o.h / 2; })) - (slim ? 23 : 30), y2 = Math.max.apply(null, b.map(function (o) { return o.y + o.h / 2; })) + p;
        V.el('rect', { x: x, y: y, width: x2 - x, height: y2 - y, rx: 16, class: 'k-uml__lane', 'data-tone': tone }, frames); U.text(frames, x + 12, y + (slim ? 3 : 7), fr.title, { size: 12.500, bold: true, cls: 'is-soft' });
        if (fr.id) at[fr.id] = { x: (x + x2) / 2, y: (y + y2) / 2, w: x2 - x, h: y2 - y };
      });
      d.states.forEach(function (q) {
        var b = at[q.id], g = V.el('g', { 'data-tone': tone }, s.front), near = [q.id];
        d.moves.forEach(function (m) { if (m.to === q.id || m.from === q.id || whole[m.from] && whole[m.from].ids.indexOf(q.id) >= 0) near.push(m.id, m.to, whole[m.from] ? q.id : m.from); });
        s.spot.add(g, near);
        if (q.first) { var t0 = b.y - b.h / 2; V.el('circle', { cx: b.x, cy: t0 - 29, r: 8, class: 'k-uml__solid' }, g); U.arrow(g, [[b.x, t0 - 21], [b.x, t0 - 1]]); }
        U.box(g, b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, { r: 15, cls: q.main ? 'is-main' : 'is-state' });
        var sub = q.sub ? U.wrap(q.sub, b.w - 20, { size: 12 }) : [], ty = b.y - (19 + sub.length * 16) / 2;
        U.text(g, b.x, ty, q.name, { size: 14, bold: true, anchor: 'middle' }); if (sub.length) U.text(g, b.x, ty + 20, sub, { size: 12, anchor: 'middle', cls: 'is-soft' });
        s.spot.hot(g, q.id, { label: q.name + (q.sub ? ', ' + q.sub : ''), x: b.x, y: b.y, w: b.w, h: b.h });
      });
      d.moves.forEach(function (m, i) {
        var a = at[m.from], b = at[m.to], sh = m.shift || [0, 0], g = V.el('g', { class: 'k-uml__link' }, s.back), pts, mx, my, horiz = false, step = jump(m), ey = m.y == null ? a.y : at[m.y].y;      // y: mũi tên rời khung ở ngang hàng ô nào
        if (slim) {
          if (step === 1) { mx = by[m.from].ids ? b.x : a.x - 20; pts = [[mx, a.y + a.h / 2], [mx, b.y - b.h / 2]]; my = (pts[0][1] + pts[1][1]) / 2 - 2; }
          else {
            var x = a.x + a.w / 2, rx = 8 + w + 24 + m.track * 25, pa = slot(m, m.from), pb = slot(m, m.to); pts = [[x, a.y + pa], [rx, a.y + pa], [rx, b.y + pb], [b.x + b.w / 2, b.y + pb]];
            mx = rx; my = free(a.y + pa, b.y + pb, m);
            if (m.from === m.to) { pts = [[x, a.y - 12], [x + 22, a.y - 12], [x + 22, a.y + 12], [x, a.y + 12]]; mx = x + 22; my = a.y; }
          }
        } else if (m.from === m.to) { var q = a.x + a.w / 2 - 34; pts = [[q, a.y - a.h / 2], [q, a.y - a.h / 2 - 26], [q + 24, a.y - a.h / 2 - 26], [q + 24, a.y - a.h / 2]]; mx = q + 12; my = a.y - a.h / 2 - 26; horiz = true; }
        else if (m.via === 'over' || m.via === 'under') { var o = m.via === 'over' ? -1 : 1, ly = o < 0 ? Math.min(a.y - a.h / 2, b.y - b.h / 2) - (edge > 9 ? 44 : 28) : Math.max(a.y + a.h / 2, b.y + b.h / 2) + 28; pts = [[a.x + sh[0], a.y + o * a.h / 2], [a.x + sh[0], ly], [b.x + sh[1], ly], [b.x + sh[1], b.y + o * b.h / 2]]; mx = (pts[1][0] + pts[2][0]) / 2; my = ly; horiz = true; }
        else if (Math.abs(ey - b.y) < 4) { var e = b.x > a.x ? 1 : -1; my = ey + sh[0]; pts = [[a.x + e * a.w / 2, my], [b.x - e * b.w / 2, my]]; mx = (pts[0][0] + pts[1][0]) / 2; horiz = true; }
        else if (Math.abs(a.x - b.x) < 4) { var v = b.y > a.y ? 1 : -1; mx = a.x + sh[0]; pts = [[mx, a.y + v * a.h / 2], [mx, b.y - v * b.h / 2]]; my = (pts[0][1] + pts[1][1]) / 2; }
        else if (m.via === 'v') { var c = b.y > a.y ? 1 : -1, j = b.x > a.x ? 1 : -1; pts = [[a.x + sh[0], a.y + c * a.h / 2], [a.x + sh[0], b.y + sh[1]], [b.x - j * b.w / 2, b.y + sh[1]]]; mx = (a.x + sh[0] + pts[2][0]) / 2; my = b.y + sh[1]; horiz = true; }
        else { var t = b.x > a.x ? 1 : -1, z = b.y > a.y ? 1 : -1; pts = [[a.x + t * a.w / 2, a.y + sh[0]], [b.x + sh[1], a.y + sh[0]], [b.x + sh[1], b.y - z * b.h / 2]]; mx = b.x + sh[1]; my = (a.y + sh[0] + pts[2][1]) / 2 + 6 * z; }
        V.el('path', { d: 'M' + pts.join('L'), class: 'k-uml__reach' }, g);
        paths[m.id] = U.arrow(g, pts);
        var nd = m.nudge || [0, 0];
        if (slim) U.badge(g, mx, my, i + 1, 9);
        else {
          var to = { size: 12.500, halo: true }, room = m.room || (horiz ? Math.max(58, Math.abs(pts[pts.length > 2 ? 1 : 0][0] - pts[pts.length > 2 ? 2 : 1][0]) - 26) : 118), lines = U.wrap(m.text, room, to), lw = Math.max.apply(null, lines.map(function (l) { return U.width(l, to); }));
          if (horiz) { U.text(g, mx + 10 + nd[0], my - 6 - lines.length * 17 + nd[1], lines, { size: 12.500, halo: true, anchor: 'middle' }); U.badge(g, mx - lw / 2 - 4 + nd[0], my - 6 - lines.length * 17 + 9 + nd[1], i + 1, 9); }
          else { var out = m.left || mx + 14 + nd[0] + lw > W - 2; U.badge(g, mx + nd[0], my + nd[1], i + 1, 9); U.text(g, mx + (out ? -14 : 14) + nd[0], my - lines.length * 8.500 + nd[1], lines, { size: 12.500, halo: true, anchor: out ? 'end' : 'start' }); }
        }
        s.spot.hot(s.spot.add(g, [m.id, m.from, m.to].concat(whole[m.from] ? whole[m.from].ids : [])), m.id, { label: (i + 1) + ', ' + m.text, x: slim ? mx : null, y: my, w: 26, h: 26 });
      });
      return H;
    }, {
      items: items, hint: d.hint || Kit.t('Choose a state or an arrow to read it.'), begin: (d.states.filter(function (q) { return q.main; })[0] || d.states[0]).id,
      keys: d.moves.map(function (m, i) { return { id: m.id, n: i + 1, text: m.text }; }),
      onPick: function (id) {
        if (stop) stop();
        stop = paths[id] ? U.travel(s.svg, paths[id]) : null;
      }
    });
  });
});
