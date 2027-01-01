/* core/loader.js — bản đồ "markup → module", nạp đúng thứ trang cần, gọi init theo thứ tự, rồi chạy hàng đợi KIT_READY.
   Xuất: Kit.define(name, factory), Kit.use(name) → Promise, Kit.ready(fn), Kit.rerun(pause) → Promise, Kit.modules (đã nạp).
   Thêm module: viết js/components/<tên>.js gọi Kit.define('<tên>', …), rồi thêm một dòng vào MANIFEST dưới đây.
   Bộ theo ngành (common/ui/fields/<ngành>/kit.js) tự khai module bằng window.KIT_FIELDS, không sửa MANIFEST; xem Kit.field bên dưới.
   Trang tự viết JS dùng kit: (window.KIT_READY = window.KIT_READY || []).push(function (Kit) { … });
   — chạy sau khi mọi module của trang đã init, đặt trước hay sau kit.js đều được.
   Trang có [data-k-content]: module content tải JSON và dựng nội dung TRƯỚC khi quét, nên KIT_READY luôn thấy nội dung đã dựng. */
(function (Kit) {
  'use strict';
  var VIZ = ['theme-colors', 'svg', 'paint', 'scale', 'scale-log', 'axis', 'format', 'plot-line', 'bar', 'grouped-bars', 'heatmap', 'arcs', 'matrix',
    'slider-bind', 'animate', 'numeric', 'marker', 'clip', 'resize', 'hold', 'mobile', 'ui',
    'label', 'legend', 'region', 'field', 'tangent', 'cursor', 'graph', 'scatter', 'window-grid', 'stride', 'log-bars', 'map-axis', 'arch', 'rank', 'token-steps']
    .map(function (f) { return 'js/viz/' + f + '.js'; });
  /* name: tên module; files: file tính từ common/ui/; sel: selector CSS hoặc hàm(document) → bool; always: luôn nạp;
     deps: module phải nạp trước. Thứ tự dòng = thứ tự init. */
  var MANIFEST = [
    { name: 'content', files: ['js/components/content.js'], sel: '[data-k-content]' },   // chạy trước, riêng (xem boot)
    { name: 'specimen', files: ['js/components/code-block.js', 'js/components/specimen.js'], sel: '.k-specimen' },   // trước mọi component khác: chép HTML khi chưa ai dựng gì
    { name: 'preview', files: ['js/components/preview.js'], sel: '[data-k-preview]', deps: ['specimen', 'modal'] },
    { name: 'markdown', files: ['js/components/markdown.js'], sel: '[data-k-markdown]' },
    { name: 'code-block', files: ['js/components/code-block.js'], sel: '.k-codeblock' },
    { name: 'ui-thumbs', files: ['js/components/gallery-thumbs.js', 'js/components/ui-thumbs.js'], sel: '[data-k-gallery], [data-k-index=tiles]' },
    { name: 'section-index', files: ['js/components/section-index.js'], sel: '[data-k-index]' },
    { name: 'field-switch', files: ['js/components/field-switch.js'], sel: '[data-k-fields]' },
    { name: 'lang-switch', files: ['js/components/lang-switch.js'], sel: '[data-k-lang]' },
    { name: 'theme', files: ['js/components/theme.js'], always: true },
    { name: 'glossary', files: ['glossary/core.js', 'glossary/common-terms.js'], sel: '.term, [data-term], [data-k-glossary-list]' },
    { name: 'math', files: ['js/components/math.js'], sel: hasMath },
    { name: 'modal', files: ['js/components/modal.js'], sel: 'dialog.k-modal, [data-k-open], [data-k-toc]' },
    { name: 'nav', files: ['js/components/nav.js'], sel: '.k-nav' },
    { name: 'scroll-progress', files: ['js/components/scroll-progress.js'], sel: '.k-progress, .k-fab, [data-k-toc]' },
    { name: 'toc', files: ['js/components/toc.js'], sel: '[data-k-toc]', deps: ['modal'] },
    { name: 'sidebar', files: ['js/components/sidebar.js'], sel: '.k-sidebar, .k-sidenav', deps: ['modal'] },   // trước tree: nút trong đầu cột có sẵn khi cây chạy
    { name: 'tree', files: ['js/components/tree.js'], sel: '.k-tree' },
    { name: 'read-mark', files: ['js/components/read-mark.js'], sel: '[data-k-read-mark]', deps: ['toc', 'section-index'] },
    { name: 'tooltip', files: ['js/components/tooltip.js'], sel: '.term, [data-term], [data-tip]', deps: ['glossary'] },
    { name: 'footnotes', files: ['js/components/footnotes.js'], sel: '.k-cite', deps: ['tooltip'] },
    { name: 'figure', files: ['js/components/figure.js'], sel: '.k-figure', deps: ['modal'] },
    { name: 'before-after', files: ['js/components/before-after.js'], sel: '.k-ba' },
    { name: 'media', files: ['js/components/media.js'], sel: '.k-media' },
    { name: 'expand', files: ['js/components/expand.js'], sel: 'details.k-details, details.k-reveal, [data-k-expand-all]' },
    { name: 'dropdown', files: ['js/components/dropdown.js'], sel: 'select, [data-k-menu], .k-viz, [data-k-viz]' },   // .k-viz: hình hay tự dựng <select> trong KIT_READY
    { name: 'range', files: ['js/components/range.js'], sel: 'input.k-range' },
    { name: 'tabs', files: ['js/components/tabs.js'], sel: '.k-tabs' },
    { name: 'toggle', files: ['js/components/toggle.js'], sel: '[data-k-toggle]' },
    { name: 'token-sheet', files: ['js/components/token-sheet.js'], sel: '[data-k-tokens]' },
    { name: 'table-sheet', files: ['js/components/table-sheet.js'], sel: 'table.k-table, table[data-k-sort], table[data-k-filter], [data-k-glossary-list]' },
    { name: 'gallery', files: ['js/components/gallery-thumbs.js', 'js/components/gallery.js'], sel: '[data-k-gallery]', deps: ['modal'] },
    { name: 'search', files: ['js/components/search.js'], sel: '.k-search' },
    { name: 'gallery-find', files: ['js/components/gallery-find.js'], sel: '[data-k-gallery-find]', deps: ['gallery', 'search'] },
    { name: 'scroll-hint', files: ['js/components/scroll-hint.js'], sel: function (d) { return !!d.querySelector('.k-table, .k-formula, .k-viz, .k-article pre, .k-tabs__list, [data-k-scroll-x]') || hasMath(d); } },
    { name: 'glossary-list', files: ['js/components/glossary-list.js'], sel: '[data-k-glossary-list]', deps: ['glossary', 'table-sheet', 'tooltip'] },
    { name: 'stepper', files: ['js/components/stepper.js'], sel: '.k-stepper' },
    { name: 'quiz', files: ['js/components/quiz.js'], sel: '.k-quiz' },
    { name: 'exercise', files: ['js/components/exercise.js'], sel: '.k-exercise' },
    { name: 'multi', files: ['js/components/multi.js'], sel: '.k-multi', deps: ['exercise'] },
    { name: 'numeric', files: ['js/components/numeric.js'], sel: '.k-numeric', deps: ['exercise'] },
    { name: 'match', files: ['js/components/match.js'], sel: '.k-match', deps: ['exercise'] },
    { name: 'order', files: ['js/viz/theme-colors.js', 'js/viz/svg.js', 'js/viz/rank.js', 'js/components/order.js'], sel: '.k-order', deps: ['exercise'] },
    { name: 'cloze', files: ['js/components/cloze.js'], sel: '.k-cloze', deps: ['exercise'] },
    { name: 'flashcards', files: ['js/components/flashcards.js'], sel: '.k-flash', deps: ['exercise'] },
    { name: 'badge', files: ['js/components/badge.js'], sel: '.k-stars, [data-k-readtime]' },
    { name: 'card-grid', files: ['js/components/gallery-thumbs.js', 'js/components/card-grid.js'], sel: '[data-k-roadmap], [data-k-collection]', deps: ['badge'] },
    { name: 'cover', files: ['js/components/cover.js'], sel: '[data-k-cover]' },
    { name: 'hub', files: ['js/components/hub.js'], sel: '[data-k-hub]', deps: ['modal', 'cover'] },
    { name: 'pager', files: ['js/components/pager.js'], sel: '[data-k-pager]' },
    { name: 'viz', files: VIZ, sel: '.k-viz, [data-k-viz]' },
    { name: 'chart', files: ['js/components/chart.js'], sel: '[data-k-chart]', deps: ['viz'] },
    { name: 'data-figure', files: ['js/components/data-figure.js'], sel: 'figure.k-viz > script[type="application/json"]', deps: ['viz'] },   // hình dựng từ dữ liệu: mọi component ngành và labelled
    { name: 'labelled', files: ['js/components/labelled.js'], sel: '.k-labelled', deps: ['data-figure'] },
    { name: 'data-check', files: ['js/components/data-check.js'], sel: '.k-data-check', deps: ['data-figure'] },
    { name: 'contract', files: ['js/components/contract.js'], sel: '.k-contract, [data-k-as-of]', deps: ['data-figure'] },   // uml-map có "contract" thì tự gọi Kit.use
    { name: 'uml-devices', files: ['js/components/uml-devices.js'], sel: '[class*=k-uml-]', deps: ['viz'] },
    { name: 'uml-base', files: ['js/components/uml-base.js'], sel: '[class*=k-uml-]', deps: ['viz', 'uml-devices'] },   // phần chung của bộ sơ đồ uml-*
    { name: 'uml-map', files: ['js/components/uml-map.js'], sel: '.k-uml-map', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-usecase', files: ['js/components/uml-usecase.js'], sel: '.k-uml-usecase', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-activity', files: ['js/components/uml-activity.js'], sel: '.k-uml-activity', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-decision', files: ['js/components/uml-decision.js'], sel: '.k-uml-decision', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-state', files: ['js/components/uml-state.js'], sel: '.k-uml-state', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-class', files: ['js/components/uml-class.js'], sel: '.k-uml-class', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-layers', files: ['js/components/uml-layers.js'], sel: '.k-uml-layers', deps: ['data-figure', 'uml-base'] },
    { name: 'uml-sequence', files: ['js/components/uml-sequence.js'], sel: '.k-uml-sequence', deps: ['data-figure', 'uml-base', 'stepper'] }
  ];
  var byName = {};
  MANIFEST.forEach(function (m) { byName[m.name] = m; });

  /** Bộ theo ngành tự khai: (window.KIT_FIELDS = window.KIT_FIELDS || []).push({ field: 'biology', prefix: 'bio', src: document.currentScript.src,
      modules: ['punnett', …], thumbs: true }) — đặt trước hay sau kit.js đều được.
      Mỗi tên → js/<tên>.js cạnh file kit.js của ngành, module 'bio-punnett', nạp khi trang có .k-bio-punnett, sau module viz và data-figure.
      Phần tử của modules cũng nhận object {name, files, sel, deps}. thumbs: js/thumbs.js, chỉ nạp khi trang có lưới gallery hoặc thẻ chương. */
  Kit.fields = {};
  Kit.field = function (f) {
    if (Kit.fields[f.field]) return;
    Kit.fields[f.field] = f;
    function at(rel) { return new URL(rel, f.src).href; }
    (f.modules || []).forEach(function (m) {
      if (typeof m === 'string') m = { name: m };
      var name = f.prefix + '-' + m.name;
      byName[name] = { name: name, files: (m.files || ['js/' + m.name + '.js']).map(at), sel: m.sel || '.k-' + name, deps: ['data-figure'].concat(m.deps || []) };
      MANIFEST.push(byName[name]);
      if (booted && document.querySelector(byName[name].sel)) Kit.use(name);
    });
    if (f.thumbs) ['ui-thumbs', 'gallery', 'card-grid'].forEach(function (n) { byName[n].files.push(at('js/thumbs.js')); });
  };

  function hasMath(doc) {
    if (doc.querySelector('.k-formula, .k-math, [data-k-math]')) return true;
    var main = doc.querySelector('main') || doc.body || doc;
    var t = Kit.tex.scan(main);   // luật $…$ ở core/tex.js; chỉ có \$ thì cũng cần module math (không tải KaTeX)
    return t.math || t.esc;
  }

  var defined = {};       // name → object trả về từ factory
  var started = {};       // name → Promise (đã nạp + init)
  var booted = false;
  Kit.modules = defined;
  (window.KIT_FIELDS || []).forEach(Kit.field);
  window.KIT_FIELDS = { push: Kit.field };

  /** Module gọi khi file của nó chạy: Kit.define('tabs', function (Kit) { return { init: fn, …api } }). */
  Kit.define = function (name, factory) {
    var api = factory(Kit) || {};
    defined[name] = api;
    if (name && !Kit[camel(name)]) Kit[camel(name)] = api;   // Kit.tabs, Kit.tableSheet, …
  };
  function camel(s) { return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); }); }

  /** Nạp (một lần) một module cùng deps, rồi init nó. */
  Kit.use = function (name) {
    if (started[name]) return started[name];
    var m = byName[name];
    if (!m) return Promise.reject(new Error('Kit: unknown module ' + name));
    started[name] = Promise.all((m.deps || []).map(Kit.use))
      .then(function () { return Promise.all(m.files.map(function (f) { return Kit.loadScript(Kit.url(f)); })); })
      .then(function () {
        var api = defined[name];
        return api && typeof api.init === 'function' ? api.init(document) : null;
      })
      .catch(function (e) { console.error(e); });
    return started[name];
  };

  /** Khối HTML vừa chèn sau khi trang tải (popup, <template>): nạp module còn thiếu, dựng component bên trong, rồi phát k:mount {root}.
      Trả về Promise. root phải đang nằm trong trang và đang hiện (hình đo bề rộng thật). Module đã chạy thì gọi api.mount(root). */
  Kit.mount = function (root) {
    var box = root.querySelector('[data-k-content]'), pre = Promise.resolve();   // khối dựng từ JSON: dựng trước, như lúc tải trang
    if (box) pre = started.content ? started.content.then(function () { return defined.content.init(root); }) : Kit.use('content');
    return pre.then(function () { return needs(root); }).then(function (list) { return list.reduce(function (p, m) {
      return p.then(function () {
        if (!started[m.name]) return Kit.use(m.name);
        return started[m.name].then(function () { var api = defined[m.name]; return api && api.mount ? api.mount(root) : null; });
      });
    }, Promise.resolve()); }).then(function () { Kit.emit('mount', { root: root }); });
  };

  function needs(root) {
    return MANIFEST.filter(function (m) { return m.name !== 'content' && !m.always && (typeof m.sel === 'function' ? m.sel(root) : root.querySelector(m.sel)); });
  }
  /** Nạp sẵn module mà một khối chưa chèn (nội dung <template>) sẽ cần, để lúc Kit.mount không phải đợi mạng. */
  Kit.prepare = function (root) { needs(root).reduce(function (p, m) { return p.then(function () { return Kit.use(m.name); }); }, Promise.resolve()); };

  /** Chạy lại các hàm KIT_READY của trang: lang-switch.js vừa dựng nội dung bằng ngôn ngữ khác, hình của trang phải dựng theo. pause() → Promise: nghỉ giữa hai hàm. */
  var pageFns = [];
  Kit.rerun = function (pause) { return pageFns.reduce(function (p, fn) { return p.then(function () { safe(fn); return pause && pause(); }); }, Promise.resolve()); };

  var queue = [];
  Kit.ready = function (fn) { if (booted) safe(fn); else queue.push(fn); };
  function safe(fn) { try { fn(Kit); } catch (e) { console.error(e); } }

  function boot() {
    if (document.querySelector('body > .k-sidebar[data-k-page]')) Kit.use('sidebar');   // cột trái của trang: nút phải bấm được ngay, không đợi nội dung
    if (Kit.langs) Kit.use('lang-switch');                                              // trang nhiều ngôn ngữ: tiêu đề, nút, chỗ đang đọc phải sẵn trước nội dung
    if (document.querySelector('[data-k-fields]')) Kit.use('field-switch');             // nút chuyển ngành nằm đầu trang: dựng ngay
    // Trang có nội dung ở file JSON (data-k-content): tải và dựng nó trước, rồi mới quét markup → module.
    var pre = document.querySelector('[data-k-content]') ? Kit.use('content') : Promise.resolve();
    pre.then(scan);
  }
  function scan() {
    var early = Object.keys(started);                      // module đã chạy trước khi có nội dung: dựng thêm phần vừa có
    var extra = (window.KIT_NEEDS || []);                  // trang ép nạp thêm: window.KIT_NEEDS = ['viz']
    var need = MANIFEST.filter(function (m) {
      if (m.name === 'content') return false;
      if (m.always || extra.indexOf(m.name) >= 0) return true;
      return typeof m.sel === 'function' ? m.sel(document) : !!document.querySelector(m.sel);
    });
    // Nạp tuần tự theo thứ tự MANIFEST để init đúng thứ tự (theme trước, viz sau cùng).
    need.reduce(function (p, m) { return p.then(function () {
      return Kit.use(m.name).then(function () { var api = defined[m.name]; if (early.indexOf(m.name) >= 0 && api && api.mount) api.mount(document); });
    }); }, Promise.resolve())
      .then(function () {
        booted = true;
        var q = window.KIT_READY || [];
        pageFns = q.slice();
        queue.concat(q).forEach(safe);
        queue = [];
        window.KIT_READY = { push: function (fn) { pageFns.push(fn); safe(fn); } };
        document.documentElement.classList.add('k-ready');
        Kit.emit('ready', { modules: Object.keys(defined) });
      });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window.Kit);
