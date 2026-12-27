/* masters-degree/big-data-storage-processing/js/football-data-platform-mess.js — hình viz-mess: bốn lỗi dữ liệu thật. Người đọc nhìn các dòng gốc, bấm vào dòng nghi sai, rồi mới thấy lời giải và cách sửa.
   Dòng thật: results/eda/viz_mess.json; số đếm: results/eda/quality.csv. Lời: texts "<ca>-ask", "-no", "-yes". */
FDP.figure('viz-mess', function (fig, D, ctx) {
  'use strict';
  var V = ctx.V, h = ctx.h, M = D.mess, Q = D.quality, cur = 'jump', found = false, tried = -1;
  function clock(ms) { var s = ms / 1000, p = function (v) { return String(Math.floor(v)).padStart(2, '0'); }; return p(s / 3600) + ':' + p(s / 60 % 60) + ':' + p(s % 60) + '.' + String(ms % 1000).padStart(3, '0'); }
  function n(v) { return v.toLocaleString('en-US'); }
  function events(rows, bad, fix) {
    return { head: ['index', 'timestamp', 'type', 'player'], bad: bad, rows: rows.map(function (r, i) { return [String(r[0]), found && fix && bad.indexOf(i) >= 0 ? clock(r[2]) + ' → ' + clock(fix(i)) : clock(r[2]), r[3], r[4] || '—']; }) };
  }
  var worst = M.jump.reduce(function (a, r, i) { return i && r[2] < M.jump[i - 1][2] - 1e4 ? i : a; }, -1), tie = M.ties.reduce(function (a, r, i) { return i && r[2] === M.ties[i - 1][2] ? a.concat([i - 1, i]) : a; }, []);
  var CASES = {
    jump: { tab: 'Đồng hồ nhảy lùi', count: Q.Q01, unit: 'dòng nhận bóng', show: function () { return events(M.jump, [worst], function () { return Math.max.apply(null, M.jump.slice(0, worst).map(function (r) { return r[2]; })); }); } },
    ties: { tab: 'Trùng thời gian', count: Q.Q03, unit: 'dòng', show: function () { return events(M.ties, tie); } },
    goal: { tab: 'Thiếu một bàn', count: Q.Q09, unit: 'trận', show: function () {
      return { head: ['match', 'final score', 'shots = goal'].concat(found ? ['own goals', 'sum'] : []), bad: [0, 1, 2], rows: M.own_goals.map(function (g) {
        return [g.home + ' – ' + g.away, g.score.join('–'), g.shots.join('–')].concat(found ? [g.own_goals.join('–'), (g.shots[0] + g.own_goals[0]) + '–' + (g.shots[1] + g.own_goals[1]) + ' ✓'] : []); }) }; } },
    file: { tab: 'File hỏng', count: Q.Q26, unit: 'file', show: function () {
      var b = M.broken, a = b.before.slice(-4, -1), z = b.after.slice(0, 3), at = b.line - a.length;
      return { head: ['line', 'three-sixty/' + b.match_id + '.json'], bad: [a.length], rows: a.map(function (t, i) { return [n(at + i), t.trim()]; }).concat([[n(b.line), found ? n(b.nul_bytes) + ' byte 0 nối nhau' : '␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀␀'], ['…', z[0]]], z.slice(1).map(function (t) { return ['…', t.trim()]; })) }; } }
  };
  V.ui(fig, { head: h('div', { class: 'k-btns' }, [h('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-act': 'show' }, 'Chỉ cho tôi')]),
    ui: [['div.k-btns', {}, ['div.k-btn-group', { role: 'group', 'aria-label': 'Data problem' }].concat(Object.keys(CASES).map(function (k) { return ['button.k-btn.k-btn--sm', { type: 'button', 'data-case': k, 'aria-pressed': String(k === cur) }, CASES[k].tab]; }))], V.ui.readouts([['n', 'Gặp ở']])] });
  var ask = h('p', { class: 'fdp-say' }), box = h('div', { class: 'k-sheet__scroll' }), note = h('p', { class: 'fdp-note', 'aria-live': 'polite' }), hall = h('div', null, [ask, box, note]);
  ctx.stage.append(hall);
  function draw() {
    var c = CASES[cur], t = c.show(), code = cur === 'file';
    ctx.say(ask, cur + '-ask');
    var tb = h('tbody', null, t.rows.map(function (r, i) {
      var bad = t.bad.indexOf(i) >= 0, on = found ? bad : tried === i;
      return h('tr', { class: on ? (found ? 'is-bad' : 'is-hl') : null, onclick: function () { if (found) return; if (bad) found = true; else tried = i; draw(); box.querySelectorAll('.fdp-pick')[i].focus({ preventScroll: true }); } },
        r.map(function (v, j) { return h('td', null, j ? v : h('button', { class: 'fdp-pick', type: 'button', 'aria-pressed': String(on), 'aria-label': 'Dòng ' + v }, v)); }));
    }));
    V.clear(box).appendChild(h('table', { class: 'k-table k-table--compact k-table--nowrap fdp-raw', lang: 'en' }, [h('thead', null, h('tr', null, t.head.map(function (x) { return h('th', { scope: 'col' }, x); }))), tb]));
    ctx.say(note, cur + (found ? '-yes' : tried >= 0 ? '-no' : '-hint'), { n: n(c.count[0]), all: n(c.count[1]), nul: n(M.broken.nul_bytes), line: n(M.broken.line), pct: Math.round(c.count[0] / c.count[1] * 100) });
    fig.querySelector('[data-k=n]').textContent = found ? n(c.count[0]) + ' trên ' + n(c.count[1]) + ' ' + c.unit : '?';
    fig.querySelector('[data-act=show]').disabled = found;
  }
  Kit.$$('[data-case]', fig).forEach(function (b) { b.addEventListener('click', function () { cur = b.getAttribute('data-case'); found = false; tried = -1; Kit.$$('[data-case]', fig).forEach(function (q) { q.setAttribute('aria-pressed', String(q === b)); }); draw(); }); });
  ctx.act('show', function () { found = true; draw(); });
  draw();
  V.hold(hall, function (snap) { var a = cur, b = found, c = tried; Object.keys(CASES).forEach(function (k) { cur = k; [[false, -1], [false, 0], [true, -1]].forEach(function (s) { found = s[0]; tried = s[1]; draw(); snap(); }); }); cur = a; found = b; tried = c; draw(); });
});
