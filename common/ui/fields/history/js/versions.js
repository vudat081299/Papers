/* fields/history/js/versions.js — đối chiếu hai, ba nguồn về cùng một sự kiện: chỗ nào khớp, chỗ nào lệch, chỗ nào im lặng. figure.k-viz.k-hist-versions.
   JSON: { "event": { "title", "date" }, "sources": [{ "name", "who"?, "type"?, "date"?, "color"? }, …2–3],
           "points": [{ "point", "says": ["…" | { "quote", "lang"?, "text"? } | null, …], "verdict": "agree" | "differ" | "silent", "note"? }], "hint"? }
   Nguồn viết sau sự kiện bao lâu được tính từ hai ngày (js/years.js). Mục null: nguồn ấy không nói tới. */
Kit.define('hist-versions', function (Kit) {
  'use strict';
  var V = Kit.viz, Y = Kit.histYears;
  var VERDICT = { agree: ['Agree', '='], differ: ['Differ', '≠'], silent: ['Gaps', '…'] };

  return Kit.dataFigure.module('k-hist-versions', function (f) {
    var d = f.data, src = d.sources || [], pts = d.points || [], ev = d.event || {}, at = ev.date != null ? f.need(Y.parse(ev.date), '"event.date" không đọc được.') : null, cur = null, only = null;
    f.need(src.length >= 2 && src.length <= 3, '"sources" cần hai hoặc ba nguồn.');
    f.need(pts.length, '"points" cần ít nhất một điểm để so.');
    pts.forEach(function (p) {
      f.need(p.says && p.says.length === src.length, '"' + p.point + '": "says" cần đúng ' + src.length + ' mục, theo thứ tự nguồn; nguồn không nói tới thì ghi null.');
      f.need(VERDICT[p.verdict], '"' + p.point + '": "verdict" là agree, differ hoặc silent.');
    });
    function later(s) {
      var p = Y.parse(s.date);
      f.need(p, 'Nguồn "' + s.name + '": ngày không đọc được.');
      if (!at) return Y.fmt(p);
      var r = Y.between(at, p);
      if (p.t < at.t && !(p.y === at.y && !p.m)) return Y.distance(p, at) + ' before';
      if (r.days === 0) return 'same day';
      return r.years === 0 && r.days == null ? 'same year' : Y.distance(at, p) + ' later';
    }
    var color = src.map(function (s, i) { return V.css(s.color || ['c1', 'c3', 'c5'][i]); });

    var rows = pts.map(function (p, i) {
      var v = VERDICT[p.verdict], btn = Kit.h('button', { type: 'button', class: 'k-hist-versions__point', 'aria-pressed': 'false' }, [Kit.h('b', null, p.point), Kit.h('span', { class: 'k-hist-versions__v' }, [Kit.h('i', { 'aria-hidden': 'true' }, v[1]), v[0]])]);
      var tr = Kit.h('tr', { class: 'is-' + p.verdict, onclick: function () { cur = cur === i ? null : i; paint(); } }, [Kit.h('th', { scope: 'row' }, btn)].concat(p.says.map(function (s, k) {
        var o = typeof s === 'string' ? { text: s } : s;
        return Kit.h('td', { style: '--c: ' + color[k], 'data-src': src[k].name, class: o ? null : 'is-none' }, o ? [o.quote ? Kit.h('q', { lang: o.lang || null }, o.quote) : null, o.text ? Kit.h('span', null, o.text) : null] : 'Not mentioned');
      })));
      return tr;
    });
    f.stage.appendChild(Kit.h('table', { class: 'k-hist-versions__t', 'data-n': src.length }, [
      Kit.h('caption', { class: 'k-sr' }, (ev.title || 'Event') + ': ' + src.map(function (s) { return s.name; }).join(' / ')),
      Kit.h('thead', null, Kit.h('tr', null, [Kit.h('td', null, ev.title ? [Kit.h('small', null, 'Event'), Kit.h('b', null, ev.title), at ? Kit.h('span', null, Y.fmt(at)) : null] : '')].concat(src.map(function (s, k) {
        return Kit.h('th', { scope: 'col', style: '--c: ' + color[k] }, [Kit.h('b', null, s.name), s.who ? Kit.h('span', null, s.who) : null, Kit.h('small', null, [s.type, s.date != null ? later(s) : null].filter(Boolean).join(' · '))]);
      })))),
      Kit.h('tbody', null, rows)]));

    var info = f.info(pts.map(function (p) { return { title: p.point, tag: VERDICT[p.verdict][0], text: p.note }; }), d.hint || Kit.t('Choose a row to read how that point is weighed.'));
    var have = ['agree', 'differ', 'silent'].filter(function (k) { return pts.some(function (p) { return p.verdict === k; }); }), ui = [info];
    if (have.length > 1) ui.unshift(V.ui.controls([f.choice({ label: 'Highlight', options: [[null, 'All']].concat(have.map(function (k) { return [k, { agree: 'Agree', differ: 'Differ', silent: 'Gaps' }[k]]; })), value: null, onChange: function (k) { only = k; paint(); } })]));
    V.ui(f.fig, { ui: ui });
    function paint() {
      rows.forEach(function (tr, i) {
        tr.classList.toggle('is-on', i === cur); tr.classList.toggle('is-out', only != null && pts[i].verdict !== only);
        Kit.$('button', tr).setAttribute('aria-pressed', String(i === cur));
      });
      info.show(cur);
    }
    paint();
  });
});
