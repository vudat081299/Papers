/* fields/chemistry/js/hazard.js — Hazard label: nhãn hoá chất theo GHS; bấm hình đồ để xem nghĩa và câu H của nó. figure.k-viz.k-chem-hazard.
   JSON: { "name": "Hydrochloric acid, 37%", "formula"?: "HCl", "cas"?: "7647-01-0", "signal": "Danger" | "Warning", "hazards": ["H314", …], "precautions"?: ["P280", …], "pictograms"?: ["GHS05"] }
     hoặc { "substances": [{ … }, …] } → nút chọn; hoặc { "pictograms": "all" } → bảng tra chín hình đồ.
   Mỗi câu là mã (chữ lấy từ js/ghs.js) hoặc { "code", "text" }. Bỏ "pictograms": suy từ mã H, theo thứ tự ưu tiên của CLP điều 26. */
Kit.define('chem-hazard', function (Kit) {
  'use strict';
  var V = Kit.viz, C = Kit.chemCore, G = Kit.chemGhs, h = Kit.h;
  function pic(g) {
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><path class="k-chem-hazard__frame" d="M50 4.500 95.500 50 50 95.500 4.500 50Z"/>' + G.pics[g] + '</svg>';
  }

  return Kit.dataFigure.module('k-chem-hazard', function (f) {
    var d = f.data, all = Object.keys(G.pics), facts = all.map(function (g) { return { title: G.name[g], tag: g, text: G.about[g] }; }), on = null, marks = [];
    var info = f.info(facts, d.hint || 'Bấm một hình đồ để xem nghĩa của nó.');
    function button(g, group, big) {
      var b = h('button', { type: 'button', class: 'k-chem-hazard__pic', 'aria-pressed': 'false', 'aria-label': G.name[g] }, [h('span', { html: pic(g) }), big ? h('small', null, G.name[g]) : null]);
      b.addEventListener('click', function () { on = on && on.g === g && on.group === group ? null : { g: g, group: group }; paint(); });
      marks.push({ el: b, g: g, group: group });
      return b;
    }
    function paint() {
      marks.forEach(function (m) {
        var hit = !!on && on.group === m.group && (m.codes ? m.codes.indexOf(on.g) >= 0 : m.g === on.g);
        if (m.codes) m.el.classList.toggle('is-on', hit); else m.el.setAttribute('aria-pressed', String(hit));
      });
      info.show(on ? all.indexOf(on.g) : null);
    }

    if (d.pictograms === 'all') {
      f.stage.append(h('div', { class: 'k-chem-hazard__all' }, all.map(function (g) { return button(g, 0, true); })));
      V.ui(f.fig, { ui: [info] });
      return;
    }

    var list = d.substances || [d], cur = 0;
    function lines(a, kind, group) {
      return h('ul', { class: 'k-chem-hazard__lines' }, a.map(function (x) {
        var o = typeof x === 'string' ? { code: x } : x, key = String(o.code || '').replace(/\s/g, ''), text = o.text || G.say(key);
        f.need(text, (kind === 'H' ? 'Câu H' : 'Câu P') + ' "' + (o.code || x) + '" không có trong js/ghs.js: ghi { "code", "text" }.');
        var li = h('li', null, [h('code', null, key.replace(/\+/g, ' + ')), h('span', { lang: 'en' }, text.replace(/\/(?=\w)/g, '/\u200b'))]);      // chỗ được xuống dòng sau dấu /
        if (kind === 'H') marks.push({ el: li, codes: G.of(key), group: group });
        return li;
      }));
    }
    var stack = h('div', { class: 'k-chem-stack' }, list.map(function (s, i) {
      f.need(s.name && Array.isArray(s.hazards), 'Mỗi chất cần "name" và "hazards": ["H…"].');
      f.need(!s.signal || /^(Danger|Warning)$/.test(s.signal), '"signal" là "Danger" hoặc "Warning".');
      var codes = s.hazards.map(function (x) { return x.code || x; }), sig = G.signal(codes), signal = s.signal || sig;
      f.need(!sig || sig === signal, s.name + ': các mã ' + codes.join(', ') + ' đi với "signal": "' + sig + '", không phải "' + signal + '".');
      var ps = s.pictograms || G.label(codes);
      ps.forEach(function (g) { f.need(G.pics[g], 'Hình đồ "' + g + '": chỉ có GHS01 tới GHS09.'); });
      var meta = [s.formula ? C.html(s.formula) : null, s.cas ? h('span', null, 'CAS ' + s.cas) : null].filter(Boolean);
      return h('div', { class: 'k-chem-hazard__label' + (i ? '' : ' is-on') }, [
        h('div', { class: 'k-chem-hazard__top' }, [h('strong', { lang: 'en' }, s.name), h('span', { class: 'k-chem-hazard__meta' }, meta)]),
        ps.length ? h('div', { class: 'k-chem-hazard__pics' }, ps.map(function (g) { return button(g, i); })) : null,
        h('div', { class: 'k-chem-hazard__body' }, [
          signal ? h('p', { class: 'k-chem-hazard__signal' + (signal === 'Danger' ? ' is-danger' : '') }, signal) : null,
          s.hazards.length ? lines(s.hazards, 'H', i) : h('p', { lang: 'en' }, 'Not classified as hazardous.'), s.precautions && s.precautions.length ? lines(s.precautions, 'P', i) : null
        ])
      ]);
    }));
    f.stage.append(stack);
    var pick = list.length > 1 ? h('div', { class: 'k-chem-hazard__pick' }, f.choice({ label: 'Substance', options: list.map(function (s, i) { return [i, s.short || s.name]; }), value: 0, onChange: function (i) {
      cur = i; on = null; Array.prototype.forEach.call(stack.children, function (n, k) { n.classList.toggle('is-on', k === cur); }); paint();
    } })) : null;
    V.ui(f.fig, { ui: [pick, marks.some(function (m) { return !m.codes; }) ? info : null].filter(Boolean) });
  });
});
