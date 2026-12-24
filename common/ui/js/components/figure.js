/* components/figure.js — ảnh có số hình, chú thích, nguồn; bấm để phóng to trong popup (css/components/figure.css).
   Viết: <figure class="k-figure" id="fig-leaf"><img src alt width height><figcaption>Chú thích <small class="k-figure__src">Nguồn…</small></figcaption></figure>
   Bộ ảnh: figure.k-figure > div.k-figure__set > figure (img + figcaption) … rồi figcaption chung; các ảnh con tự mang a, b, c.
   Số hình đếm theo thứ tự trong trang (data-n="2.1": tự đặt; data-n="off": không số). Link rỗng <a href="#fig-leaf"></a> tự có chữ "Figure 1".
   data-zoom="off": không phóng to. Ảnh là img hoặc svg viết thẳng trong trang.
   Xuất: Kit.figure.open(figure). */
Kit.define('figure', function (Kit) {
  'use strict';
  var dlg, stage, cap, prev, next, count, big, set = [], at = 0;
  var MEDIA = ':scope > img, :scope > picture, :scope > svg, :scope > .k-figure__zoom';
  function scope(el) { return el.closest('.k-gallery__view') || document; }
  function kids(f) { return Kit.$$(':scope > .k-figure__set > figure', f); }

  function number(root) {
    var n = 0;
    Kit.$$('.k-figure', root).forEach(function (f) {
      if (root === document && f.closest('.k-gallery__view')) return;
      var own = f.getAttribute('data-n'), c = Kit.$(':scope > figcaption', f);
      if (own === 'off' || (!own && !c && !(f.id && Kit.$('a[href="#' + f.id + '"]', root)))) return;   // không chú thích, không ai nhắc: không chiếm số
      f._kName = Kit.t('Figure {n}', { n: own || ++n });
      if (!c) return;
      var b = Kit.$(':scope > .k-figure__n', c);
      if (!b) c.insertBefore(b = Kit.h('b', { class: 'k-figure__n' }), c.firstChild);
      b.textContent = f._kName;
    });
    Kit.$$('a[href^="#"]', root).forEach(function (a) {
      if (a.childNodes.length && !a._kFig) return;
      var t = document.getElementById(a.getAttribute('href').slice(1));
      if (t && t._kName) { a._kFig = true; a.textContent = t._kName; }
    });
  }
  function zoomable(f, all, i) {
    var m = Kit.$(MEDIA, f);
    if (!m || m.classList.contains('k-figure__zoom')) return;
    var name = m.getAttribute('alt') || m.getAttribute('aria-label') || (Kit.$('img', m) || m).getAttribute('alt') || '';
    var btn = Kit.h('button', { class: 'k-figure__zoom', type: 'button', 'aria-haspopup': 'dialog', 'aria-label': Kit.t('Enlarge') + (name ? ': ' + name : '') });
    f.insertBefore(btn, m);
    btn.appendChild(m);
    btn.appendChild(Kit.h('span', { class: 'k-figure__glass', 'aria-hidden': 'true', html: Kit.icon('zoom') }));
    btn.addEventListener('click', function () { show(all, i); });
  }
  function setup(f) {
    if (f._kDone) return;
    f._kDone = true;
    var sub = kids(f), off = f.getAttribute('data-zoom') === 'off';
    sub.forEach(function (s, i) {
      var c = Kit.$(':scope > figcaption', s);
      if (!c) s.appendChild(c = Kit.h('figcaption'));
      s._kKey = String.fromCharCode(97 + i);
      c.insertBefore(Kit.h('b', { class: 'k-num k-num--sm k-figure__key' }, s._kKey), c.firstChild);
      if (!off) zoomable(s, sub, i);
    });
    if (!sub.length && !off) zoomable(f, [f], 0);
  }

  function build() {
    if (dlg) return;
    prev = Kit.h('button', { class: 'k-btn k-btn--ghost', type: 'button', 'aria-label': Kit.t('Previous image') }, '←');
    next = Kit.h('button', { class: 'k-btn k-btn--ghost', type: 'button', 'aria-label': Kit.t('Next image') }, '→');
    count = Kit.h('span', { class: 'k-zoom__count', 'aria-live': 'polite' });
    big = Kit.h('button', { class: 'k-btn k-zoom__big', type: 'button', 'aria-pressed': 'false' }, Kit.t('Zoom 2×'));
    prev.addEventListener('click', function () { turn(-1); });
    next.addEventListener('click', function () { turn(1); });
    big.addEventListener('click', function () { scale(big.getAttribute('aria-pressed') !== 'true'); });
    stage = Kit.h('div', { class: 'k-zoom__stage', tabindex: '0', role: 'group', 'aria-label': Kit.t('Image') });
    cap = Kit.h('div', { class: 'k-zoom__cap' });
    dlg = Kit.modal.create({ title: ' ', wide: true, sheet: true, fixed: true, foot: [big, Kit.h('span', { class: 'k-zoom__gap' }), prev, count, next] });
    dlg.classList.add('k-zoom');
    var body = Kit.$('.k-modal__body', dlg);
    body.appendChild(stage); body.appendChild(cap);
    stage.addEventListener('click', function (e) { if (!moved) scale(big.getAttribute('aria-pressed') !== 'true', e); moved = false; });
    dlg.addEventListener('keydown', function (e) {
      if (big.getAttribute('aria-pressed') === 'true' || !/^Arrow(Left|Right)$/.test(e.key) || set.length < 2) return;
      e.preventDefault(); turn(e.key === 'ArrowLeft' ? -1 : 1);
    });
    /* Chuột kéo ảnh đang phóng; ngón tay thì cuộn như thường. */
    var from = null, moved = false;
    stage.addEventListener('pointerdown', function (e) { moved = false; if (e.pointerType === 'mouse' && !e.button && big.getAttribute('aria-pressed') === 'true') { from = [e.clientX, e.clientY, stage.scrollLeft, stage.scrollTop]; stage.setPointerCapture(e.pointerId); e.preventDefault(); } });
    stage.addEventListener('pointermove', function (e) {
      if (!from) return;
      if (Math.abs(e.clientX - from[0]) + Math.abs(e.clientY - from[1]) > 4) moved = true;
      stage.scrollLeft = from[2] - e.clientX + from[0]; stage.scrollTop = from[3] - e.clientY + from[1];
    });
    stage.addEventListener('lostpointercapture', function () { from = null; });
  }
  function scale(on, e) {
    var r = stage.getBoundingClientRect(), x = e ? (e.clientX - r.left) / r.width : .5, y = e ? (e.clientY - r.top) / r.height : .5;
    stage.classList.toggle('is-big', on);
    big.setAttribute('aria-pressed', String(on));
    if (on) { stage.scrollLeft = (stage.scrollWidth - r.width) * x; stage.scrollTop = (stage.scrollHeight - r.height) * y; }
  }
  function turn(d) { at = (at + d + set.length) % set.length; paint(); }
  function paint() {
    var f = set[at], m = Kit.$('.k-figure__zoom', f).firstElementChild, own = Kit.$(':scope > figcaption', f), par = f.parentNode.closest('.k-figure') || f;
    var pc = Kit.$(':scope > figcaption', par);
    scale(false);
    stage.textContent = '';
    m = m.cloneNode(true); m.removeAttribute('loading'); stage.appendChild(m);
    Kit.$('.k-modal__title', dlg).textContent = (par._kName || Kit.t('Image')) + (f._kKey ? f._kKey : '');
    cap.textContent = '';
    [own, pc !== own ? pc : null].forEach(function (c) {
      if (!c) return;
      c = c.cloneNode(true);
      Kit.$$(':scope > .k-figure__n, :scope > .k-figure__key', c).forEach(function (x) { x.remove(); });
      Kit.$$('[id]', c).forEach(function (x) { x.removeAttribute('id'); });
      var p = Kit.h('p'); while (c.firstChild) p.appendChild(c.firstChild);
      if (p.textContent.trim()) cap.appendChild(p);
    });
    count.textContent = set.length > 1 ? (at + 1) + ' / ' + set.length : '';
    prev.hidden = next.hidden = set.length < 2;
  }
  function show(all, i) { build(); set = all; at = i; paint(); Kit.modal.open(dlg); }

  function mount(root) {
    Kit.$$('.k-figure', root).forEach(setup);
    number(root && root !== document ? scope(root.querySelector('.k-figure') || root) : document);
  }
  return {
    init: function () { mount(document); Kit.$$('.k-gallery__view').forEach(number); }, mount: mount,
    open: function (f) { var k = kids(f); show(k.length ? k : [f], 0); }
  };
});
