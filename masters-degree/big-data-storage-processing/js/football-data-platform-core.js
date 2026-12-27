/* masters-degree/big-data-storage-processing/js/football-data-platform-core.js — phần chung cho các hình của football-data-platform.html (window.FDP).
   Số: data/football-data-platform-figures.json (tải khi trang mở), data/football-data-platform-evidence.json (tải khi bấm một con số);
   cả hai do masters-degree/big-data-storage-processing/tools/build-football-data-platform-figures.py sinh, đầu file ấy ghi từng cột.
   Sân vẽ dọc, đội đang nói tới tấn công lên trên: y nhỏ (cánh trái) nằm bên trái. Toạ độ StatsBomb 120 × 80.
     FDP.figure(id, fn(fig, D, kit))        gọi fn khi có số; kit = {stage, say(el, key, vars), hold(el, key…)}
     FDP.pitch(svg, {x, y, w, from, to})    vẽ sân từ from tới to; trả {X(y), Y(x), h}
     FDP.duo(fig, D, o)                     hai sân cạnh nhau, dùng ở BQ1 và BQ4
     FDP.drill({fig, opp, bq, part, who, title}) popup: trận → từng pha → chỗ trên sân */
(function () {
  'use strict';
  var F = window.FDP = {}, BASE = new URL('../data/football-data-platform-', document.currentScript.src).href, got = {};
  function load(name) {
    if (!got[name]) got[name] = fetch(BASE + name + '.json').then(function (r) { if (!r.ok) throw new Error(r.status + ' ' + name); return r.json(); });
    return got[name];
  }
  F.LANES = ['cánh trái', 'giữa cánh trái và trung lộ', 'trung lộ', 'giữa cánh phải và trung lộ', 'cánh phải'];
  F.LANE_Y = [0, 18, 30, 50, 62, 80];
  F.CORNERS = ['phạt góc ngắn', 'cột gần', 'trước khung thành', 'cột xa', 'ngoài vòng cấm'];
  F.M = 0.875;                                                             // 1 đơn vị dọc sân = 0,875 m

  F.figure = function (id, fn) {
    (window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
      var fig = document.getElementById(id), V = Kit.viz;
      if (!fig) return;
      load('figures').then(function (D) {
        fn(fig, D, {
          stage: fig.querySelector('[data-stage]'), V: V, h: Kit.h,
          say: function (el, key, vars) { V.clear(el).appendChild(F.text(fig, key, vars)); },
          act: function (name, f) { fig.querySelector('[data-act=' + name + ']').addEventListener('click', f); }
        });
      }).catch(function (e) { console.error(id, e); });
    });
  };
  /** Lời trong trường texts của khối viz; {tên} được thay bằng vars.tên. */
  F.text = function (fig, key, vars) {
    var f = window.Kit.viz.ui.text(fig, key), w = document.createTreeWalker(f, NodeFilter.SHOW_TEXT), n;
    while ((n = w.nextNode())) n.data = n.data.replace(/\{(\w+)\}/g, function (m, k) { return vars && vars[k] != null ? vars[k] : m; });
    return f;
  };
  F.pct = function (v) { return Math.round(v * 100) + '%'; };
  F.date = function (s) { return s.slice(8) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4); };
  F.cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };

  F.pitch = function (svg, o) {
    var V = window.Kit.viz, k = o.w / 80, h = (o.to - o.from) * k, X = function (y) { return o.x + y * k; }, Y = function (x) { return o.y + (o.to - x) * k; };
    var g = V.el('g', { 'aria-hidden': 'true' }, svg), c = V.clip(svg, { x: o.x, y: o.y, width: o.w, height: h }, g);
    V.el('rect', { class: 'fdp-grass', x: o.x, y: o.y, width: o.w, height: h }, g);
    g.appendChild(c);
    function box(x0, y0, x1, y1) { V.el('rect', { class: 'fdp-line', x: X(y0), y: Y(x1), width: (y1 - y0) * k, height: (x1 - x0) * k }, c); }
    box(102, 18, 120, 62); box(114, 30, 120, 50);
    V.el('path', { class: 'fdp-line', d: 'M' + X(32) + ' ' + Y(102) + 'A' + 10 * k + ' ' + 10 * k + ' 0 0 0 ' + X(48) + ' ' + Y(102) }, c);
    if (o.from < 60) V.el('line', { class: 'fdp-line', x1: X(0), x2: X(80), y1: Y(60), y2: Y(60) }, c);
    if (o.from < 70) V.el('circle', { class: 'fdp-line', cx: X(40), cy: Y(60), r: 10 * k }, c);
    if (o.to >= 120) V.el('path', { d: 'M' + X(36) + ' ' + (o.y - 1) + 'v-7H' + X(44) + 'v7', fill: 'none', stroke: 'var(--viz-ink)', 'stroke-width': 2.5 }, g);
    return { X: X, Y: Y, h: h, k: k, g: g, lines: c };
  };

  /** Vùng bấm được trên hình: nền hiện khi rê chuột, bấm bằng chuột, chạm, phím. */
  F.hit = function (svg, r, label, fn) {
    var V = window.Kit.viz, g = V.el('g', { class: 'fdp-hit', tabindex: 0, role: 'button', 'aria-label': label }, svg);
    V.el('rect', { class: 'fdp-hit__bg', x: r[0], y: r[1], width: r[2], height: r[3], rx: 4 }, g);
    g.addEventListener('click', fn);
    g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } });
    return g;
  };

  /** Người của ta dồn về phía đang bị báo: k = 0 giữ cân, 1 nghiêng nhẹ, 2 dồn. Vẽ minh hoạ cho quyết định. */
  F.shift = function (base, at, level) { var a = [0, .22, .5][level]; return base.map(function (y) { return y + (at - y) * a; }); };

  /* Hai sân cạnh nhau: trái là Leicester (trận tâm điểm), phải là đối thủ người đọc chọn. o = {bq, key, W, H, edges, names, label(j), plan(side), top(svg, o), base} */
  F.duo = function (fig, D, ctx, o) {
    var Kit = window.Kit, V = Kit.viz, h = Kit.h, cur = D.opponents.findIndex(function (x) { return x.name === 'Manchester United'; }), cells = [], items = D.opponents;
    V.ui(fig, { ui: [V.ui.controls([['label.k-control', ['span.k-control__label', 'Đối thủ bên phải'], ['select.k-select', { 'data-opp': '' }].concat(items.map(function (x, i) {
      return i ? ['option', i === cur ? { value: i, selected: '' } : { value: i }, x.name + ' · ' + F.date(x.date)] : null; }).filter(Boolean))]])] });
    var duo = h('div', { class: 'fdp-duo' });
    ctx.stage.appendChild(duo);
    [0, 1].forEach(function (k) {
      var c = { team: h('p', { class: 'fdp-team' }), say: h('p', { class: 'fdp-say' }), box: h('div'), note: h('p', { class: 'fdp-note' }), btn: h('button', { class: 'k-btn k-btn--sm', type: 'button' }), t: null };
      c.root = h('div', null, [c.team, c.say, c.box, c.note, h('div', { class: 'fdp-row' }, [c.btn])]);
      c.btn.addEventListener('click', function () { open(k, c.opp[o.key].top); });
      duo.appendChild(c.root); cells.push(c);
    });
    function open(k, j) { var p = cells[k].opp; F.drill({ fig: fig, opp: p, bq: o.bq, part: j, title: p.name + ' · ' + o.names[j] }); }
    function vars(p) {
      var s = p[o.key], r = s.rows[s.top];
      return { team: p.name, part: o.names[s.top], share: F.pct(r[1]), league: F.pct(r[2]), n: r[0], total: s.total, matches: s.matches, played: r[3], all: s.played };
    }
    function words(c, p) {
      var s = p[o.key], v = vars(p);
      c.team.textContent = p.name + ' · gặp ngày ' + F.date(p.date);
      ctx.say(c.say, 'say-' + s.level, v); c.say.classList.toggle('is-hot', s.level > 0);
      ctx.say(c.note, 'why-' + s.level, v);
      c.btn.textContent = 'Xem ' + s.rows[s.top][0] + ' ' + o.unit + ' · ' + o.names[s.top];
    }
    function state(p) { var s = p[o.key]; return s.rows.map(function (r) { return r[1]; }).concat(s.rows.map(function (r) { return r[2]; }), (o.plan ? o.plan(s) : F.shift(o.base, o.mid(s.top), s.level))); }
    function paint(c, k, t) {
      var w = V.innerW(c.box, 250, 420), s = c.opp[o.key];
      V.clear(c.box);
      var svg = V.svg(c.box, { w: w, h: o.H(w), minFont: true, label: c.opp.name + ': ' + o.names.slice(0, o.n).map(function (n, j) { return n + ' ' + F.pct(s.rows[j][1]); }).join(', ') });
      o.draw(svg, w, t, s, function (j) { open(k, j); });
    }
    function set(k, i, move) {
      var c = cells[k], from = c.t; c.opp = items[i]; var to = state(c.opp); words(c, c.opp);
      c.run = (c.run || 0) + 1; var run = c.run;
      if (!move || !from) { c.t = to; paint(c, k, to); return; }
      V.tween(0, 1, 450, function (a) { if (c.run !== run) return; c.t = to.map(function (v, j) { return from[j] + (v - from[j]) * a; }); paint(c, k, c.t); });
    }
    set(0, 0); set(1, cur);
    V.onResize(duo, function () { cells.forEach(function (c, k) { paint(c, k, c.t); }); });
    V.hold([cells[0].say, cells[1].say, cells[0].note, cells[1].note], function (snap) {
      items.forEach(function (p) { words(cells[0], p); words(cells[1], p); snap(); });
      cells.forEach(function (c) { words(c, c.opp); });
    });
    fig.querySelector('[data-opp]').addEventListener('change', function (e) { cur = +e.target.value; set(1, cur, true); });
  };

  /** Mũi tên dày từ dưới lên: cao theo tỉ trọng; vạch ngang là mức chung của giải. */
  F.riser = function (svg, x, y0, y1, w, hot) {
    var V = window.Kit.viz, hw = Math.min(w * .5, 15), sw = hw * .56, hh = Math.min(hw * 1.05, Math.max(2, y0 - y1));
    V.el('path', { d: 'M' + (x - sw) + ' ' + y0 + 'V' + (y1 + hh) + 'H' + (x - hw) + 'L' + x + ' ' + y1 + 'L' + (x + hw) + ' ' + (y1 + hh) + 'H' + (x + sw) + 'V' + y0 + 'Z', fill: hot ? 'var(--viz-hot)' : 'var(--viz-2)', stroke: hot ? 'var(--c2)' : 'var(--viz-3)', 'stroke-width': 1, 'stroke-linejoin': 'round' }, svg);
  };
  F.men = function (svg, xs, y, k) {
    var V = window.Kit.viz;
    xs.forEach(function (v) { V.marker(svg, 'dot', k(v), typeof y === 'function' ? y(v) : y, { r: 6, color: 'viz-4' }); });
  };

  /* ---- Popup: trận → pha → sân ---- */
  var KIND = ['Chuyền', 'Dẫn bóng', 'Rê qua người', 'Sút', 'Nhận bóng'], SHOT = ['không có sút', 'có sút sau đó', 'thành bàn'], dlg = null, body, head;
  /** q = {fig, title, opp, bq, part: ô, who: tên cầu thủ, cell: [gx, gy]} hoặc {title, intro, rows: [[phút, tên, x, y, ex, ey, chữ, nhấn]]} khi đã có sẵn pha. */
  F.drill = function (q) {
    var Kit = window.Kit, V = Kit.viz, h = Kit.h;
    (Kit.modal ? Promise.resolve() : Kit.use('modal')).then(function () {
      if (!dlg) {
        body = h('div');
        dlg = Kit.modal.create({ title: q.title, body: body, wide: true, fixed: true, sheet: true });
        head = dlg.querySelector('.k-modal__title');
      }
      head.textContent = q.title; V.clear(body).appendChild(h('p', null, 'Đang tải…'));
      Kit.modal.open(dlg);
      return q.rows ? null : load('evidence');
    }).then(function (E) { if (E) plays(q, E); else fixed(q); }).catch(function (e) { console.error(e); V.clear(body).appendChild(h('p', null, 'Không tải được dữ liệu.')); });
  };
  function board(box, list, from, pick, flip) {
    var Kit = window.Kit, V = Kit.viz, w = V.innerW(box, 240, 430);
    V.clear(box);
    var svg = V.svg(box, { w: w, h: (120 - from) * w / 80 + 12, minFont: true, label: list.length + ' pha trên sân, tấn công lên trên' }), p = F.pitch(svg, { x: 0, y: 11, w: w, from: from, to: 120 });
    var g = V.clip(svg, { x: 0, y: 11, width: w, height: p.h }, svg), on = null;
    list.forEach(function (e, i) {
      var q = pick === i, hot = e.hot, f = e.flip || flip && e.y > 40, y0 = f ? 80 - e.y : e.y, y1 = f && e.ey != null ? 80 - e.ey : e.ey, x0 = e.flip ? 120 - e.x : e.x, x1 = e.flip && e.ex != null ? 120 - e.ex : e.ex;
      var c = hot ? 'c2' : e.other ? 'viz-axis' : 'viz-4', a = pick == null || q ? 1 : .35;
      var one = V.el('g', { opacity: a }, g);
      if (x1 != null && Math.hypot(x1 - x0, y1 - y0) * p.k > 9) V.vector(one, p.X(y0), p.Y(x0), p.X(y1), p.Y(x1), { color: c, width: q ? 3 : 1.5, head: q ? 11 : 7 });
      else V.marker(one, 'dot', p.X(y0), p.Y(x0), { r: q ? 6 : 4, color: c });
      if (q) { on = one; V.marker(one, 'dot', p.X(y0), p.Y(x0), { r: 5, color: c, halo: true }); }
    });
    if (on) g.appendChild(on);
  }
  function item(on, a, b, c, hot, fn) {
    var h = window.Kit.h, el = h('button', { class: 'fdp-item' + (hot ? ' is-shot' : ''), type: 'button', 'aria-pressed': String(!!on) }, [h('b', null, a), h('span', null, b), c ? h('small', null, c) : null]);
    el.addEventListener('click', fn);
    return el;
  }
  function press(list, i) { Array.prototype.forEach.call(list.children, function (b, j) { b.setAttribute('aria-pressed', String(i === j)); }); }
  function split(intro) {
    var h = window.Kit.h, r = { left: h('div', { class: 'fdp-list' }), box: h('div'), low: h('div', { class: 'fdp-list' }), head: h('p') };
    window.Kit.viz.clear(body).appendChild(h('div', { class: 'fdp-drill' }, [h('p', null, intro), r.left, r.box, r.head, r.low]));
    r.low.style.gridColumn = '1 / -1';
    return r;
  }
  function plays(q, E) {
    var ev = E.opponents[q.opp.id], who = q.who == null ? -1 : E.players.indexOf(q.who), M = {}, from = 60;
    var all = ev[q.bq].filter(function (e) { return q.who != null ? e[2] === who && (q.cell ? e[7] < 15 && Math.min(11, Math.floor(e[3] / 10)) === q.cell[0] && Math.min(7, Math.floor(e[4] / 10)) === q.cell[1] : e[7] === 15) : e[7] === q.part; });
    all.forEach(function (e) { (M[e[0]] = M[e[0]] || []).push(e); from = Math.min(from, Math.floor(e[3] / 10) * 10); });
    var games = Object.keys(M).sort(function (a, b) { return M[b].length - M[a].length || (ev.matches[a][0] < ev.matches[b][0] ? 1 : -1); });
    var r = split(F.text(q.fig, 'drill', { n: all.length, games: games.length, date: F.date(q.opp.date) })), list = [], pick = null;
    if (!games.length) { window.Kit.viz.clear(r.box); r.head.textContent = 'Không có pha nào ở ô này.'; board(r.box, [], 60); return; }
    function game(i) {
      var m = ev.matches[games[i]];
      press(r.left, i); pick = null;
      list = M[games[i]].map(function (e) { return { t: e[1], who: E.players[e[2]], x: e[3], y: e[4], ex: e[5], ey: e[6], kind: e[8], hot: e[9] > (q.bq === 'BQ5' ? 1 : 0), shot: e[9] }; });
      window.Kit.viz.clear(r.head).appendChild(F.text(q.fig, 'drill-game', { opp: m[1], date: F.date(m[0]), n: list.length }));
      window.Kit.viz.clear(r.low);
      list.forEach(function (e, j) { r.low.appendChild(item(false, 'Phút ' + e.t, SHOT[e.shot], e.who + ' · ' + KIND[e.kind], e.hot, function () { pick = j; press(r.low, j); draw(); })); });
      r.low.scrollTop = 0; draw();
    }
    function draw() { board(r.box, list, from, pick, q.bq === 'BQ4'); }
    games.forEach(function (g, i) { r.left.appendChild(item(false, ev.matches[g][1], M[g].length + ' pha', F.date(ev.matches[g][0]), false, function () { game(i); })); });
    game(0);
  }
  function fixed(q) {
    var r = split(q.intro), pick = null; r.head.remove();
    r.left.classList.add('fdp-list--tall'); r.box.classList.add('fdp-first'); r.low.remove(); 
    function draw() { board(r.box, q.rows, 0, pick); }
    q.rows.forEach(function (e, j) { r.left.appendChild(item(false, 'Phút ' + e.t, e.tag, e.who, false, function () { pick = j; press(r.left, j); draw(); })); });
    draw();
  }
})();
