/* components/data-figure.js — khung chung của hình dựng từ dữ liệu người dùng (component của common/ui/fields/<ngành>/, labelled.js, data-check.js, uml-*.js).
   Markup: figure.k-viz.<class> > header.k-viz__head + script[type="application/json"] (dữ liệu) + figcaption. Sửa JSON là đổi hình.
   Trong file nội dung JSON: khối "data-figure" (CONTENT-SCHEMA.md). Giữ chỗ lúc chờ: --k-reserve (css/components/data-figure.css).
   Viết component:  Kit.define('bio-punnett', function (Kit) { return Kit.dataFigure.module('k-bio-punnett', function (f) { … }); });
   f.fig, f.data (JSON đã đọc), f.stage (div.k-viz__stage thay vào chỗ script)
   f.draw(fn(w), {min, max})   gọi fn ngay và mỗi khi bề rộng đổi; w là bề rộng thật (px), dùng làm bề rộng viewBox
   f.info(list, hint)          vùng chữ dưới hình: list = [{title, text, tag}]; .show(i), .show(null) → hint. Cao bằng mục dài nhất, không nhảy
   f.choice({label, options: [[giá trị, 'Chữ']], value, onChange})  nhóm chọn một → Element, có .set(v)
   f.toggle({label, on, onChange})   nút bật / tắt → Element, có .set(bool)
   f.hot(g, {label, on, pressed, x, y, w, h})   phần tử SVG bấm được bằng chuột, chạm, Enter / Space; x, y, w, h: tâm và cỡ vùng chạm (≥ 44px trên cảm ứng)
   f.need(điều kiện, 'câu báo')   dữ liệu sai: dừng, hiện khung báo ngay trong hình
   Dựng điều khiển: V.ui(f.fig, {head: […], ui: […]}) như mọi hình.
   Kit.dataFigure.set(fig, data): thay dữ liệu, dựng lại. Phát k:data-figure {el}. */
Kit.define('data-figure', function (Kit) {
  'use strict';
  var V = Kit.viz, coarse = window.matchMedia && matchMedia('(pointer: coarse)').matches;

  function helpers(fig, stage, data) {
    var f = { fig: fig, stage: stage, data: data };
    f.need = function (ok, msg) { if (!ok) throw { bad: msg }; return ok; };
    f.draw = function (fn, o) {
      o = o || {};
      function run() { fn(V.innerW(stage, o.min || 240, o.max || 860)); }
      run();
      return V.onResize(stage, run);
    };
    f.info = function (list, hint) {
      function item(it, cls) {
        return Kit.h('div', { class: 'k-viz__fact' + (cls || '') }, [
          it.title ? Kit.h('p', { class: 'k-viz__fact-t' }, [Kit.h('b', null, it.title), it.tag ? Kit.h('span', null, it.tag) : null]) : null,
          it.text ? Kit.h('p', null, it.text) : null]);
      }
      var all = [item({ text: hint || '' }, ' is-hint')].concat(list.map(function (it) { return item(it); }));
      var box = Kit.h('div', { class: 'k-viz__info', role: 'status' }, all);
      box.show = function (i) { all.forEach(function (n, k) { n.classList.toggle('is-on', k === (i == null ? 0 : i + 1)); }); };
      box.show(null);
      return box;
    };
    f.choice = function (o) {
      var btns = o.options.map(function (p) {
        return Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { box.set(p[0]); o.onChange(p[0]); } }, p[1]);
      });
      var box = Kit.h('div', { class: 'k-btn-group', role: 'group', 'aria-label': o.label }, btns);
      box.set = function (v) { o.options.forEach(function (p, i) { btns[i].setAttribute('aria-pressed', String(p[0] === v)); }); };
      box.set(o.value === undefined ? o.options[0][0] : o.value);
      return box;
    };
    f.toggle = function (o) {
      var b = Kit.h('button', { class: 'k-btn k-btn--sm', type: 'button', onclick: function () { b.set(b.getAttribute('aria-pressed') !== 'true'); o.onChange(b.getAttribute('aria-pressed') === 'true'); } }, o.label);
      b.set = function (on) { b.setAttribute('aria-pressed', String(!!on)); };
      b.set(o.on);
      return b;
    };
    f.hot = function (g, o) {
      var svg = g.ownerSVGElement;
      if (svg) svg.setAttribute('role', 'group');   // role=img che các nút bên trong khỏi trình đọc màn hình
      g.classList.add('k-hot');
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', o.label);
      if (o.pressed != null) g.setAttribute('aria-pressed', String(!!o.pressed));
      if (o.x != null) {
        var m = coarse ? 44 : 0, w = Math.max(o.w || 0, m), h = Math.max(o.h || 0, m);
        V.el('rect', { x: o.x - w / 2, y: o.y - h / 2, width: w, height: h, rx: 6, fill: 'transparent', class: 'k-hit' }, g);
      }
      g.addEventListener('click', function (e) { o.on(e); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.on(e); } });
      return g;
    };
    return f;
  }

  function build(fig, fn) {
    var src = Kit.$(':scope > script[type="application/json"]', fig), stage = Kit.$(':scope > .k-viz__stage', fig);
    if (fig.__kRaw || !src) return;
    fig.__kRaw = fig.cloneNode(true); fig.__kBuild = fn;
    if (!stage) { stage = Kit.h('div', { class: 'k-viz__stage' }); fig.insertBefore(stage, src); }
    var text = src.textContent, head = Kit.$(':scope > .k-viz__head', fig);
    if (!head) { head = Kit.h('header', { class: 'k-viz__head' }); fig.prepend(head); }      // hình không có tiêu đề vẫn có chỗ cho nút
    src.remove();
    try {
      var data;
      try { data = JSON.parse(text); } catch (e) { throw { bad: 'JSON không hợp lệ: ' + e.message }; }
      fn(helpers(fig, stage, data));
    } catch (e) {
      if (!e || !e.bad) console.error(e); else console.error('Kit data-figure: ' + e.bad, fig);
      stage.replaceChildren(Kit.h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, [Kit.h('p', { class: 'k-callout__title', lang: 'en' }, 'Figure data problem'), Kit.h('p', null, (e && e.bad) || 'Không dựng được hình; xem console.')]));
    }
    if (!head.children.length) head.remove();
    fig.classList.add('is-ready');
    V.a11y(fig); V.dock(fig);
    if (Kit.$('input.k-range', fig)) { if (Kit.range) Kit.range.mount(fig); else Kit.use('range'); }
    if (Kit.scrollHint && Kit.scrollHint.scan) Kit.scrollHint.scan(fig);
    Kit.emit('data-figure', { el: fig });
  }
  return {
    module: function (cls, fn) {
      function all(root) {
        if (root.matches && root.matches('.' + cls)) build(root, fn);
        Kit.$$('.' + cls, root).forEach(function (fig) { build(fig, fn); });
      }
      return { init: function () { all(document); }, mount: all };
    },
    set: function (fig, data) {
      var raw = fig.__kRaw, fn = fig.__kBuild;
      if (!raw) return;
      fig.replaceChildren.apply(fig, Array.from(raw.cloneNode(true).childNodes));
      Kit.$(':scope > script[type="application/json"]', fig).textContent = JSON.stringify(data);
      fig.__kRaw = null; fig.__kDock = null;
      build(fig, fn);
    }
  };
});
