/* pages/js/tennis-dashboard-answers.js — ba câu trả lời app đã tính (answers trong file): hỏng khi chạy, cuối buổi, thử nghiệm. Trang không tính lại, chỉ nói bằng lời giống app (MissAnswer.swift, Trial.swift).
   TD.ui.answers() → {el, update(answers, có buổi được xuất sau đó?, dữ liệu lấy từ tài khoản?)}. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui;
  function pc(p) { return Math.round(p * 100); }

  U.answers = function () {
    var h = U.h, T = U.T, note = h('p', { class: 'td-sub' });
    var miss = U.card('Do I miss forehands more on the run?', { cls: 'td-4' }), late = U.card('Do I miss more late in a session?', { cls: 'td-4' }), trial = U.card('Did the change help?', { cls: 'td-4' });
    var cards = [miss, late, trial], el = h('section', { class: 'td-block' }, [h('div', { class: 'td-block__head' }, [h('h2', { lang: 'en' }, 'From the app'), note]), h('div', { class: 'td-grid td-grid--three td-grid--top' }, cards.map(function (c) { return c.el; }))]);

    function head(text, sure) { return h('p', { class: 'td-verdict' + (sure ? ' is-sure' : '') }, [h('span', { class: 'k-chip ' + (sure ? 'k-chip--accent' : 'k-chip--outline'), lang: 'en' }, sure ? 'Clear' : 'Not clear'), h('b', null, text)]); }
    function meter(label, value, tone, n) { var bar = h('i'), box = h('div', { class: 'td-meter' + (tone ? ' is-' + tone : '') }, [h('span', null, label), h('b', null, [pc(value) + '%', typeof n === 'number' ? h('small', null, ' of ' + U.count(n, 'stroke')) : null]), h('div', { class: 'td-meter__track', 'aria-hidden': 'true' }, bar)]); bar.style.width = Math.min(100, Math.max(0, value * 100)) + '%'; return box; }
    function progress(a) { return a.next_look ? h('div', { class: 'td-meter is-quiet' }, [h('span', { lang: 'en' }, 'Next look'), h('b', null, U.int(a.available || 0) + ' / ' + U.int(a.next_look)), h('div', { class: 'td-meter__track', 'aria-hidden': 'true' }, wide(h('i'), (a.available || 0) / a.next_look))]) : null; }
    function wide(i, p) { i.style.width = Math.min(100, p * 100) + '%'; return i; }

    /** Khoảng tin cậy của hệ số: số 0 là không khác; cận trống là kéo ra vô hạn. */
    function interval(host, a, less, more) {
      var V = U.V, lo = a.ci_low, hi = a.ci_high;
      function paint() {
        var w = V.innerW(host, 200, 900), far = Math.max(1, Math.abs(lo || 0) * 1.15, Math.abs(hi || 0) * 1.15, Math.abs(a.coefficient) * 1.15), svg, x, y = 24;
        host.replaceChildren(); svg = V.svg(host, { w: w, h: 62, label: 'Confidence interval of the difference' }); x = V.linear([-far, far], [10, w - 10]);
        function at(v) { return U.Kit.clamp(x(v), 10, w - 10); }
        V.el('line', { x1: 10, x2: w - 10, y1: y, y2: y, stroke: 'var(--c-grid)', 'stroke-width': 2 }, svg);
        V.el('line', { x1: x(0), x2: x(0), y1: 8, y2: 40, stroke: 'var(--viz-ink)', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }, svg);
        V.el('line', { x1: lo == null ? 4 : at(lo), x2: hi == null ? w - 4 : at(hi), y1: y, y2: y, stroke: 'var(--c1)', 'stroke-width': 6, 'stroke-opacity': .45, 'stroke-linecap': 'round' }, svg);
        V.el('circle', { cx: at(a.coefficient), cy: y, r: 5.5, fill: 'var(--c1)' }, svg);
        V.text(svg, 6, 56, '← ' + less, { class: 'k-t-muted' }); V.text(svg, w - 6, 56, more + ' →', { class: 'k-t-muted', 'text-anchor': 'end' });
      }
      V.onResize(host, paint);
      return host;
    }
    function fill(card, a, L, kind) {
      var v = a && a.verdict, sure = v === 'more_misses' || v === 'fewer_misses', o, body, tail = [];
      if (!a) { card.empty(T.answersNone); card.note(''); return; }
      o = { n: a.n, available: a.available, sessions: a.sessions, drill: a.drill };
      var noDrill = kind === 'fatigue' && !a.drill;
      body = noDrill ? L.noDrill : U.say(sure ? L.moreText : v === 'no_difference_seen' ? L.sameText : v === 'too_many_unsure' ? L.unsureText : L.fewText, o);
      if (a.without_position > 0 && L.without) tail.push(U.say(L.without, { n: a.without_position }));
      if (a.next_look && !noDrill) tail.push(U.say(T.nextLook, { next: a.next_look, available: a.available || 0 }));
      if (a.unfinished > 0) tail.push(U.say(T.unfinished, { n: a.unfinished }));
      if (a.unverified_sessions > 0) tail.push(U.say(T.unverified, { n: a.unverified_sessions }));
      var ci = (sure || v === 'no_difference_seen') && typeof a.coefficient === 'number' ? h('div', { class: 'td-ci' }) : null;
      card.stage.replaceChildren.apply(card.stage, [head(!noDrill && L[v] || L.unclear, sure && !noDrill),
        sure && a.running_rate != null && a.standing_rate != null ? h('div', { lang: 'en' }, [meter('Misses on the run', a.running_rate, 'miss', a.running_count), meter('Misses standing', a.standing_rate, 'miss', a.standing_count)]) : null, ci,
        ci ? h('p', { class: 'td-fine' }, U.say(a.ci_low == null && a.ci_high == null ? T.intervalOpen : T.interval, { coef: num(a.coefficient), range: U.say(a.ci_high == null ? T.rangeUp : a.ci_low == null ? T.rangeDown : T.range, { low: num(a.ci_low), high: num(a.ci_high) }) })) : null,
        h('p', { class: 'td-say' }, body), v === 'more_misses' && L.tryNext ? h('p', { class: 'td-say' }, L.tryNext) : null, sure || noDrill ? null : progress(a)].filter(Boolean));
      if (ci) interval(ci, a, kind === 'fatigue' ? 'fewer misses late' : 'fewer on the run', kind === 'fatigue' ? 'more misses late' : 'more on the run');
      card.note(tail.join(' '));
    }
    function num(v) { return v == null ? '' : U.V.fmt(v, 2); }

    function one(t) {
      var L = T.trials, v = t.verdict, open = v !== 'not_enough' && t.diff != null, sure = open && (v === 'works' || v === 'worse'), text;
      if (!open) text = U.say(t.blocks_planned ? L.fewText : L.fewText0, { done: t.blocks_done || 0, planned: t.blocks_planned });
      else text = U.say(sure ? L.clearText : L.unclearText, { dir: t.diff >= 0 ? L.higher : L.lower, points: String(Math.round(Math.abs(t.diff) * 100)), chance: t.p == null ? '?' : t.p < .01 ? L.rare : U.say(L.chance, { n: String(Math.round(t.p * 100)) }) }) + ' ' + U.say(L.blocks, { done: t.blocks_done || 0 }) + (sure && v === 'worse' ? ' ' + L.worseNow : '');
      return h('div', { class: 'td-trial' }, [t.title ? h('p', { class: 'td-trial__name' }, t.title) : null, head(L[v] || L.unclear, sure), h('p', { class: 'td-say' }, text),
        open || !t.blocks_planned ? null : h('div', { class: 'td-meter is-quiet' }, [h('span', { lang: 'en' }, 'Blocks'), h('b', null, (t.blocks_done || 0) + ' / ' + t.blocks_planned), h('div', { class: 'td-meter__track', 'aria-hidden': 'true' }, wide(h('i'), (t.blocks_done || 0) / t.blocks_planned))])]);
    }
    return { el: el, update: function (a, older, live) {
      note.textContent = a ? U.say(a.live ? T.answersLive : T.answersNote, { date: U.vnDate(a.at) }) + (older && !a.live ? ' ' + T.answersOlder : '') : live ? T.answersWait : T.answersNone;
      cards.forEach(function (c) { c.el.hidden = !a; });
      if (!a) return;
      fill(miss, a.miss, T.miss, 'miss'); fill(late, a.fatigue, T.fatigue, 'fatigue');
      if (!a.trials.length) { trial.empty(T.trials.none); trial.note(''); return; }
      trial.stage.replaceChildren.apply(trial.stage, a.trials.map(one));
      trial.note(a.trials.some(function (t) { return t.diff != null; }) ? T.trials.onlyIn : '');
    } };
  };
})();
