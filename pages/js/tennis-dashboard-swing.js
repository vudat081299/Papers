/* pages/js/tennis-dashboard-swing.js — trang Swing: các nhóm cú có đường cổ tay giống nhau, hình ba chiều của nhóm đang chọn, so hai đường, tư thế tay lúc giật.
   TD.views.swing() → {el, update(st), draw(), show({hand, kind, letter})}. show: mở đúng một nhóm, TD.app.go gọi; thiếu hand thì tay nào cũng được, thiếu letter thì nhóm đông nhất. Ở đây chỉ chọn nhóm, chọn cú và vẽ hình lớn; các phần khác: tennis-dashboard-swing-*.js, nét vẽ: tennis-dashboard-paths.js.
   Nhóm luôn gom trên mọi buổi (st.all), bộ lọc chỉ chọn cú nào được vẽ, nên chữ của nhóm không đổi theo bộ lọc. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, W = TD.wrist, MANY = 150;

  function middle(list) { var out = {}, all = list.map(function (s) { return W.measure(U.wristPath(s)); }); ['speed', 'lift', 'way', 'pull'].forEach(function (key) { out[key] = S.spread(all.map(function (m) { return m[key]; })).mid; }); return out; }
  /** Các mục của TD.groups, chỉ còn cú qua bộ lọc. */
  function viewsOf(st) {
    var inside = new Set(st.strokes);
    function keep(list) { return list.filter(function (s) { return inside.has(s); }); }
    return TD.groups(st.all).map(function (e) {
      var parts = e.groups.map(function (g) {
        var list = keep(g.strokes), whole = list.length === g.strokes.length;
        return { group: g, strokes: list, color: U.groupColor(g), mean: list.length < TD.grouping.LEAST ? null : whole ? g.mean : W.mean(list), measure: whole || !list.length ? g.measure : middle(list) };
      }).filter(function (p) { return p.strokes.length; }), odd = keep(e.odd), blind = keep(e.blind);
      return { entry: e, hand: e.hand, kind: e.kind, parts: parts, odd: odd, blind: blind, n: odd.length + blind.length + parts.reduce(function (n, p) { return n + p.strokes.length; }, 0) };
    }).filter(function (v) { return v.parts.length; });
  }

  TD.views.swing = function () {
    var h = U.h, T = U.T, L = T.swing, st = null, views = [], view = null, part = null, what = 'group', turn = 0, ready = '', aim = null;
    var facts = h('p', { class: 'td-facts', lang: 'en' }), nothing = h('div', { class: 'k-empty td-none-match' }, [h('p', { class: 'k-empty__title', lang: 'en' }, 'No wrist paths here'), h('p')]), wait = h('p', { class: 'td-none td-swing__wait', role: 'status' }, L.wait);
    var groups = U.swingGroups(function (v, p, list) { choose(v, p, list); U.reveal((list === 'group' ? big : listing).el, 'start'); });
    var big = U.card('', { cls: 'td-big' }), listing = U.swingList(function (v) { choose(view, part, v); U.Kit.$('.td-list__bar [aria-pressed=true]', listing.el).focus(); }), versus = U.swingCompare(), hold = U.swingHold(), knows = U.card('What the Watch knows', { cls: 'td-fold' });
    U.foldable(knows);
    var free = U.btn('3D', function () { turnTo('3d'); }, { attrs: { 'aria-pressed': 'true' } });
    big.tools.append(free);
    var fig = U.paths(big.stage, { label: 'Wrist paths of this group, all meeting at the jolt. Drag or use the arrow keys to turn them.', h: function (w) { return w < 480 ? 390 : Math.round(U.Kit.clamp(w * .68, 420, 580)); }, onSpin: function () { pressed('3d'); } });
    var minis = [['behind', 'Behind'], ['side', 'Side'], ['above', 'Above']].map(function (v) {
      var box = h('span', { class: 'td-mini__box' }), b = h('button', { class: 'td-mini', type: 'button', 'aria-pressed': 'false', onclick: function () { turnTo(v[0]); } }, [box, h('span', { lang: 'en' }, v[1])]);
      return { name: v[0], el: b, fig: U.paths(box, { still: true, label: 'Wrist path seen from ' + v[0], h: function (w) { return Math.round(Math.min(w * .7, 170)); } }) };
    });
    var picked = h('div', { class: 'td-sel', 'aria-live': 'polite' }), worn = U.watchRow(), watch = null;
    big.stage.after(h('div', { class: 'td-minis', role: 'group', 'aria-label': 'Three flat views' }, minis.map(function (m) { return m.el; })), picked, worn.el);
    big.foot.append(h('span', { class: 'td-ramp td-ramp--pull', lang: 'en' }, ['Gentle', h('i', { 'aria-hidden': 'true' }), 'Jolt']), h('span', { class: 'td-key', lang: 'en' }, [h('i', { class: 'is-into' }), 'Before the jolt']), h('span', { class: 'td-key', lang: 'en' }, [h('i', { class: 'is-after' }), 'After']), h('span', { class: 'td-key', lang: 'en' }, [h('i', { class: 'is-way' }), 'Direction of the hand']));
    big.note(L.heat);
    knows.stage.append(h('dl', { class: 'td-proof' }, [['Measured', 'measured'], ['Estimated', 'estimated'], ['Not known', 'unknown']].map(function (r) { return h('div', null, [h('dt', { class: 'k-chip k-chip--outline', lang: 'en' }, r[0]), h('dd', null, L[r[1]])]); })));
    var body = h('div', { class: 'td-view' }, [groups.el, h('div', { class: 'td-grid td-swing' }, [h('div', { class: 'td-8 td-col' }, big.el), h('div', { class: 'td-4 td-col td-swing__list' }, listing.el)]), versus.el, hold.el, knows.el]);
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, h('div', null, [h('h2', { lang: 'en' }, 'Your strokes'), facts])), wait, nothing, body]);

    // màn hẹp: danh sách nằm dưới hình, bấm một cú thì phải thấy hình của nó
    listing.el.addEventListener('click', function (e) { if (e.target.closest('.td-line') && TD.app.sel && matchMedia('(max-width: 860px)').matches) U.reveal(big.el, 'start'); });

    function pressed(v) { free.setAttribute('aria-pressed', String(v === '3d')); minis.forEach(function (m) { m.el.setAttribute('aria-pressed', String(m.name === v)); }); }
    function turnTo(v) { pressed(v); fig.look(v); }
    function has(list, s) { return !!s && list.indexOf(s) >= 0; }
    /** Mở đúng nhóm hay danh sách chứa cú đang chọn. */
    function follow(s) {
      if (!s || has(view[what] || part.strokes, s)) return false;
      return views.some(function (v) {
        var p = v.parts.filter(function (q) { return has(q.strokes, s); })[0], list = p ? 'group' : has(v.odd, s) ? 'odd' : has(v.blind, s) ? 'blind' : null;
        if (list) { p = p || (v === view ? part : v.parts[0]); choose(v, p, list); }
        return !!list;
      });
    }
    function choose(v, p, list) {
      var moved = p !== part;
      view = v; part = p; what = list;
      groups.mark(p);
      big.title.replaceChildren(U.KIND[v.kind].label + ' ', U.swingBadge(p), ' ' + U.swingName(p));
      listing.update(v, p, list);
      watch = W.watch(p.strokes); worn.update(watch, p.mean);
      if (moved) versus.update(v, p, st.one && st.one.session);
      redraw();
    }
    function redraw() {
      var s = TD.app.sel, on = has(what === 'group' ? part.strokes : view[what], s) ? s : null, ghosts = what === 'group' ? U.some(part.strokes, MANY) : view[what], lines = [], scene;
      if (part.mean) lines.push({ path: part.mean, width: on ? 6 : 8, arrow: true, dim: !!on });
      if (on) lines.push({ path: U.wristPath(on), width: 5, arrow: true, edge: true });
      scene = { hand: view.hand, watch: watch && watch.steady ? watch : null, blind: !!on && on.snap == null, ghosts: ghosts, lines: lines, bounds: U.pathBounds(U.some(part.strokes, MANY).concat(on ? [on] : []).map(U.wristPath)) };
      fig.update(scene);
      minis.forEach(function (m) { m.fig.update(Object.assign({}, scene, { watch: null, ghosts: [], bounds: U.pathBounds(lines.length ? lines.map(function (l) { return l.path; }) : ghosts.map(U.wristPath), W.VIEWS[m.name](view.hand)), lines: lines.map(function (l) { return Object.assign({}, l, { width: l.width * .6 }); }) })); m.fig.look(m.name, true); });
      tell(on, ghosts); listing.draw();
    }
    function tell(s, ghosts) {
      var m, g = part.measure, n = (what === 'group' ? part.strokes : view[what]).length;
      if (!s) { picked.replaceChildren(h('p', { class: 'td-say' }, U.say(ghosts.length < n ? L.pickSome : L.pick, { shown: ghosts.length, n: n }))); return; }
      m = W.measure(U.wristPath(s));
      function pair(name, v) { return h('div', null, [h('dt', null, name), h('dd', null, v)]); }
      picked.replaceChildren(h('div', { class: 'td-sel__say' }, [h('b', { class: 'td-sel__name', lang: 'en' }, U.day(s.s.start) + ', ' + U.minute(s.t) + ' · ' + U.OUT[s.outcome]), h('dl', { class: 'td-pairs', lang: 'en' }, [pair('Speed', m.speed.toFixed(1) + ' (group ' + g.speed.toFixed(1) + ') m/s'), pair('Path in', m.way.toFixed(1) + ' (' + g.way.toFixed(1) + ') m'), pair('Direction', U.lift(m.lift) + ' (' + U.lift(g.lift) + ')'), pair('Acceleration', Math.round(m.pull) + ' (' + Math.round(g.pull) + ') g')]), s.snap == null ? h('p', { class: 'td-fine' }, [h('span', { class: 'k-chip k-chip--outline', lang: 'en' }, 'No jolt'), ' ' + L.blind]) : null].filter(Boolean)),
        h('div', { class: 'k-btns' }, U.btn('Clear', function () { TD.app.pick(null); }, { cls: 'k-btn--ghost' })));
    }
    /** Nhóm được gọi từ trang khác; bị bộ lọc giấu thì để nguyên chỗ đang mở. */
    function land() {
      var want = aim, v = views.filter(function (q) { return q.kind === want.kind && (!want.hand || q.hand === want.hand); })[0], p = v && (v.parts.filter(function (q) { return q.group.letter === want.letter; })[0] || (want.letter ? null : v.parts[0]));
      aim = null;
      if (p) { choose(v, p, 'group'); requestAnimationFrame(function () { big.el.scrollIntoView({ block: 'start', behavior: 'instant' }); }); }
    }
    function build() {
      var old = view && part && [view.hand + view.kind, part.group.letter], v, p;
      ready = st.key; views = viewsOf(st); wait.hidden = true;
      body.hidden = !views.length; nothing.hidden = !!views.length;
      facts.textContent = views.length ? U.count(views.reduce(function (n, q) { return n + q.n; }, 0), 'stroke') + ' with a wrist path · ' + U.count(new Set(st.strokes.map(function (s) { return s.s; })).size, 'session') + (views.every(function (q) { return q.hand === 'left'; }) ? ' · left hand' : '') : '';
      if (!views.length) { nothing.lastChild.textContent = !st.strokes.length ? TD.app.empty(st.rows.map(function (r) { return r.session; })) : st.rows.every(function (r) { return !r.session.swing; }) ? U.noSwing(st.rows[0].session) : L.old; part = view = null; return; }
      v = old && views.filter(function (q) { return q.hand + q.kind === old[0]; })[0]; p = v && v.parts.filter(function (q) { return q.group.letter === old[1]; })[0];
      if (!v) v = views.filter(function (q) { return q.kind === 'forehand' || q.kind === 'backhand'; })[0] || views[0];
      groups.update(views); hold.update(views);
      choose(v, p || v.parts[0], p ? what : 'group'); if (aim) land(); else follow(TD.app.sel);
    }
    return {
      el: el,
      show: function (to) { TD.app.sel = null; aim = to; if (view && wait.hidden) land(); },
      draw: function () { if (!view) return; if (!follow(TD.app.sel)) redraw(); hold.draw(); },
      update: function (state) {
        var mine = ++turn;
        st = state;
        if (ready === st.key) { build(); return; }
        body.hidden = nothing.hidden = true; wait.hidden = false; facts.textContent = '';          // gom vài nghìn cú mất chừng nửa giây: để khung hiện trước
        setTimeout(function () { if (mine === turn) build(); }, 30);
      }
    };
  };
})();
