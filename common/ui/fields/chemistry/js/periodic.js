/* fields/chemistry/js/periodic.js — Periodic table: 118 nguyên tố, tô theo họ hoặc theo một đại lượng, bấm xem chi tiết. figure.k-viz.k-chem-periodic.
   JSON (mọi trường đều tuỳ chọn): { "colorBy": "family" | "en" | "ie" | "radius", "select": "Fe", "highlight": ["C", "H", "O"],
     "groups": [1, 2, 13, 14, 15, 16, 17, 18], "periods": [1, 2, 3, 4], "notes": { "Fe": "một câu cho nguyên tố này" } }
   Có groups hoặc periods: bản rút gọn; tới 9 nhóm thì ô to hơn, có tên. Dữ liệu nguyên tố: js/elements.js. */
Kit.define('chem-periodic', function (Kit) {
  'use strict';
  var V = Kit.viz, E = Kit.chemElements, C = Kit.chemCore;
  /* Họ → [màu, độ đậm %]. Họ gần nhau cùng sắc, khác độ đậm. */
  var TINT = { alkali: ['c2', 30], alkaline: ['c4', 26], transition: ['c1', 13], metal: ['viz-axis', 22], metalloid: ['viz-axis', 50], nonmetal: ['c1', 40], halogen: ['c3', 28], noble: ['c6', 20], lanthanoid: ['c5', 16], actinoid: ['c5', 36] };
  var MODES = {
    family: { label: 'Element families' },
    en: { label: 'Electronegativity', key: 'en', unit: 'Pauling', d: 2 },
    ie: { label: 'First ionization energy', key: 'ie', unit: 'kJ/mol', d: 0 },
    radius: { label: 'Covalent radius', key: 'r', unit: 'pm', d: 0 }
  };
  Object.keys(MODES).forEach(function (k) {
    var m = MODES[k];
    if (!m.key) return;
    var v = E.list.map(function (e) { return e[m.key]; }).filter(function (x) { return x != null; });
    m.lo = Math.min.apply(null, v); m.hi = Math.max.apply(null, v);
  });
  function seq(m, v) { return Math.round(4 + 44 * (v - m.lo) / (m.hi - m.lo)); }
  function say(m, v) { return v == null ? '—' : V.fmt(v, m.d); }

  return Kit.dataFigure.module('k-chem-periodic', function (f) {
    var d = f.data, part = !!(d.groups || d.periods), groups = d.groups || V.range(18).map(function (i) { return i + 1; }), periods = d.periods || [1, 2, 3, 4, 5, 6, 7], mini = part && groups.length <= 9;
    var known = function (s) { f.need(E.by[s], 'Không có nguyên tố "' + s + '".'); return s; };
    var hi = (d.highlight || []).map(known), mode = d.colorBy || 'family', family = null, cells = {}, tight = false;
    f.need(MODES[mode], '"colorBy" là một trong: ' + Object.keys(MODES).join(', ') + '.');
    f.need(groups.every(function (g) { return g >= 1 && g <= 18; }) && periods.every(function (p) { return p >= 1 && p <= 7; }), '"groups" từ 1 tới 18, "periods" từ 1 tới 7.');
    var fb = !part, list = E.list.filter(function (e) { return periods.indexOf(e.period) >= 0 && (e.group ? groups.indexOf(e.group) >= 0 : fb); });
    f.need(list.length, 'Không có nguyên tố nào ở "groups", "periods" này.');
    [].concat(d.select || [], Object.keys(d.notes || {})).forEach(function (s) { f.need(list.indexOf(E.by[known(s)]) >= 0, s + ' không nằm trong "groups", "periods" đã chọn.'); });
    var on = E.by[d.select] || list.filter(function (e) { return e.sym === hi[0]; })[0] || (part ? list[0] : E.by.Fe);

    /* Lưới: hàng 1 = số nhóm, cột 1 = số chu kì; hai hàng f cách ra bằng một khe. */
    var grid = Kit.h('div', { class: 'k-chem-periodic__grid' + (mini ? ' k-chem-periodic__grid--mini' : part ? ' k-chem-periodic__grid--part' : ''), role: 'group', 'aria-label': 'Periodic table of the elements', style: '--n: ' + groups.length });
    groups.forEach(function (g, i) { grid.appendChild(Kit.h('span', { class: 'k-chem-periodic__no', style: 'grid-area: 1 / ' + (i + 2) }, String(g))); });
    periods.forEach(function (p, i) { grid.appendChild(Kit.h('span', { class: 'k-chem-periodic__no', style: 'grid-area: ' + (i + 2) + ' / 1' }, String(p))); });
    function place(e) {
      if (e.group) return [periods.indexOf(e.period) + 2, groups.indexOf(e.group) + 2];
      return [e.period + 4, e.z - (e.period === 6 ? 57 : 89) + 4];
    }
    list.forEach(function (e) {
      var at = place(e), b = Kit.h('button', { type: 'button', class: 'k-chem-periodic__el', tabindex: '-1', style: 'grid-area: ' + at.join(' / '), 'aria-label': e.name + ', ' + e.sym + ', ' + e.z },
        [Kit.h('small', null, String(e.z)), Kit.h('b', null, e.sym), mini ? Kit.h('span', null, e.name) : null]);
      b.__at = at; b.__e = e; cells[e.z] = b;
      b.addEventListener('click', function () { pick(e); });
      b.addEventListener('pointerenter', function (ev) { if (ev.pointerType === 'mouse' && Kit.follow(ev)) show(e); });
      b.addEventListener('pointerleave', function (ev) { if (ev.pointerType === 'mouse') show(on); });
      grid.appendChild(b);
    });
    if (fb) [[7, 'La–Lu', 'lanthanoid'], [8, 'Ac–Lr', 'actinoid']].forEach(function (x) { var t = TINT[x[2]]; grid.appendChild(Kit.h('span', { class: 'k-chem-periodic__f', style: 'grid-area: ' + x[0] + ' / 4; --c: ' + V.css(t[0]) + '; --p: ' + t[1] + '%', 'aria-hidden': 'true' }, x[1])); });
    grid.addEventListener('keydown', function (ev) {
      var mv = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [-1, 0], ArrowDown: [1, 0] }[ev.key], b = ev.target.closest('button');
      if (!mv || !b) return;
      ev.preventDefault();
      var best = null, dist = 1e9;       // ô gần nhất theo hướng mũi tên, bỏ qua chỗ trống của bảng
      list.forEach(function (e) {
        var a = cells[e.z].__at, r = a[0] - b.__at[0], c = a[1] - b.__at[1], fw = r * mv[0] + c * mv[1], side = Math.abs(r * mv[1]) + Math.abs(c * mv[0]);
        if (fw > 0 && side === 0 && fw < dist) { dist = fw; best = cells[e.z]; }
      });
      if (best) { pick(best.__e); best.focus(); }
    });

    var card = Kit.h('div', { class: 'k-chem-periodic__card' });
    function fact(k, v) { return Kit.h('div', null, [Kit.h('dt', null, k), Kit.h('dd', null, v)]); }
    function show(e) {
      var t = TINT[e.cat];
      card.replaceChildren(
        Kit.h('div', { class: 'k-chem-periodic__tile', style: '--c: ' + V.css(t[0]) + '; --p: ' + t[1] + '%' }, [Kit.h('small', null, String(e.z)), Kit.h('b', null, e.sym), Kit.h('span', null, e.mass)]),
        Kit.h('div', { class: 'k-chem-periodic__facts' }, [
          Kit.h('p', null, [Kit.h('b', null, e.name), Kit.h('span', null, E.cats[e.cat])]),
          Kit.h('dl', null, [
            fact('Group · period', (e.group || e.block + '-block') + ' · ' + e.period), fact(e.z > 103 ? 'Configuration (predicted)' : 'Configuration', C.conf(e.conf)),
            fact('Electronegativity', say(MODES.en, e.en)), fact('1st ionization', e.ie == null ? '—' : V.fmt(e.ie, 0) + ' kJ/mol'),
            fact('Covalent radius', e.r == null ? '—' : e.r + ' pm'), fact('State at 25 °C', e.state || '—')])]));
    }
    var notes = Object.keys(d.notes || {}).map(known), info = notes.length ? f.info(notes.map(function (s) { return { title: E.by[s].name, tag: s, text: d.notes[s] }; }), d.hint || 'Bấm một nguyên tố có viền đậm để xem ghi chú.') : null;
    notes.forEach(function (s) { if (cells[E.by[s].z]) cells[E.by[s].z].classList.add('has-note'); });
    function pick(e) {
      on = e;
      list.forEach(function (x) { cells[x.z].setAttribute('aria-pressed', String(x === e)); cells[x.z].tabIndex = x === e ? 0 : -1; });
      if (!cells[e.z]) cells[list[0].z].tabIndex = 0;
      show(e);
      if (info) { var i = notes.indexOf(e.sym); info.show(i < 0 ? null : i); }
    }

    /* Chú giải: họ nguyên tố (bấm để chỉ xem họ ấy), hoặc thang số. Hai bản xếp chồng một ô lưới nên cao như nhau. */
    var cats = Object.keys(E.cats).filter(function (k) { return list.some(function (e) { return e.cat === k; }); });
    var fams = Kit.h('div', { class: 'k-chem-periodic__fams', 'data-k-scroll-x': '' }, cats.map(function (k) {
      return Kit.h('button', { type: 'button', 'aria-pressed': 'false', style: '--c: ' + V.css(TINT[k][0]) + '; --p: ' + TINT[k][1] + '%', onclick: function () { family = family === k ? null : k; paint(); } }, [Kit.h('i'), E.cats[k]]);
    }));
    var lo = Kit.h('span'), hiN = Kit.h('span'), unit = Kit.h('span'), scale = Kit.h('div', { class: 'k-chem-periodic__scale' }, [lo, Kit.h('i'), hiN, unit]);
    var legend = Kit.h('div', { class: 'k-chem-periodic__legend' }, [fams, scale]);
    function paint() {
      var m = MODES[mode];
      list.forEach(function (e) {
        var b = cells[e.z], v = m.key ? e[m.key] : null;
        b.style.setProperty('--c', V.css(m.key ? 'c1' : TINT[e.cat][0]));
        b.style.setProperty('--p', (m.key ? (v == null ? 0 : seq(m, v)) : TINT[e.cat][1]) + '%');
        b.classList.toggle('is-none', !!m.key && v == null);
        b.classList.toggle('is-dim', (hi.length > 0 && hi.indexOf(e.sym) < 0) || (!m.key && family != null && e.cat !== family));
        b.firstChild.textContent = m.key ? (tight ? say(m, v).replace(',', '') : say(m, v)) : e.z;
      });
      fams.classList.toggle('is-off', !!m.key); scale.classList.toggle('is-off', !m.key);
      Kit.$$('button', fams).forEach(function (b, i) { b.setAttribute('aria-pressed', String(cats[i] === family)); });
      if (m.key) { lo.textContent = say(m, m.lo); hiN.textContent = say(m, m.hi); unit.textContent = m.unit; }
    }
    var sel = Kit.h('select', { class: 'k-select', 'data-k-size': 'sm', onchange: function (e) { mode = Object.keys(MODES)[e.target.selectedIndex]; family = null; paint(); } },
      Object.keys(MODES).map(function (k) { return Kit.h('option', { selected: k === mode }, MODES[k].label); }));

    paint(); pick(on);
    var scroll = Kit.h('div', { class: 'k-chem-periodic__scroll', 'data-k-scroll-x': '' }, grid), wide = null;
    f.stage.appendChild(scroll);
    f.stage.classList.add('k-chem-periodic__stage');
    f.draw(function (w) {                  // rộng: thẻ chi tiết nằm trong chỗ trống giữa nhóm 2 và 13; hẹp, hoặc bản rút gọn: nằm dưới bảng
      var now = !part && w >= 620;
      if (now !== wide) { (now ? grid : f.stage).appendChild(card); card.classList.toggle('is-in', now); wide = now; }
      var b = cells[on.z], thin = mini && !!b && b.offsetWidth < 34;      // ô quá hẹp cho "1,681": bỏ dấu phẩy
      if (thin !== tight) { tight = thin; paint(); }
      if (b) scroll.scrollLeft = b.offsetLeft - (scroll.clientWidth - b.offsetWidth) / 2;
    });
    V.ui(f.fig, { ui: [Kit.h('div', { class: 'k-chem-periodic__bar' }, [Kit.h('label', { class: 'k-control' }, [Kit.h('span', { class: 'k-control__label' }, 'Colour by'), sel]), legend]), info].filter(Boolean) });
  });
});
