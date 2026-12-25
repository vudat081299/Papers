/* components/tooltip.js — tooltip cho thuật ngữ tiếng Anh.
   Markup: <span class="term" data-term="embedding">Embedding</span>  (thiếu data-term thì tra theo chữ),
           <abbr data-tip="Giải thích ngắn">KV</abbr>  (tooltip chữ tự do, không cần glossary).
   Rê chuột / focus bàn phím: hiện; rời: ẩn. Chạm / bấm: ghim (.is-pinned, có nút ×); chạm ra ngoài, chạm lại thuật ngữ, × hoặc Esc: ẩn.
   Khi ghim, thân tooltip không chặn chạm (pointer-events: none trừ link và nút ×): chạm vào chữ bị che thì chạm xuyên xuống trang.
   Thuật ngữ được nối với tooltip bằng aria-describedby khi đang hiện; không dùng aria-expanded (span không phải nút).
   Thuật ngữ thiếu trong glossary: console.warn; ở localhost / file:// gạch đỏ (.term--missing) để tác giả thấy.
   Xuất: Kit.tooltip.show(el, pinned), hide(), missing() → danh sách khoá thiếu. */
Kit.define('tooltip', function (Kit) {
  'use strict';
  var tip, cur = null, pinned = false, hideT = 0, showT = 0;
  var SEL = '.term, [data-term], [data-tip], .k-cite';
  function entryOf(el) {
    if (el._kTipOf) return el._kTipOf();   // nội dung do component khác dựng: {node: phần tử} (footnotes.js)
    if (el.hasAttribute('data-tip')) return { short: el.getAttribute('data-tip') };
    return Kit.glossary.get(el.getAttribute('data-term') || el.textContent);
  }
  function fill(el, pin) {
    var e = entryOf(el);
    tip.innerHTML = '';
    if (pin) tip.appendChild(Kit.h('button', { class: 'k-icbtn k-icbtn--sm k-icbtn--ghost k-tip__close', type: 'button', 'aria-label': Kit.t('Close'), html: Kit.icon('close') }));
    if (!e) { tip.appendChild(Kit.h('p', { class: 'k-tip__body' }, Kit.t('No glossary entry yet.'))); return; }
    if (e.node) { tip.appendChild(e.node); return; }
    if (e.en || e.vi) tip.appendChild(Kit.h('div', { class: 'k-tip__head' }, [
      e.en ? Kit.h('span', { class: 'k-tip__en', lang: 'en' }, e.en) : null,
      e.vi ? Kit.h('span', { class: 'k-tip__vi' }, e.vi) : null
    ]));
    var body = Kit.h('p', { class: 'k-tip__body' });
    if (e.short_html) body.innerHTML = e.short_html; else body.textContent = e.short || '';
    tip.appendChild(body);
    if (e.more || e.more_html) {
      var more = Kit.h('p', { class: 'k-tip__more' });
      if (e.more_html) more.innerHTML = e.more_html; else more.textContent = e.more;
      tip.appendChild(more);
    }
    var href = Kit.glossary.href(e);
    if (href && !Kit.isCurrent(href.split('#')[0]) ) tip.appendChild(Kit.h('a', { class: 'k-tip__link', href: href }, Kit.t('Read more →')));
    if (Kit.math && Kit.math.render) Kit.math.render(tip);
  }
  function place(el) {
    var r = el.getClientRects()[0] || el.getBoundingClientRect();
    var w = tip.offsetWidth, h = tip.offsetHeight, m = 12;
    var x = Kit.clamp(r.left + r.width / 2 - w / 2, m, innerWidth - w - m);
    var y = r.bottom + 8 + h > innerHeight - m && r.top - h - 8 > m ? r.top - h - 8 : r.bottom + 8;
    tip.style.transform = '';
    tip.style.left = Math.round(x) + 'px';
    tip.style.top = Math.round(y) + 'px';
  }
  function show(el, pin) {
    clearTimeout(hideT); clearTimeout(showT);
    if (cur && cur !== el) hide(true);
    cur = el; pinned = !!pin;
    var host = el.closest('dialog[open]') || document.body;   // ngoài <dialog> đang mở là inert và nằm dưới nó
    if (tip.parentNode !== host) host.appendChild(tip);
    fill(el, pinned);
    tip.hidden = false;
    tip.classList.toggle('is-pinned', pinned);
    place(el);
    tip.classList.add('is-on');
    el.setAttribute('aria-describedby', tip.id);
    el.classList.add('is-tip-on');
  }
  function hide(now) {
    clearTimeout(showT);
    if (!cur) return;
    var el = cur;
    el.removeAttribute('aria-describedby');
    el.classList.remove('is-tip-on');
    cur = null; pinned = false;
    tip.classList.remove('is-on');
    if (now) tip.hidden = true; else hideT = setTimeout(function () { if (!cur) tip.hidden = true; }, 160);
  }
  function prep(el) {
    if (el.dataset.kTip) return;
    el.dataset.kTip = '1';
    if (el.hasAttribute('data-term')) el.classList.add('term');
    if (!el.matches('a, button, input, select, textarea, [tabindex]')) el.setAttribute('tabindex', '0');
    /* [[key|chữ tiếng Việt]] giữ lang của trang, để trình đọc màn hình đọc đúng giọng. */
    if (el.classList.contains('term') && !el.hasAttribute('lang') && el.textContent === el.textContent.normalize('NFD').replace(/[\u0300-\u036fđĐ]/g, '')) el.setAttribute('lang', 'en');
  }
  var missing = [];
  function audit() {
    missing = [];
    Kit.$$('.term, [data-term]').forEach(function (el) {
      if (el.hasAttribute('data-tip') || Kit.glossary.get(el.getAttribute('data-term') || el.textContent)) { el.classList.remove('term--missing'); return; }
      var k = el.getAttribute('data-term') || el.textContent.trim();
      if (missing.indexOf(k) < 0) missing.push(k);
      if (/^(localhost|127\.0\.0\.1|)$/.test(location.hostname)) el.classList.add('term--missing');
    });
    if (missing.length) console.warn('Kit.tooltip: terms missing from glossary →', missing.join(', '));
  }
  return {
    show: show, hide: hide, missing: function () { return missing.slice(); }, audit: audit,
    init: function () {
      tip = Kit.h('div', { class: 'k-tip', role: 'tooltip', id: 'k-tip', hidden: true });
      document.body.appendChild(tip);
      Kit.$$(SEL).forEach(prep);
      var fine = matchMedia('(hover: hover) and (pointer: fine)');
      document.addEventListener('pointerover', function (e) {
        if (e.pointerType === 'touch' || !fine.matches) return;
        var el = e.target.closest(SEL);
        if (el) { prep(el); clearTimeout(hideT); if (el !== cur) { clearTimeout(showT); showT = setTimeout(function () { show(el, false); }, 90); } }
        else if (e.target.closest('.k-tip')) clearTimeout(hideT);
      });
      document.addEventListener('pointerout', function (e) {
        if (e.pointerType === 'touch' || pinned) return;
        var from = e.target.closest(SEL + ', .k-tip'), to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest(SEL + ', .k-tip');
        if (from && from !== to) { clearTimeout(showT); hideT = setTimeout(function () { if (!pinned) hide(); }, 140); }
      });
      document.addEventListener('focusin', function (e) { var el = e.target.closest && e.target.closest(SEL); if (el) { prep(el); show(el, false); } });
      document.addEventListener('focusout', function (e) { if (cur && e.target === cur && !pinned) hide(); });
      document.addEventListener('click', function (e) {
        if (e.target.closest('.k-tip__close')) { var back = cur; hide(true); if (back && e.detail === 0) back.focus({ preventScroll: true }); return; }
        var el = e.target.closest(SEL);
        if (el && !el.closest('a, button')) { e.preventDefault(); if (cur === el && pinned) hide(); else show(el, true); return; }
        if (!e.target.closest('.k-tip')) hide();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && cur) { e.preventDefault(); hide(true); return; }   // Esc: tắt tooltip trước, chưa đóng popup chứa nó
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.term:not(a):not(button)')) { e.preventDefault(); show(e.target, true); }
      });
      addEventListener('scroll', function (e) { if (cur && e.target.contains(cur)) { if (pinned || cur === document.activeElement) place(cur); else hide(true); } }, { passive: true, capture: true });
      addEventListener('resize', function () { if (cur) place(cur); });
      Kit.on('modal', function () { if (cur) hide(true); });
      new MutationObserver(function (ms) {
        ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) { if (n.matches(SEL)) prep(n); Kit.$$(SEL, n).forEach(prep); } }); });
      }).observe(document.body, { childList: true, subtree: true });
      if (document.readyState === 'complete') audit(); else addEventListener('load', audit);
    }
  };
});
