/* components/markdown.js — đọc file .md của repo thành trang, một nguồn duy nhất (CSS: css/components/markdown.css).
   Viết: <div data-k-markdown="common/ui/README.md"></div>  (đường dẫn tính từ trang; cần HTTP).
   Phân tích bằng marked, lọc bằng DOMPurify (khai ở js/core/libs.js). Thư viện hỏng: hiện chữ thô; tải file hỏng: báo lỗi kèm link.
   Không giữ các module khác lại: dựng xong mới gọi Kit.mount (khối code, bảng) và dựng lại mục lục.
   Tuỳ chọn, ô tìm, quy ước trong file .md: common/ui/README.md, mục Markdown.
   Xuất: Kit.markdown.render(mount) → Promise, reveal(id), find(text). Phát k:markdown-ready {mount}. */
Kit.define('markdown', function (Kit) {
  'use strict';
  var CODE = { html: 'HTML', js: 'JavaScript', javascript: 'JavaScript', json: 'JSON', css: 'CSS', python: 'Python', sh: 'Shell', bash: 'Shell', md: 'Markdown' };
  var docs = [];          // { mount, url, prefix }
  var query = '', wired = false, mentions = false;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  /* Chữ để tìm: bỏ dấu, đ → d, chữ thường. */
  function fold(s) { return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); }
  function hash() { try { return decodeURIComponent(location.hash.slice(1)); } catch (e) { return ''; } }

  function register(mount) {
    if (mount._kMd) return mount._kMd;
    var src = mount.getAttribute('data-k-markdown');
    // kit-reference.html?field=biology: đọc tài liệu của ngành thay cho file chung (data-k-md-field="…/{field}/README.md").
    var field = mount.getAttribute('data-k-md-field') && new URLSearchParams(location.search).get('field');
    if (field && /^[a-z][a-z-]*$/.test(field)) src = mount.getAttribute('data-k-md-field').replace('{field}', field);
    var d = mount._kMd = { mount: mount, src: src, url: new URL(src, location.href), prefix: mount.getAttribute('data-k-md-prefix') || '' };
    if (!mount.id) mount.id = d.prefix + Kit.slug(src.split('/').pop().replace(/\.md$/i, ''));
    mount.classList.add('k-md', 'k-nomath');   // $…$ trong tài liệu là chữ, không phải công thức
    docs.push(d);
    return d;
  }

  /* ---------- .md → DOM ---------- */
  function parse(text) {
    var md = new window.marked.Marked({ gfm: true });
    md.use({ renderer: {
      // Tiêu đề: <!-- #id #id-khác --> thành data-md-ids.
      heading: function (t) {
        var ids = [];
        (t.text.replace(/`[^`]*`/g, '').match(/<!--[\s\S]*?-->/g) || []).forEach(function (c) {
          (c.match(/#[\w-]+/g) || []).forEach(function (id) { ids.push(id.slice(1)); });
        });
        return '<h' + t.depth + (ids.length ? ' data-md-ids="' + ids.join(' ') + '"' : '') + '>' + this.parser.parseInline(t.tokens) + '</h' + t.depth + '>\n';
      },
      code: function (t) { return '<pre data-lang="' + esc((t.lang || '').split(/\s/)[0]) + '"><code>' + esc(t.text) + '</code></pre>\n'; },
      // HTML trong .md không chạy: chú thích bỏ, phần còn lại hiện thành chữ.
      html: function (t) { return /^\s*(<!--[\s\S]*?-->\s*)+$/.test(t.text) ? '' : esc(t.text); }
    } });
    return document.importNode(window.DOMPurify.sanitize(md.parse(text), {
      RETURN_DOM_FRAGMENT: true,
      FORBID_TAGS: ['style', 'form', 'input', 'button', 'textarea', 'select', 'dialog', 'video', 'audio'],
      FORBID_ATTR: ['style', 'class']
    }), true);
  }

  function code(frag) {
    Kit.$$('pre', frag).forEach(function (pre) {
      var lang = pre.getAttribute('data-lang') || '';
      pre.removeAttribute('data-lang');
      var box = Kit.h('div', { class: 'k-codeblock', 'data-label': CODE[lang] || lang || 'Text' });
      pre.parentNode.insertBefore(box, pre);
      box.appendChild(pre);
    });
  }

  /* Code trong ô bảng: không bẻ sau dấu gạch của tên ngắn (--/accent-strong); tên dài hơn 17 chữ và dấu / vẫn bẻ được, bảng không rộng ra. */
  function hyphens(t) {
    Kit.$$('td code', t).forEach(function (c) {
      if (c.children.length || c.textContent.indexOf('-') < 0) return;
      var parts = c.textContent.split(/([^\s\/]*-[^\s\/]*)/);
      c.textContent = '';
      parts.forEach(function (p, i) { if (p) c.appendChild(i % 2 && p.length <= 17 ? Kit.h('span', { class: p.slice(0, 2) === '--' ? 'k-nb k-nb--token' : 'k-nb' }, p) : document.createTextNode(p)); });
    });
  }

  function tables(frag) {
    Kit.$$('table', frag).forEach(function (t) {
      t.className = 'k-table k-table--compact';
      hyphens(t);
      var head = t.tHead ? Array.prototype.map.call(t.tHead.rows[0].cells, function (th) { th.setAttribute('scope', 'col'); return th; }) : [];
      var wide = [];
      Array.prototype.forEach.call(t.tBodies, function (b) {
        Array.prototype.forEach.call(b.rows, function (r) {
          Array.prototype.forEach.call(r.cells, function (c, i) { if (c.textContent.length > 24) wide[i] = true; });
        });
      });
      if (head.length > 1) Array.prototype.forEach.call(t.tBodies, function (b) {
        Array.prototype.forEach.call(b.rows, function (r) {
          Array.prototype.forEach.call(r.cells, function (c, i) { if (wide[i]) c.classList.add('k-cell-text'); });
        });
      });
      var sheet = Kit.h('div', { class: 'k-sheet k-md__sheet' }), scroll = Kit.h('div', { class: 'k-sheet__scroll' });
      t.parentNode.insertBefore(sheet, t);
      sheet.appendChild(scroll);
      scroll.appendChild(t);
    });
  }

  /* Bảng hàm của Kit.viz (cột đầu "Helper", hoặc "File" + "Functions"): mỗi hàm một neo #v-tên, trỏ tới ô của nó. */
  function helpers(frag, d) {
    Kit.$$('table', frag).forEach(function (t) {
      var th = t.tHead ? Array.prototype.map.call(t.tHead.rows[0].cells, function (c) { return c.textContent.trim(); }) : [];
      var col = th[0] === 'Helper' ? 0 : th[0] === 'File' && /^(Functions|Hàm)$/.test(th[1]) ? 1 : -1;
      if (col < 0) return;
      Kit.$$('tbody tr', t).forEach(function (r) {
        Kit.$$('code', r.cells[col]).forEach(function (c) {
          var before = c.previousSibling, m = /^(?:V\.)?([a-z]\w*)(?=[(. ]|$)/i.exec(c.textContent);
          if (!m || (before && !/[,.]\s*$/.test(before.textContent))) return;
          var id = d.prefix + 'v-' + m[1].toLowerCase();
          if (taken[id] || document.getElementById(id)) return;
          taken[id] = 1;
          c.parentNode.insertBefore(Kit.h('span', { class: 'k-md__alias', id: id }), c);
        });
      });
    });
  }

  /* Link tương đối tính theo vị trí file .md. Link tới file .md đang đọc trên trang → neo trong trang. */
  function links(frag, d) {
    var source = d.mount.getAttribute('data-k-md-source');
    Kit.$$('a[href]', frag).forEach(function (a) {
      var raw = a.getAttribute('href');
      if (raw.charAt(0) === '#') { a.setAttribute('href', '#' + d.prefix + raw.slice(1)); return; }
      var u;
      try { u = new URL(raw, d.url); } catch (e) { a.removeAttribute('href'); return; }
      if (!/^(https?|file|mailto):$/.test(u.protocol)) { a.removeAttribute('href'); return; }
      var other = docs.filter(function (o) { return o.url.origin === u.origin && o.url.pathname === u.pathname; })[0];
      if (other) { a.setAttribute('href', '#' + (u.hash ? other.prefix + u.hash.slice(1) : other.mount.id)); return; }
      if (source && /\.md$/i.test(u.pathname) && u.href.indexOf(Kit.root) === 0) { a.setAttribute('href', new URL(u.href.slice(Kit.root.length), source).href); return; }
      a.setAttribute('href', u.href);
      if (/^https?:$/.test(u.protocol) && u.origin !== location.origin) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener'); }
    });
  }

  function demos(frag) {
    Kit.$$('p', frag).forEach(function (p) {
      var first = p.firstChild;
      if (!first || first.nodeType !== 3 || first.data.indexOf('Demo:') !== 0) return;
      p.className = 'k-md__demo';
      p.lang = 'en';
      var label = Kit.h('span', { class: 'k-label' }, 'Demo'), as = Kit.$$('a', p);
      p.textContent = '';
      p.appendChild(label);
      as.forEach(function (a) { a.className = 'k-btn k-btn--sm'; p.appendChild(a); });
    });
  }

  var VI = /[ăâđêôơưàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i;
  var taken = {};
  function claim(id) {
    var out = id, n = 2;
    while (taken[out] || document.getElementById(out)) out = id + '-' + n++;
    taken[out] = 1;
    return out;
  }
  /* "Tên — file.css, file.js": tên lớn, file chữ nhỏ; id từ <!-- #… --> hoặc slug của tên; mục lục chỉ ghi tên. */
  function heading(h, d) {
    var split = null;
    Array.prototype.some.call(h.childNodes, function (n) {
      var i = n.nodeType === 3 ? n.data.indexOf(' — ') : -1;
      if (i < 0) return false;
      split = n.splitText(i);
      split.data = split.data.slice(3);
      return true;
    });
    if (split) {
      var files = Kit.h('span', { class: 'k-md__files' });
      h.insertBefore(files, split);
      while (files.nextSibling) files.appendChild(files.nextSibling);
    }
    var name = Array.prototype.filter.call(h.childNodes, function (n) { return n.nodeName !== 'SPAN'; })
      .map(function (n) { return n.textContent; }).join('').replace(/\s+/g, ' ').trim();
    var ids = (h.getAttribute('data-md-ids') || '').split(' ').filter(Boolean);
    h.removeAttribute('data-md-ids');
    if (!ids.length) ids = [Kit.slug(name)];
    h.id = claim(d.prefix + ids[0]);
    h.setAttribute('data-toc', name);
    if (!VI.test(name.normalize('NFC'))) h.lang = 'en';
    var alias = ids.slice(1);
    var slug = Kit.slug(name);
    if (alias.indexOf(slug) < 0 && ids[0] !== slug) alias.push(slug);
    alias.forEach(function (a) {
      var id = d.prefix + a;
      if (taken[id] || document.getElementById(id)) return;   // neo phụ trùng thì bỏ
      taken[id] = 1;
      h.insertBefore(Kit.h('span', { class: 'k-md__alias', id: id }), h.firstChild);
    });
    h.insertBefore(Kit.h('a', { class: 'k-anchor', href: '#' + h.id, 'aria-label': Kit.t('Link to this section') }, '#'), Kit.$(':scope > .k-md__files', h));
  }

  /* Mỗi tiêu đề và phần của nó thành một section lồng nhau (ô tìm ẩn / hiện theo section). */
  function nest(frag, d) {
    var out = document.createDocumentFragment(), stack = [{ depth: 1, el: out }];
    var first = frag.firstElementChild;
    if (first && first.tagName === 'H1') first.remove();   // trang đã có h1
    Array.prototype.slice.call(frag.childNodes).forEach(function (n) {
      var m = n.nodeType === 1 && /^H([2-4])$/.exec(n.tagName);
      if (m) {
        var depth = +m[1];
        while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
        var sec = Kit.h('section', { class: 'k-md__sec k-md__sec--' + depth });
        heading(n, d);
        sec.appendChild(n);
        stack[stack.length - 1].el.appendChild(sec);
        stack.push({ depth: depth, el: sec });
      } else stack[stack.length - 1].el.appendChild(n);
    });
    return out;
  }

  function build(d, text) {
    var frag = parse(text);
    code(frag);
    tables(frag);
    helpers(frag, d);
    links(frag, d);
    demos(frag);
    return nest(frag, d);
  }

  function render(mount) {
    var d = register(mount);
    if (d.done) return d.done;
    mount.setAttribute('aria-busy', 'true');
    var text = fetch(d.url.href, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    });
    /* CDN chậm quá 4 giây: hiện chữ thô trước, thư viện tới thì dựng lại. */
    var libs = Promise.all([Kit.lib('marked', { timeout: 4000 }), Kit.lib('dompurify', { timeout: 4000 })]).then(function () { return true; }, function (e) {
      if (e.timeout) Promise.all([Kit.lib('marked', { timeout: 0 }), Kit.lib('dompurify', { timeout: 0 })]).then(function () { return d.done; })
        .then(function () { d.done = null; return render(mount); }).then(function () { reveal(hash()); }, function () { /* đã báo */ });
      return false;
    });
    d.done = Promise.all([text, libs]).then(function (got) {
      mount.textContent = '';
      if (got[1]) mount.appendChild(build(d, got[0]));
      else raw(d, got[0]);
    }).catch(function (e) {
      console.error('Kit.markdown: ' + d.src + ': ' + e.message);
      fail(d, Kit.t(location.protocol === 'file:' ? 'Open it over HTTP (python3 -m http.server) to read it as a page.' : 'The file could not be loaded.'));
    }).then(function () {
      mount.removeAttribute('aria-busy');
      return Kit.mount(mount);
    }).then(function () {
      Kit.emit('markdown-ready', { mount: mount });
      return mount;
    });
    return d.done;
  }
  function fileLink(d) { return Kit.h('a', { href: d.url.href }, d.src.split('/').pop()); }
  function fail(d, why) {
    d.mount.textContent = '';
    d.mount.appendChild(Kit.h('div', { class: 'k-callout k-callout--danger', role: 'alert' }, [
      Kit.h('p', { class: 'k-callout__title', }, Kit.t('Content not loaded')),
      Kit.h('p', null, [why + ' ' + Kit.t('Source file:') + ' ', fileLink(d), '.'])]));
  }
  function raw(d, text) {
    d.mount.appendChild(Kit.h('div', { class: 'k-callout k-callout--warn', role: 'status' },
      Kit.h('p', null, [Kit.t('Markdown renderer could not load; showing the source of') + ' ', fileLink(d), '.'])));
    d.mount.appendChild(Kit.h('pre', { class: 'k-md__raw', tabindex: '0' }, text));
  }

  /* ---------- tab, mục lục, neo ---------- */
  /* Tiêu đề trong tab đang ẩn hoặc bị ô tìm ẩn không vào mục lục. */
  function toc() {
    docs.forEach(function (d) {
      var panel = d.mount.closest('.k-tabs__panel');
      if (panel) panel.toggleAttribute('data-k-toc-skip', panel.hidden);
      Kit.$$('.k-md__sec', d.mount).forEach(function (s) { s.toggleAttribute('data-k-toc-skip', s.hidden); });
    });
    if (Kit.toc && Kit.toc.rebuild) Kit.toc.rebuild();
  }
  function showTab(el) {
    var panel = el.closest('.k-tabs__panel');
    if (!panel || !panel.hidden || !Kit.tabs) return;
    var root = panel.closest('.k-tabs');
    var panels = Kit.$$('.k-tabs__panel', root).filter(function (p) { return p.closest('.k-tabs') === root; });
    Kit.tabs.select(root, panels.indexOf(panel));
  }
  /* Mở tab chứa neo, bỏ lọc nếu neo đang bị ẩn, rồi cuộn tới. */
  function reveal(id) {
    var el = id && document.getElementById(id);
    if (!el || !docs.some(function (d) { return d.mount === el || d.mount.contains(el); })) return false;
    if (query && el.closest('.k-md [hidden]')) find('');
    showTab(el);
    Kit.$$('.k-md__alias.is-target').forEach(function (n) { n.classList.remove('is-target'); });
    if (el.closest('td')) el.classList.add('is-target');   // nền cho tên hàm vừa nhảy tới
    var to = el.classList.contains('k-md__alias') ? el.closest('tr') || el.parentNode : el;
    // Nhảy rất xa thì không cuộn mượt qua cả chục nghìn px.
    to.scrollIntoView({ behavior: Math.abs(to.getBoundingClientRect().top) > 4 * innerHeight ? 'instant' : 'auto' });
    return true;
  }

  /* ---------- ô tìm ---------- */
  function ownNodes(sec) {
    return Array.prototype.filter.call(sec.children, function (c, i) { return i > 0 && !c.classList.contains('k-md__sec'); });
  }
  function hit(text, terms) { return terms.every(function (t) { return text.indexOf(t) >= 0; }); }
  /* Bảng dài trong mục khớp nhờ nội dung: chỉ giữ hàng khớp. */
  function rows(sec, terms) {
    ownNodes(sec).forEach(function (node) {
      Kit.$$('.k-md__note', node).forEach(function (n) { n.remove(); });
      Kit.$$('tbody', node).forEach(function (tb) {
        var all = Array.prototype.slice.call(tb.rows);
        all.forEach(function (r) { r.hidden = false; });
        if (!terms || all.length < 6) return;
        var yes = all.filter(function (r) { return terms.some(function (t) { return fold(r.textContent).indexOf(t) >= 0; }); });
        if (!yes.length || yes.length === all.length) return;
        all.forEach(function (r) { r.hidden = yes.indexOf(r) < 0; });
        node.appendChild(Kit.h('p', { class: 'k-md__note', lang: 'en' }, 'Showing ' + yes.length + ' of ' + all.length + ' rows'));
      });
    });
  }
  /* Chữ của riêng tiêu đề (tên, file, id, neo phụ). */
  function headText(h) { return fold(h.textContent + ' ' + h.id + ' ' + Kit.$$('.k-md__alias', h).map(function (a) { return a.id; }).join(' ')); }
  /* Một mục hiện khi nó khớp, cha của nó khớp ở tiêu đề, hoặc có mục con hiện. titles: chỉ tính khớp ở tiêu đề. */
  function visit(sec, terms, forced, titles, out) {
    var h = sec.firstElementChild;
    var head = headText(h);
    var own = ownNodes(sec);
    var headHit = !!terms && hit(head, terms);
    var bodyHit = !!terms && (headHit || hit(head + ' ' + fold(own.map(function (n) { return n.textContent; }).join(' ')), terms));
    var hits = titles ? headHit : bodyHit;
    var child = false;
    Kit.$$(':scope > .k-md__sec', sec).forEach(function (s) { if (visit(s, terms, forced || headHit, titles, out)) child = true; });
    var show = !terms || forced || hits;
    sec.hidden = !(show || child);
    own.forEach(function (n) { n.hidden = !show; });
    rows(sec, terms && !forced && !headHit && hits ? terms : null);
    if (hits) out.count++;
    else if (bodyHit && !forced) out.more++;
    if (headHit && !forced) out.heads.push(h);
    return !sec.hidden;
  }
  /* Tô chữ khớp bằng CSS Custom Highlight (không sửa DOM); trình duyệt không hỗ trợ thì thôi. */
  function mark(terms) {
    if (!window.CSS || !CSS.highlights || !window.Highlight) return;
    CSS.highlights.delete('k-md-find');
    if (!terms) return;
    var hl = new Highlight(), n = 0;
    docs.forEach(function (d) {
      var walk = document.createTreeWalker(d.mount, NodeFilter.SHOW_TEXT), node;
      while ((node = walk.nextNode()) && n < 500) {
        var s = node.data, flat = '', map = [];
        for (var i = 0; i < s.length; i++) { var f = fold(s[i]); for (var k = 0; k < f.length; k++) map.push(i); flat += f; }
        terms.forEach(function (t) {
          for (var at = flat.indexOf(t); at >= 0; at = flat.indexOf(t, at + t.length)) {
            var r = document.createRange();
            r.setStart(node, map[at]); r.setEnd(node, map[at + t.length - 1] + 1);
            hl.add(r); n++;
          }
        });
      }
    });
    CSS.highlights.set('k-md-find', hl);
  }
  /* Có tiêu đề khớp thì chỉ hiện các mục ấy (gõ "modal" ra mục Modal, không ra mọi chỗ nhắc tới nó); nút "mentions" hiện cả phần còn lại. */
  function find(text) {
    var next = fold(text || '').trim();
    if (next !== query) mentions = false;
    query = next;
    var terms = query ? query.split(/\s+/) : null;
    var titles = !!terms && !mentions && docs.some(function (d) {
      return Kit.$$('.k-md__sec', d.mount).some(function (s) { return hit(headText(s.firstElementChild), terms); });
    });
    var heads = [], total = 0, more = 0;
    Kit.$$('[data-k-md-find]').forEach(function (i) {
      if (fold(i.value).trim() !== query) i.value = text || '';
      var x = i.parentElement && Kit.$('.k-search__clear', i.parentElement);
      if (x) x.hidden = !i.value;
    });
    docs.forEach(function (d) {
      var out = { count: 0, more: 0, heads: [] };
      d.mount.classList.toggle('is-filtering', !!terms);
      Array.prototype.forEach.call(d.mount.children, function (c) {
        if (c.classList.contains('k-md__sec')) visit(c, terms, false, titles, out);
        else if (!c.classList.contains('k-md__none')) c.hidden = !!terms;
      });
      var none = Kit.$(':scope > .k-md__none', d.mount);
      if (terms && !out.count) { if (!none) d.mount.appendChild(Kit.h('p', { class: 'k-md__none', lang: 'en' }, 'No matches in this file.')); }
      else if (none) none.remove();
      Kit.$$('[data-k-md-count="' + d.mount.id + '"]').forEach(function (c) { c.textContent = terms ? String(out.count) : ''; });
      total += out.count;
      more += out.more;
      heads = heads.concat(out.heads);
    });
    Kit.$$('[data-k-md-status]').forEach(function (box) {
      box.textContent = '';
      box.hidden = !terms;
      if (!terms) return;
      box.appendChild(Kit.h('span', null, total ? total + (total === 1 ? ' section' : ' sections') : 'No matches'));
      heads.slice(0, 8).forEach(function (h) { box.appendChild(Kit.h('a', { class: 'k-chip k-chip--outline', href: '#' + h.id }, h.getAttribute('data-toc'))); });
      if (more) box.appendChild(Kit.h('button', { class: 'k-btn k-btn--sm k-btn--ghost', type: 'button', onclick: function () { mentions = true; find(text); } },
        '+' + more + (more === 1 ? ' mention' : ' mentions')));
    });
    mark(terms);
    toc();
  }

  function wire() {
    if (wired) return;
    wired = true;
    var t = 0;
    document.addEventListener('input', function (e) {
      if (!e.target.matches || !e.target.matches('[data-k-md-find]')) return;
      var v = e.target.value, el = e.target;
      clearTimeout(t);
      t = setTimeout(function () {
        find(v);
        // Đang đọc giữa trang mà kết quả ngắn lại: đưa đầu kết quả lên ngay dưới thanh tìm.
        var bar = el.closest('.k-mdbar'), root = bar && bar.parentElement;
        if (root && root.getBoundingClientRect().top < 0) root.scrollIntoView({ behavior: 'instant' });
      }, 90);
    });
    document.addEventListener('keydown', function (e) {
      var input = Kit.$('[data-k-md-find]');
      if (!input) return;
      if (e.key === 'Escape' && e.target === input && input.value) { e.preventDefault(); input.value = ''; find(''); return; }
      if (e.key !== '/' || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || Kit.$('dialog[open]')) return;
      if (e.target.matches && e.target.matches('input, textarea, select, [contenteditable]')) return;
      e.preventDefault();
      input.focus();
    });
    Kit.on('search', function (ev) { if (!ev.value && query && ev.input.matches('[data-k-md-find]')) find(''); });   // nút xoá, Esc của .k-search
    addEventListener('hashchange', function () { reveal(hash()); });
    // Link trỏ đúng neo đang có trên địa chỉ: không có hashchange.
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (a && a.getAttribute('href') === location.hash && reveal(hash())) e.preventDefault();
    });
    Kit.on('tabs', function (ev) {
      if (!docs.some(function (d) { return ev.el.contains(d.mount); })) return;
      toc();
      if (ev.el.getBoundingClientRect().top < 0) ev.el.scrollIntoView({ behavior: 'instant' });
    });
  }

  function start(root) {
    var mounts = Kit.$$('[data-k-markdown]', root).filter(function (m) { return !m._kMd; });
    if (!mounts.length) return null;
    mounts.forEach(register);          // trước khi dựng: link giữa các file cần biết đủ file
    wire();
    return Promise.all(mounts.map(render)).then(function () {
      Kit.ready(function () {
        var input = Kit.$('[data-k-md-find]');
        if (input && input.value) find(input.value); else toc();
        if (reveal(hash()) && Kit.anchor) Kit.anchor.start(3000);
      });
    });
  }
  return {
    render: render, reveal: reveal, find: find,
    // Không trả Promise: thanh trên, theme… không phải đợi file .md và CDN.
    init: function () { start(document); },
    mount: function (root) { start(root); }
  };
});
