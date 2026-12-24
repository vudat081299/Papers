/* components/card-grid.js — lưới thẻ dựng từ dữ liệu (chữ lặp nằm ở file data, không chép tay vào HTML):
   <div data-k-roadmap></div>    → lộ trình chương của một khoá, từ window.COURSE (nhóm theo parts).
   <div data-k-collection></div> → thẻ các page của hub, từ window.HUB (data/collection.js ở gốc repo);
                                    data-k-collection="<mục>" chỉ lấy page có section bằng mục đó (page không ghi section thuộc "main").
   Trường thumb (tên trong gallery-thumbs.js) ở chương hoặc page: hình thu nhỏ trên đầu thẻ.
   Khuôn dữ liệu: common/ui/README.md, mục Course data / Hub data. */
Kit.define('card-grid', function (Kit) {
  'use strict';
  function art(name) { return (name && Kit.thumbs && Kit.thumbs.svg(name)) || ''; }
  function card(href, top, title, sub, foot, soon, pic) {
    var inner = [pic ? Kit.h('span', { class: 'k-card__pic', 'aria-hidden': 'true', html: pic }) : null, Kit.h('div', { class: 'k-card__top' }, top), Kit.h('h3', { class: 'k-card__title', lang: 'en' }, title)];
    if (sub) inner.push(Kit.h('p', { class: 'k-card__vi' }, sub));
    if (foot && foot.length) inner.push(Kit.h('div', { class: 'k-card__foot' }, foot));
    var el = soon || !href
      ? Kit.h('div', { class: 'k-card is-soon', 'aria-disabled': 'true' }, inner)
      : Kit.h('a', { class: 'k-card', href: href }, inner);
    return Kit.h('li', null, el);
  }
  function stars(n) {
    var s = Kit.h('span', { class: 'k-stars', 'data-stars': String(n) });
    if (Kit.badge) Kit.badge.stars(s, n);
    return s;
  }
  function roadmap(box) {
    var C = window.COURSE;
    if (!C || !C.chapters) { box.textContent = 'Course data (window.COURSE) not found.'; return; }
    var parts = C.parts && C.parts.length ? C.parts : [{ id: null, title: '' }];
    box.textContent = '';
    parts.forEach(function (p, pi) {
      var chs = C.chapters.filter(function (c) { return p.id == null || c.part === p.id; });
      if (!chs.length) return;
      var sec = Kit.h('section', { class: 'k-part', 'aria-label': p.title || 'Chapters' });
      if (p.title) {
        sec.appendChild(Kit.h('h2', { class: 'k-part__title', id: p.id || null }, [Kit.h('span', null, 'Part ' + (pi + 1)), Kit.h('span', { lang: 'en', style: 'font:inherit;color:inherit;letter-spacing:inherit;text-transform:none' }, p.title)]));
        if (p.desc) sec.appendChild(Kit.h('p', { class: 'k-part__desc' }, p.desc));
      }
      var ul = Kit.h('ul', { class: 'k-cards' });
      chs.forEach(function (c) {
        var foot = (c.tags || []).map(function (t) { return Kit.h('span', { class: 'k-chip' }, t); });
        ul.appendChild(card(c.ready === false ? null : new URL(c.href, C.root).href,
          [Kit.h('span', { class: 'k-card__num' }, c.num), c.stars ? stars(c.stars) : null],
          c.title, c.blurb || c.vi, foot, c.ready === false, art(c.thumb)));
      });
      sec.appendChild(ul);
      box.appendChild(sec);
    });
  }
  function collection(box) {
    var H = window.HUB;
    if (!H || !H.pages) { box.textContent = 'Hub data (window.HUB) not found.'; return; }
    var want = box.getAttribute('data-k-collection') || '';
    box.textContent = '';
    var ul = Kit.h('ul', { class: 'k-cards' });
    H.pages.filter(function (p) { return !want || (p.section || 'main') === want; }).forEach(function (p) {
      var foot = (p.tags || []).map(function (t) { return Kit.h('span', { class: 'k-chip' }, t); });
      var li = card(new URL(p.href, H.root).href, [Kit.h('span', { class: 'k-card__num' }, p.kind || 'Page')], p.title, p.desc, foot, p.ready === false, art(p.thumb));
      ul.appendChild(li);
    });
    box.appendChild(ul);
  }
  return {
    init: function () { this.mount(document); },
    mount: function (root) {
      function blank(b) { return !b.children.length; }
      Kit.$$('[data-k-roadmap]', root).filter(blank).forEach(roadmap);
      Kit.$$('[data-k-collection]', root).filter(blank).forEach(collection);
    }
  };
});
