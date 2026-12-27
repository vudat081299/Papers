/* Thư viện mô hình: ô tìm và nút lọc nhóm trên các thẻ details#m-* đã có trong trang. */
(window.KIT_READY = window.KIT_READY || []).push(function (Kit) {
  'use strict';
  var box = document.getElementById('lib-tools');
  if (!box) return;
  Kit.use('search').then(function () { build(Kit, box); });
  function build(Kit, box) {
    var groups = Array.from(document.querySelectorAll('[id^=lib-h-]')).map(function (h) {
      var el = h.parentElement;
      return { el: el, name: h.textContent.replace(/\s*\(\d+\)$/, ''), cards: Array.from(el.querySelectorAll('details[id^=m-]')).map(function (d) { return { el: d, text: Kit.search.fold(d.textContent) }; }) };
    });
    var all = groups.reduce(function (n, g) { return n + g.cards.length; }, 0), pick = -1, q = '';
    var input = Kit.h('input', { class: 'k-input', type: 'search', placeholder: 'Search models…', 'aria-label': 'Search models' });
    var btns = Kit.viz.ui.btns([{ label: 'All', pressed: true }].concat(groups.map(function (g) { return { label: g.name, pressed: false }; })));
    var count = Kit.h('p', { class: 'k-small', 'aria-live': 'polite' });
    box.append(Kit.h('div', { class: 'k-search' }, input), btns, count);
    btns.style.margin = 'var(--s3) 0';
    function run() {
      var words = Kit.search.fold(q).split(/\s+/).filter(Boolean), n = 0;
      groups.forEach(function (g, i) {
        var k = 0;
        g.cards.forEach(function (c) { var ok = (pick < 0 || pick === i) && words.every(function (w) { return c.text.indexOf(w) >= 0; }); c.el.hidden = !ok; if (ok) k++; });
        g.el.hidden = !k; n += k;
      });
      count.textContent = n + ' of ' + all + ' models';
    }
    function reset() { q = input.value = ''; choose(-1); }
    function choose(i) { pick = i; Array.from(btns.children).forEach(function (b, j) { b.setAttribute('aria-pressed', String(j === i + 1)); }); run(); }
    btns.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) choose(Array.from(btns.children).indexOf(b) - 1); });
    input.addEventListener('input', function () { q = input.value; run(); });
    /* Link #m-… tới thẻ đang bị lọc ẩn: bỏ lọc trước khi kit mở và cuộn tới. */
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#m-"]'), t = a && document.getElementById(a.getAttribute('href').slice(1));
      if (t && (t.hidden || t.parentElement.hidden)) reset();
    }, true);
    run();
    Kit.search.init();
  }
});
