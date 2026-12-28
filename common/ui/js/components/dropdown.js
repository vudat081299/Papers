/* dropdown.js — ô chọn tự dựng và menu hành động. CSS: css/components/dropdown.css. Tài liệu: common/ui/README.md, mục Dropdown.
   1. Ô chọn (mẫu WAI-ARIA select-only combobox): MỌI <select> của trang → nút role=combobox + danh sách nổi role=listbox.
      Bỏ qua: data-k-dropdown="off" (trên select hoặc phần tử bọc), multiple, size > 1. Select chèn sau khi tải: tự bắt (MutationObserver).
      <select> vẫn là nguồn giá trị: form vẫn gửi; JS gán .value / .selectedIndex / option.selected, thay <option>, đổi disabled
      thì nút tự cập nhật; chọn một mục thì đặt option.selected và phát input + change trên <select>.
      <optgroup> → nhóm có tiêu đề; option disabled → không chọn được.
      data-k-dropdown="search" (hoặc thuộc tính data-k-search): thêm ô lọc ở đầu danh sách. data-hint trên option: dòng phụ.
      data-k-size="sm": nút cao 32px (màn cảm ứng vẫn 44px).
   2. Menu (mẫu WAI-ARIA menu button): .k-menu > button[data-k-menu] + .k-menu__list > .k-menu__item (button | a).
      Chọn một mục: phát CustomEvent "k-menu" (bubbles) trên .k-menu, detail {value, item}, và Kit.emit('menu', {value, item, menu}).
   Phím — ô chọn: ↓ ↑ Home End hoặc gõ chữ mở; khi mở: ↓ ↑ Home End PageUp PageDown, gõ chữ nhảy tới mục, Enter / Space chọn, Esc đóng, Tab chọn rồi đi tiếp.
   Menu: ↓ / Enter / Space mở ở mục đầu, ↑ mở ở mục cuối; khi mở: ↓ ↑ (vòng), Home End, gõ chữ, Enter / Space chạy, Esc / Tab đóng.
   Bấm ra ngoài: đóng. Cuộn: danh sách đi theo nút, nút khuất thì đóng. Đổi bề ngang cửa sổ: đóng; đổi chiều cao (bàn phím ảo): đặt lại chỗ.
   Trong <dialog> đang mở: danh sách gắn vào dialog (ngoài dialog là inert).
   API: Kit.dropdown.init(root), enhance(select), sync(select), menu(trigger), close(). */
Kit.define('dropdown', function (Kit) {
  'use strict';
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var hasPopover = typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function';
  var cur = null;            // danh sách đang mở: {kind, pop, anchor, …}
  var typed = '', typedAt = 0;
  var bound = false;
  /* Bấm (hoặc Space) lên nút đang mở chỉ để đóng: nuốt đúng cú click đi kèm. until = Infinity khi còn giữ, = thả + 400ms sau khi thả. */
  var swallow = null;        // {el, until}

  function fold(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim(); }
  function typeahead(ch) {
    var now = Date.now();
    typed = (now - typedAt < 600 ? typed : '') + fold(ch);
    typedAt = now;
    return typed;
  }

  /* ---------- vị trí: dưới nút, thiếu chỗ thì lật lên; bề ngang nằm trong khung nhìn ---------- */
  function place() {
    if (!cur) return;
    var pop = cur.pop, r = cur.anchor.getBoundingClientRect(), gap = 4, edge = 8;
    var vv = window.visualViewport, vh = vv ? Math.min(innerHeight, vv.height + vv.offsetTop) : innerHeight;   // trừ bàn phím ảo
    var maxX = innerWidth - edge, minX = edge;
    pop.style.minWidth = Math.round(Math.min(Math.max(r.width, cur.kind === 'menu' ? 180 : 0), maxX - minX)) + 'px';
    pop.style.maxWidth = Math.floor(maxX - minX) + 'px';
    pop.style.maxHeight = '';
    var ph = pop.offsetHeight, pw = pop.offsetWidth;
    var ctl = cur.anchor.closest('.k-control'), lab = ctl && ctl.querySelector('.k-control__label');
    var top = lab ? Math.min(r.top, lab.getBoundingClientRect().top) : r.top;   // lật lên thì chừa nhãn của ô chọn
    var below = vh - r.bottom - gap - edge, above = top - gap - edge;
    var up = ph > below && above > below;
    var room = Math.max(Math.min(up ? above : below, 420), 140);
    pop.style.maxHeight = Math.floor(room) + 'px';
    var ht = Math.min(ph, room);
    pop.style.top = Math.round(up ? top - gap - ht : r.bottom + gap) + 'px';
    var left = r.left + pw <= maxX ? r.left : (r.right - pw >= minX ? r.right - pw : minX);
    pop.style.left = Math.round(Math.max(minX, left)) + 'px';
    pop.setAttribute('data-side', up ? 'up' : 'down');
  }
  function anchorShown(a) {
    var r = a.getBoundingClientRect();
    if (!a.isConnected || !r.width || r.bottom <= 0 || r.top >= innerHeight) return false;
    for (var p = a.parentElement; p && p !== document.body; p = p.parentElement) {
      var cs = getComputedStyle(p);
      if (!/auto|scroll|hidden|clip/.test(cs.overflowX + cs.overflowY)) continue;
      var q = p.getBoundingClientRect();
      if (r.right <= q.left || r.left >= q.right || r.bottom <= q.top || r.top >= q.bottom) return false;
    }
    return true;
  }
  function showPop(pop) {
    if (!hasPopover) return;
    if (!pop.hasAttribute('popover')) pop.setAttribute('popover', 'manual');
    try { pop.showPopover(); } catch (e) { /* đã mở */ }
  }
  function hidePop(pop) {
    if (!hasPopover) return;
    try { if (pop.matches(':popover-open')) pop.hidePopover(); } catch (e) { /* không mở */ }
  }

  function close(refocus) {
    if (!cur) return;
    var c = cur;
    cur = null;
    if (refocus) c.anchor.focus({ preventScroll: true });
    hidePop(c.pop);
    c.anchor.setAttribute('aria-expanded', 'false');
    if (c.kind === 'select') {
      c.anchor.removeAttribute('aria-activedescendant');
      c.anchor.removeAttribute('aria-controls');
      c.pop.remove();
    } else {
      c.pop.hidden = true;
      c.items.forEach(function (it) { it.classList.remove('is-active'); });
    }
  }

  function bindGlobal() {
    if (bound) return;
    bound = true;
    document.addEventListener('pointerdown', function (e) {
      if (!cur || cur.pop.contains(e.target)) return;
      if (cur.anchor.contains(e.target)) swallow = { el: cur.anchor, until: Infinity };   // bấm lại nút mở: chỉ đóng
      close(false);
    }, true);
    document.addEventListener('pointerup', function () { if (swallow && swallow.until === Infinity) swallow.until = Date.now() + 400; }, true);
    document.addEventListener('pointercancel', function () { swallow = null; }, true);   // cuộn bằng cảm ứng: không có click theo sau
    document.addEventListener('scroll', function (e) {
      if (!cur || (e.target.nodeType === 1 && cur.pop.contains(e.target))) return;
      if (anchorShown(cur.anchor)) place(); else close(false);
    }, true);
    var onResize = function () { if (!cur) return; if (innerWidth !== cur.w) close(false); else place(); };
    window.addEventListener('resize', onResize);
    if (window.visualViewport) visualViewport.addEventListener('resize', onResize);
    document.addEventListener('focusin', function (e) {
      if (cur && !cur.pop.contains(e.target) && e.target !== cur.anchor) close(false);
    });
  }
  function consumeJust(btn) {
    var s = swallow;
    swallow = null;
    return !!s && s.el === btn && Date.now() <= s.until;
  }
  function guardKey(el) {            // Space đã chọn / đóng trên keydown: nút sẽ nhận click lúc nhả phím
    swallow = { el: el, until: Infinity };
  }
  function keyGuardRelease(e) {
    if (e.key === ' ' && swallow && swallow.el === e.currentTarget) swallow.until = Date.now() + 100;
  }
  /* Bấm vào chỗ không chọn được trong danh sách (tiêu đề nhóm, thanh cuộn, lề): giữ focus ở chỗ cũ để phím vẫn chạy. */
  function keepFocus(pop, except) {
    pop.addEventListener('mousedown', function (e) {
      if (except && except(e.target)) return;
      e.preventDefault();
    });
  }

  /* ================= 1. Ô CHỌN ================= */
  function labelFor(sel, btn) {
    var own = sel.getAttribute('aria-label');
    if (own) { btn.setAttribute('aria-label', own); return; }
    var lab = sel.labels && sel.labels[0], txt = null;
    if (lab) {
      if (!lab.contains(sel)) txt = lab;
      else txt = Kit.$('.k-control__label', lab) || Array.prototype.filter.call(lab.children, function (c) { return c !== sel && !c.contains(sel) && c !== btn; })[0];
    }
    if (txt) {
      if (!txt.id) txt.id = Kit.uid('k-dd-l');
      btn.setAttribute('aria-labelledby', txt.id);
    } else if (sel.name) btn.setAttribute('aria-label', sel.name);
  }

  function skip(sel) {
    return !sel || sel.tagName !== 'SELECT' || sel.multiple || sel.size > 1 || !!sel.closest('[data-k-dropdown="off"]');
  }
  function enhance(sel) {
    if (skip(sel) || sel._kdd) return null;
    patchProto();
    var search = sel.getAttribute('data-k-dropdown') === 'search' || sel.hasAttribute('data-k-search');
    var val = Kit.h('span', { class: 'k-dd__val', 'data-placeholder': sel.getAttribute('data-placeholder') || '' });
    var btn = Kit.h('button', {
      type: 'button', class: 'k-dd__btn' + (sel.getAttribute('data-k-size') === 'sm' ? ' k-dd__btn--sm' : ''),
      role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false'
    });
    btn.appendChild(val);
    btn.insertAdjacentHTML('beforeend', Kit.icon('chev'));
    if (sel.id) btn.id = sel.id + '-k-dd';
    labelFor(sel, btn);                     // trước khi chèn nút: nút sẽ thành phần tử được <label> trỏ tới (bấm nhãn mở danh sách)
    sel.before(btn);
    sel.setAttribute('data-k-dd-on', '');
    sel.classList.add('k-dd__native');
    sel.tabIndex = -1;
    sel.setAttribute('aria-hidden', 'true');
    var st = { sel: sel, btn: btn, val: val, search: search };
    btn._kdd = st;
    sel._kdd = st;

    function refresh() {
      var o = sel.options[sel.selectedIndex];
      val.textContent = o ? o.textContent : '';
      btn.title = val.textContent;
      btn.disabled = sel.matches(':disabled');
      btn.hidden = sel.hidden;
    }
    st.refresh = refresh;
    new MutationObserver(refresh).observe(sel, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['disabled', 'selected', 'label', 'hidden'] });
    sel.addEventListener('change', refresh);
    sel.addEventListener('focus', function () { btn.focus(); });          // bấm vào <label for> của select: focus sang nút
    if (sel.form) sel.form.addEventListener('reset', function () { setTimeout(refresh, 0); });

    btn.addEventListener('click', function () {
      if (consumeJust(btn)) return;
      if (cur && cur.anchor === btn) close(true); else openSelect(st);
    });
    btn.addEventListener('keydown', function (e) {
      if (cur && cur.anchor === btn) return selectKey(e);
      var k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); openSelect(st); }
      else if (k === 'Home' || k === 'End') { e.preventDefault(); openSelect(st, k === 'Home' ? 'first' : 'last'); }
      else if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openSelect(st, null, k); }
    });
    btn.addEventListener('keyup', keyGuardRelease);
    refresh();
    return btn;
  }
  /** Cập nhật nút theo <select> (khi đổi giá trị bằng đường kit không bắt được). */
  function sync(sel) { if (sel && sel._kdd) sel._kdd.refresh(); }

  /* Gán .value / .selectedIndex / option.selected bằng JS không phát sự kiện, cũng không đổi thuộc tính (MutationObserver không thấy):
     bọc setter một lần ở prototype; chỉ select đã gắn kit (sel._kdd) bị ảnh hưởng. */
  var patched = false;
  function patchProto() {
    if (patched) return;
    patched = true;
    function wrap(proto, prop, owner) {
      var d = Object.getOwnPropertyDescriptor(proto, prop);
      if (!d || !d.set) return;
      Object.defineProperty(proto, prop, {
        configurable: true, enumerable: d.enumerable, get: d.get,
        set: function (v) { d.set.call(this, v); var s = owner(this); if (s && s._kdd) s._kdd.refresh(); }
      });
    }
    var self = function (el) { return el; };
    wrap(HTMLSelectElement.prototype, 'value', self);
    wrap(HTMLSelectElement.prototype, 'selectedIndex', self);
    wrap(HTMLOptionElement.prototype, 'selected', function (o) { return o.closest('select'); });
  }

  function openSelect(st, where, ch) {
    close(false);
    bindGlobal();
    var sel = st.sel, btn = st.btn, id = Kit.uid('k-dd');
    var list = Kit.h('div', { class: 'k-dd__list', role: 'listbox', id: id + '-list' });
    var lb = btn.getAttribute('aria-labelledby'), la = btn.getAttribute('aria-label');
    if (lb) list.setAttribute('aria-labelledby', lb); else if (la) list.setAttribute('aria-label', la);
    var pop = Kit.h('div', { class: 'k-dd__pop', id: id });
    var items = [], input = null, empty = null;
    var box = list;
    Array.prototype.forEach.call(sel.children, function (node) {
      if (node.tagName === 'OPTGROUP') {
        var gid = Kit.uid('k-dd-g');
        var grp = Kit.h('div', { class: 'k-dd__grp', role: 'group', 'aria-labelledby': gid },
          Kit.h('div', { class: 'k-dd__group', id: gid, role: 'presentation' }, node.label));
        list.appendChild(grp);
        Array.prototype.forEach.call(node.children, function (o) { addOpt(o, grp, node.disabled); });
      } else if (node.tagName === 'OPTION') addOpt(node, box, false);
    });
    function addOpt(o, parent, grpOff) {
      if (o.hidden) return;
      var i = items.length, off = o.disabled || grpOff;
      var el = Kit.h('div', { class: 'k-dd__opt', role: 'option', id: id + '-o' + i, 'aria-selected': String(o.selected), 'data-i': i, 'aria-disabled': off ? 'true' : null, title: o.title || null },
        Kit.h('span', { class: 'k-dd__text' }, [Kit.h('span', { class: 'k-dd__label' }, o.textContent),
          o.getAttribute('data-hint') ? Kit.h('span', { class: 'k-dd__hint' }, o.getAttribute('data-hint')) : null]));
      el.insertAdjacentHTML('beforeend', CHECK);
      parent.appendChild(el);
      items.push({ opt: o, el: el, label: fold(o.textContent), off: off, shown: true });
    }
    if (st.search) {
      input = Kit.h('input', { class: 'k-input k-input--sm', type: 'text', role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'true',
        'aria-controls': list.id, placeholder: sel.getAttribute('data-k-search') || Kit.t('Search…'), 'aria-label': Kit.t('Filter options'), autocomplete: 'off', spellcheck: 'false' });
      pop.appendChild(Kit.h('div', { class: 'k-dd__search' }, input));
      empty = Kit.h('p', { class: 'k-dd__empty', hidden: true }, Kit.t('No matches'));
    }
    pop.appendChild(list);
    if (empty) pop.appendChild(empty);
    keepFocus(pop, function (t) { return t === input; });
    pop.addEventListener('keydown', function (e) { if (e.target !== input) selectKey(e); });
    st.refresh();
    (btn.closest('dialog[open]') || document.body).appendChild(pop);   // ngoài <dialog> modal là inert: gắn vào chính dialog
    showPop(pop);
    cur = { kind: 'select', st: st, pop: pop, anchor: btn, list: list, items: items, input: input, empty: empty, focusEl: input || btn, active: -1, w: innerWidth };
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-controls', list.id);
    place();

    var selI = -1;
    items.forEach(function (it, i) { if (it.opt.selected && !it.off) selI = i; });
    if (where === 'first') setActive(step(-1, 1));
    else if (where === 'last') setActive(step(items.length, -1));
    else setActive(selI >= 0 ? selI : step(-1, 1));

    if (input) {
      input.addEventListener('keydown', selectKey);
      input.addEventListener('input', filter);
      input.focus({ preventScroll: true });
      if (ch) { input.value = ch; filter(); }
    } else if (ch) jumpTo(ch);

    list.addEventListener('pointermove', function (e) {
      var o = e.target.closest && e.target.closest('[role=option]');
      if (o && cur && +o.getAttribute('data-i') !== cur.active && o.getAttribute('aria-disabled') !== 'true') setActive(+o.getAttribute('data-i'), true);
    });
    list.addEventListener('click', function (e) {
      var o = e.target.closest && e.target.closest('[role=option]');
      if (o) pick(+o.getAttribute('data-i'));
    });
  }

  function filter() {
    if (!cur || !cur.input) return;
    var q = fold(cur.input.value), any = false;
    cur.items.forEach(function (it) { it.shown = !q || it.label.indexOf(q) >= 0; it.el.hidden = !it.shown; if (it.shown) any = true; });
    Kit.$$('.k-dd__grp', cur.list).forEach(function (g) { g.hidden = !Kit.$('.k-dd__opt:not([hidden])', g); });
    cur.empty.hidden = any;
    var a = cur.items[cur.active];
    setActive(a && a.shown && !a.off ? cur.active : step(-1, 1));
    place();
  }
  function usable(i) { var it = cur.items[i]; return it && it.shown && !it.off; }
  function step(from, d) {
    if (!cur) return from;
    for (var i = from + d; i >= 0 && i < cur.items.length; i += d) if (usable(i)) return i;
    return from;
  }
  function setActive(i, noScroll) {
    if (!cur) return;
    cur.items.forEach(function (it, k) { it.el.classList.toggle('is-active', k === i); });
    if (!usable(i)) { cur.active = -1; cur.focusEl.removeAttribute('aria-activedescendant'); return; }
    cur.active = i;
    cur.focusEl.setAttribute('aria-activedescendant', cur.items[i].el.id);
    if (!noScroll) cur.items[i].el.scrollIntoView({ block: 'nearest' });
  }
  function jumpTo(ch) {
    var t = typeahead(ch), n = cur.items.length;
    var start = t.length > 1 ? Math.max(cur.active, 0) : cur.active + 1;
    for (var d = 0; d < n; d++) {
      var i = (start + d) % n;
      if (usable(i) && cur.items[i].label.indexOf(t) === 0) { setActive(i); return; }
    }
  }
  function pick(i, viaKey) {
    if (!cur || !usable(i)) return;
    var st = cur.st, o = cur.items[i].opt, changed = !o.selected;
    if (viaKey === ' ') guardKey(st.btn);      // Space trên nút: chặn click tự mở lại lúc nhả phím
    close(true);
    if (!changed) return;
    o.selected = true;                          // không dùng sel.value: hai option trùng value thì chọn nhầm mục đầu
    st.sel.dispatchEvent(new Event('input', { bubbles: true }));
    st.sel.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function selectKey(e) {
    if (!cur || cur.kind !== 'select') return;
    var k = e.key, n = cur.items.length, inInput = e.target === cur.input;
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      if (e.altKey && k === 'ArrowUp') { pick(cur.active); }
      else setActive(cur.active < 0 ? step(k === 'ArrowDown' ? -1 : n, k === 'ArrowDown' ? 1 : -1) : step(cur.active, k === 'ArrowDown' ? 1 : -1));
    }
    else if ((k === 'Home' || k === 'End') && !inInput) setActive(k === 'Home' ? step(-1, 1) : step(n, -1));
    else if (k === 'PageDown' || k === 'PageUp') { var t = cur.active; for (var s = 0; s < 10; s++) t = step(t, k === 'PageDown' ? 1 : -1); setActive(t); }
    else if (k === 'Enter' || (k === ' ' && !inInput)) pick(cur.active, k);
    else if (k === 'Escape') close(true);
    else if (k === 'Tab') { if (cur.active >= 0) pick(cur.active); else close(true); return; }   // không chặn: Tab đi tiếp từ nút
    else if (!inInput && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) jumpTo(k);
    else return;
    e.preventDefault();
    e.stopPropagation();          // Esc không đóng luôn popup chứa nó
  }

  /* ================= 2. MENU ================= */
  function menu(trigger) {
    if (!trigger || trigger.hasAttribute('data-k-dd-on')) return null;
    var root = trigger.closest('.k-menu') || trigger.parentElement;
    var list = trigger.getAttribute('aria-controls') ? document.getElementById(trigger.getAttribute('aria-controls')) : Kit.$('.k-menu__list', root);
    if (!list) return null;
    trigger.setAttribute('data-k-dd-on', '');
    if (!trigger.id) trigger.id = Kit.uid('k-menu-btn');
    if (!list.id) list.id = Kit.uid('k-menu');
    list.setAttribute('role', 'menu');
    list.setAttribute('aria-labelledby', trigger.id);
    list.hidden = true;
    trigger.setAttribute('aria-haspopup', 'menu');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', list.id);
    Kit.$$('.k-menu__group', list).forEach(function (g) { g.setAttribute('role', 'presentation'); });
    Kit.$$('.k-menu__sep', list).forEach(function (s) { s.setAttribute('role', 'separator'); });
    function items() {
      return Kit.$$('.k-menu__item', list).filter(function (it) {
        it.setAttribute('role', 'menuitem');
        it.tabIndex = -1;
        if (it.disabled) it.setAttribute('aria-disabled', 'true');
        return !it.hidden;
      });
    }
    items();
    var st = { trigger: trigger, list: list, root: root, items: items };

    trigger.addEventListener('click', function () {
      if (consumeJust(trigger)) return;
      if (cur && cur.anchor === trigger) close(true); else openMenu(st, 'first');
    });
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(st, e.key === 'ArrowDown' ? 'first' : 'last'); }
    });
    trigger.addEventListener('keyup', keyGuardRelease);
    list.addEventListener('keydown', menuKey);
    keepFocus(list, function (t) { var it = t.closest && t.closest('.k-menu__item'); return it && it.getAttribute('aria-disabled') !== 'true'; });
    list.addEventListener('pointermove', function (e) {
      var it = e.target.closest && e.target.closest('.k-menu__item');
      if (it && cur && cur.pop === list && document.activeElement !== it && it.getAttribute('aria-disabled') !== 'true') it.focus({ preventScroll: true });
    });
    list.addEventListener('click', function (e) {
      var it = e.target.closest && e.target.closest('.k-menu__item');
      if (!it) return;
      if (it.getAttribute('aria-disabled') === 'true') { e.preventDefault(); return; }
      var detail = { value: it.getAttribute('data-value') || it.textContent.trim(), item: it };
      close(true);
      root.dispatchEvent(new CustomEvent('k-menu', { bubbles: true, detail: detail }));
      Kit.emit('menu', { value: detail.value, item: it, menu: root });
    });
    return trigger;
  }

  function openMenu(st, where) {
    close(false);
    bindGlobal();
    var its = st.items().filter(function (it) { return it.getAttribute('aria-disabled') !== 'true'; });
    st.list.hidden = false;
    showPop(st.list);
    cur = { kind: 'menu', st: st, pop: st.list, anchor: st.trigger, items: its, w: innerWidth };
    st.trigger.setAttribute('aria-expanded', 'true');
    place();
    var first = where === 'last' ? its[its.length - 1] : its[0];
    if (first) first.focus({ preventScroll: true }); else st.list.focus({ preventScroll: true });
  }
  function menuKey(e) {
    if (!cur || cur.kind !== 'menu') return;
    var its = cur.items, i = its.indexOf(document.activeElement), n = its.length, k = e.key;
    if (!n && k !== 'Escape' && k !== 'Tab') return;
    if (k === 'ArrowDown') its[(i + 1) % n].focus();
    else if (k === 'ArrowUp') its[(i - 1 + n) % n].focus();
    else if (k === 'Home') its[0].focus();
    else if (k === 'End') its[n - 1].focus();
    else if (k === 'Escape') close(true);
    else if (k === 'Tab') { close(true); return; }       // Tab đi tiếp từ nút mở
    else if (k === ' ' && i >= 0) { guardKey(cur.anchor); its[i].click(); }
    else if (k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      var t = typeahead(k), start = t.length > 1 ? Math.max(i, 0) : i + 1;
      for (var d = 0; d < n; d++) { var j = (start + d) % n; if (fold(its[j].textContent).indexOf(t) === 0) { its[j].focus(); break; } }
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }

  var watching = false;
  function init(root) {
    root = root || document;
    Kit.$$('select', root).forEach(enhance);
    Kit.$$('[data-k-menu]', root).forEach(menu);
    if (watching || !document.body) return;
    watching = true;
    /* Select / menu do JS chèn sau (hình tự dựng, nội dung nạp muộn): gắn ngay trong microtask, trước khi trình duyệt vẽ. */
    new MutationObserver(function (recs) {
      recs.forEach(function (r) {
        Array.prototype.forEach.call(r.addedNodes, function (n) {
          if (n.nodeType !== 1) return;
          if (n.tagName === 'SELECT') enhance(n); else if (n.firstElementChild) init(n);
          if (n.hasAttribute('data-k-menu')) menu(n);
        });
      });
    }).observe(document.body, { childList: true, subtree: true });
  }

  return { init: init, mount: init, enhance: enhance, sync: sync, menu: menu, close: function () { close(false); } };
});
