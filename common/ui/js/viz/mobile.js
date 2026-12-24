/* viz/mobile.js — hình tương tác trên màn hẹp: chữ SVG không bé hơn ngưỡng, điều khiển luôn trong tầm mắt khi kéo.
   V.minFont(svg, {px = 11, base = 11, max = 1.6}) → {k(), update(), stop()}
     Đo tỉ lệ thật (px màn hình / đơn vị viewBox) và đặt --k-fk trên svg sao cho chữ cỡ `base` hiện ≥ `px` px, kẹp ở `max` lần.
     CSS của chữ SVG (.k-svg text, .k-t-muted, .k-t-mono, .k-axis text, .k-arc-val) nhân cỡ với --k-fk. Chữ có class .k-t-fixed
     (ví dụ số trong ô heatmap) giữ nguyên cỡ. Tự cập nhật khi svg đổi cỡ hoặc đổi viewBox. Cũng bật được bằng
     V.svg(box, {…, minFont: true}) hoặc thuộc tính data-k-minfont trên svg / figure.k-viz (kit tự quét lúc nạp).
     Chữ đặt font-size inline (style) không được nhân: dùng class, hoặc style="font-size: calc(13px * var(--k-fk, 1))".
   V.fontK(svg) → hệ số đang áp (1 khi không phóng) — dùng khi JS tự đo bề rộng chữ để xếp nhãn.
   V.onFontK(svg, node, fn) — gọi fn khi hệ số ấy đổi, tới lúc node rời khỏi trang (V.labels, V.graph xếp lại nhãn bằng nó).
   V.dock(figure) — ≤ 760px: .k-controls (và .k-readouts ngay sau nó) dính đáy màn hình khi hình còn trong tầm nhìn, để kéo thanh
     trượt mà vẫn thấy hình. Kit tự gọi cho mọi figure.k-viz. Chỉ dock khi figure có đúng một .k-controls con trực tiếp đang hiện, cao ≤ 40% màn
     (.k-readouts dính kèm nếu tổng vẫn ≤ 40%). Tắt: data-k-dock="off" trên figure. Bố cục khác: bọc khối cần dính trong div.k-viz__dock (luôn dính ở ≤ 760px).
   Trợ năng (tự chạy): dấu ngăn ẩn sau nhãn "Interactive" của tiêu đề; thanh trượt / ô chọn trong .k-control nhận aria-label cố định;
   thanh trượt có <output> thì aria-valuetext = chữ trong output.
   Thêm .k-viz--controls-top trên figure: ≤ 760px đưa .k-controls lên trên sân khấu (dùng khi điều khiển cao, sân khấu ngắn). */
(function (Kit) {
  'use strict';
  var V = Kit.viz;
  var NARROW = '(max-width: 760px)';

  V.fontK = function (svg) { return (svg && svg.__kFk) || 1; };

  V.onFontK = function (svg, node, fn) {
    svg.__kFkFns = (svg.__kFkFns || []).filter(function (x) { return x.node.isConnected; });
    svg.__kFkFns.push({ node: node, fn: fn });
  };

  V.minFont = function (svg, o) {
    o = o || {};
    if (svg.__kMinFont) return svg.__kMinFont;
    var px = o.px || 11, base = o.base || 11, max = o.max || 1.6;
    function update() {
      var vb = svg.viewBox && svg.viewBox.baseVal, w = svg.getBoundingClientRect().width;
      if (!vb || !vb.width || !w) return;
      var k = Kit.clamp(Math.ceil(px / (base * (w / vb.width)) * 100 - 1e-6) / 100, 1, max);   // làm tròn lên: chữ không hụt dưới px
      if (k === svg.__kFk) return;
      svg.__kFk = k;
      if (k === 1) svg.style.removeProperty('--k-fk'); else svg.style.setProperty('--k-fk', String(k));
      if (o.onChange) o.onChange(k);
      (svg.__kFkFns || []).forEach(function (x) { if (x.node.isConnected) x.fn(k); });
    }
    var ro = new ResizeObserver(update), mo = new MutationObserver(update);
    ro.observe(svg);
    mo.observe(svg, { attributes: true, attributeFilter: ['viewBox'] });
    svg.setAttribute('data-k-minfont', '');
    update();
    return (svg.__kMinFont = { k: function () { return V.fontK(svg); }, update: update, stop: function () { ro.disconnect(); mo.disconnect(); svg.__kMinFont = null; } });
  };

  V.dock = function (fig) {
    if (!fig || fig.getAttribute('data-k-dock') === 'off') return;
    if (fig.__kDock) return fig.__kDock.watch();          // gọi lại (ví dụ V.ui vừa thêm .k-controls): theo dõi khối mới, tính lại
    var mq = matchMedia(NARROW);
    function evaluate() {
      var ctr = Kit.$$(':scope > .k-controls', fig).filter(function (n) { return n.offsetHeight > 0; });
      var ok = mq.matches && ctr.length === 1 && !Kit.$(':scope > .k-viz__dock', fig);
      var ro = null, max = innerHeight * 0.4;
      if (ok) {
        ro = ctr[0].nextElementSibling;
        if (!ro || !ro.classList.contains('k-readouts') || ctr[0].offsetHeight + ro.offsetHeight > max) ro = null;
        ok = ctr[0].offsetHeight <= max;
      }
      fig.classList.toggle('is-docked', ok);
      fig.classList.toggle('is-docked-ro', ok && !!ro);
      if (ok && ro) fig.style.setProperty('--k-dock-ro', ro.offsetHeight + 'px'); else fig.style.removeProperty('--k-dock-ro');
    }
    var raf = 0;
    function later() { if (!raf) raf = requestAnimationFrame(function () { raf = 0; evaluate(); }); }
    var seen = [];
    function watch() {
      Kit.$$(':scope > .k-controls, :scope > .k-readouts', fig).forEach(function (n) {
        if (seen.indexOf(n) < 0) { seen.push(n); new ResizeObserver(later).observe(n); }
      });
      evaluate();
    }
    fig.__kDock = { update: evaluate, watch: watch };
    watch();
    if (mq.addEventListener) mq.addEventListener('change', later);
    addEventListener('resize', later);
  };

  var svg0 = V.svg;
  V.svg = function (container, o) {
    var s = svg0(container, o);
    if (o && o.minFont) V.minFont(s, typeof o.minFont === 'object' ? o.minFont : null);
    return s;
  };

  function scan(root) {
    Kit.$$('svg[data-k-minfont], [data-k-minfont] svg.k-svg', root).forEach(function (s) { if (!s.__kMinFont) V.minFont(s); });
  }
  /* Trợ năng chung cho mọi viz: tiêu đề "Interactive" + tên đọc liền nhau → chèn dấu ngăn chỉ cho trình đọc màn hình;
     thanh trượt trong label.k-control có tên cố định (chữ nhãn, không gồm số đang đổi trong <output>). */
  function a11y(fig) {
    /* Nhãn "Interactive · toy model" gãy dòng thì dấu · không ở lại cuối dòng: mỗi phần là một khối có dấu · ở đầu, khối đứng đầu dòng bị xén dấu. */
    Kit.$$('.k-viz__title > .k-label:not(.k-label--parts)', fig).forEach(function (l) {
      var p = l.children.length ? [] : l.textContent.split(' · ');
      if (p.length < 2) return;
      l.classList.add('k-label--parts');
      l.replaceChildren.apply(l, p.map(function (t, i) { return Kit.h('span', null, i ? [Kit.h('i', null, ' · '), t] : [t]); }));
    });
    Kit.$$('.k-viz__title > .k-label', fig).forEach(function (l) {
      if (!l.nextSibling || (l.nextSibling.classList && l.nextSibling.classList.contains('k-sr'))) return;
      l.parentNode.insertBefore(Kit.h('span', { class: 'k-sr' }, ': '), l.nextSibling);
    });
    Kit.$$('.k-control', fig).forEach(function (c) {
      var inp = Kit.$('input.k-range, select', c), lab = Kit.$('.k-control__label', c);
      if (!inp || !lab || inp.hasAttribute('aria-label') || inp.hasAttribute('aria-labelledby')) return;
      var t = Array.prototype.filter.call(lab.childNodes, function (n) { return n.nodeName !== 'OUTPUT'; })
        .map(function (n) { return n.textContent; }).join('').replace(/\s+/g, ' ').trim();
      if (t) inp.setAttribute('aria-label', t);
      var out = Kit.$('output', lab);
      if (out && inp.type === 'range') {   // giá trị đọc cho trình đọc màn hình = chữ trong <output> (đơn vị, định dạng của trang)
        var sync = function () { setTimeout(function () { var v = (Kit.$('sup', out) && out.getAttribute('data-k-text') || out.textContent).trim(); if (v) inp.setAttribute('aria-valuetext', v); }, 0); };
        inp.addEventListener('input', sync); inp.addEventListener('change', sync); sync();
      }
    });
  }
  V.a11y = a11y;
  V.mount = function (root) {
    Kit.$$('.k-viz', root).forEach(function (f) { a11y(f); V.dock(f); });
    scan(root);
    // Hình vẽ lại sau khi tải (svg mới trong figure[data-k-minfont]): quét lại.
    if (!Kit.$('.k-viz[data-k-minfont], [data-k-viz][data-k-minfont]', root)) return;
    var pending = 0;
    new MutationObserver(function () { if (!pending) pending = requestAnimationFrame(function () { pending = 0; scan(root); }); })
      .observe(root === document ? document.body : root, { childList: true, subtree: true });
  };
  V.init = function () { V.mount(document); };
})(window.Kit);
