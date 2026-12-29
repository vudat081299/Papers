/* pages/js/tennis-dashboard-swing.js — trang Swing: cẳng tay đi thế nào quanh một cú, xem ba chiều hoặc chiếu lên một mặt phẳng, và so hai nhóm cú.
   TD.views.swing() → {el, update(st), draw()}. Hình cầu: U.arms. Phép tính: TD.arm. Đường trung bình chỉ vẽ khi có từ S.MIN cú. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, S = TD.stats, A = TD.arm, FROM = -.6, TO = .4, MANY = 150, FEW = 40;
  var CAMS = [['3d', '3D'], ['behind', 'Behind'], ['side', 'Side'], ['above', 'Above']];
  var MODES = [['one', 'One stroke'], ['result', 'In vs missed'], ['time', 'Early vs late'], ['session', 'Session vs before']];

  function some(list, n) { var k = Math.max(1, list.length / n), out = []; for (var i = 0; i < list.length; i += k) out.push(list[Math.floor(i)]); return out; }
  function average(v) { return v.reduce(function (a, b) { return a + b; }, 0) / v.length; }
  function sec(t) { return Math.abs(t) < .005 ? 'peak' : (t < 0 ? '−' : '+') + Math.abs(t).toFixed(2) + ' s'; }

  /** Độ lệch theo giờ: đường là độ lệch đang xem, dải là mức thường gặp. Bấm hoặc kéo để đổi giây. */
  function gapChart(stage, onTime) {
    var V = U.V, host = U.h('div', { class: 'td-plot td-gap' }), d = null, x = null, held = false;
    stage.replaceChildren(host);
    var cv = V.canvas(host, { h: 190, label: 'Degrees apart over time' });
    function draw() {
      if (!d || cv.w < 2) return;
      var c = cv.ctx, w = cv.w, H = cv.h, col = U.colors(cv.canvas), base = H - 24, top = Math.max(30, Math.max.apply(null, d.usual.concat(d.gap || [])) * 1.08), y = V.linear([0, top], [base, 10]), at, i, v;
      function line(list) { c.beginPath(); list.forEach(function (g, k) { c.lineTo(x(d.from + k * d.step), y(g)); }); }
      x = V.linear([FROM, TO], [34, w - 8]);
      c.clearRect(0, 0, w, H); c.font = col.mono; c.lineWidth = 1;
      y.ticks(3).forEach(function (t) { c.strokeStyle = col.grid; c.beginPath(); c.moveTo(34, y(t)); c.lineTo(w - 8, y(t)); c.stroke(); c.fillStyle = col.ink3; c.textAlign = 'right'; c.fillText(t + '°', 29, y(t) + 4); });
      c.textAlign = 'center'; [-.4, -.2, 0, .2].forEach(function (t) { c.fillStyle = col.ink3; c.fillText(t ? (t < 0 ? '−' : '+') + Math.abs(t) : 'peak', x(t), H - 6); });
      line(d.usual); c.lineTo(x(d.from + (d.usual.length - 1) * d.step), base); c.lineTo(x(d.from), base); c.closePath(); c.fillStyle = col.ink3; c.globalAlpha = .2; c.fill(); c.globalAlpha = 1;
      if (d.gap) { line(d.gap); c.strokeStyle = col.ink; c.lineWidth = 2.4; c.lineJoin = 'round'; c.stroke(); }
      at = x(d.at); c.strokeStyle = col.ink3; c.lineWidth = 1; c.beginPath(); c.moveTo(at, 6); c.lineTo(at, base); c.stroke();
      v = d.gap || d.usual; i = U.Kit.clamp((d.at - d.from) / d.step, 0, v.length - 1.001); v = v[Math.floor(i)] * (1 - i % 1) + v[Math.floor(i) + 1] * (i % 1);
      c.beginPath(); c.arc(at, y(v), 4.5, 0, 7); c.fillStyle = d.gap ? col.ink : col.ink3; c.fill(); c.lineWidth = 2; c.strokeStyle = col.bg; c.stroke();
      c.font = '600 12px ' + getComputedStyle(host).fontFamily; c.textAlign = at > w - 60 ? 'right' : 'left'; c.lineWidth = 4; c.strokeText(Math.round(v) + '°', at + (at > w - 60 ? -8 : 8), y(v) - 7); c.fillStyle = col.ink; c.fillText(Math.round(v) + '°', at + (at > w - 60 ? -8 : 8), y(v) - 7);
    }
    function move(e) { if (x) onTime(U.Kit.clamp(x.invert(e.clientX - cv.canvas.getBoundingClientRect().left), FROM, TO)); }
    cv.onResize = draw;
    cv.canvas.addEventListener('pointerdown', function (e) { if (e.button) return; held = true; if (e.pointerType === 'mouse') cv.canvas.setPointerCapture(e.pointerId); move(e); });
    cv.canvas.addEventListener('pointermove', function (e) { if (held) move(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { cv.canvas.addEventListener(n, function () { held = false; }); });
    return { host: host, update: function (next) { d = next; draw(); }, draw: draw };
  }

  TD.views.swing = function () {
    var h = U.h, T = U.T, st = null, pool = [], list = [], kind = null, mode = 'one', cam = '3d', hand = 'right', back = false, groups = [], whole = null, lines = [], small = [], picked = null, ready = false, off = new Map();
    var facts = h('p', { class: 'td-facts', lang: 'en' }), pick = U.select('Stroke type', function (v) { kind = v; regroup(); }), modes = U.seg('Compare', MODES, mode, function (v) { mode = v; regroup(); });
    var cams = U.seg('View from', CAMS, cam, turn);
    var palm = U.btn('Back of hand', function () { back = !back; palm.setAttribute('aria-pressed', String(back)); time(); }, { attrs: { 'aria-pressed': 'false' } });
    var ball = U.card('Forearm path', { cls: 'td-swing', tools: [cams] }), gap = U.card('Degrees from the average'), strip = U.card('How unusual is each stroke'), proof = U.card('What the Watch knows');
    var big = U.arms(ball, { label: 'Forearm path around the elbow. Drag or use the arrow keys to turn it.', h: function (w) { return w < 480 ? 400 : Math.round(U.Kit.clamp(w * .66, 400, 640)); } });
    var player = U.player({ label: 'Time around the peak', step: .01, rate: .25, fmt: sec, ticks: [[FROM, '−0.6 s'], [0, 'peak'], [TO, '+0.4 s']], onTime: time, extra: [palm] });
    var minis = ['behind', 'side', 'above'].map(function (v) {
      var box = h('span', { class: 'td-mini__box' }), b = h('button', { class: 'td-mini', type: 'button', 'aria-pressed': 'false', 'data-v': v, onclick: function () { turn(v); } }, [box, h('span', { class: 'td-mini__name', lang: 'en' }, CAMS.filter(function (c) { return c[0] === v; })[0][1])]);
      b.arms = U.arms({ stage: box }, { still: true, label: 'Forearm path seen from ' + v, h: function (w) { return Math.round(Math.min(w * .82, 230)); } });
      return b;
    });
    var says = h('p', { class: 'td-say td-swing__say', role: 'status' });
    ball.stage.after(player.el, h('div', { class: 'td-minis', role: 'group', 'aria-label': 'Three flat views' }, minis));
    proof.stage.append(h('dl', { class: 'td-proof' }, [h('div', null, [h('dt', { class: 'k-chip k-chip--outline', lang: 'en' }, 'Measured'), h('dd', null, T.swing.measured)]), h('div', null, [h('dt', { class: 'k-chip k-chip--outline', lang: 'en' }, 'Estimated'), h('dd', null, T.swing.estimated)])]));
    var chart = gapChart(gap.stage, function (t) { player.set(t); });
    var stray = U.strip(strip, { label: 'Average degrees from the usual path, every stroke', min: 0, max: 40, round: 10, row: 52, fmt: function (v) { return Math.round(v) + '°'; } });
    var speed = U.strip(strip, { label: 'Swing speed of every stroke', round: 100, row: 52, fmt: function (v) { return U.int(v) + ' °/s'; } });
    var nothing = h('div', { class: 'k-empty td-none-match' }, [h('p', { class: 'k-empty__title', lang: 'en' }, 'No forearm paths here'), h('p')]);
    var grid = h('div', { class: 'td-grid' }, [h('div', { class: 'td-8 td-col' }, [ball.el]), h('div', { class: 'td-4 td-col' }, [gap.el, strip.el, proof.el])]), controls = h('div', { class: 'td-head__pick td-swing__pick' }, [pick, modes]);
    var el = h('div', { class: 'td-view' }, [h('div', { class: 'td-head' }, [h('div', null, [h('h2', { lang: 'en' }, 'Your swing'), facts, says]), controls]), grid, nothing]);

    function turn(v) { cam = v; cams.set(v); big.look(v); minis.forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === v)); }); }
    function mean(strokes) { return strokes.length >= S.MIN ? A.mean(strokes) : null; }
    function split() {
      var one = st.one && st.one.session, base = U.KIND[kind];
      function pair(a, x, b, y) { return [{ label: a, color: 'c1', strokes: list.filter(x) }, { label: b, color: 'c2', dash: true, strokes: list.filter(y) }]; }
      if (mode === 'result') return pair('In', function (s) { return s.outcome === 'in'; }, 'Missed', function (s) { return s.outcome === 'net' || s.outcome === 'out'; });
      if (mode === 'time') return pair('First third', function (s) { return s.i < s.s.strokes.length / 3; }, 'Last third', function (s) { return s.i >= s.s.strokes.length * 2 / 3; });
      if (mode === 'session') return pair(U.date(one.start), function (s) { return s.s === one; }, 'Before', function (s) { return s.s.start < one.start && s.s.drill === one.drill; });
      return [{ label: 'Average', color: base.color === 'ink-3' ? 'c1' : base.color, strokes: list }];
    }
    function regroup() {
      list = pool.filter(function (s) { return s.kind === kind; });
      pick.value = kind; off = new Map();
      whole = mean(list); groups = split();
      groups.forEach(function (g) { g.mean = g.strokes === list ? whole : mean(g.strokes); });
      if (whole) list.forEach(function (s) { off.set(s, average(A.apart(U.armPath(s), whole))); });
      ball.title.textContent = 'Forearm path · ' + U.KIND[kind].label;
      rows(); redraw();
    }
    function rows() {
      var by = S.group(list, function (s) { return s.outcome; }), order = TD.OUTCOMES.filter(function (k) { return by.has(k); });
      strip.title.textContent = whole ? 'How unusual is each stroke' : 'Swing speed of each stroke';
      (whole ? stray : speed).update(order.map(function (k) { return { label: U.OUT[k], color: k === 'in' ? 'c1' : 'ink-3', list: by.get(k).map(function (s) { return { s: s, v: whole ? off.get(s) : s.swing || 0 }; }) }; }));
      strip.note(whole ? T.swing.stray : T.swing.pick);
    }
    /** Các đường của hình: cú nền, trung bình từng nhóm, cú đang chọn. */
    function redraw() {
      var one = mode === 'one', color = groups[0].color, able = groups.filter(function (g) { return g.mean; });
      picked = TD.app.sel && list.indexOf(TD.app.sel) >= 0 ? TD.app.sel : null;
      function ghosts(n, alpha) { return !one && able.length ? [] : some(list, n).map(function (s) { return { path: U.armPath(s), color: one ? color : 'ink-3', width: 1, alpha: whole ? alpha : .4, s: s }; }); }
      var front = able.map(function (g) { return { path: g.mean, color: g.color, dash: g.dash, width: 5, stick: true, s: null }; });
      if (picked) front.push({ path: U.armPath(picked), color: 'ink', width: 2.6, stick: true, s: picked });
      lines = ghosts(MANY, .13).concat(front); small = ghosts(FEW, .12).concat(front);
      legend(able); tell(able); time();
    }
    function legend(able) {
      var items = able.map(function (g) { return { label: g.label + ' (' + U.int(g.mean.count) + ')', kind: g.dash ? 'dash' : 'line', color: g.color }; });
      if (picked) items.push({ label: 'Selected: ' + U.day(picked.s.start) + ', ' + U.clock(picked.t) + ', ' + U.OUT[picked.outcome], kind: 'line', color: 'ink' });
      if (mode === 'one' || !able.length) items.push({ label: 'Single strokes' + (list.length > MANY ? ', ' + MANY + ' of ' + U.int(list.length) : ' (' + list.length + ')'), kind: 'line', color: 'color-mix(in srgb, ' + U.V.css(mode === 'one' ? groups[0].color : 'ink-3') + ' 38%, transparent)' });
      ball.foot.replaceChildren(); ball.foot.lang = 'en'; U.V.legend(ball.foot, items);
    }
    function tell(able) {
      var thin = groups.filter(function (g) { return !g.mean; });
      says.textContent = thin.length ? thin.map(function (g) { return U.say(T.swing.few, { name: g.label, n: g.strokes.length, need: S.MIN }); }).join(' ') : mode === 'one' ? picked ? T.swing.chosen : T.swing.average : T.swing[mode] + ' ' + T.swing.side;
      gap.title.textContent = mode === 'one' ? 'Degrees from the average' : 'Degrees between the two';
      if (mode === 'one' ? whole : able.length === 2) {
        if (chart.host.parentNode !== gap.stage) gap.stage.replaceChildren(chart.host);
        chart.data = { from: able[0].mean.from, step: able[0].mean.step, usual: able[0].mean.off, gap: mode !== 'one' ? A.apart(able[0].mean, able[1].mean) : picked ? A.apart(U.armPath(picked), whole) : null };
        gap.foot.replaceChildren(); gap.foot.lang = 'en';
        U.V.legend(gap.foot, [chart.data.gap ? { label: mode === 'one' ? 'This stroke' : groups[0].label + ' to ' + groups[1].label.toLowerCase(), kind: 'line', color: 'ink' } : null, { label: mode === 'one' ? 'Half of all strokes stay in here' : 'Half of “' + groups[0].label + '” strokes stay in here', kind: 'band', color: 'ink-3' }]);
        gap.note(mode !== 'one' ? T.swing.between : picked ? T.swing.one : T.swing.pick);
      } else { chart.data = null; gap.empty(U.say(T.swing.need, { need: S.MIN })); gap.note(''); }
    }
    function time() {
      if (!ready) return;
      big.update({ hand: hand, lines: lines, at: player.at, back: back });
      minis.forEach(function (b) { b.arms.update({ hand: hand, lines: small, at: player.at, back: back }); });
      if (chart.data) { chart.data.at = player.at; chart.update(chart.data); }
    }
    minis.forEach(function (b) { b.arms.look(b.dataset.v, true); });
    player.range(FROM, TO, 0);

    return {
      el: el,
      draw: function () { var s = TD.app.sel; if (!ready) return; if (s && s.kind !== kind && pool.indexOf(s) >= 0) { kind = s.kind; regroup(); return; } (whole ? stray : speed).draw(); redraw(); },
      update: function (state) {
        var all = state.strokes.filter(A.has), hands = S.group(all, function (s) { return s.s.hand === 'left' ? 'left' : 'right'; }), n, kinds;
        st = state; player.stop();
        hand = (hands.get('left') || []).length > (hands.get('right') || []).length ? 'left' : 'right';      // hai tay khác nhau thì không cộng chung được
        pool = hands.get(hand) || []; ready = pool.length > 0;
        grid.hidden = controls.hidden = says.hidden = !ready; nothing.hidden = ready;
        n = S.countBy(pool, 'kind'); kinds = TD.KINDS.filter(function (k) { return n[k]; });
        facts.textContent = ready ? U.count(pool.length, 'stroke') + ' with a forearm path · ' + U.count(S.group(pool, function (s) { return s.s; }).size, 'session') + (hand === 'left' ? ' · left hand' : '') : '';
        if (!ready) { nothing.lastChild.textContent = !st.strokes.length ? TD.app.empty(st.rows.map(function (r) { return r.session; })) : st.rows.every(function (r) { return !r.session.swing; }) ? U.noSwing(st.rows[0].session) : T.swing.old; return; }
        if (TD.app.sel && pool.indexOf(TD.app.sel) >= 0) kind = TD.app.sel.kind;
        if (!n[kind]) kind = kinds.slice().sort(function (a, b) { return n[b] - n[a]; })[0];
        pick.fill(kinds.map(function (k) { return [k, U.KIND[k].label + ' (' + U.int(n[k]) + ')']; }), kind);
        pick.disabled = kinds.length < 2;
        regroup();
        big.draw(); minis.forEach(function (b) { b.arms.draw(); }); chart.draw();
      }
    };
  };
})();
