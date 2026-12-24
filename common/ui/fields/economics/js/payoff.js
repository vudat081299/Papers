/* fields/economics/js/payoff.js — Payoff matrix: hai người chơi, 2 tới 4 chiến lược mỗi bên; tô best response, tìm cân bằng Nash thuần và hỗn hợp. figure.k-viz.k-econ-payoff.
   JSON: { "players": ["Row player", "Column player"], "strategies": [["Up", "Down"], ["Left", "Right"]], "payoffs": [[[a, b], [a, b]], [[a, b], [a, b]]], "unit"?: "years", "show"?: "none" | "row" | "col" | "both" }
   payoffs[hàng][cột] = [của người 1, của người 2]; số lớn là tốt (năm tù, chi phí: ghi số âm). Cách tính: js/calc.js (game). */
Kit.define('econ-payoff', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.econ;
  return Kit.dataFigure.module('k-econ-payoff', function (f) {
    var d = f.data, N = d.players || ['Player 1', 'Player 2'], S = d.strategies, M = d.payoffs;
    f.need(Array.isArray(S) && S.length === 2 && S.every(function (s) { return Array.isArray(s) && s.length > 1 && s.length < 5; }), '"strategies" cần hai danh sách, mỗi danh sách 2 tới 4 chiến lược.');
    f.need(Array.isArray(M) && M.length === S[0].length && M.every(function (r) { return Array.isArray(r) && r.length === S[1].length && r.every(function (c) { return Array.isArray(c) && c.length === 2 && c.every(E.isNum); }); }), '"payoffs" cần ' + S[0].length + ' hàng × ' + S[1].length + ' cột, mỗi ô là [của ' + N[0] + ', của ' + N[1] + '].');
    var g = E.calc.game(d), show = d.show || 'both', mixOnly = !g.nash.length && g.mixed, sel = g.nash[0] || [0, 0];
    f.need(N.length === 2, '"players" cần đúng hai tên.');
    function pct(p) { return E.num(p * 100, p < .01 || p > .99 ? 1 : 0) + '%'; }
    function who(i) { return Kit.h('span', { class: 'k-t-c', style: '--c: var(--p' + (i + 1) + ')' }, N[i]); }
    function pair(q) { return S[0][q[0]] + ', ' + S[1][q[1]]; }

    var big = Math.max(S[0].length, S[1].length), cells = [], tight = M.some(function (r) { return r.some(function (c) { return c.some(function (v) { return E.num(v).length > (big > 2 ? 5 : 7); }); }); });
    function cell(v) { return tight ? E.short(v, 1) : E.num(v); }   // ô chật: 125K; số đủ nằm ở nhãn đọc màn hình và bảng bên
    var table = Kit.h('table', null, [Kit.h('caption', { class: 'k-sr' }, 'Payoffs: ' + N[0] + ' chooses the row, ' + N[1] + ' the column'),
      Kit.h('thead', null, Kit.h('tr', null, [Kit.h('td', null, '')].concat(S[1].map(function (s, c) { return Kit.h('th', { scope: 'col' }, [s, mixOnly ? Kit.h('small', null, pct(c ? 1 - g.mixed.q : g.mixed.q)) : null]); })))),
      Kit.h('tbody', null, S[0].map(function (s, r) {
        return Kit.h('tr', null, [Kit.h('th', { scope: 'row' }, [s, mixOnly ? Kit.h('small', null, pct(r ? 1 - g.mixed.p : g.mixed.p)) : null])].concat(S[1].map(function (t, c) {
          var nash = g.nash.some(function (n) { return n[0] === r && n[1] === c; });
          var a = [0, 1].map(function (i) { return Kit.h('span', { class: 'k-econ-payoff__pay k-econ-payoff__pay--' + (i + 1), style: '--c: var(--p' + (i + 1) + ')' }, cell(M[r][c][i])); });
          var b = Kit.h('button', { type: 'button', class: 'k-econ-payoff__cell', 'aria-label': s + ', ' + t + ': ' + N[0] + ' ' + E.num(M[r][c][0]) + ', ' + N[1] + ' ' + E.num(M[r][c][1]) + (nash ? ', Nash equilibrium' : ''), onclick: function () { sel = [r, c]; paint(); } }, a.concat(nash ? Kit.h('span', { class: 'k-chip k-chip--sm k-econ-payoff__nash' }, 'Nash') : []));
          cells.push({ r: r, c: c, el: b, pay: a, nash: nash });
          return Kit.h('td', null, b);
        })));
      }))]);
    var box = E.split(f.stage);
    box.pic.appendChild(Kit.h('div', { class: 'k-econ-payoff__grid is-' + big }, [Kit.h('div', { class: 'k-econ-payoff__who' }, who(1)), Kit.h('div', { class: 'k-econ-payoff__who k-econ-payoff__who--y' }, who(0)), table]));

    var move = [0, 1].map(function () { return Kit.h('dd'); }), dom = [g.domRow, g.domCol], weak = [g.weakRow, g.weakCol], facts = [];
    facts.push(['Nash equilibrium', g.nash.length ? g.nash.map(pair).join(' · ') : 'None in pure strategies']);
    if (g.mixed) facts.push([mixOnly ? 'Mixed equilibrium' : 'Also a mixed equilibrium', N[0] + ' plays ' + S[0][0] + ' ' + pct(g.mixed.p) + ', ' + N[1] + ' plays ' + S[1][0] + ' ' + pct(g.mixed.q)], ['Expected payoffs there', E.num(g.mixed.row) + ' and ' + E.num(g.mixed.col)]);
    else facts.push(['Dominant strategies', [0, 1].filter(function (i) { return dom[i] >= 0 || weak[i] >= 0; }).map(function (i) { return N[i] + ': ' + (dom[i] >= 0 ? S[i][dom[i]] : S[i][weak[i]] + ' (weakly)'); }).join(' · ') || 'None']);
    if (g.better.length) facts.push(['Better for both, but not stable', g.better.map(pair).join(' · ')]);
    var list = Kit.h('dl', { class: 'k-econ-payoff__facts' }, facts.map(function (x) { return Kit.h('div', null, [Kit.h('dt', null, x[0]), Kit.h('dd', null, x[1])]); })
      .concat([0, 1].map(function (i) { return Kit.h('div', null, [Kit.h('dt', null, [who(i), ', from the selected cell']), move[i]]); })));
    box.side.appendChild(list);
    V.ui(f.fig, { head: f.choice({ label: 'Show best responses of', value: show, options: [['none', 'None'], ['row', N[0]], ['col', N[1]], ['both', 'Both']], onChange: function (v) { show = v; paint(); } }) });

    function step(i) {
      var r = sel[0], c = sel[1], best = -1, now = M[r][c][i], n = S[i].length, top = now;
      for (var k = 0; k < n; k++) { var v = i ? M[r][k][1] : M[k][c][0]; if (v > top + 1e-9) { top = v; best = k; } }
      return best < 0 ? 'Stays with ' + S[i][i ? c : r] : 'Switches to ' + S[i][best] + ': ' + E.num(now) + ' → ' + E.num(top);
    }
    function paint() {
      cells.forEach(function (x) {
        x.pay[0].classList.toggle('is-best', (show === 'row' || show === 'both') && g.brRow[x.r][x.c]);
        x.pay[1].classList.toggle('is-best', (show === 'col' || show === 'both') && g.brCol[x.r][x.c]);
        x.el.classList.toggle('is-nash', x.nash && show === 'both');
        var t = Kit.$('.k-econ-payoff__nash', x.el);
        if (t) t.hidden = show !== 'both';
        x.el.setAttribute('aria-pressed', String(x.r === sel[0] && x.c === sel[1]));
      });
      move.forEach(function (m, i) { m.textContent = step(i); });
    }
    paint();
    V.hold(list, function (snap) { var s = sel; cells.forEach(function (x) { sel = [x.r, x.c]; paint(); snap(); }); sel = s; paint(); });
  });
});
