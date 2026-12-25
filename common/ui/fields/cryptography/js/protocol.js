/* fields/cryptography/js/protocol.js — Protocol: các bên, thông điệp đi qua kênh công khai, và mỗi bên biết gì sau từng bước. figure.k-viz.k-crypto-protocol.
   JSON: { "parties": [ { "id", "name", "listens"?: true, "knows"?: ["…"] } ], "public"?: ["p = 23"], "step"?: 0,
           "steps": [ { "from", "to", "name"?, "send": ["…"], "sealed"?: "tên khoá", "opens"?: ["id"…], "title"?, "text"? }      thông điệp
                    | { "at", "learn": ["…"], "title"?, "text"? } ] }                                             tính tại chỗ; "at": ["id", "id"] khi nhiều bên cùng tính ra một thứ
   listens: bên nghe lén, thấy mọi thứ đi qua; sealed: thông điệp mã hoá, chỉ bên nhận (và các id trong opens) đọc được. Chữ nhận g^{ab}, k_e. */
Kit.define('crypto-protocol', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore;

  return Kit.dataFigure.module('k-crypto-protocol', function (f) {
    var d = f.data, P = d.parties || [], S = d.steps || [], n = P.length, at = {};
    f.need(Array.isArray(d.parties) && n >= 2 && n <= 4, '"parties" cần từ 2 tới 4 bên.');
    f.need(Array.isArray(d.steps) && S.length >= 1 && S.length <= 24, '"steps" cần từ 1 tới 24 bước.');
    P = P.map(function (p, i) { var id = String(p.id || p.name); f.need(p.name || p.id, 'Bên thứ ' + (i + 1) + ' thiếu "name".'); f.need(at[id] == null, 'Hai bên cùng id "' + id + '".'); at[id] = i; return { id: id, name: p.name || id, spy: !!p.listens, start: [].concat(p.knows || []) }; });
    function party(id, k) { f.need(at[id] != null, 'Bước ' + (k + 1) + ': không có bên "' + id + '".'); return at[id]; }
    S = S.map(function (s, k) {
      f.need(s.at != null || (s.from != null && s.to != null), 'Bước ' + (k + 1) + ' cần "from" và "to", hoặc "at".');
      var o = { name: s.name, items: [].concat(s.at != null ? s.learn || [] : s.send || []), sealed: s.sealed, title: s.title, text: s.text || '' };
      if (s.at != null) { o.all = [].concat(s.at).map(function (id) { return party(id, k); }); f.need(o.all.length, 'Bước ' + (k + 1) + ': "at" đang rỗng.'); o.a = o.b = o.all[0]; }
      else { o.a = party(s.from, k); o.b = party(s.to, k); f.need(o.a !== o.b, 'Bước ' + (k + 1) + ': "from" và "to" trùng nhau; tính tại chỗ thì dùng "at".'); }
      f.need(o.items.length || o.name, 'Bước ' + (k + 1) + ' chưa có nội dung: thêm ' + (s.at != null ? '"learn".' : '"send" hoặc "name".'));
      o.opens = [].concat(s.opens || []).map(function (id) { return party(id, k); });
      return o;
    });

    /* Ai biết thêm gì ở bước nào: know[i] = [{text, k, sealed}], k = −1 là biết từ đầu. */
    var know = P.map(function (p) { return [].concat(d.public || [], p.start).map(function (t) { return { text: String(t), k: -1 }; }); });
    function add(i, text, k, sealed) { if (!know[i].some(function (x) { return x.text === text && !!x.sealed === !!sealed; })) know[i].push({ text: text, k: k, sealed: sealed }); }
    S.forEach(function (s, k) {
      var what = s.items.length ? s.items.map(String) : [];
      what.forEach(function (t) { (s.all || [s.a, s.b]).forEach(function (i) { add(i, t, k); }); });
      if (s.a !== s.b) P.forEach(function (p, i) {
        if (!p.spy || i === s.a || i === s.b) return;
        if (s.sealed && s.opens.indexOf(i) < 0) add(i, s.name || what.join(', '), k, true); else what.forEach(function (t) { add(i, t, k); });
      });
    });

    var cur = Kit.clamp(Math.round(+d.step || 0), 0, S.length - 1);
    function label(s) { return s.all ? s.all.map(function (i) { return P[i].name; }).join(', ') : P[s.a].name + ' → ' + P[s.b].name; }
    var info = f.info(S.map(function (s, k) { return { title: s.title || (s.all ? label(s) + (s.all.length > 1 ? ' compute' : ' computes') : (s.name || 'Message')), tag: (k + 1) + ' · ' + label(s) + (s.sealed ? ' · encrypted' : ''), text: s.text ? C.rich(s.text) : '' }; }), '');

    /* Sơ đồ */
    function wire(s) {      // dây và gói tin: gói chạy từ bên gửi tới bên nhận khi bước này được chọn
      var svg = V.el('svg', { width: '100%', height: 14 }), r = s.a < s.b;
      V.el('line', { x1: r ? 0 : '100%', x2: r ? '100%' : 0, y1: 7, y2: 7, class: s.sealed ? 'k-dash-flow' : null, 'stroke-dasharray': s.sealed ? '5 3' : null }, svg);
      V.el('circle', { cx: 0, cy: 7, r: 4.5 }, svg);
      return svg;
    }
    var rows = S.map(function (s, k) {
      var lo = Math.min(s.a, s.b), hi = Math.max(s.a, s.b), self = !!s.all, many = self && s.all.length > 1, edge = many ? ' is-many' : self ? (lo === 0 ? ' is-first' : lo === n - 1 ? ' is-last' : '') : '';
      function body() { return [s.name ? h('b', null, [s.sealed ? C.lock() : null, C.rich(s.name)]) : null, s.items.length ? h('span', { class: 'k-crypto-protocol__items' }, s.items.map(function (t) { return h('span', null, C.rich(t)); })) : null]; }
      return h('div', { class: 'k-crypto-protocol__msg ' + (self ? 'is-self' + edge : s.a < s.b ? 'is-r' : 'is-l') + (s.sealed ? ' is-sealed' : ''), role: 'button', tabindex: '0', 'aria-label': 'Step ' + (k + 1) + ', ' + label(s) + ': ' + (s.name || s.items.join(', ')) + (s.sealed ? ', encrypted' : ''),
        style: 'grid-row: ' + (k + 2) + '; grid-column: ' + (many ? '1 / -1' : lo + 1 + ' / ' + (hi + 2)) + '; --m: ' + (hi - lo + 1), onclick: function () { run.set(k); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); run.set(k); } } }, [].concat(
        many ? s.all.map(function (i) { return h('span', { class: 'k-crypto-protocol__box', style: 'grid-column: ' + (i + 1) }, h('span', null, body())); }) : h('span', { class: 'k-crypto-protocol__box' }, [s.sealed && !s.name ? C.lock() : null, h('span', null, body())]),
        self ? null : h('i', { class: 'k-crypto-protocol__line', 'aria-hidden': 'true' }, [wire(s)].concat(P.map(function (p, i) { return p.spy && i > lo && i < hi ? h('span', { class: 'k-crypto-protocol__tap', style: 'left: ' + (i - lo) / (hi - lo) * 100 + '%' }) : null; })))));
    });
    var sheet = h('div', { class: 'k-crypto-protocol__seq', style: '--n: ' + n + '; --rows: ' + (S.length + 2) }, P.map(function (p, i) { return h('i', { class: 'k-crypto-protocol__lane' + (p.spy ? ' is-spy' : ''), 'aria-hidden': 'true', style: 'grid-column: ' + (i + 1) }); })
      .concat(P.map(function (p, i) { return h('div', { class: 'k-crypto-protocol__who' + (p.spy ? ' is-spy' : ''), style: 'grid-row: 1; grid-column: ' + (i + 1) }, [h('b', null, p.name), p.spy ? h('small', null, 'listening') : null]); }), rows));
    var chips = [], cards = h('div', { class: 'k-crypto-protocol__know', style: '--n: ' + n }, P.map(function (p, i) {
      return h('section', { class: p.spy ? 'is-spy' : null }, [h('p', { class: 'k-label' }, p.name + ' knows'), h('ul', null, know[i].map(function (x) {
        var li = h('li', { class: x.sealed ? 'is-sealed' : null }, [x.sealed ? C.lock() : null, C.rich(x.text), x.sealed ? h('span', { class: 'k-sr' }, ' (encrypted, cannot read)') : null]);
        chips.push([li, x]); return li;
      }))]);
    }));
    f.stage.append(sheet, cards);
    var run = C.steps(f, { n: S.length, value: cur, on: function (k) {
      if (k !== cur) f.fig.classList.add('is-live');
      cur = k; info.show(k);
      rows.forEach(function (r, i) { r.classList.toggle('is-on', i === k); r.classList.toggle('is-next', i > k); if (i === k) r.setAttribute('aria-current', 'step'); else r.removeAttribute('aria-current'); });
      chips.forEach(function (c) { c[0].classList.toggle('is-off', c[1].k > k); c[0].classList.toggle('is-new', c[1].k === k); });
    } });
    V.ui(f.fig, { head: run.btns, ui: [run.el, info] });
    run.start();
  });
});
