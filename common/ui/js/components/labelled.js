/* components/labelled.js — hình có nhãn: chấm đánh số trên ảnh / SVG, nối hai chiều với danh sách; chế độ tự kiểm giấu nhãn. figure.k-viz.k-labelled (CSS cùng tên).
   Ảnh: <img> hoặc <svg> viết sẵn trong .k-viz__stage, hoặc JSON "src" (.svg cùng site được chèn thẳng vào trang nên theo theme; ảnh khác thành <img>).
   JSON: { "points": [{ "x", "y" (% của ảnh, gốc trên trái), "label", "text"?, "to"?: [x, y] }], "src"?, "alt"?, "ratio"? (rộng / cao, giữ chỗ), "hint"? }
     to: đầu vạch dẫn khi chấm đứng ngoài chi tiết nó chỉ.
   Khung: js/components/data-figure.js. */
Kit.define('labelled', function (Kit) {
  'use strict';
  var V = Kit.viz;
  function shuffle(n) { var a = V.range(n), i, j, t; for (i = n - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function load(d, art) {
    var url = new URL(d.src, document.baseURI);
    if (!/\.svg$/i.test(url.pathname) || url.origin !== location.origin) { art.prepend(Kit.h('img', { src: url.href, alt: d.alt || '' })); return; }
    fetch(url.href).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); }).then(function (t) {
      var svg = new DOMParser().parseFromString(t, 'image/svg+xml').documentElement;
      if (svg.nodeName !== 'svg') throw new Error('not an SVG');
      Kit.$$('script, foreignObject', svg).forEach(function (n) { n.remove(); });
      if (d.alt) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', d.alt); } else svg.setAttribute('aria-hidden', 'true');
      art.prepend(document.importNode(svg, true));
    }).catch(function (e) { console.error('Kit labelled: ' + d.src + ': ' + e.message); art.prepend(Kit.h('p', { class: 'k-muted' }, Kit.t('Image not loaded.'))); });
  }

  return Kit.dataFigure.module('k-labelled', function (f) {
    var d = f.data, P = d.points || [], cur = null, test = null;    // test: {left: [chỉ số còn lại], miss}
    f.need(P.length, '"points" cần ít nhất một điểm: { "x": 50, "y": 40, "label": "Nucleus" }.');
    P.forEach(function (p) { f.need([p.x, p.y].every(function (v) { return typeof v === 'number' && v >= 0 && v <= 100; }) && p.label, 'Mỗi điểm cần "x", "y" là phần trăm của ảnh (0–100, không phải pixel) và "label".'); });

    var art = Kit.h('div', { class: 'k-labelled__art' });
    while (f.stage.firstChild) art.appendChild(f.stage.firstChild);
    if (d.ratio) art.style.aspectRatio = String(d.ratio);
    if (d.src) load(d, art);
    f.need(d.src || art.children.length, 'Thiếu ảnh: đặt <img> hoặc <svg> trong .k-viz__stage, hoặc "src" trong JSON.');
    if (P.some(function (p) { return p.to; })) {
      var over = V.el('svg', { class: 'k-labelled__lines', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, art);
      P.forEach(function (p) { if (p.to) V.el('line', { x1: p.x, y1: p.y, x2: p.to[0], y2: p.to[1] }, over); });
    }
    var dots = P.map(function (p, i) {
      return Kit.h('button', { class: 'k-num k-labelled__dot', type: 'button', style: '--x: ' + p.x + '; --y: ' + p.y, onclick: function () { pick(i); } }, [Kit.h('span', null, String(i + 1))]);
    });
    dots.forEach(function (b) { art.appendChild(b); });
    var rows = P.map(function (p, i) {
      return Kit.h('button', { type: 'button', onclick: function () { pick(i); } }, [Kit.h('span', { class: 'k-labelled__n' }, String(i + 1)), Kit.h('span', { class: 'k-labelled__t' }, p.label)]);
    });
    var list = Kit.h('ol', { class: 'k-labelled__list', lang: Kit.langs ? null : 'en' }, rows.map(function (r) { return Kit.h('li', null, r); }));
    f.stage.appendChild(Kit.h('div', { class: 'k-labelled__in' }, [art, list]));
    [dots, rows].forEach(function (set) {
      set.forEach(function (b, i) {
        b.addEventListener('pointerenter', function (e) { if (!test && Kit.follow(e)) hover(i, true); });
        b.addEventListener('pointerleave', function () { hover(i, false); });
      });
    });
    function hover(i, on) { dots[i].classList.toggle('is-near', on); rows[i].classList.toggle('is-near', on); }

    var info = f.info(P.map(function (p, i) { return { title: p.label, tag: String(i + 1), text: p.text }; }), d.hint || Kit.t('Choose a dot or a name.'));
    var ask = Kit.h('p', { class: 'k-labelled__ask', role: 'status' }), box = Kit.h('div', { class: 'k-labelled__foot' }, [info, ask]);
    var mode = f.choice({ label: Kit.t('Mode'), options: [['learn', Kit.t('Learn')], ['test', Kit.t('Test yourself')]], value: 'learn', onChange: function (v) {
      test = v === 'test' ? { left: shuffle(P.length), miss: 0 } : null;
      cur = null;
      paint();
    } });
    V.ui(f.fig, { head: mode, ui: box });

    function say(node) { ask.replaceChildren.apply(ask, [].concat(node)); }
    function next(lead) {
      if (!test.left.length) { say([lead, Kit.h('b', null, Kit.t('Done.') + ' '), !test.miss ? Kit.t('No misses.') : Kit.langs && Kit.lang === 'vi' ? Kit.t('{n} missed', { n: test.miss }) + '.' : test.miss + (test.miss > 1 ? ' misses.' : ' miss.')]); return; }
      say([lead, Kit.t('Find:') + ' ', Kit.h('b', null, P[test.left[0]].label), ' ', Kit.h('span', { class: 'k-labelled__count' }, (P.length - test.left.length + 1) + ' / ' + P.length)]);
    }
    function pick(i) {
      if (!test) { cur = cur === i ? null : i; paint(); return; }
      if (test.left.indexOf(i) < 0) return;
      if (test.left[0] === i) { test.left.shift(); cur = i; paint(Kit.t('Correct.') + ' '); }
      else {
        test.miss++;
        dots[i].classList.remove('is-wrong'); void dots[i].offsetWidth; dots[i].classList.add('is-wrong');
        next(Kit.t('Not that one.') + ' ');
      }
    }
    function paint(lead) {
      f.fig.classList.toggle('is-test', !!test);
      box.classList.toggle('is-asking', !!test);
      P.forEach(function (p, i) {
        var hidden = !!test && test.left.indexOf(i) >= 0;
        dots[i].classList.remove('is-wrong');
        [dots[i], rows[i]].forEach(function (b) { b.classList.toggle('is-found', !!test && !hidden); b.setAttribute('aria-pressed', String(cur === i)); });
        dots[i].setAttribute('aria-label', hidden ? Kit.t('Point {n}', { n: i + 1 }) : (i + 1) + '. ' + p.label);
        rows[i].disabled = !!test;
        rows[i].lastChild.classList.toggle('is-hidden', hidden);
        rows[i].setAttribute('aria-label', hidden ? Kit.t('{n}, hidden', { n: i + 1 }) : (i + 1) + '. ' + p.label);
      });
      Kit.$$('.k-labelled__lines line', art).forEach(function (l, k) { l.classList.toggle('is-on', P.filter(function (p) { return p.to; })[k] === P[cur]); });
      info.show(test ? null : cur);
      if (test) next(lead || '');
    }
    paint();
  });
});
