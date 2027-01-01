/* components/content.js — nội dung của trang nằm ở file JSON riêng; module này tải về và dựng thành markup của kit.
   Trang: <article class="k-article" data-k-content="../data/06-transformer.json">…</article>
   Khối dựng ra được chèn vào ĐẦU phần tử mang data-k-content; con có sẵn trong shell (ví dụ nav.k-pager) đứng sau.
   Bộ nạp (core/loader.js) gọi module này TRƯỚC khi quét trang, nên mọi module khác (glossary, math, toc, tabs, viz…) và
   hàng đợi KIT_READY chạy trên nội dung đã dựng. Xong phát sự kiện k:content-ready {mount, data}.
   An toàn: không innerHTML; chữ đi qua textContent; chỉ thẻ / thuộc tính trong danh sách trắng; href lạ (javascript:…) bị bỏ.
   Cần HTTP (fetch): file:// không chạy — trang hiện hướng dẫn mở qua python3 -m http.server.
   Định dạng JSON (mọi loại khối, cú pháp chữ trong dòng): common/ui/CONTENT-SCHEMA.md.
   Trang nhiều ngôn ngữ: "{lang}" trong đường dẫn đổi thành ngôn ngữ đang chọn (data/x-{lang}.json → data/x-en.json), chỉ tải file ấy.
   data-k-content-shape="tên": JSON là dữ liệu có cấu trúc riêng (danh sách bài học…), window.KIT_SHAPES[tên](data) → khối; gắn script của trang trước khi HTML đọc xong.
   Xuất: Kit.content.render(data, mount) → Promise, Kit.content.inline(str) → DocumentFragment, Kit.content.blocks(list) → DocumentFragment. */
Kit.define('content', function (Kit) {
  'use strict';

  /* ---------- chữ trong dòng ---------- */
  var SPECIAL = '\\*`[]{}|$';
  var SPANS = { en: ['span', { lang: 'en' }], small: ['small'], sub: ['sub'], sup: ['sup'], kbd: ['kbd'], mark: ['mark'], s: ['s'], q: ['q'], u: ['u'] };

  function el(tag, attrs) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { if (attrs[k] != null && attrs[k] !== false) e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); });
    return e;
  }
  function safeHref(h) {
    h = String(h).trim();
    if (/^[a-z][a-z0-9+.-]*:/i.test(h) && !/^(https?|mailto):/i.test(h)) return null;
    return h;
  }
  /** Chữ thường → node. Trình duyệt hay xuống dòng giữa dấu nối và chữ số ("GPT-/3", "5–/6"): cả cụm vào span.k-nb. Không chèn ký tự nào,
      nên chép, tìm trong trang, textContent giữ nguyên. Công thức để nguyên trong một nút chữ cho math.js. */
  var NB = /[\p{L}\p{N}.,%~≈]{1,16}(?:[-–]\d[\p{L}\p{N}.,%×]*)+/gu;
  function put(frag, s) {
    function add(t) { if (t) frag.appendChild(document.createTextNode(t)); }
    if (!/[-–]\d/.test(s)) { add(s); return; }
    var from = 0, tex = [], m, k;
    for (k = 0; k < s.length; k++) if (s[k] === '$' || s[k] === '\\') { var e = Kit.tex.end(s, k); if (e > 0) { tex.push([k, e]); k = e - 1; } }
    NB.lastIndex = 0;
    while ((m = NB.exec(s))) {
      var a = m.index, z = a + m[0].length;
      if (tex.some(function (t) { return a < t[1] && z > t[0]; })) continue;
      add(s.slice(from, a));
      frag.appendChild(el('span', { class: 'k-nb' })).textContent = m[0];
      from = z;
    }
    add(s.slice(from));
  }
  /** Đọc s từ i tới khi gặp chuỗi stop (không tính), dựng node vào frag. Trả chỉ số sau stop, hoặc -1 nếu hết chuỗi mà chưa gặp stop. */
  function parse(s, i, stop, frag) {
    var buf = '';
    function flush() { if (buf) { put(frag, buf); buf = ''; } }
    while (i < s.length) {
      if (stop && s.startsWith(stop, i)) { flush(); return i + stop.length; }
      var c = s[i], j, sub;
      if (c === '\\' && i + 1 < s.length) {
        var nx = s[i + 1];
        if (nx === '$') { flush(); frag.appendChild(el('span', { class: 'k-nomath' })).textContent = '$'; i += 2; continue; }   // \$ → dấu $ thường
        if (SPECIAL.indexOf(nx) >= 0) { buf += nx; i += 2; continue; }
        buf += c; i++; continue;
      }
      if (c === '$') {
        j = Kit.tex.end(s, i);                                            // luật $…$: core/tex.js
        if (j > 0) { buf += s.slice(i, j); i = j; continue; }            // TeX giữ nguyên chữ, math.js vẽ sau
        buf += c; i++; continue;
      }
      if (c === '\n') { flush(); frag.appendChild(el('br')); i++; continue; }
      if (c === '`') {
        j = s.indexOf('`', i + 1);
        if (j > i) { flush(); var code = el('code'); code.textContent = s.slice(i + 1, j); frag.appendChild(code); i = j + 1; continue; }
      }
      if (c === '*') {
        var strong = s[i + 1] === '*', mark = strong ? '**' : '*';
        sub = el(strong ? 'b' : 'em');
        j = parse(s, i + mark.length, mark, sub);
        if (j > 0 && sub.childNodes.length) { flush(); frag.appendChild(sub); i = j; continue; }
        buf += mark; i += mark.length; continue;
      }
      if (c === '[' && s[i + 1] === '[') {
        j = s.indexOf(']]', i + 2);
        if (j > 0) {
          var raw = s.slice(i + 2, j), bar = raw.indexOf('|');
          var key = bar >= 0 ? raw.slice(0, bar) : null, txt = bar >= 0 ? raw.slice(bar + 1) : raw;
          sub = el('span', { class: 'term', 'data-term': key != null ? key : Kit.slug(txt), lang: VI.test(txt) ? null : 'en' });
          parse(txt, 0, null, sub);
          flush(); frag.appendChild(sub); i = j + 2; continue;
        }
      }
      if (c === '[' && s[i + 1] === '^') {   // [^id]: số của một mục trong khối refs
        var cite = /^\[\^([\w-]+)\]/.exec(s.slice(i, i + 80));
        if (cite) { flush(); frag.appendChild(el('a', { class: 'k-cite', href: '#' + cite[1] })); i += cite[0].length; continue; }
      }
      if (c === '[') {
        sub = el('a');
        j = parse(s, i + 1, ']', sub);
        if (j > 0 && s[j] === '(') {
          var k = j + 1, href = '';
          while (k < s.length && s[k] !== ')') { if (s[k] === '\\' && s[k + 1] === ')') k++; href += s[k]; k++; }
          if (k < s.length) {
            var safe = safeHref(href);
            if (safe != null) {
              sub.setAttribute('href', safe);
              if (/^https?:/i.test(safe)) { sub.setAttribute('target', '_blank'); sub.setAttribute('rel', 'noopener'); }
            }
            flush(); frag.appendChild(sub); i = k + 1; continue;
          }
        }
        buf += c; i++; continue;
      }
      if (c === '{') {
        var m = /^\{(tip=((?:\\.|[^|\\])*)|\.[a-z][\w-]*(?:\.[a-z][\w-]*)*|[a-z]+)\|/i.exec(s.slice(i, i + 400));
        if (m && (m[2] != null || m[1][0] === '.' || SPANS[m[1]])) {
          if (m[2] != null) sub = el('abbr', { 'data-tip': m[2].replace(/\\(.)/g, '$1') });
          else if (m[1][0] === '.') sub = el('span', { class: m[1].slice(1).split('.').join(' ') });
          else sub = el(SPANS[m[1]][0], SPANS[m[1]][1]);
          j = parse(s, i + m[0].length, '}', sub);
          if (j > 0) { flush(); frag.appendChild(sub); i = j; continue; }
        }
        buf += c; i++; continue;
      }
      buf += c; i++;
    }
    flush();
    return stop ? -1 : i;
  }
  /** Chuỗi mini-markup → DocumentFragment. */
  function inline(s) {
    var frag = document.createDocumentFragment();
    if (s == null) return frag;
    parse(String(s), 0, null, frag);
    return frag;
  }
  function fill(node, text) { node.appendChild(inline(text)); return node; }
  /** Độ dài phần chữ người đọc thấy: bỏ TeX, code, dấu cú pháp, url của link. */
  function plain(s) {
    return Kit.tex.split(String(s == null ? '' : s)).map(function (p) { return p.tex != null ? ' ' : p.dollar ? '$' : p.text; }).join('').replace(/`[^`]*`/g, ' ').replace(/\]\([^)]*\)/g, ']')
      .replace(/\{(?:tip=(?:\\.|[^|\\])*|\.[\w.-]+|[a-z]+)\|/gi, ' ').replace(/\[\[[^\]|]*\|/g, ' ').replace(/[*[\]{}\\]/g, '').trim();
  }
  /** Tiêu đề không có dấu tiếng Việt trên trang tiếng Việt → lang="en" (trình đọc màn hình đọc đúng giọng). Đã có lang thì giữ. */
  var VI = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  function autoLang(node, text) {
    if (node.hasAttribute('lang') || !/^vi\b/i.test(document.documentElement.lang)) return node;
    var t = plain(text).normalize('NFC');
    if (/[a-z]{2}/i.test(t) && !VI.test(t)) node.setAttribute('lang', 'en');
    return node;
  }

  /* ---------- thẻ, thuộc tính được phép (khối "el") ---------- */
  var TAGS = ('div span p section article aside header footer nav figure figcaption h1 h2 h3 h4 h5 h6 ul ol li dl dt dd ' +
    'table thead tbody tfoot tr td th caption colgroup col details summary dialog pre code b strong i em small sub sup kbd ' +
    'mark s u q abbr br hr a blockquote cite time button img').split(' ');
  var ATTRS = ('id class lang title role dir hidden open colspan rowspan scope type href target rel datetime alt src width height ' +
    'start reversed tabindex').split(' ');
  function setAttrs(e, attrs) {
    if (!attrs) return e;
    Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      v = v === true ? '' : String(v);
      var ok = ATTRS.indexOf(k) >= 0 || /^(data|aria)-[a-z0-9_.-]+$/.test(k) || k === 'style';
      if (!ok) { console.warn('Kit.content: attribute dropped', k); return; }
      if (k === 'style' && !/^\s*(--[\w-]+\s*:\s*[^;{}<>"]+;?\s*)+$/.test(v)) { console.warn('Kit.content: style must only set --custom-properties', v); return; }
      if ((k === 'href' || k === 'src') && (v = safeHref(v)) == null) { console.warn('Kit.content: unsafe URL dropped'); return; }
      if (k === 'type' && e.tagName !== 'BUTTON') return;
      e.setAttribute(k, v);
    });
    return e;
  }
  function cls() { return Array.prototype.filter.call(arguments, Boolean).join(' ') || null; }
  /** Thuộc tính chung mọi khối: id, class (thêm), attrs. */
  function common(e, b) {
    if (b.id) e.id = b.id;
    if (b.class) b.class.split(/\s+/).forEach(function (c) { if (c) e.classList.add(c); });
    setAttrs(e, b.attrs);
    return e;
  }

  /* ---------- khối ---------- */
  var LEVEL = { 1: 'Basics', 2: 'Deeper', 3: 'Expert' };
  function blocks(list, parent) {
    parent = parent || document.createDocumentFragment();
    (list || []).forEach(function (b) { var n = block(b); if (n) parent.appendChild(n); });
    return parent;
  }
  /** Thân của một khối: mảng khối, hoặc chuỗi (= một đoạn <p>). */
  function body(v, parent) {
    if (v == null) return parent;
    return blocks(typeof v === 'string' ? [v] : v, parent);
  }
  function heading(tag, b) {
    var h = common(el(tag), b);
    if (b.toc) h.setAttribute('data-toc', b.toc);
    if (b.tocSkip) h.setAttribute('data-k-toc-skip', '');
    if (b.lang) h.setAttribute('lang', b.lang);
    return fill(autoLang(h, b.text), b.text);
  }
  function list(tag, b) {
    var l = common(el(tag), b);
    (b.items || []).forEach(function (it) {
      var li = el('li');
      if (typeof it === 'string') fill(li, it);
      else { common(li, it); if (it.on) li.classList.add('is-on'); if (it.text != null) fill(li, it.text); body(it.blocks, li); }
      l.appendChild(li);
    });
    return l;
  }
  /* Ảnh: {src, alt, width, height}. */
  function image(o) { return setAttrs(el('img', { loading: 'lazy' }), { src: o.src, alt: o.alt || '', width: o.width, height: o.height }); }
  function caption(o) {
    if (o.caption == null && o.source == null) return null;
    var c = fill(el('figcaption'), o.caption);
    if (o.source != null) { c.appendChild(document.createTextNode(' ')); c.appendChild(fill(el('small', { class: 'k-figure__src' }), o.source)); }
    return c;
  }
  function figure(b) {
    var f = common(el('figure', { class: 'k-figure', 'data-n': b.n, 'data-zoom': b.zoom === false ? 'off' : null }), b);
    if (b.images) f.appendChild(b.images.reduce(function (s, o) { var g = s.appendChild(el('figure')), c = caption(o); g.appendChild(image(o)); if (c) g.appendChild(c); return s; }, el('div', { class: 'k-figure__set' })));
    else f.appendChild(image(b));
    var c = caption(b);
    if (c) f.appendChild(c);
    return f;
  }
  /* Khung chung của các bài tập: câu hỏi, phần làm bài (part: một hoặc nhiều phần tử), giải thích. */
  function ask(b, name, attrs, part) {
    var q = common(el('div', { class: 'k-quiz ' + name }), b);
    Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] != null) q.setAttribute(k, attrs[k]); });
    q.appendChild(fill(el('p', { class: 'k-quiz__q' }), b.q));
    [].concat(part || []).forEach(function (p) { q.appendChild(p); });
    if (b.explain != null) q.appendChild(body(b.explain, el('div', { class: 'k-quiz__explain' })));
    return q;
  }
  function pairs(name, list) {
    return (list || []).reduce(function (l, p) { var li = l.appendChild(el('li')); li.appendChild(fill(el('b'), p[0])); li.appendChild(fill(el('span'), p[1])); return l; }, el('ul', { class: name }));
  }
  function cell(tag, c, isNum) {
    var o = (c && typeof c === 'object') ? c : { text: c };
    var td = common(el(o.th ? 'th' : tag), o);
    if (o.num != null ? o.num : isNum) td.classList.add('num');
    if (o.value != null) td.setAttribute('data-value', o.value);
    if (o.sort) td.setAttribute('data-sort', o.sort);
    if (o.colspan) td.setAttribute('colspan', o.colspan);
    if (o.rowspan) td.setAttribute('rowspan', o.rowspan);
    if (o.label) td.setAttribute('data-label', o.label);
    if (o.mark) td.setAttribute('data-mark', o.mark);
    if (o.blocks) body(o.blocks, td); else fill(td, o.text == null ? '' : String(o.text));
    return td;
  }
  /** Cột chữ dài (có ô thân > 24 ký tự): ô mang .k-cell-text, CSS giữ bề rộng đọc được trên màn hẹp. Ô chỉ có một công thức ngắn:
      .k-cell-math; mã, khoảng năm, tỷ số ngắn (BQ-1, 2000-01, 7–2): .k-cell-code. Cả hai không bẻ dòng. */
  function raw(c) { return String((c && typeof c === 'object' ? c.text : c) == null ? '' : (c && typeof c === 'object' ? c.text : c)); }
  function textCols(rows) {
    var out = [];
    rows.forEach(function (r) { (Array.isArray(r) ? r : r.cells).forEach(function (c, i) { if (plain(raw(c)).length > 24) out[i] = true; }); });
    return out;
  }
  function table(b) {
    var t = common(el('table', { class: cls('k-table', (b.variants || []).map(function (v) { return 'k-table--' + v; }).join(' ')) }), b);
    if (b.sort) t.setAttribute('data-k-sort', '');
    if (b.filter) t.setAttribute('data-k-filter', b.filter === true ? '' : b.filter);
    var stack = (b.variants || []).indexOf('stack') >= 0, num = b.num || [], wide = textCols(b.rows || []);
    var heads = b.head ? (Array.isArray(b.head[0]) ? b.head : [b.head]) : [];
    if (heads.length) {
      var th = el('thead');
      heads.forEach(function (r) { var tr = el('tr'); r.forEach(function (c, i) {
        var h = tr.appendChild(cell('th', c, num.indexOf(i) >= 0));
        if (wide[i] && heads.length === 1) h.classList.add('k-cell-text');
      }); th.appendChild(tr); });
      t.appendChild(th);
    }
    var tb = el('tbody');
    (b.rows || []).forEach(function (r) {
      var o = Array.isArray(r) ? { cells: r } : r, tr = common(el('tr'), o);
      if (o.hl) tr.classList.add('is-hl');
      if (o.bad) tr.classList.add('is-bad');
      o.cells.forEach(function (c, i) {
        var td = tr.appendChild(cell('td', c, num.indexOf(i) >= 0));
        if (wide[i] && !td.classList.contains('num')) td.classList.add('k-cell-text');
        if (/^\s*\$[^$]{1,40}\$\s*$/.test(raw(c))) td.classList.add('k-cell-math');
        var say = plain(raw(c));
        if (say.length <= 20 && /(\d|[A-Z])[-–]\d/.test(say)) td.classList.add('k-cell-code');
        if (stack && i && heads.length === 1 && !td.hasAttribute('data-label') && raw(heads[0][i])) td.setAttribute('data-label', plain(raw(heads[0][i])));
      });
      tb.appendChild(tr);
    });
    t.appendChild(tb);
    if (b.caption != null) t.appendChild(fill(el('caption'), b.caption));
    if (!b.sheet) { var w = el('div', { class: 'k-tablewrap', 'data-k-scroll-x': '' }); w.appendChild(t); return w; }
    var sheet = el('div', { class: cls('k-sheet', b.sheet === 'flow' ? 'k-sheet--flow' : null) });
    if (b.sheetStyle) setAttrs(sheet, { style: b.sheetStyle });
    var sc = el('div', { class: 'k-sheet__scroll' });
    sc.appendChild(t); sheet.appendChild(sc);
    return sheet;
  }
  function details(b) {
    var d = common(el('details', { class: cls('k-details', b.deep ? 'k-details--deep' : null) }), b);
    if (b.open) d.setAttribute('open', '');
    // Tiêu đề nằm trong một span: summary là flex, chữ và công thức để rời sẽ thành nhiều cột. Chip ở cuối vẫn là con của summary.
    var s = d.appendChild(el('summary')), t = s.appendChild(fill(el('span', { class: 'k-details__title' }), b.summary));
    autoLang(t, b.summary);
    while (t.lastElementChild && t.lastElementChild === t.lastChild && /(^| )k-(chip|level)( |$)/.test(t.lastChild.className)) s.insertBefore(t.lastChild, t.nextSibling);
    d.appendChild(body(b.blocks, el('div', { class: 'k-details__body' })));
    return d;
  }
  function viz(b) {
    var f = common(el('figure', { class: 'k-viz' }), b);
    var head = el('header', { class: 'k-viz__head' });
    var h3 = el('h3', { class: 'k-viz__title', 'data-k-toc-skip': '' });
    h3.appendChild(fill(el('span', { class: 'k-label' }), b.label || Kit.t('Interactive')));
    autoLang(fill(h3, b.title), b.title);
    head.appendChild(h3);
    head.appendChild(el('template', { 'data-k-slot': 'head' }));
    f.appendChild(head);
    if (b.goal != null) {
      var g = el('p', { class: 'k-viz__goal' });
      g.appendChild(fill(el('b'), Kit.t('Goal.')));
      g.appendChild(document.createTextNode(' '));
      f.appendChild(fill(g, b.goal));
    }
    var layout = b.layout || (b.body ? ['body', 'stage', 'ui'] : ['stage', 'ui']);
    layout.forEach(function (part) {
      if (part === 'stage') f.appendChild(el('div', { class: cls('k-viz__stage', b.stageClass), 'data-stage': '' }));
      else if (part === 'body') f.appendChild(body(b.body, el('div', { class: 'k-viz__body' })));
      else f.appendChild(el('template', { 'data-k-slot': part }));
    });
    // Lời đổi theo trạng thái của hình (ghi chú dưới bảng, thông báo khi trống…): JSON giữ chữ, JS lấy bằng V.ui.text(fig, key).
    Object.keys(b.texts || {}).forEach(function (k) {
      var t = el('template', { 'data-k-text': k });
      t.content.appendChild(inline(b.texts[k]));
      f.appendChild(t);
    });
    var cap = el('figcaption', { class: 'k-viz__caption' });
    body(b.caption, cap);
    if (b.alt != null) cap.appendChild(details({ summary: Kit.t('Text version'), blocks: typeof b.alt === 'string' ? [b.alt] : b.alt }));
    f.appendChild(cap);
    return f;
  }

  /* Chỗ gắn component tự dựng từ dữ liệu: tên → thẻ. */
  var MOUNT = { 'glossary-list': 'div', roadmap: 'div', index: 'nav', 'read-mark': 'div' };
  var THINK = { ask: 'I ask', think: 'I think', see: 'I see', decide: 'I decide' };
  var R = {
    p: function (b) { return fill(common(el('p'), b), b.text); },
    inline: function (b) { return inline(b.text); },
    h2: function (b) { return heading('h2', b); },
    h3: function (b) { return heading('h3', b); },
    h4: function (b) { return heading('h4', b); },
    ul: function (b) { return list('ul', b); },
    ol: function (b) { return list('ol', b); },
    section: function (b) {
      var s = common(el('section', { class: 'k-section' }), b);
      var head = el('div', { class: 'k-section__head' });
      if (b.level) head.appendChild(fill(el('span', { class: 'k-level k-level--' + b.level }), b.levelLabel || Kit.t(LEVEL[b.level])));
      head.appendChild(heading('h2', { text: b.title, toc: b.toc, id: b.titleId }));
      s.appendChild(head);
      return body(b.blocks, s);
    },
    hero: function (b) {
      var h = common(el('header', { class: 'k-hero' }), b);
      if (b.eyebrow) {
        var e = el('p', { class: 'k-eyebrow' });
        (Array.isArray(b.eyebrow) ? b.eyebrow : [b.eyebrow]).forEach(function (x, i) {
          if (i) e.appendChild(el('span', { class: 'k-meta__sep', 'aria-hidden': 'true' }));
          e.appendChild(fill(el('span'), x));
        });
        h.appendChild(e);
      }
      h.appendChild(fill(el('h1', { lang: b.titleLang === undefined ? (Kit.langs ? null : 'en') : b.titleLang }), b.title));
      if (b.vi != null) h.appendChild(fill(el('p', { class: 'k-hero__vi' }), b.vi));
      if (b.lead != null) h.appendChild(fill(el('p', { class: 'k-hero__lead' }), b.lead));
      if (b.asOf) h.appendChild(el('p', { class: 'k-hero__as-of', lang: 'en', 'data-k-as-of': b.asOf }));
      if (b.meta) {
        var m = el('div', { class: 'k-meta' }), parts = [];
        if (b.meta.stars != null) parts.push(el('span', { class: 'k-stars', 'data-stars': b.meta.stars, 'data-label': b.meta.starsLabel }));
        if (b.meta.readtime) parts.push(el('span', { 'data-k-readtime': '' }));
        (b.meta.items || []).forEach(function (x) { parts.push(fill(el('span'), x)); });
        parts.forEach(function (x, i) { if (i) m.appendChild(document.createTextNode(' ')); m.appendChild(x); });
        h.appendChild(m);
      }
      if (b.actions) h.appendChild(body(b.actions, el('div', { class: 'k-hero__actions' })));
      return body(b.blocks, h);
    },
    tldr: function (b) {
      var a = common(el('aside', { class: 'k-tldr', 'aria-label': b.ariaLabel || b.label || 'TL;DR' }), b);
      a.appendChild(fill(el('span', { class: 'k-tldr__label' }), b.label || 'TL;DR'));
      if (b.big != null) a.appendChild(fill(el('p', { class: 'k-tldr__big' }), b.big));
      if (b.items) a.appendChild(list('ul', { items: b.items }));
      return body(b.blocks, a);
    },
    callout: function (b) {
      var c = common(el('div', { class: cls('k-callout', b.kind ? 'k-callout--' + b.kind : null) }), b);
      if (b.title != null) c.appendChild(autoLang(fill(el('p', { class: 'k-callout__title' }), b.title), b.title));
      return body(b.blocks, c);
    },
    compare: function (b) {
      var c = common(el('div', { class: 'k-compare' }), b);
      (b.items || []).forEach(function (it) {
        c.appendChild(body(it.blocks, common(el('div', { class: it.kind ? 'k-compare__' + it.kind : null }), it)));
      });
      return c;
    },
    flow: function (b) {
      var items = b.items || [];
      // 4 bước chữ dài: có mũi tên thì một cột dọc, không thì 2×2, thay vì bốn cột hẹp. Tên bước đã là số / năm, hoặc danh sách không theo thứ tự (không mũi tên): không đánh số lại.
      var numbered = b.numbered != null ? b.numbered : !!b.arrows && !items.every(function (it) { return /^\d/.test(it.title || ''); });
      var o = common(el('ol', { class: cls('k-flow', b.arrows ? 'k-flow--arrows' : null, numbered ? null : 'k-flow--plain') }), b);
      items.forEach(function (it) {
        var li = common(el('li', { class: it.on ? 'is-on' : null }), it);
        if (it.title != null) li.appendChild(fill(el('b'), it.title));
        if (it.text != null) { if (it.title != null) fill(li, it.text); else li.appendChild(fill(el('span'), it.text)); }
        o.appendChild(body(it.blocks, li));
      });
      if (items.length === 4 && Array.prototype.some.call(o.children, function (li) { return li.textContent.length > 120; })) o.classList.add(b.arrows ? 'k-flow--rows' : 'k-flow--pairs');
      return o;
    },
    defs: function (b) {
      var d = common(el('dl', { class: b.plain ? null : 'k-defs' }), b);
      (b.items || []).forEach(function (p) { d.appendChild(fill(el('dt'), p[0])); d.appendChild(fill(el('dd'), p[1])); });
      return d;
    },
    /* Các ô có nhãn: mỗi mục [nhãn, chữ | khối], hoặc {label, blocks, key: true} (ô ý chính, chữ to). */
    slots: function (b) {
      var d = common(el('dl', { class: 'k-slots' }), b);
      (b.items || []).forEach(function (it) {
        var o = Array.isArray(it) ? { label: it[0], blocks: it[1] } : it, row = d.appendChild(common(el('div', { class: o.key ? 'is-key' : null }), o));
        row.appendChild(fill(el('dt'), o.label));
        body(o.blocks, row.appendChild(el('dd')));
      });
      return d;
    },
    /* Một mục trong loạt cùng khuôn: số, tên (h3; level: 4 thì h4), tên gốc, thân, các ô có nhãn. id nằm ở tiêu đề: link tới là tới đúng tên. */
    entry: function (b) {
      var e = common(el('article', { class: 'k-entry' }), { class: b.class, attrs: b.attrs }), h = e.appendChild(el('header', { class: 'k-entry__head' }));
      if (b.no != null) h.appendChild(fill(el('span', { class: 'k-entry__no' }), b.no));
      h.appendChild(heading(b.level === 4 ? 'h4' : 'h3', { id: b.id, text: b.title, toc: b.toc, tocSkip: b.tocSkip }));
      if (b.alt != null) h.appendChild(autoLang(fill(el('span', { class: 'k-entry__alt' }), b.alt), b.alt));
      body(b.blocks, e);
      if (b.slots) e.appendChild(R.slots({ items: b.slots }));
      if (b.more) e.appendChild(details({ summary: b.more.summary, blocks: (b.more.blocks || []).concat(b.more.slots ? [{ type: 'slots', items: b.more.slots }] : []) }));
      return e;
    },
    /* Dòng suy nghĩ: mỗi bước {kind, text}; nhãn theo tiếng của trang, đổi bằng label. */
    think: function (b) {
      var o = common(el('ol', { class: 'k-think' }), b);
      (b.items || []).forEach(function (it) {
        var kind = THINK[it.kind] ? it.kind : 'think';
        if (kind !== it.kind) console.warn('Kit.content: think: kind is ask, think, see or decide, not', it.kind);
        var li = o.appendChild(el('li', { class: 'k-think__' + kind }));
        li.appendChild(fill(el('span', { class: 'k-think__label' }), it.label || Kit.t(THINK[kind])));
        li.appendChild(fill(el('p'), it.text));
      });
      return o;
    },
    /* Dải ô đơn vị: runs [[tone, số ô]…] theo đúng thứ tự; số đếm của từng nhóm tự cộng. */
    units: function (b) {
      var f = common(el('figure', { class: 'k-units' }), b), sum = {}, box = f.appendChild(el('div', { class: 'k-units__in' }));
      if (b.cols) f.style.setProperty('--cols', +b.cols);
      var grid = box.appendChild(el('div', { class: 'k-units__fit' })).appendChild(el('div', { class: 'k-units__grid', role: 'img' }));
      (b.runs || []).forEach(function (r) { sum[r[0]] = (sum[r[0]] || 0) + r[1]; for (var i = 0; i < r[1]; i++) grid.appendChild(el('i', { 'data-tone': r[0] })); });
      grid.setAttribute('aria-label', (b.label ? b.label + ': ' : '') + (b.groups || []).map(function (g) { return (sum[g.tone] || 0) + ' ' + plain(g.label); }).join(', '));
      var key = box.appendChild(el('ul', { class: 'k-units__key' }));
      (b.groups || []).forEach(function (g) {
        var li = key.appendChild(el('li', { 'data-tone': g.tone }));
        li.appendChild(el('b')).textContent = sum[g.tone] || 0;
        li.appendChild(fill(el('span'), g.label));
        if (g.note != null) li.appendChild(fill(el('small'), g.note));
      });
      if (b.caption != null) f.appendChild(body(b.caption, el('figcaption')));
      return f;
    },
    /* Hàng token: mỗi mục là chữ, [chữ, id], hoặc {text, id, color, state, kind}. Không ghi color, state, kind thì màu xoay vòng c1…c5. */
    tokens: function (b) {
      var d = common(el('div', { class: cls('k-tokens', b.below ? 'k-tokens--ids' : null), role: b.label ? 'group' : null, 'aria-label': b.label }), b);
      (b.items || []).forEach(function (it, i) {
        var o = Array.isArray(it) ? { text: it[0], id: it[1] } : typeof it === 'object' ? it : { text: it }, c = o.color || (o.state || o.kind ? null : 'c' + (i % 5 + 1));
        var t = d.appendChild(el('span', { class: cls('k-token', o.kind && 'k-token--' + o.kind, o.state && 'is-' + o.state), style: c && /^[\w-]+$/.test(c) ? '--c: var(--' + c + ')' : null }));
        t.appendChild(document.createTextNode(o.text));      // token giữ từng ký tự, không đọc cú pháp
        if (o.id != null) t.appendChild(el('small')).textContent = o.id;
      });
      return d;
    },
    mount: function (b) {
      if (!Object.prototype.hasOwnProperty.call(MOUNT, b.name)) { console.warn('Kit.content: mount: name is ' + Object.keys(MOUNT).join(', ') + ', not', b.name); return null; }
      var m = el(MOUNT[b.name], { 'aria-label': b.label });
      m.setAttribute('data-k-' + b.name, b.variant || '');
      return common(m, b);
    },
    /* Phần: gom vài section của trang dài. Số thứ tự điền ở parts(), sau khi dựng cả bài. */
    part: function (b) {
      var d = common(el('div', { class: 'k-part', 'data-title': b.toc || b.title }), b), h = d.appendChild(el('div', { class: 'k-part__head' }));
      h.appendChild(el('span', { class: 'k-part__n' }));
      h.appendChild(el('span', { class: 'k-segs k-part__segs', 'aria-hidden': 'true' }));
      h.appendChild(autoLang(fill(el('p', { class: 'k-part__title' }), b.title), b.title));
      if (b.desc != null) String(b.desc).split('\n').forEach(function (t) { h.appendChild(fill(el('p', { class: 'k-part__desc' }), t)); });
      return body(b.blocks, d);
    },
    math: function (b) {
      var p = common(el('p'), b);
      p.appendChild(document.createTextNode('$$' + b.tex + '$$'));
      return p;
    },
    formula: function (b) {
      var f = common(el('div', { class: 'k-formula' }), b);
      if (b.label != null) f.appendChild(fill(el('p', { class: 'k-label k-formula__label' }), b.label));
      [].concat(b.tex).forEach(function (x) { f.appendChild(el('div', { class: 'k-formula__tex' })).appendChild(document.createTextNode('$$' + x + '$$')); });
      if (b.legend) f.appendChild(R.defs({ plain: true, class: 'k-formula__legend', items: b.legend }));
      [].concat(b.say == null ? [] : b.say).forEach(function (x) { f.appendChild(fill(el('p', { class: 'k-formula__say' }), x)); });
      return f;
    },
    table: table,
    tree: function (b) {
      var t = common(el('div', { class: cls('k-tree', b.card === false ? null : 'k-tree--card', (b.variants || []).map(function (v) { return 'k-tree--' + v; }).join(' ')), 'aria-label': b.label || Kit.t('Files'),
        'data-k-filter': b.filter === true ? 'Filter files…' : b.filter || null, 'data-k-multi': !!b.multi, 'data-k-store': b.store }), b);
      (function level(items, parent) {
        var ul = parent.appendChild(el('ul'));
        (items || []).forEach(function (x) {
          if (typeof x === 'string') x = { name: x };
          var li = ul.appendChild(el('li', { 'data-open': !!x.open, 'data-on': !!x.on, 'data-badge': x.badge, 'data-tone': x.tone, 'data-icon': x.icon, 'data-k-panel': x.panel }));
          var href = x.href != null ? safeHref(x.href) : null;
          (href != null ? li.appendChild(el('a', { href: href })) : li).appendChild(document.createTextNode(x.name));   // tên file giữ từng ký tự, không đọc cú pháp
          if (x.note != null) li.appendChild(fill(el('small'), x.note));
          if (x.children) level(x.children, li);
        });
      })(b.items, t);
      return t;
    },
    tabs: function (b) {
      var t = common(el('div', { class: 'k-tabs' }), b);
      if (b.default != null) t.setAttribute('data-k-tab-default', b.default);
      var l = el('div', { class: 'k-tabs__list' });
      (b.tabs || []).forEach(function (x) { l.appendChild(fill(el('button', { class: 'k-tabs__tab' }), x.label)); });
      t.appendChild(l);
      (b.tabs || []).forEach(function (x) { t.appendChild(body(x.blocks, el('div', { class: 'k-tabs__panel', id: x.id }))); });
      return t;
    },
    stepper: function (b) {
      var s = common(el('div', { class: 'k-stepper', 'aria-label': b.label }), b);
      var o = el('ol', { class: 'k-stepper__steps' });
      (b.steps || []).forEach(function (x) {
        var li = el('li', { class: 'k-stepper__step' });
        li.appendChild(autoLang(fill(el('h4', { class: 'k-stepper__title' }), x.title), x.title));   // cấp tiêu đề chỉnh lại theo ngữ cảnh: levels()
        o.appendChild(body(x.blocks != null ? x.blocks : x.text, li));
      });
      s.appendChild(o);
      return s;
    },
    details: details,
    code: function (b) {
      var pre = common(el('pre'), b), c = el('code', { class: b.lang ? 'language-' + b.lang : null });
      c.textContent = b.text;
      pre.appendChild(c);
      return pre;
    },
    papers: function (b) {
      var w = common(el('div', { class: 'k-papers' }), b);
      (b.items || []).forEach(function (p) {
        var a = common(el('article', { class: 'k-paper' }), p);
        var y = fill(el('div', { class: 'k-paper__year' }), String(p.year));
        if (p.venue != null) y.appendChild(fill(el('small'), p.venue));
        a.appendChild(y);
        var d = el('div');
        var link = el('a', { href: safeHref(p.href), target: '_blank', rel: 'noopener', lang: p.lang === undefined ? 'en' : p.lang });
        d.appendChild(el('h3', { class: 'k-paper__title' })).appendChild(fill(link, p.title));
        if (p.authors != null) d.appendChild(fill(el('p', { class: 'k-paper__authors', lang: p.authorsLang === undefined ? 'en' : p.authorsLang }), p.authors));
        if (p.gist != null) d.appendChild(fill(el('p', { class: 'k-paper__gist' }), p.gist));
        if (p.chips || p.notes || p.chapter) {
          var tags = el('div', { class: 'k-paper__tags' });
          (p.chips || []).forEach(function (c) {
            var o = typeof c === 'string' ? { text: c } : c;
            tags.appendChild(fill(el('span', { class: cls('k-chip', o.variant ? o.variant.split(' ').map(function (v) { return 'k-chip--' + v; }).join(' ') : null) }), o.text));
          });
          if (p.notes) tags.appendChild(fill(el('button', { class: 'k-btn k-btn--sm', type: 'button', 'data-k-open': p.notes }), p.notesLabel || Kit.t('Paper notes')));
          if (p.chapter) {
            var ch = typeof p.chapter === 'string' ? { href: p.chapter } : p.chapter;
            tags.appendChild(fill(el('a', { class: 'k-btn k-btn--sm', href: safeHref(ch.href) }), ch.label || Kit.t('Read chapter →')));
          }
          d.appendChild(tags);
        }
        a.appendChild(d);
        w.appendChild(a);
      });
      return w;
    },
    modal: function (b) {
      var d = common(el('dialog', { class: cls('k-modal', b.center ? 'k-modal--center' : null) }), b);
      var p = el('div', { class: 'k-modal__panel' });
      var h = el('div', { class: 'k-modal__head' });
      h.appendChild(fill(el('h2', { class: 'k-modal__title' }), b.title));
      p.appendChild(h);
      p.appendChild(body(b.blocks, el('div', { class: 'k-modal__body' })));
      d.appendChild(p);
      return d;
    },
    quiz: function (b) {
      var q = common(el('div', { class: cls('k-quiz', (b.multi || Array.isArray(b.correct)) && 'k-multi') }), b);
      q.appendChild(fill(el('p', { class: 'k-quiz__q' }), b.q));
      var ul = el('ul', { class: 'k-quiz__opts' });
      var ok = [].concat(b.correct);
      (b.options || []).forEach(function (o, i) {
        var btn = el('button', { class: 'k-quiz__opt', 'data-correct': ok.indexOf(i) >= 0 ? '' : null });
        ul.appendChild(el('li')).appendChild(fill(btn, o));
      });
      q.appendChild(ul);
      if (b.explain != null) q.appendChild(body(b.explain, el('div', { class: 'k-quiz__explain' })));
      return q;
    },
    figure: figure,
    quote: function (b) {
      var f = common(el('figure', { class: cls('k-quote', b.variant && 'k-quote--' + b.variant) }), b), bq = f.appendChild(el('blockquote', { lang: b.lang }));
      [].concat(b.text).forEach(function (t) { bq.appendChild(fill(el('p'), t)); });
      if (b.vi) bq.appendChild(fill(el('p', { class: 'k-quote__vi', lang: 'vi' }), b.vi));
      var c = el('figcaption');
      [['b', b.by], ['cite', b.work], ['span', b.where]].forEach(function (p) { if (p[1] != null) c.appendChild(fill(el(p[0]), p[1])); });
      if (c.childNodes.length) f.appendChild(c);
      return f;
    },
    refs: function (b) {
      var l = common(el('ol', { class: b.notes ? 'k-notes' : 'k-refs' }), b);
      (b.items || []).forEach(function (it) { var li = l.appendChild(el('li')); if (Array.isArray(it)) it = { id: it[0], text: it[1] }; common(li, it); fill(li, it.text); });
      return l;
    },
    media: function (b) {
      var f = common(el('figure', { class: 'k-media' }), b), src = [].concat(b.src || []).map(safeHref).filter(Boolean), m;
      if (b.embed) {
        setAttrs(f, { 'data-k-embed': b.embed, 'data-id': b.videoId, 'data-title': b.title });
        if (b.poster) f.appendChild(setAttrs(el('img'), { src: b.poster, alt: b.title || '' }));
      } else {
        m = f.appendChild(el(b.kind === 'audio' ? 'audio' : 'video', { controls: true, preload: b.kind === 'audio' ? 'metadata' : 'none', 'aria-label': b.title }));
        if (b.kind !== 'audio') { m.setAttribute('playsinline', ''); if (b.poster && safeHref(b.poster)) m.setAttribute('poster', safeHref(b.poster)); }
        if (b.length) f.setAttribute('data-length', b.length);
        src.forEach(function (s) { m.appendChild(el('source', { src: s })); });
      }
      if (b.caption != null) f.appendChild(fill(el('figcaption'), b.caption));
      if (b.script) f.appendChild(b.script.reduce(function (l, r) { l.appendChild(fill(el('li', { 'data-t': r[0] }), r[1])); return l; }, el('ol', { class: 'k-media__text' })));
      return f;
    },
    'before-after': function (b) {
      var f = common(el('figure', { class: 'k-ba', 'data-start': b.start }), b);
      [['before', b.before], ['after', b.after]].forEach(function (p) { f.setAttribute('data-' + p[0], p[1].label); f.appendChild(image(p[1])); });
      if (b.caption != null) f.appendChild(fill(el('figcaption'), b.caption));
      return f;
    },
    numeric: function (b) {
      return ask(b, 'k-numeric', { 'data-answer': b.answer, 'data-tol': b.tol, 'data-unit': b.unit, 'data-units': b.units && [].concat(b.units).join(', '), 'data-show': b.show });
    },
    match: function (b) { return ask(b, 'k-match', null, pairs('k-match__pairs', b.pairs)); },
    order: function (b) {
      return ask(b, 'k-order', { 'data-from': b.from, 'data-to': b.to }, (b.items || []).reduce(function (l, it) {
        it = Array.isArray(it) ? it : [it];
        l.appendChild(fill(el('li', { 'data-note': it[1] }), it[0])); return l;
      }, el('ol', { class: 'k-order__items' })));
    },
    /* "She {{went}} home": chữ trong {{…}} là đáp án, các cách viết khác ngăn bằng |. */
    cloze: function (b) {
      return ask(b, 'k-cloze', { 'data-bank': b.bank ? '' : null, 'data-extra': b.extra && b.extra.join('|'), 'data-accents': b.accents }, [].concat(b.text).map(function (t) {
        var p = el('p', { class: 'k-cloze__text', lang: b.lang });
        String(t).split(/\{\{(.+?)\}\}/).forEach(function (s, i) { if (i % 2) p.appendChild(el('span', { class: 'k-blank', 'data-answer': s })); else fill(p, s); });
        return p;
      }));
    },
    flashcards: function (b) { return ask(b, 'k-flash', null, pairs('k-flash__cards', b.cards)); },
    exercise: function (b) {
      var s = common(el('section', { class: 'k-exercise' }), b);
      if (b.title) s.appendChild(fill(autoLang(el('h3', { class: 'k-exercise__title', 'data-k-toc-skip': '' }), b.title), b.title));
      return blocks(b.blocks, s);
    },
    viz: viz,
    'data-figure': function (b) {   // hình dựng từ dữ liệu (component ngành, labelled): khối viz + class + JSON
      var f = viz(b), data = el('script', { type: 'application/json' });
      if (/^[a-z][a-z0-9-]*$/.test(b.name || '')) f.classList.add('k-' + b.name); else console.warn('Kit.content: data-figure needs a "name"', b);
      data.textContent = JSON.stringify(b.data || {});
      f.insertBefore(data, f.querySelector('.k-viz__stage').nextSibling);
      return f;
    },
    chart: function (b) {   // biểu đồ từ số liệu (chart.js): mọi trường trừ lời đi thẳng vào spec
      var f = common(el('figure', { class: 'k-chart', 'data-k-chart': b.chart || 'bar', 'data-src': b.src }), b), spec = {};
      Object.keys(b).forEach(function (k) { if (!/^(type|chart|id|class|attrs|caption|src)$/.test(k)) spec[k] = b[k]; });
      if (b.src) Object.keys(spec).forEach(function (k) { f.setAttribute('data-' + k.replace(/[A-Z]/g, function (c) { return '-' + c.toLowerCase(); }), spec[k] === true ? '' : spec[k]); });
      else { var data = el('script', { type: 'application/json' }); data.textContent = JSON.stringify(spec); f.appendChild(data); }
      if (b.caption != null) f.appendChild(body(b.caption, el('figcaption')));
      return f;
    },
    el: function (b) {
      var tag = String(b.tag || 'div').toLowerCase();
      if (TAGS.indexOf(tag) < 0) { console.warn('Kit.content: tag not allowed', tag); return null; }
      var e = setAttrs(el(tag), b.attrs);
      if (b.class) e.className = b.class;
      if (b.id) e.id = b.id;
      if (b.text != null) fill(e, b.text);
      if (b.raw != null) e.appendChild(document.createTextNode(b.raw));
      return blocks(b.blocks, e);
    }
  };
  function block(b) {
    if (b == null) return null;
    if (typeof b === 'string') return fill(el('p'), b);
    var f = R[b.type];
    if (!f) { console.warn('Kit.content: unknown block type', b.type); return null; }
    try { return f(b); } catch (e) {   // một khối viết sai không kéo cả trang theo
      console.error('Kit.content: a "' + b.type + '" block' + (b.id ? ' #' + b.id : '') + ' could not be built and was left out:', e);
      return null;
    }
  }
  /* Trường bắt buộc của từng loại khối; chỉ core/lint.js đọc (lúc mở ở máy). 'a|b': có một trong hai. */
  var NEED = {
    p: ['text'], h2: ['text'], h3: ['text'], h4: ['text'], ul: ['items'], ol: ['items'], section: ['id', 'title', 'blocks'], hero: ['title'], tldr: ['big|items|blocks'],
    callout: ['blocks'], compare: ['items'], flow: ['items'], defs: ['items'], think: ['items'], slots: ['items'], entry: ['title'], units: ['runs', 'groups'], tokens: ['items'], mount: ['name'], part: ['id', 'title', 'blocks'], math: ['tex'], formula: ['tex'], table: ['rows'], tree: ['items'], tabs: ['tabs'], stepper: ['steps'],
    details: ['summary', 'blocks'], code: ['text'], papers: ['items'], modal: ['id', 'title', 'blocks'], quiz: ['q', 'options', 'correct'], figure: ['src|images'], quote: ['text'],
    refs: ['items'], media: ['src|embed'], 'before-after': ['before', 'after'], numeric: ['q', 'answer'], match: ['pairs'], order: ['items'], cloze: ['text'], flashcards: ['cards'],
    exercise: ['blocks'], viz: ['id', 'title'], 'data-figure': ['name', 'title', 'data'], chart: ['rows|src|series|values']
  };

  /* ---------- tải + dựng ---------- */
  function message(mount, text) {
    var box = el('div', { class: 'k-callout k-callout--danger', role: 'alert' });
    box.appendChild(fill(el('p', { class: 'k-callout__title' }), Kit.t('Content not loaded')));
    box.appendChild(fill(el('p'), text));
    mount.insertBefore(box, mount.firstChild);
  }
  /** Tiêu đề bước của stepper lấy cấp theo ngữ cảnh: một cấp dưới tiêu đề gần nhất phía trước (h2 → h3, h3 → h4…), để thứ tự
      tiêu đề không nhảy cấp. Mặc định h4 (khi đứng sau h3). */
  function levels(root) {
    var last = 1;
    Array.prototype.forEach.call(root.querySelectorAll('h1, h2, h3, h4, h5, h6'), function (h) {
      var n = +h.tagName[1];
      if (!h.classList.contains('k-stepper__title')) { last = n; return; }
      var want = Math.min(6, last + 1);
      if (want === n) return;
      var r = document.createElement('h' + want);
      Array.prototype.forEach.call(h.attributes, function (a) { r.setAttribute(a.name, a.value); });
      while (h.firstChild) r.appendChild(h.firstChild);
      h.parentNode.replaceChild(r, h);
    });
    return root;
  }
  /** Đánh số các phần (khối part): "Part 2 of 5" và dải đoạn. */
  function parts(root) {
    var all = root.querySelectorAll('.k-part');
    Array.prototype.forEach.call(all, function (p, i) {
      p.querySelector('.k-part__n').textContent = Kit.t('Part {n} of {total}', { n: i + 1, total: all.length });
      var bar = p.querySelector('.k-part__segs');
      bar.style.setProperty('--n', all.length);
      for (var k = 0; k < all.length; k++) bar.appendChild(el('i', { class: k <= i ? 'is-good' : null }));
    });
    return root;
  }
  /* TeX ở đầu bài (hero, TL;DR): chữ TeX thô dài khác công thức đã vẽ, hiện ra rồi mới vẽ là cả trang nhảy. Ẩn bài tới khi vẽ xong, lâu nhất 1 giây. */
  function hold(frag, mount) {
    if (window.katex || !Kit.tex || !Array.prototype.slice.call(frag.children, 0, 3).some(function (e) { return Kit.tex.scan(e).math; })) return;
    function show() { mount.classList.remove('k-math-wait'); }
    mount.classList.add('k-math-wait');
    Kit.lib('katex').then(function () { Kit.ready(function (K) { K.math.ready.then(function () { return document.fonts.ready; }).then(show, show); }); }, show);
    setTimeout(show, 1000);
  }
  /** "values": { khoá: chữ }: viết {{khoá}} ở mọi chỗ trong file, kể cả trong dữ liệu của hình; đổi một con số chỉ sửa một chỗ. */
  function fillIn(data) {
    var v = data && !Array.isArray(data) && data.values; if (!v) return data;
    return (function walk(x) {
      if (typeof x === 'string') return x.indexOf('{{') < 0 ? x : x.replace(/\{\{(\w+)\}\}/g, function (all, k) { if (v[k] == null) { console.warn('Kit.content: no value "' + k + '" in "values"'); return all; } return v[k]; });
      if (Array.isArray(x)) return x.map(walk);
      if (x && typeof x === 'object') { var o = {}; Object.keys(x).forEach(function (k) { o[k] = k === 'values' && x === data ? v : walk(x[k]); }); return o; }
      return x;
    })(data);
  }
  function render(data, mount) {
    data = fillIn(data);
    var w = Kit.lint && Kit.lint.json(data, NEED), d = w ? w.data : data, frag = parts(levels(blocks(Array.isArray(d) ? d : d.blocks)));
    if (w) w.report();
    hold(frag, mount);
    mount.insertBefore(frag, mount.firstChild);
    mount.removeAttribute('aria-busy');
    Kit.emit('content-ready', { mount: mount, data: data });
    if (location.hash && Kit.anchor) Kit.anchor.start(4000);
    return Promise.resolve(mount);
  }
  function read(src) {
    return fetch(src, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + src); return r.json(); });
  }
  function shaped(data, mount) {
    var shape = mount.getAttribute('data-k-content-shape'), fn = shape && (window.KIT_SHAPES || {})[shape];
    if (shape && !fn) throw new Error('window.KIT_SHAPES.' + shape + ' is missing');
    return fn ? fn(data) : data;
  }
  function load(mount) {
    var src = mount.getAttribute('data-k-content').replace('{lang}', Kit.lang);
    mount.setAttribute('aria-busy', 'true');
    if (location.protocol === 'file:') {
      message(mount, Kit.t('This page loads its text from {src}, which browsers block on file://. Serve the repo over HTTP: run {cmd} at the repo root, then open {url}.',
        { src: '{en|' + src.replace(/[\\*`[\]{}|$]/g, '\\$&') + '}', cmd: '`python3 -m http.server`', url: '`http://localhost:8000/`' }));
      mount.removeAttribute('aria-busy');
      return Promise.resolve();
    }
    return read(src)
      .then(function (data) { return render(shaped(data, mount), mount); })
      .catch(function (e) {
        console.error('Kit.content:', e);
        message(mount, Kit.t('Could not load {src}. Reload the page; if it persists, check the file exists and is valid JSON.', { src: '`' + src.replace(/`/g, '') + '`' }));
        mount.removeAttribute('aria-busy');
      });
  }
  var api = { inline: inline, blocks: blocks, block: block, render: render, load: load, read: read, shaped: shaped, renderers: R };
  api.init = function (doc) {
    return Promise.all(Array.prototype.map.call((doc || document).querySelectorAll('[data-k-content]'), load));
  };
  return api;
});
