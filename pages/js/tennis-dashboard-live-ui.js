/* pages/js/tennis-dashboard-live-ui.js — phần Live: cú mới nhất thật to, đường tốc độ cổ tay, nhịp tim, số cú, các cú gần đây, đọc được trên máy chiếu. Lời: texts.live trong pages/data/tennis-dashboard.json.
   TD.live({quiet() → đang xem thứ khác?, arrived(id), waiting(có?), has(id) → bản đang có của buổi, null khi chưa có, layout()}) → {el, isOpen(), restart(), check()}. quiet: chỉ hiện thanh báo, không cướp chỗ. check: gọi khi danh sách buổi đổi, để mở buổi vừa phân tích xong.
   Độ trễ đo từ `at` (đồng hồ iPhone) tới lúc cú hiện ở đây; hai đồng hồ lệch làm số vô lý thì không ghi. */
(function () {
  'use strict';
  var TD = window.TD, RECENT = 8, SANE = 10, PATIENCE = 18e5;

  TD.live = function (o) {
    var U = TD.ui, h = U.h, L = U.T.live, open = false, played = null, done = null, ended = null, old = null, since = 0, seen = new Map(), started = false, shown = null;
    /** Vung không bóng, hay cú không đặt được tên: vẫn là một lần vung thật. */
    function name(kind) { return kind === 'unknown' ? 'Swing' : U.KIND[kind].label; }
    var dot = h('i', { class: 'td-live__dot', 'aria-hidden': 'true' }), title = h('h2', { lang: 'en' }, 'Live'), status = h('p', { class: 'td-live__status', role: 'status' });
    var kind = h('p', { class: 'td-live__kind', lang: 'en' }), speed = h('b'), unit = h('span', null, '°/s'), late = h('p', { class: 'td-live__late' }), said = h('p', { class: 'k-sr', role: 'status', lang: 'en' });
    var beat = fact('Heart rate', 'bpm'), count = fact('Strokes', ''), best = fact('Fastest of the last 12', '°/s'), list = h('ol', { class: 'td-live__list', lang: 'en' }), curve = U.liveCurve();
    var panel = h('section', { class: 'td-live', 'aria-label': 'Live' }, [
      h('header', { class: 'td-live__head' }, [dot, title, status, U.btn('Hide live', function () { show(false); draw(); })]),
      h('div', { class: 'td-live__main' }, [h('div', { class: 'td-live__hit' }, [kind, h('p', { class: 'td-live__speed', lang: 'en' }, [speed, unit]), late, said]), h('dl', { class: 'td-live__facts', lang: 'en' }, [beat.el, count.el, best.el])]),
      h('div', { class: 'td-live__flow' }, [h('p', { class: 'td-live__name', lang: 'en' }, 'Wrist speed, last 8 seconds'), curve.el]), h('div', null, [h('p', { class: 'td-live__name', lang: 'en' }, 'Latest strokes'), list])]);
    var barText = h('p'), bar = h('div', { class: 'td-live-bar' }, [h('i', { class: 'td-live__dot', 'aria-hidden': 'true' }), barText, U.btn('Watch live', function () { show(true); draw(); panel.scrollIntoView({ block: 'start' }); }, { cls: 'k-btn--primary' })]);
    var el = h('div', { class: 'td-live-box' }, [bar, panel]), feed = TD.liveFeed({ changed: changed });
    show(false); bar.hidden = true;

    function fact(name, small) { var v = h('b'), box = h('div', null, [h('dt', null, name), h('dd', null, [v, small ? h('small', null, small) : null])]); return { el: box, set: function (x) { v.textContent = x == null ? '—' : U.int(x); } }; }
    function show(on) { if (open === on) return; open = on; panel.hidden = !on; if (!on) curve.stop(); o.layout(); }
    panel.hidden = true;

    function changed(me) {
      var now = me.now, state = me.state;
      if (state === 'none') { if (!done) { show(false); played = null; } draw(); return; }
      if (state === 'playing') old = o.has(now.session);                                      // bản đang có là của lần ghi trước, không phải thứ đang đợi
      if (state === 'playing' && (played !== now.session || ended === now.session)) {         // phiên mới, hay buổi vừa dừng được ghi tiếp
        played = now.session; done = ended = null; seen.clear(); shown = null; started = false; o.waiting(false);
        show(!o.quiet());
      }
      if (state === 'over' && ended !== now.session) { done = ended = now.session; since = Date.now(); o.waiting(true); if (!played) { played = done; show(!o.quiet()); } }
      now.strokes.forEach(function (s) {
        var old = seen.get(s.id);
        if (!old) { old = { late: null }; seen.set(s.id, old); if (started && s.at != null) old.fresh = true; }
        if (old.fresh && (s.swing != null || !now.swing)) { old.fresh = false; var d = Date.now() / 1000 - s.at; if (d >= 0 && d <= SANE) old.late = d; }
      });
      started = true;
      if (open && state !== 'lost') curve.feed(now, performance.now());
      draw(); check();
    }
    function check() {
      if (!done) return;
      if (o.has(done) && o.has(done) !== old) { var id = done, was = open; done = null; o.waiting(false); show(false); bar.hidden = true; if (was) o.arrived(id); return; }
      if (Date.now() - since > PATIENCE) { done = null; o.waiting(false); show(false); draw(); }
    }
    function draw() {
      var now = feed.now, state = done ? 'over' : feed.state, on = state === 'playing' || state === 'lost' || state === 'over' && !!done;
      bar.hidden = !on || open;
      el.dataset.state = state;
      barText.textContent = L.bar[state] || '';
      if (!on) { show(false); return; }
      if (!now || !open) return;
      status.textContent = L.status[state];
      if (now.swing === false && state === 'playing') status.textContent = L.noSwing;
      var n = now.strokes.length, s = n ? now.strokes[n - 1] : null;
      kind.textContent = !s ? L.waiting : s.kind ? name(s.kind) : L.naming; kind.lang = s && s.kind ? 'en' : 'vi'; kind.classList.toggle('is-wait', !s || !s.kind);
      speed.textContent = s && s.swing != null ? U.int(s.swing) : '—'; unit.hidden = !now.swing;
      var d = s && seen.get(s.id).late;
      late.textContent = d == null ? '' : U.say(L.late, { s: d.toFixed(1) });
      if (s && shown !== s.id) { panel.dataset.shot = panel.dataset.shot === 'a' ? 'b' : 'a'; shown = s.id; }
      var word = s && s.kind ? name(s.kind) + (s.swing == null ? '' : ', ' + U.int(s.swing) + ' degrees per second') : '';
      if (word && said.textContent !== word) said.textContent = word;
      beat.set(now.bpm); count.set(now.count == null ? n : now.count);
      var fast = now.strokes.reduce(function (m, q) { return Math.max(m, q.swing || 0); }, 0); best.set(fast || null); best.el.hidden = !now.swing;
      rows(now.strokes.slice(-RECENT).reverse(), Math.max(1, fast), now.swing);
    }
    function rows(strokes, fast, swing) {
      while (list.children.length < RECENT) list.append(h('li', null, [h('span', { class: 'td-live__when' }), h('span', { class: 'td-live__what' }), h('span', { class: 'td-live__bar', 'aria-hidden': 'true' }, h('i')), h('b')]));
      Array.from(list.children).forEach(function (li, i) {                                    // tám hàng luôn có sẵn: cú tới, tên tới đều không làm khung đổi cao
        var s = strokes[i], p = li.children;
        li.classList.toggle('is-off', !s);
        p[0].textContent = s && s.t != null ? U.clock(s.t) : ''; p[1].textContent = s ? s.kind ? name(s.kind) : '…' : ''; p[2].hidden = p[3].hidden = !swing;
        p[2].firstChild.style.width = s && s.swing ? s.swing / fast * 100 + '%' : '0'; p[3].textContent = s && s.swing != null ? U.int(s.swing) + ' °/s' : '';
      });
    }
    return { el: el, isOpen: function () { return open; }, check: check, restart: function () { done = played = ended = old = null; seen.clear(); o.waiting(false); show(false); feed.restart(); } };
  };
})();
