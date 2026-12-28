/* fields/history/js/source.js — đọc tư liệu gốc: văn bản hoặc hình có chú giải từng chỗ, lai lịch, bối cảnh, câu hỏi đọc. figure.k-viz.k-hist-source.
   JSON: { "facts": [["Author", "…"], …], "context"?,
           "text": ["đoạn văn", ["chữ thường ", { "mark": "chỗ có chú giải", "title"?, "note" }, " chữ thường"]],  "translation"?: như text,  "labels"?: ["Original", "Translation"], "lang"?, "translationLang"?
           hoặc "image": đường dẫn, "alt", "marks": [{ "x", "y", "w", "h" (phần trăm của ảnh), "title", "note" }],
           "questions"?: [{ "type"?: "Origin", "q", "hint" }] }
   Hai bản chữ dùng chung số thứ tự chú giải: chỗ thứ n của bản này ứng với chỗ thứ n của bản kia. */
Kit.define('hist-source', function (Kit) {
  'use strict';
  var V = Kit.viz;
  return Kit.dataFigure.module('k-hist-source', function (f) {
    var d = f.data, notes = [], cur = null, spots = [];
    f.need(Array.isArray(d.text) || d.image, 'Cần "text" (danh sách đoạn) hoặc "image" kèm "marks".');
    f.need(!d.image || d.alt, 'Ảnh tư liệu cần "alt": mô tả bằng lời.');

    /* Chỗ có chú giải là nút thật; số nhỏ bên cạnh nối nó với lời giải. */
    function mark(i, kids, cls, style) {
      var go = function () { show(cur === i ? null : i); }, spot = !!style;
      var b = Kit.h(spot ? 'button' : 'span', { type: spot ? 'button' : null, role: spot ? null : 'button', tabindex: spot ? null : 0, class: cls, style: style, 'aria-pressed': 'false', onclick: go }, kids);
      if (!spot) b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });      // span: chữ dài xuống dòng được, button thì không
      (spots[i] = spots[i] || []).push(b);
      return b;
    }
    function num(i) { return Kit.h('sup', { 'aria-hidden': 'true' }, String(i + 1)); }
    function sheet(paras, lang, first) {
      var n = 0;
      var box = Kit.h('div', { class: 'k-hist-source__sheet', lang: lang || null }, paras.map(function (p) {
        return Kit.h('p', null, [].concat(p).map(function (s) {
          if (typeof s === 'string') return s;
          f.need(s && s.mark, 'Mỗi chỗ có chú giải trong "text" cần "mark": chữ được đánh dấu.');
          var i = n++;
          if (first) notes[i] = { title: s.title || s.mark, text: s.note };
          else if (notes[i]) { if (s.note) notes[i].text = notes[i].text || s.note; } else notes[i] = { title: s.title || s.mark, text: s.note };
          return mark(i, [s.mark + '\u2060', num(i)], 'k-hist-source__mark');
        }));
      }));
      return box;
    }
    var paper, sheets = [], head = null;
    if (d.image) {
      paper = Kit.h('div', { class: 'k-hist-source__pic' }, [Kit.h('img', { src: d.image, alt: d.alt, loading: 'lazy', width: d.width, height: d.height })].concat((d.marks || []).map(function (m, i) {
        f.need(m.title && [m.x, m.y, m.w, m.h].every(function (v) { return typeof v === 'number'; }), 'Mỗi mục của "marks" cần "title" và "x", "y", "w", "h" (phần trăm của ảnh).');
        notes[i] = { title: m.title, text: m.note };
        var b = mark(i, [Kit.h('span', null, String(i + 1))], 'k-hist-source__spot', '--x: ' + m.x + '%; --y: ' + m.y + '%; --w: ' + m.w + '%; --h: ' + m.h + '%');
        if (m.h < 8) b.classList.add('is-small');
        b.setAttribute('aria-label', (i + 1) + '. ' + m.title);
        return b;
      })));
    } else {
      sheets.push(sheet(d.text, d.lang, true));
      if (d.translation) sheets.push(sheet(d.translation, d.translationLang, false));
      paper = Kit.h('div', { class: 'k-hist-source__stack' }, sheets);
      if (sheets[1]) head = f.choice({ label: 'Version', options: (d.labels || ['Original', 'Translation']).map(function (l, i) { return [i, l]; }), value: d.open === 'original' ? 0 : 1, onChange: turn });
    }
    function turn(i) { sheets.forEach(function (s, k) { s.classList.toggle('is-off', k !== i); s.inert = k !== i; }); }
    if (sheets.length) turn(sheets[1] && d.open !== 'original' ? 1 : 0);

    var info = f.info(notes, d.hint || Kit.t('Choose a numbered spot to read its note.'));
    info.classList.add('k-hist-source__note');
    function show(i) {
      cur = i;
      spots.forEach(function (list, k) { list.forEach(function (b) { b.setAttribute('aria-pressed', String(k === i)); }); });
      info.show(i);
    }
    var side = Kit.h('div', { class: 'k-hist-source__side' }, [
      d.facts ? Kit.h('dl', null, d.facts.map(function (r) { return Kit.h('div', null, [Kit.h('dt', null, r[0]), Kit.h('dd', null, r[1])]); })) : null,
      d.context ? Kit.h('div', null, [Kit.h('p', { class: 'k-label' }, 'Context'), Kit.h('p', null, d.context)]) : null]);
    var tall = d.image && d.height > d.width;       // ảnh đứng: thu hẹp cột ảnh, chú giải sang phải
    f.stage.appendChild(Kit.h('div', { class: 'k-hist-source__in' + (tall ? ' is-tall' : '') }, tall ? [paper, Kit.h('div', null, [side, info])] : [Kit.h('div', null, [paper, info]), side]));

    /* Câu hỏi đọc tư liệu: mọi câu xếp chồng một chỗ, đổi câu hay mở gợi ý không đổi chiều cao. */
    var qs = d.questions || [], ui = [];
    if (qs.length) {
      var hint = f.toggle({ label: 'Show a hint', on: false, onChange: function (on) { box.classList.toggle('is-open', on); hint.textContent = on ? 'Hide the hint' : 'Show a hint'; } });
      var list = qs.map(function (q) { return Kit.h('div', { class: 'k-hist-source__q' }, [Kit.h('p', { class: 'k-hist-source__ask' }, q.q), Kit.h('p', { class: 'k-hist-source__hint' }, q.hint)]); });
      var ask = function (i) { hint.style.visibility = qs[i].hint ? '' : 'hidden'; list.forEach(function (n, k) { n.classList.toggle('is-on', k === i); }); if (hint.getAttribute('aria-pressed') === 'true') { hint.set(false); box.classList.remove('is-open'); hint.textContent = 'Show a hint'; } };
      var pick = f.choice({ label: 'Reading questions', options: qs.map(function (q, i) { return [i, q.type || 'Question ' + (i + 1)]; }), value: 0, onChange: ask });
      var box = Kit.h('div', { class: 'k-hist-source__ask-box' }, [Kit.h('div', { class: 'k-hist-source__bar' }, [Kit.h('p', { class: 'k-label' }, 'Read like a historian'), pick]), Kit.h('div', { class: 'k-hist-source__qs', role: 'status' }, list), qs.some(function (q) { return q.hint; }) ? hint : null]);
      ui.push(box); ask(0);
    }
    V.ui(f.fig, { head: head, ui: ui });
  });
});
