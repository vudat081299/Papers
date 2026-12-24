/* components/tree.js — cây folder / file (css/components/tree.css).
   <div class="k-tree" aria-label="Project files"><ul><li data-open>pages<ul><li data-on><a href="#a">index.html</a></li><li>notes.md</li></ul></li></ul></div>
   li có <ul> là folder. Nhãn của li: chữ, <a href>, hoặc <button>; <small> sau nhãn là ghi chú mờ.
   li: data-open (mở sẵn), data-on (đang chọn / đã đánh dấu), data-badge="3", data-tone="on|point|warn|danger", data-icon="folder|file|text|code|data|image",
       data-value (giá trị riêng), data-k-panel="id" (chọn mục thì hiện phần tử ấy, ẩn panel của các mục khác).
   .k-tree: data-k-filter="Filter files…" (ô lọc), data-k-multi (ô đánh dấu), data-k-store="khoá" (nhớ folder đã mở / gập).
   button[data-k-tree-all="id cây"]: mở hết / gập hết; để trống id thì lấy cây trong cùng .k-sidebar.
   Phím: ↑ ↓ ← → Home End, gõ chữ để tới tên, * mở mọi folder cùng cấp, Enter / Space; trong ô lọc: ↓ hoặc Enter vào kết quả đầu, Esc xoá.
   Đường dẫn của mục: tên nối bằng "/" ("pages/index.html"). Mọi hàm nhận cây (phần tử hoặc id) và mục (đường dẫn, data-value, hoặc li).
   Xuất: Kit.tree.create(items, {label, filter, multi, store, class, onSelect, onCheck}) → phần tử, set(cây, items), fromPaths([đường dẫn]) → items,
   open(cây, mục), close, expandAll(cây), collapseAll(cây), select(cây, mục, {focus, silent}), selected(cây), check(cây, mục, bool), checked(cây), filter(cây, chữ).
   Phát k:tree {type: 'select' | 'toggle' | 'check', el, item, path, value, open, checked}. */
Kit.define('tree', function (Kit) {
  'use strict';
  var S = 'viewBox="0 0 18 18" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
  var PAGE = '<path class="f" d="M4.8 1.8h5.4l4 4v8.9a1.5 1.5 0 0 1-1.5 1.5H4.8a1.5 1.5 0 0 1-1.5-1.5V3.3a1.5 1.5 0 0 1 1.5-1.5Z"/><path class="f" d="M10.2 1.8v2.8a1.2 1.2 0 0 0 1.2 1.2h2.8"/>';
  var ICON = {
    folder: '<path class="a" d="M1.8 5A1.6 1.6 0 0 1 3.4 3.4h3a1.4 1.4 0 0 1 1.1.5l1 1.2h6.1A1.6 1.6 0 0 1 16.2 6.7v6.3a1.6 1.6 0 0 1-1.6 1.6H3.4A1.6 1.6 0 0 1 1.8 13Z"/>',
    open: '<path class="back" d="M1.8 13V5A1.6 1.6 0 0 1 3.4 3.4h3a1.4 1.4 0 0 1 1.1.5l1 1.2h5.1a1.6 1.6 0 0 1 1.6 1.6v1.1"/><path class="b" d="M4.5 7.8h11.7a.9.9 0 0 1 .86 1.16l-1.35 4.5a1.6 1.6 0 0 1-1.53 1.14H3.2a1.3 1.3 0 0 1-1.25-1.66l1.25-4.1A1.45 1.45 0 0 1 4.5 7.8Z"/>',
    file: PAGE,
    text: PAGE + '<path class="g" d="M6 9h5.5M6 11.3h5.5M6 13.6h3"/>',
    code: PAGE + '<path class="g" d="m7.3 9-1.9 2.2 1.9 2.2M10.2 9l1.9 2.2-1.9 2.2"/>',
    data: PAGE + '<path class="d" d="M5.8 8.7h2.5v2.1H5.8zM9.2 8.7h2.5v2.1H9.2zM5.8 11.7h2.5v2.1H5.8zM9.2 11.7h2.5v2.1H9.2z"/>',
    image: PAGE + '<circle class="d" cx="6.7" cy="8.9" r="1.05"/><path class="g" d="m5.3 13.8 2.3-2.3 1.3 1.2 1.7-2 1.7 1.9"/>'
  };
  var EXT = {
    text: 'md txt rst tex pdf doc docx log', code: 'js cjs mjs ts tsx jsx py css scss html htm sh rb go rs c h cpp java kt swift ipynb vue sql r jl',
    data: 'json csv tsv xml yml yaml toml parquet npy npz xlsx db lock ini env', image: 'png jpg jpeg svg gif webp avif ico bmp'
  }, KIND = {}, TONE = { on: 'accent', point: 'point', warn: 'warn', danger: 'danger' };   // TONE: data-tone → biến thể .k-chip
  Object.keys(EXT).forEach(function (k) { EXT[k].split(' ').forEach(function (x) { KIND[x] = k; }); });
  var bound = false;

  function get(x) { x = typeof x === 'string' ? document.getElementById(x) : x; return x && x._kTree; }
  function fold(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); }
  function each(nodes, fn) { nodes.forEach(function (n) { fn(n); each(n.kids, fn); }); }
  function isOpen(t, n) { return t.q ? n.fopen : n.open; }
  function find(t, x) {
    if (x == null) return null;
    if (x.nodeType) return t.all.filter(function (n) { return n.li === x || n.row === x; })[0] || null;
    var p = String(x).replace(/^\/|\/$/g, '');
    return t.all.filter(function (n) { return n.path === p; })[0] || t.all.filter(function (n) { return n.li.dataset.value === String(x); })[0] || null;
  }
  function emit(t, type, n) {
    var d = { type: type, el: t.el, item: n && n.li, path: n && n.path, value: n && (n.li.dataset.value || n.path), open: n && n.group ? isOpen(t, n) : undefined };
    if (t.multi) d.checked = checked(t);
    if (type === 'select' && t.opt.onSelect) t.opt.onSelect(d);
    if (type === 'check' && t.opt.onCheck) t.opt.onCheck(d);
    Kit.emit('tree', d);
  }

  /* ---------- dựng hàng từ li ---------- */
  function icon(kind) { return '<svg ' + S + '>' + (ICON[kind] || ICON.file) + '</svg>'; }
  function span(cls, html) { return Kit.h('span', { class: cls, 'aria-hidden': 'true', html: html || '' }); }
  function node(t, li, parent, depth) {
    var group = Kit.$(':scope > ul', li), label = [], note = null;
    Array.prototype.slice.call(li.childNodes).forEach(function (c) {
      if (c === group) return;
      if (c.nodeName === 'SMALL') { note = c; return; }
      if (c.nodeType === 1 || c.nodeType === 3 && c.textContent.trim()) label.push(c); else li.removeChild(c);
    });
    var own = label.length === 1 && /^(A|BUTTON)$/.test(label[0].nodeName) ? label[0] : null;
    var row = own || Kit.h('div'), name = Kit.h('span', { class: 'k-tree__name' });
    (own ? Array.prototype.slice.call(own.childNodes) : label).forEach(function (c) {
      if (c.nodeName === 'SMALL') { note = c; return; }
      if (c.nodeType === 3) c.textContent = c.textContent.replace(/\s+/g, ' ');
      name.appendChild(c);
    });
    if (name.firstChild && name.firstChild.nodeType === 3) name.firstChild.textContent = name.firstChild.textContent.replace(/^ /, '');
    if (name.lastChild && name.lastChild.nodeType === 3) name.lastChild.textContent = name.lastChild.textContent.replace(/ $/, '');
    var n = { li: li, row: row, group: group, nameEl: name, name: name.textContent, parent: parent, depth: depth, kids: [], open: li.hasAttribute('data-open'), fopen: false, check: false };
    n.path = (parent ? parent.path + '/' : '') + n.name.replace(/\/$/, '');
    n.key = fold(n.name);
    row.classList.add('k-tree__row');
    if (row.nodeName === 'BUTTON') row.type = 'button';
    if (row.nodeName === 'A') row.draggable = false;
    row.setAttribute('role', 'treeitem');
    row.setAttribute('aria-level', depth + 1);
    row.tabIndex = -1;
    li.setAttribute('role', 'none');
    var kind = li.dataset.icon || (group ? 'folder' : KIND[(/\.([a-z0-9]+)$/i.exec(n.name) || ['', ''])[1].toLowerCase()] || 'file');
    n.kind = kind;
    if (group) row.appendChild(span('k-tree__chev', Kit.icon('chev')));
    if (t.multi) row.appendChild(span('k-tree__box', '<i class="k-check k-check--sm" aria-hidden="true"></i>'));
    n.ic = row.appendChild(span('k-tree__ic', icon(kind)));
    row.appendChild(name);
    if (note) row.appendChild(Kit.h('span', { class: 'k-tree__note' }, Array.prototype.slice.call(note.childNodes)));
    if (note && note.parentNode) note.parentNode.removeChild(note);
    if (li.dataset.badge) row.appendChild(Kit.h('span', { class: 'k-tree__end' }, Kit.h('span', { class: 'k-chip k-chip--sm k-tree__badge' + (TONE[li.dataset.tone] ? ' k-chip--' + TONE[li.dataset.tone] : ''), 'data-tone': li.dataset.tone }, li.dataset.badge)));
    li.insertBefore(row, group);
    row._kNode = n;
    if (li.dataset.kPanel) row.setAttribute('aria-controls', li.dataset.kPanel);
    if (group) {
      li.classList.add('is-folder');
      group.id = group.id || Kit.uid('k-tree');
      group.setAttribute('role', 'group');
      row.setAttribute('aria-owns', group.id);
      n.kids = read(t, group, n, depth + 1);
      li.classList.toggle('is-empty', !n.kids.length);
    }
    return n;
  }
  function read(t, ul, parent, depth) { return Array.prototype.filter.call(ul.children, function (li) { return li.nodeName === 'LI'; }).map(function (li) { return node(t, li, parent, depth); }); }

  function build(el, opt) {
    if (el._kTree) return el._kTree;
    var ul = Kit.$(':scope > ul', el);
    if (!ul) { ul = Kit.h('ul'); el.appendChild(ul); }
    var t = el._kTree = { el: el, opt: opt || {}, multi: el.hasAttribute('data-k-multi'), store: el.getAttribute('data-k-store'), q: '', cur: null, on: null, typed: '' };
    t.body = Kit.h('div', { class: 'k-tree__body' });
    el.insertBefore(t.body, ul);
    t.body.appendChild(ul);
    if (el.hasAttribute('data-k-filter')) findBox(t);
    adopt(t, ul);
    t.body.addEventListener('click', function (e) { click(t, e); });
    t.body.addEventListener('keydown', function (e) { key(t, e); });
    t.body.addEventListener('focusin', function (e) { var r = e.target.closest('.k-tree__row'); if (r) focusable(t, r._kNode); });
    /* Tên bị cắt: chữ đầy đủ ở title, chỉ khi thật sự bị cắt. */
    t.body.addEventListener('pointerover', function (e) {
      var r = e.target.closest('.k-tree__row');
      if (!r) return;
      var cut = Kit.$$('.k-tree__name, .k-tree__note', r).filter(function (s) { return s.scrollWidth > s.clientWidth; }).length;
      if (cut) r.title = r._kNode.name + (Kit.$('.k-tree__note', r) ? ' — ' + Kit.$('.k-tree__note', r).textContent : ''); else r.removeAttribute('title');
    });
    return t;
  }
  /* Nhận một ul mới (lúc dựng, và khi Kit.tree.set thay dữ liệu). */
  function adopt(t, ul) {
    t.ul = ul;
    ul.setAttribute('role', 'tree');
    ul.setAttribute('aria-label', t.el.getAttribute('aria-label') || 'Files');
    if (t.multi) ul.setAttribute('aria-multiselectable', 'true');
    t.roots = read(t, ul, null, 0);
    t.all = [];
    each(t.roots, function (n) { t.all.push(n); });
    t.leaves = t.all.filter(function (n) { return !n.group; });
    t.el.classList.toggle('is-flat', !t.all.some(function (n) { return n.group; }));
    var saved = {};
    if (t.store) try { saved = JSON.parse(Kit.store.get(t.store)) || {}; } catch (e) { /* dữ liệu cũ hỏng: bỏ qua */ }
    t.saved = saved;
    t.all.forEach(function (n) { if (n.group && typeof saved[n.path] === 'boolean') n.open = saved[n.path]; });
    if (t.multi) {
      t.all.forEach(function (n) { if (n.li.hasAttribute('data-on')) mark(n, true); });
      sums(t);
    } else {
      t.on = t.all.filter(function (n) { return n.li.hasAttribute('data-on') || n.row.getAttribute('aria-current') === 'page'; })[0] ||
        t.all.filter(function (n) { var h = n.row.getAttribute('href'); return h && h.indexOf('#') < 0 && Kit.isCurrent(h); })[0] || null;
      if (t.on) for (var p = t.on.parent; p; p = p.parent) if (!(p.path in saved)) p.open = true;
    }
    focusable(t, t.on || t.roots[0] || null);
    sync(t);
    if (t.on) { panel(t, t.on); reveal(t, t.on); }
    t.el.classList.add('is-ready');
  }

  /* ---------- vẽ trạng thái ---------- */
  function sync(t) {
    var depth = 0;
    (function walk(nodes, vis) {
      nodes.forEach(function (n) {
        var hide = !!t.q && !n.show;
        n.li.hidden = hide;
        n.vis = vis && !hide;
        if (n.vis) depth = Math.max(depth, n.depth);
        n.li.classList.toggle('is-cur', n === t.on);
        n.row.classList.toggle('is-on', t.multi ? n.check === true && !n.group : n === t.on);
        n.li.classList.toggle('is-path', false);
        if (t.multi) n.row.setAttribute('aria-checked', String(n.check));
        else {
          n.row.setAttribute('aria-selected', String(n === t.on));
          if (n.row.nodeName === 'A') { if (n === t.on) n.row.setAttribute('aria-current', 'page'); else n.row.removeAttribute('aria-current'); }
        }
        if (!n.group) return;
        var o = isOpen(t, n);
        if (n.row.getAttribute('aria-expanded') !== String(o)) {
          n.row.setAttribute('aria-expanded', String(o));
          if (n.kind === 'folder') n.ic.innerHTML = icon(o && n.kids.length ? 'open' : 'folder');
        }
        n.group.hidden = !o;
        walk(n.kids, n.vis && o);
      });
    })(t.roots, true);
    if (t.on) for (var p = t.on.parent; p; p = p.parent) p.li.classList.add('is-path');
    t.ul.style.setProperty('--depth', depth);
    if (t.cur && !t.cur.vis) {                 // mục giữ tabindex vừa bị gập / lọc mất: chuyển về tổ tiên còn thấy
      var c = t.cur;
      while (c && !c.vis) c = c.parent;
      focusable(t, c || t.all.filter(function (n) { return n.vis; })[0] || t.cur);
    }
    allButtons();
  }
  function focusable(t, n) {
    if (t.cur) t.cur.row.tabIndex = -1;
    t.cur = n;
    if (n) n.row.tabIndex = 0;
  }
  /* Cuộn trong thân cây, không kéo cả trang. */
  function reveal(t, n) {
    var box = t.body;
    while (box && box !== document.body && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    if (!box || box === document.body || box === document.documentElement || !box.clientHeight || !t.body.getClientRects().length) return;
    var r = n.row.getBoundingClientRect(), b = box.getBoundingClientRect(), pad = 8;
    if (r.top < b.top + pad) box.scrollTop += r.top - b.top - pad;
    else if (r.bottom > b.bottom - pad) box.scrollTop += r.bottom - b.bottom + pad;
  }
  function goto(t, n) {
    if (!n) return;
    focusable(t, n);
    n.row.focus({ preventScroll: true });
    n.row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function slide(n, open) {
    var g = n.group;
    if (!g.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (n.anim) { n.anim.onfinish = n.anim.oncancel = null; n.anim.cancel(); }
    g.hidden = false;
    var h = g.offsetHeight, a = { height: '0px', opacity: 0 }, b = { height: h + 'px', opacity: 1 };
    g.style.overflow = 'clip';
    n.anim = g.animate(open ? [a, b] : [b, a], { duration: Math.min(220, 110 + h / 4), easing: 'cubic-bezier(.2,.7,.2,1)' });
    n.anim.onfinish = n.anim.oncancel = function () { n.anim = null; g.style.overflow = ''; g.hidden = n.row.getAttribute('aria-expanded') !== 'true'; };
  }
  function set(t, n, open, quiet) {
    if (!n || !n.group || isOpen(t, n) === open) return;
    if (t.q) n.fopen = open;                   // đang lọc: chỉ đổi cho lần lọc này, xoá chữ lọc thì cây về như cũ
    else { n.open = open; if (t.store) { t.saved[n.path] = open; Kit.store.set(t.store, JSON.stringify(t.saved)); } }
    if (quiet) return;
    sync(t);
    slide(n, open);
    emit(t, 'toggle', n);
  }
  function setAll(t, open) {
    t.all.forEach(function (n) { set(t, n, open, true); });
    sync(t);
    if (open && t.on) reveal(t, t.on);
    emit(t, 'toggle', null);
  }

  /* ---------- chọn ---------- */
  function panel(t, n) {
    var id = n.li.dataset.kPanel;
    if (!id) return;
    t.all.forEach(function (o) { var p = o.li.dataset.kPanel && document.getElementById(o.li.dataset.kPanel); if (p) p.hidden = p.id !== id; });
  }
  function select(t, n, o) {
    o = o || {};
    if (n) for (var p = n.parent; p; p = p.parent) set(t, p, true, true);
    t.on = n;
    if (n) focusable(t, n);
    sync(t);
    if (!n) return;
    panel(t, n);
    reveal(t, n);
    if (o.focus) n.row.focus({ preventScroll: true });
    if (!o.silent) emit(t, 'select', n);
  }
  function mark(n, v) { n.check = v; n.kids.forEach(function (k) { mark(k, v); }); }
  function sums(t) {
    (function up(nodes) {
      nodes.forEach(function (n) {
        if (!n.kids.length) return;
        up(n.kids);
        n.check = n.kids.every(function (k) { return k.check === true; }) ? true : n.kids.some(function (k) { return k.check; }) ? 'mixed' : false;
      });
    })(t.roots);
  }
  function check(t, n, v, silent) {
    mark(n, v == null ? n.check !== true : !!v);
    sums(t); sync(t);
    if (!silent) emit(t, 'check', n);
  }
  function checked(t) { return t.leaves.filter(function (n) { return n.check === true; }).map(function (n) { return n.li.dataset.value || n.path; }); }

  function click(t, e) {
    var row = e.target.closest('.k-tree__row'), n = row && row._kNode;
    if (!n || e.button) return;
    focusable(t, n);
    var link = row.nodeName === 'A' && row.hasAttribute('href');
    if (n.group && e.target.closest('.k-tree__chev')) { e.preventDefault(); row.focus({ preventScroll: true }); set(t, n, !isOpen(t, n)); return; }
    if (link && (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return;      // mở tab mới: để trình duyệt làm
    if (!link) row.focus({ preventScroll: true });
    if (t.multi && (e.target.closest('.k-tree__box') || !n.group)) { if (!link || e.target.closest('.k-tree__box')) { e.preventDefault(); check(t, n); } return; }
    if (n.group && !link) set(t, n, !isOpen(t, n));
    else { if (n.group) set(t, n, true); if (!t.multi) select(t, n); }
  }
  function key(t, e) {
    var row = e.target.closest('.k-tree__row'), n = row && row._kNode;
    if (!n || e.altKey || e.ctrlKey || e.metaKey) return;
    var list = t.all.filter(function (x) { return x.vis; }), i = list.indexOf(n), k = e.key, to;
    if (k === 'ArrowDown') to = list[i + 1];
    else if (k === 'ArrowUp') to = list[i - 1];
    else if (k === 'Home') to = list[0];
    else if (k === 'End') to = list[list.length - 1];
    else if (k === 'ArrowRight') { if (n.kids.length && !isOpen(t, n)) set(t, n, true); else if (n.kids.length && n.kids.some(function (x) { return x.vis; })) to = list[i + 1]; }
    else if (k === 'ArrowLeft') { if (n.group && isOpen(t, n)) set(t, n, false); else to = n.parent; }
    else if (k === '*') { (n.parent ? n.parent.kids : t.roots).forEach(function (s) { set(t, s, true, true); }); sync(t); emit(t, 'toggle', null); }
    else if (k === ' ' && t.multi) check(t, n);
    else if (k === 'Enter' || k === ' ') row.click();
    else if (k.length === 1 && /\S/.test(k)) {
      clearTimeout(t.timer);
      t.timer = setTimeout(function () { t.typed = ''; }, 600);
      t.typed += fold(k);
      var same = t.typed.split('').every(function (c) { return c === t.typed[0]; }), s = same ? t.typed[0] : t.typed;   // gõ lặp một chữ: đi lần lượt các tên bắt đầu bằng chữ ấy
      for (var j = same ? 1 : 0; j <= list.length && !to; j++) { var x = list[(i + j) % list.length]; if (x.key.indexOf(s) === 0) to = x; }
      document.documentElement.classList.remove('k-pointer');
    } else return;
    e.preventDefault();
    e.stopPropagation();
    if (to) goto(t, to);
  }

  /* ---------- lọc ---------- */
  function findBox(t) {
    var hint = t.el.getAttribute('data-k-filter') || 'Filter files…';
    t.input = Kit.h('input', { class: 'k-input k-input--sm', type: 'search', placeholder: hint, 'aria-label': hint.replace(/…$/, ''), autocomplete: 'off', spellcheck: 'false', autocapitalize: 'off' });
    t.clear = Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost k-tree__clear', type: 'button', 'aria-label': 'Clear filter', hidden: true, html: Kit.icon('close') });
    t.count = Kit.h('p', { class: 'k-tree__count', role: 'status' });
    t.count.hidden = true;
    t.el.insertBefore(Kit.h('div', { class: 'k-tree__find' }, [Kit.h('span', { html: Kit.icon('search') }).firstChild, t.input, t.clear]), t.body);
    t.el.insertBefore(t.count, t.body);
    t.input.addEventListener('input', function () { filter(t, t.input.value); });
    t.clear.addEventListener('click', function () { filter(t, ''); t.input.focus(); });
    t.input.addEventListener('keydown', function (e) {
      if (e.isComposing || e.keyCode === 229) return;              // phím của bộ gõ tiếng Việt
      if (e.key === 'Escape' && t.input.value) filter(t, '');
      else if (e.key === 'ArrowDown' || e.key === 'Enter') { document.documentElement.classList.remove('k-pointer'); goto(t, (t.q && t.all.filter(function (n) { return n.vis && n.hit; })[0]) || t.all.filter(function (n) { return n.vis; })[0]); }
      else return;
      e.preventDefault(); e.stopPropagation();
    });
  }
  /* Vị trí của q trong s (không phân biệt hoa thường, dấu) → [đầu, cuối] trên chuỗi gốc. */
  function hit(s, q) {
    var f = '', at = [], i = 0;
    Array.from(s).forEach(function (c) { var x = fold(c); for (var j = 0; j < x.length; j++) at.push(i); f += x; i += c.length; });
    var p = f.indexOf(q);
    if (p < 0) return null;
    var end = p + q.length;
    return [at[p], end < at.length ? at[end] : s.length];
  }
  function paint(n, h) {
    if (!n.raw && !h) return;
    if (!n.raw) n.raw = Array.prototype.slice.call(n.nameEl.childNodes);
    n.nameEl.textContent = '';
    if (h) n.nameEl.append(n.name.slice(0, h[0]), Kit.h('mark', null, n.name.slice(h[0], h[1])), n.name.slice(h[1]));
    else { n.raw.forEach(function (c) { n.nameEl.appendChild(c); }); n.raw = null; }
  }
  function filter(t, text) {
    var was = t.q, q = t.q = fold(text).trim(), found = 0, byPath = q.indexOf('/') >= 0;
    if (t.input && t.input.value !== text) t.input.value = text;
    (function walk(nodes, inside) {
      return nodes.map(function (n) {
        var h = q && !byPath ? hit(n.name, q) : null;
        paint(n, h);
        n.hit = !!h || byPath && fold(n.path).indexOf(q) >= 0;     // có "/": khớp theo cả đường dẫn
        var below = walk(n.kids, inside || !!q && n.hit && !byPath && !!n.group);
        n.show = n.hit || inside || below;
        n.fopen = below;                                           // mở sẵn nhánh có mục khớp; folder khớp tên thì để gập
        if (n.show && !n.group) found++;
        return n.hit || below;
      }).some(Boolean);
    })(t.roots, false);
    if (t.count) {
      t.clear.hidden = !text;
      t.count.hidden = !q;
      t.count.textContent = !q ? '' : found || t.all.some(function (n) { return n.show; }) ? found + ' of ' + t.leaves.length + ' files' : 'No files match “' + text.trim() + '”';
    }
    sync(t);
    if (was && !q && t.on) reveal(t, t.on);
  }

  /* ---------- nút mở hết / gập hết ---------- */
  function treeOf(b) {
    var id = b.getAttribute('data-k-tree-all'), s = b.closest('.k-sidebar');
    return get(id || (s && Kit.$('.k-tree', s)));
  }
  function anyOpen(t) { return t.all.some(function (n) { return n.kids.length && isOpen(t, n); }); }
  function allButtons() {
    Kit.$$('[data-k-tree-all]').forEach(function (b) {
      var t = treeOf(b);
      if (!t || !t.all) return;
      var o = anyOpen(t), label = o ? 'Collapse all' : 'Expand all', text = b._kText = b._kText == null ? b.textContent.trim() : b._kText;
      if (b._kOpen === o) return;
      b._kOpen = o;
      if (text) b.textContent = label;
      else { b.innerHTML = Kit.icon(o ? 'fold' : 'unfold'); b.setAttribute('aria-label', label); b.title = label; }
    });
  }

  /* ---------- từ dữ liệu ---------- */
  function list(items) {
    return Kit.h('ul', null, (items || []).map(function (x) {
      if (typeof x === 'string') x = { name: x };
      return Kit.h('li', { 'data-open': !!x.open, 'data-on': !!x.on, 'data-badge': x.badge, 'data-tone': x.tone, 'data-icon': x.icon, 'data-value': x.value, 'data-k-panel': x.panel }, [
        x.href ? Kit.h('a', { href: x.href }, x.name) : x.name, x.note ? Kit.h('small', null, x.note) : null, x.children ? list(x.children) : null]);
    }));
  }
  /** ['a/b.md', 'c.md'] → items: folder đứng trước, xếp theo tên. Mục có thể là {path, badge, …}. */
  function fromPaths(paths) {
    var root = [];
    paths.forEach(function (p) {
      var o = typeof p === 'string' ? { path: p } : p, parts = o.path.split('/').filter(Boolean), at = root;
      parts.forEach(function (name, i) {
        var last = i === parts.length - 1 && !/\/$/.test(o.path), x = at.filter(function (y) { return y.name === name && !!y.children === !last; })[0];
        if (!x) { x = last ? Object.assign({}, o, { name: name }) : { name: name, children: [] }; at.push(x); }
        at = x.children;
      });
    });
    (function sort(a) {
      a.sort(function (x, y) { return !!y.children - !!x.children || x.name.localeCompare(y.name, 'en', { numeric: true }); });
      a.forEach(function (x) { if (x.children) sort(x.children); });
    })(root);
    return root;
  }
  function create(items, o) {
    o = o || {};
    var el = Kit.h('div', { class: 'k-tree' + (o.class ? ' ' + o.class : ''), 'aria-label': o.label || 'Files', 'data-k-filter': o.filter === true ? 'Filter files…' : o.filter || null, 'data-k-multi': !!o.multi, 'data-k-store': o.store }, list(items));
    build(el, o);
    return el;
  }
  /** Thay dữ liệu, giữ folder đang mở, mục đang chọn / đánh dấu, chữ lọc. */
  function replace(t, items) {
    var open = {}, on = t.on && t.on.path, marks = t.multi && checked(t), q = t.input ? t.input.value : '', ul = list(items);
    t.all.forEach(function (n) { if (n.group) open[n.path] = n.open; });
    t.body.replaceChild(ul, t.ul);
    t.on = null; t.cur = null; t.q = '';
    adopt(t, ul);
    t.all.forEach(function (n) { if (n.path in open) n.open = open[n.path]; });
    if (marks) { marks.forEach(function (p) { var n = find(t, p); if (n) mark(n, true); }); sums(t); }
    if (!t.on && on) t.on = find(t, on);
    if (t.on) focusable(t, t.on);
    if (q) filter(t, q); else sync(t);
  }

  function mount(root) { Kit.$$('.k-tree', root).forEach(function (el) { build(el); }); allButtons(); }
  function api(fn) { return function (x) { var t = get(x); if (!t) { console.warn('Kit.tree: not a tree', x); return undefined; } var a = Array.prototype.slice.call(arguments, 1); a.unshift(t); return fn.apply(null, a); }; }
  return {
    create: create, fromPaths: fromPaths, mount: mount,
    set: api(replace), filter: api(filter),
    open: api(function (t, x) { var n = find(t, x); if (n) { for (var p = n.parent; p; p = p.parent) set(t, p, true); set(t, n, true); } }),
    close: api(function (t, x) { set(t, find(t, x), false); }),
    expandAll: api(function (t) { setAll(t, true); }), collapseAll: api(function (t) { setAll(t, false); }),
    select: api(function (t, x, o) { var n = find(t, x); if (x != null && !n) console.warn('Kit.tree: no item', x); else select(t, n, o); }),
    selected: api(function (t) { return t.on ? t.on.li.dataset.value || t.on.path : null; }),
    check: api(function (t, x, v) { var n = find(t, x); if (n && t.multi) check(t, n, v); }), checked: api(checked),
    init: function () {
      mount(document);
      if (bound) return;
      bound = true;
      document.addEventListener('click', function (e) {
        var b = e.target.closest('[data-k-tree-all]'), t = b && treeOf(b);
        if (t) setAll(t, !anyOpen(t));
      });
    }
  };
});
