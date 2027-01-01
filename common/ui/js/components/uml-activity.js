/* components/uml-activity.js — activity diagram có làn: mỗi máy (người) một làn, việc đi từ trên xuống, có rẽ nhánh và làm song song. figure.k-viz.k-uml.k-uml-activity.
   JSON: { "label", "hint"?, "lanes": [ { "id", "name", "icon": máy, hoặc vài máy chung một làn: [ "server", "web" ] } ],
           "rows": [ [ nút… ] ], nút = { "id", "lane", "kind"?: "act" | "ask" | "start" | "end" | "bar", "text", "sub"?, "info"?, "todo"?, "icon"?: máy của nút khi làn có vài máy, "to"?: làn cuối của "bar" },
           "links": [ [ từ, tới, "chữ"?, "side" | "back"? ] ] }
   bar: vạch tách hoặc gộp các việc song song. side: đường ra từ cạnh của nút thay vì từ đáy. back: quay lên một nút ở hàng trên, vào từ cạnh của nút ấy.
   Một nút null trong hàng là chỗ trống: ở khung hẹp nút kia đứng lệch sang bên, nhường lối cho đường đi.
   Khung hẹp: không còn làn, mỗi nút mang màu và hình của máy. */
Kit.define('uml-activity', function (Kit) {
  'use strict';
  var V = Kit.viz, U = Kit.umlBase;
  return Kit.dataFigure.module('k-uml-activity', function (f) {
    var d = f.data, lane = {}, node = {}, all = [];
    f.need(Array.isArray(d.lanes) && d.lanes.length, '"lanes" cần một danh sách.');
    f.need(Array.isArray(d.rows) && d.rows.length, '"rows" cần một danh sách.');
    d.lanes.forEach(function (l, i) { var icons = [].concat(l.icon); icons.forEach(function (k) { f.need(U.TONES[k], 'Làn "' + l.id + '": không có hình "' + k + '".'); }); lane[l.id] = { i: i, name: l.name, icons: icons, tone: icons.length > 1 ? null : U.TONES[icons[0]] }; });
    d.rows.forEach(function (r) { r.filter(Boolean).forEach(function (n) { f.need(lane[n.lane], 'Nút "' + n.id + '": không có làn "' + n.lane + '".'); f.need(!node[n.id], 'Hai nút cùng id "' + n.id + '".'); node[n.id] = n; if (n.text) all.push(n); }); });
    (d.links || []).forEach(function (l) { f.need(node[l[0]] && node[l[1]], 'Đường nối ' + l[0] + ' → ' + l[1] + ': không có nút ấy.'); });
    function icon(n) { return n.icon || lane[n.lane].icons[0]; }
    var items = all.map(function (n) { return { id: n.id, title: n.text, tag: lane[n.lane].name + (n.todo ? ' · ' + Kit.t('Not built') : ''), text: n.info || n.sub || '' }; });

    U.scene(f, function (s) {
      var slim = s.slim, W = s.W, L = d.lanes.length, lw = W / L, size = slim ? 13 : 13.500, at = {}, y = slim ? 62 : 88, heads = V.el('g', null, s.back), links = V.el('g', null, s.back);
      d.lanes.forEach(function (l, i) {
        var icons = lane[l.id].icons, cell = W / L;
        function tiles(x, y, r, step) { icons.forEach(function (k, j) { U.tile(s.front, k, x + (j - (icons.length - 1) / 2) * step, y, r); }); }
        if (slim) { tiles(cell * (i + .5), 16, icons.length > 1 ? 13 : 15, 29); U.text(s.front, cell * (i + .5), 36, l.name, { size: 12, bold: true, anchor: 'middle' }); }
        else { V.el('rect', { x: i * lw + 3, y: 2, width: lw - 6, height: 10, rx: 14, class: 'k-uml__lane', 'data-tone': lane[l.id].tone }, heads); tiles((i + .5) * lw, 28, 19, 44); U.text(s.front, (i + .5) * lw, 52, l.name, { size: 14, bold: true, anchor: 'middle' }); }
      });
      d.rows.forEach(function (r) {
        var tall = 0, bar = r[0] && r[0].kind === 'bar', asks = r.some(function (n) { return n && n.kind === 'ask'; }), mid = asks || r.indexOf(null) >= 0 ? 46 : 12;
        r.forEach(function (n, k) {
          if (!n) return;
          var w = slim ? Math.min(r.length === 1 ? 236 : (W - mid * (r.length - 1) - 26) / r.length, 236) : lw - 42, cx = slim ? (W - 22) / 2 + 4 + (k - (r.length - 1) / 2) * (w + mid) : (lane[n.lane].i + .5) * lw, b = { x: cx, w: w, n: n };
          if (n.kind === 'bar') { var z = lane[n.to || n.lane].i; b.x0 = slim ? 24 : lane[n.lane].i * lw + 22; b.x1 = slim ? W - 44 : (z + 1) * lw - 22; b.h = 5; }
          else if (n.kind === 'start' || n.kind === 'end') { b.h = 24; b.w = 24; }
          else {
            var ask = n.kind === 'ask', o = { size: size, bold: !ask }; b.o = o;
            b.lines = U.wrap(n.text, w - (ask ? slim ? 54 : 42 : slim ? 42 : 24), o); b.sub = n.sub ? U.wrap(n.sub, w - 28, { size: 12 }) : [];
            b.h = Math.max(44, b.lines.length * U.lh(o) + b.sub.length * 16 + (n.todo ? 20 : 0) + 20);
          }
          at[n.id] = b; tall = Math.max(tall, b.h);
        });
        r.forEach(function (n) { if (n) at[n.id].y = y + tall / 2; });
        y += tall + (bar ? 20 : asks ? 42 : 30);
      });
      Object.keys(at).forEach(function (id) {
        var b = at[id], n = b.n, g = V.el('g', { 'data-tone': U.TONES[icon(n)] }, s.front), near = [id], y0 = b.y - b.h / 2;
        (d.links || []).forEach(function (l) { if (l[0] === id) near.push(l[1]); if (l[1] === id) near.push(l[0]); });
        if (n.kind === 'bar') { V.el('rect', { x: b.x0, y: y0, width: b.x1 - b.x0, height: 5, rx: 2.500, class: 'k-uml__solid' }, g); s.spot.add(g, near); return; }
        if (n.kind === 'start') V.el('circle', { cx: b.x, cy: b.y, r: 9, class: 'k-uml__solid' }, g);
        else if (n.kind === 'end') { V.el('circle', { cx: b.x, cy: b.y, r: 11, class: 'k-uml__ring' }, g); V.el('circle', { cx: b.x, cy: b.y, r: 6, class: 'k-uml__solid' }, g); }
        if (!b.lines) { if (n.text) U.text(g, b.x + 18, b.y - 9, n.text, { size: 12.500 }); s.spot.add(g, near); return; }
        var xl = b.x - b.w / 2, xr = b.x + b.w / 2, t = 15;
        if (n.kind === 'ask') V.el('path', { d: 'M' + xl + ',' + b.y + 'L' + (xl + t) + ',' + y0 + 'H' + (xr - t) + 'L' + xr + ',' + b.y + 'L' + (xr - t) + ',' + (y0 + b.h) + 'H' + (xl + t) + 'Z', class: 'k-uml__box is-ask' }, g);
        else U.box(g, xl, y0, b.w, b.h, { r: 12, cls: 'is-act' + (n.todo ? ' is-todo' : ''), todo: n.todo });
        var ty = b.y - (b.lines.length * U.lh(b.o) + b.sub.length * 16 + (n.todo ? 20 : 0)) / 2;
        U.text(g, b.x + (slim ? n.kind === 'ask' ? 7 : 9 : 0), ty, b.lines, { size: size, bold: b.o.bold, anchor: 'middle' });
        if (slim) U.icon(g, icon(n), xl + (n.kind === 'ask' ? 21 : 16), b.y, .62);
        ty += b.lines.length * U.lh(b.o);
        if (b.sub.length) U.text(g, b.x + (slim ? 9 : 0), ty + 1, b.sub, { size: 12, anchor: 'middle', cls: 'is-soft' });
        if (n.todo) U.soon(g, b.x, ty + b.sub.length * 16 + 3);
        s.spot.hot(s.spot.add(g, near), id, { label: lane[n.lane].name + ': ' + n.text, x: b.x, y: b.y, w: b.w, h: b.h });
      });
      function onBar(b, x) { return x > b.x0 && x < b.x1 ? x : (b.x0 + b.x1) / 2; }      // nút nằm ngoài vạch thì nối vào giữa vạch
      (d.links || []).forEach(function (l) {
        var a = at[l[0]], b = at[l[1]], g = V.el('g', { class: 'k-uml__link' }, links), A = a.n.kind === 'bar', B = b.n.kind === 'bar', x = A ? onBar(a, b.x) : a.x, z = B ? onBar(b, a.x) : b.x, y0 = a.y + a.h / 2, y1 = b.y - b.h / 2, pts, tx, ty, anchor = 'start', todo = a.n.todo || b.n.todo;
        if (l[3] === 'back') {
          var e = a.x > b.x ? 1 : -1, near = Math.abs(a.x - b.x) < b.w / 2 + 12;
          pts = near ? [[a.x, a.y - a.h / 2], [a.x, b.y + b.h / 2]] : [[a.x, a.y - a.h / 2], [a.x, b.y], [b.x + e * b.w / 2, b.y]]; tx = a.x + 8; ty = a.y - a.h / 2 - 20;
        } else if (l[3] === 'side') {
          if (Math.abs(a.x - b.x) < 8) { var r = a.x + Math.max(a.w, b.w) / 2 + (slim ? 16 : 11); pts = [[a.x + a.w / 2, a.y], [r, a.y], [r, b.y], [b.x + b.w / 2, b.y]]; tx = r - 4; anchor = 'end'; ty = a.y + (b.y > a.y ? a.h / 2 + 1 : -a.h / 2 - 18); }
          else { var k = b.x > a.x ? 1 : -1, dn = b.y > a.y; pts = Math.abs(a.y - b.y) < 4 ? [[a.x + k * a.w / 2, a.y], [b.x - k * b.w / 2, b.y]] : [[a.x + k * a.w / 2, a.y], [b.x, a.y], [b.x, dn ? y1 : b.y + b.h / 2]]; tx = a.x + k * (a.w / 2 + 7); ty = a.y - 20; anchor = k > 0 ? 'start' : 'end'; if (pts.length === 2 && Math.abs(pts[1][0] - pts[0][0]) < 60) { tx = (pts[0][0] + pts[1][0]) / 2; anchor = 'middle'; } }
        } else { var m = y1 - 15; pts = Math.abs(x - z) < 1 ? [[x, y0], [x, y1]] : [[x, y0], [x, m], [z, m], [z, y1]]; tx = x + 8; ty = y0 + 3; }
        U.arrow(g, pts, { todo: todo });
        if (l[2]) U.text(g, tx, ty, l[2], { size: 12.500, bold: true, anchor: anchor });
        s.spot.add(g, [l[0], l[1]]);
      });
      y -= 18;
      Kit.$$('.k-uml__lane', heads).forEach(function (r) { r.setAttribute('height', y - 4); });
      return y;
    }, { items: items, hint: d.hint || Kit.t('Choose a step to read more.'), begin: all[0].id });
  });
});
