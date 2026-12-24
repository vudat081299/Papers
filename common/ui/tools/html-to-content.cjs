#!/usr/bin/env node
/* common/ui/tools/html-to-content.cjs — bản nháp đầu khi tách nội dung khỏi một trang HTML cũ: đọc phần tử mount (mặc định article.k-article,
   không có thì main), đổi từng khối thành JSON theo common/ui/CONTENT-SCHEMA.md, tách điều khiển của hình viz thành đoạn JS.
   Chạy (từ gốc repo, không cần server):
     node common/ui/tools/html-to-content.cjs <trang.html> <ra.json> [--shell <shell.html>] [--ui <viz-ui.js>] [--mount "<selector>"] [--src <đường-json-trong-shell>]
   - <ra.json>: nội dung. Khối nào khớp đúng khuôn component thì ra dạng gọn (section, callout, table, quiz, viz…); còn lại ra "el"
     (thẻ + class + thuộc tính) — vẫn đúng, chỉ dài hơn. Đọc lại và gọn hoá bằng tay nếu muốn.
   - --shell: ghi bản HTML chỉ còn khung (mount rỗng có data-k-content, giữ nav.k-pager). Không ghi đè trang gốc trừ khi trỏ đúng nó.
   - --ui: ghi đoạn Kit.viz.ui(...) cho từng hình (nút, thanh trượt, readout lấy nguyên từ HTML cũ) để dán vào đầu hàm của js/chNN-*.js.
   - --mount: selector của mount khi không phải article.k-article (ví dụ "div.k-article"); --shell tìm đúng thẻ đó trong nguồn
     (thẻ cùng tên thứ n, bỏ qua chú thích HTML), không lấy thẻ cùng tên đầu tiên của file.
   - --src: giá trị data-k-content trong shell (mặc định: đường tương đối từ shell tới <ra.json>).
   Xong phải kiểm: common/ui/tools/snapshot-text.cjs trước / sau + common/ui/tools/compare-snapshots.cjs sạch. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

function arg(name, def) { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : def; }

/* ======== chạy trong trình duyệt ======== */
function convert({ html, mountSel }) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const mount = doc.querySelector(mountSel || 'article.k-article') || doc.querySelector('main');
  const warnings = [];
  const ui = {};
  const KEEP_IN_SHELL = e => e.matches('[data-k-pager]');
  const LEVEL = { 1: 'Basics', 2: 'Deeper', 3: 'Expert' };
  const SPECIAL = '\\*`[]{}|$';
  const BLOCK_TAGS = new Set('ADDRESS ARTICLE ASIDE BLOCKQUOTE DETAILS DIALOG DIV DL DD DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION SUMMARY TABLE THEAD TBODY TFOOT TR TD TH CAPTION UL'.split(' '));
  class NotInline extends Error {}

  const cls = e => Array.from(e.classList);
  const attrs = (e, skip = ['class']) => { const o = {}; for (const a of e.attributes) if (!skip.includes(a.name)) o[a.name] = a.value; return o; };
  const keys = e => Array.from(e.attributes).map(a => a.name).filter(n => n !== 'class');
  const only = (e, allowed) => keys(e).every(k => allowed.includes(k));
  const kids = e => Array.from(e.childNodes).filter(n => n.nodeType === 1 || (n.nodeType === 3 && n.textContent.trim()));
  const elKids = e => Array.from(e.children);
  const isWs = n => n.nodeType === 3 && !n.textContent.trim();

  function mathEnd(s, i) {
    if (s[i + 1] === '$') { const j = s.indexOf('$$', i + 2); return j < 0 ? -1 : j + 2; }
    for (let k = i + 1; k < s.length; k++) { if (s[k] === '\\') { k++; continue; } if (s[k] === '$') return k === i + 1 ? -1 : k + 1; }
    return -1;
  }
  function esc(t) {
    t = t.replace(/[ \t\n\r\f]+/g, ' ');
    let out = '';
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === '\\' && t[i + 1] === '$') { out += '\\$'; i++; continue; }
      if (c === '$') { const j = mathEnd(t, i); if (j > 0) { out += t.slice(i, j); i = j - 1; continue; } out += '$'; continue; }
      if (c === '\\') { out += SPECIAL.includes(t[i + 1] || '') ? '\\\\' : '\\'; continue; }
      if ('*`[]{}'.includes(c)) { out += '\\' + c; continue; }
      out += c;
    }
    return out;
  }
  const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64) || 'section';
  const SPANS = { SMALL: 'small', SUB: 'sub', SUP: 'sup', KBD: 'kbd', MARK: 'mark', S: 's', Q: 'q', U: 'u' };

  /** Node → chuỗi mini-markup; ném NotInline nếu không biểu diễn được đúng. */
  function inl(n) {
    if (n.nodeType === 3) return esc(n.textContent);
    if (n.nodeType === 8) return '';
    if (n.nodeType !== 1) throw new NotInline();
    const t = n.tagName, ks = keys(n), c = cls(n);
    const inner = () => Array.from(n.childNodes).map(inl).join('');
    let lang = null;
    if (n.getAttribute('lang') === 'en' && t !== 'SPAN') { lang = 'en'; }
    const wrap = s => lang ? '{en|' + s + '}' : s;
    const rest = ks.filter(k => !(lang && k === 'lang'));
    if (t === 'BR' && !ks.length && !c.length) return '\n';
    if ((t === 'B' || t === 'STRONG') && !rest.length && !c.length) { const s = inner(); return s.trim() ? wrap('**' + s + '**') : s; }
    if ((t === 'EM' || t === 'I') && !rest.length && !c.length) { const s = inner(); return s.trim() ? wrap('*' + s + '*') : s; }
    if (t === 'CODE' && !rest.length && !c.length && n.children.length === 0 && !n.textContent.includes('`') && n.textContent) return wrap('`' + n.textContent + '`');
    if (SPANS[t] && !rest.length && !c.length) return wrap('{' + SPANS[t] + '|' + inner() + '}');
    if (t === 'A' && n.hasAttribute('href')) {
      const href = n.getAttribute('href'), ext = /^https?:/i.test(href);
      const okAttrs = ext ? (n.getAttribute('target') === '_blank' && n.getAttribute('rel') === 'noopener' && rest.every(k => ['href', 'target', 'rel'].includes(k)))
        : rest.every(k => k === 'href');
      if (okAttrs && !c.length && !/[()\s]/.test(href)) return wrap('[' + inner() + '](' + href + ')');
      throw new NotInline();
    }
    if (t === 'SPAN') {
      if (c.length === 1 && c[0] === 'term' && ks.length === 1 && ks[0] === 'data-term') {
        const key = n.getAttribute('data-term'), txt = inner();
        if (txt.includes(']]') || key.includes('|') || key.includes(']')) throw new NotInline();
        return slug(n.textContent) === key && !txt.includes('|') ? '[[' + txt + ']]' : '[[' + key + '|' + txt + ']]';
      }
      if (!c.length && ks.length === 1 && n.getAttribute('lang') === 'en') return '{en|' + inner() + '}';
      if (c.length && !ks.length && c.every(x => /^[a-z][\w-]*$/i.test(x))) return '{.' + c.join('.') + '|' + inner() + '}';
      if (!c.length && !ks.length) return inner();          // span trần: chỉ giữ chữ
    }
    if (t === 'ABBR' && ks.length === 1 && ks[0] === 'data-tip' && !c.length) return '{tip=' + n.getAttribute('data-tip').replace(/[\\|}]/g, '\\$&') + '|' + inner() + '}';
    throw new NotInline();
  }
  function tryInl(e) { try { return Array.from(e.childNodes).map(inl).join('').replace(/^ +| +$/g, ''); } catch (x) { if (x instanceof NotInline) return null; throw x; } }
  function tryInlNode(n) { try { return inl(n); } catch (x) { if (x instanceof NotInline) return null; throw x; } }

  /** Con của e → mảng khối. Chuỗi chữ / phần tử trong dòng liền nhau gộp thành một khối {type:'inline'}. */
  function blocksOf(e) {
    const out = [];
    let run = [];
    const flushRun = (prevBlock, nextBlock) => {
      if (!run.length) return;
      let s = run.join('');
      if (!s.trim()) { run = []; if (prevBlock !== false && nextBlock !== false) return; }
      if (prevBlock !== false) s = s.replace(/^ +/, '');
      if (nextBlock !== false) s = s.replace(/ +$/, '');
      if (s) out.push({ type: 'inline', text: s });
      run = [];
    };
    let prevBlock = true;
    for (const n of Array.from(e.childNodes)) {
      if (n.nodeType === 8) continue;
      if (n.nodeType === 1 && KEEP_IN_SHELL(n) && e === mount) continue;
      const s = (n.nodeType === 1 && BLOCK_TAGS.has(n.tagName)) ? null : tryInlNode(n);
      if (s != null) { run.push(s); continue; }
      const isBlk = BLOCK_TAGS.has(n.tagName);
      flushRun(prevBlock, isBlk);
      out.push(toBlock(n));
      prevBlock = isBlk;
    }
    flushRun(prevBlock, true);
    return out;
  }
  /** Thân gọn: [chuỗi] đơn lẻ → chuỗi. */
  const squeeze = b => (b.length === 1 && typeof b[0] === 'string') ? b[0] : b;

  function generic(e) {
    const o = { type: 'el', tag: e.tagName.toLowerCase() };
    if (e.id) o.id = e.id;
    if (e.className) o.class = e.className;
    const a = attrs(e, ['class', 'id']);
    if (Object.keys(a).length) o.attrs = a;
    if (e.tagName === 'PRE') {
      if (e.children.length) warnings.push('pre with child elements kept as raw text: ' + e.outerHTML.slice(0, 80));
      o.raw = e.textContent; return o;
    }
    if (!e.childNodes.length) return o;
    const s = tryInl(e);
    if (s != null) { if (s !== '') o.text = s; return o; }
    o.blocks = blocksOf(e);
    return o;
  }
  const P = e => { const s = only(e, []) && !cls(e).length ? tryInl(e) : null; return s; };

  function toBlock(e) {
    const t = e.tagName, c = cls(e);
    try {
      const r = sugar(e, t, c);
      if (r) return r;
    } catch (x) { if (!(x instanceof NotInline)) throw x; }
    return generic(e);
  }
  function need(v) { if (v == null || v === false) throw new NotInline(); return v; }

  function sugar(e, t, c) {
    const has = k => c.includes(k);
    if (t === 'P') {
      const raw = e.textContent.trim();
      if (!keys(e).length && !c.length && e.children.length === 0 && /^\$\$[\s\S]*\$\$$/.test(raw) && mathEnd(raw, 0) === raw.length)
        return { type: 'math', tex: raw.slice(2, -2).replace(/[ \t\n\r]+/g, ' ') };
      if (!c.length && !keys(e).length) { const s = need(tryInl(e)); return s === '' ? { type: 'p', text: '' } : s; }
      if (only(e, ['id'])) return { type: 'p', id: e.id || undefined, class: e.className || undefined, text: need(tryInl(e)) };
      return null;
    }
    if (/^H[234]$/.test(t) && !c.length && only(e, ['id', 'data-toc', 'data-k-toc-skip', 'lang'])) {
      const o = { type: t.toLowerCase(), text: need(tryInl(e)) };
      if (e.id) o.id = e.id;
      if (e.dataset.toc) o.toc = e.dataset.toc;
      if (e.hasAttribute('data-k-toc-skip')) o.tocSkip = true;
      if (e.lang) o.lang = e.lang;
      return o;
    }
    if ((t === 'UL' || t === 'OL') && !c.length && !keys(e).length) return { type: t.toLowerCase(), items: listItems(e) };
    if (t === 'SECTION' && has('k-section') && c.length === 1 && only(e, ['id'])) {
      const [head, ...rest] = elKids(e);
      need(head && head.matches('div.k-section__head') && only(head, []) && head.classList.length === 1);
      const hk = elKids(head);
      let level = null, levelLabel;
      if (hk.length === 2) {
        const lv = hk[0];
        const m = lv.matches('span.k-level') && only(lv, []) && lv.classList.length === 2 && /k-level--(\d)/.exec(lv.className);
        need(m);
        level = +m[1];
        if (lv.textContent.trim() !== LEVEL[level]) levelLabel = need(tryInl(lv));
      } else need(hk.length === 1);
      const h2 = hk[hk.length - 1];
      need(h2.tagName === 'H2' && !h2.classList.length && only(h2, ['data-toc', 'id']));
      need(kids(head).length === hk.length);
      const o = { type: 'section', id: e.id };
      if (level) o.level = level;
      if (levelLabel) o.levelLabel = levelLabel;
      o.title = need(tryInl(h2));
      if (h2.dataset.toc) o.toc = h2.dataset.toc;
      if (h2.id) o.titleId = h2.id;
      const tmp = e.cloneNode(true); tmp.removeChild(tmp.querySelector(':scope > .k-section__head'));
      o.blocks = blocksOf(tmp);
      return o;
    }
    if (t === 'HEADER' && has('k-hero') && c.length === 1 && only(e, ['id'])) {
      const o = { type: 'hero' };
      if (e.id) o.id = e.id;
      const ch = elKids(e);
      need(kids(e).length === ch.length);
      let i = 0;
      if (ch[i] && ch[i].matches('p.k-eyebrow')) {
        const parts = elKids(ch[i]);
        need(kids(ch[i]).length === parts.length && only(ch[i], []));
        o.eyebrow = [];
        parts.forEach((s, j) => {
          if (j % 2) need(s.matches('span.k-meta__sep') && s.getAttribute('aria-hidden') === 'true' && !s.childNodes.length && keys(s).length === 1);
          else { need(s.tagName === 'SPAN' && !keys(s).length && !s.classList.length); o.eyebrow.push(need(tryInl(s))); }
        });
        need(parts.length % 2 === 1);
        i++;
      }
      const h1 = need(ch[i]); need(h1.tagName === 'H1' && !h1.classList.length && only(h1, ['lang']));
      o.title = need(tryInl(h1)); if (h1.getAttribute('lang') !== 'en') o.titleLang = h1.getAttribute('lang'); i++;
      if (ch[i] && ch[i].matches('p.k-hero__vi') && only(ch[i], []) && ch[i].classList.length === 1) { o.vi = need(tryInl(ch[i])); i++; }
      if (ch[i] && ch[i].matches('p.k-hero__lead') && only(ch[i], []) && ch[i].classList.length === 1) { o.lead = need(tryInl(ch[i])); i++; }
      if (ch[i] && ch[i].matches('div.k-meta') && only(ch[i], []) && ch[i].classList.length === 1) {
        const m = ch[i], mk = elKids(m); need(kids(m).length === mk.length);
        o.meta = {}; let k = 0;
        if (mk[k] && mk[k].matches('span.k-stars')) { need(only(mk[k], ['data-stars', 'data-label']) && !mk[k].childNodes.length); o.meta.stars = +mk[k].dataset.stars; if (mk[k].dataset.label) o.meta.starsLabel = mk[k].dataset.label; k++; }
        if (mk[k] && mk[k].matches('span[data-k-readtime]')) { need(keys(mk[k]).length === 1 && !mk[k].classList.length && !mk[k].childNodes.length); o.meta.readtime = true; k++; }
        o.meta.items = [];
        for (; k < mk.length; k++) { need(mk[k].tagName === 'SPAN' && !mk[k].classList.length && only(mk[k], ['lang'])); o.meta.items.push(need(tryInlNode(mk[k]))); }
        if (!o.meta.items.length) delete o.meta.items;
        i++;
      }
      if (ch[i] && ch[i].matches('div.k-hero__actions') && only(ch[i], []) && ch[i].classList.length === 1) { o.actions = blocksOf(ch[i]); i++; }
      need(i === ch.length);
      return o;
    }
    if (t === 'ASIDE' && has('k-tldr') && c.length === 1 && only(e, ['aria-label', 'id'])) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      need(ch[0] && ch[0].matches('span.k-tldr__label') && !keys(ch[0]).length);
      const label = ch[0].textContent.trim();
      const o = { type: 'tldr' };
      if (e.id) o.id = e.id;
      if (label !== 'TL;DR') o.label = label;
      if (e.getAttribute('aria-label') !== label) o.ariaLabel = e.getAttribute('aria-label');
      let i = 1;
      if (ch[i] && ch[i].matches('p.k-tldr__big') && !keys(ch[i]).length && ch[i].classList.length === 1) { o.big = need(tryInl(ch[i])); i++; }
      if (ch[i] && ch[i].matches('ul') && !keys(ch[i]).length && !ch[i].classList.length) { o.items = listItems(ch[i]); i++; }
      const tmp = e.cloneNode(false); ch.slice(i).forEach(x => tmp.appendChild(x.cloneNode(true)));
      if (tmp.childNodes.length) o.blocks = blocksOf(tmp);
      return o;
    }
    if (t === 'DIV' && has('k-callout') && c.length <= 2 && !keys(e).length) {
      const kind = c.find(x => x.startsWith('k-callout--'));
      need(c.length === 1 || kind);
      const o = { type: 'callout' };
      if (kind) o.kind = kind.slice(11);
      const tmp = e.cloneNode(true);
      const ti = tmp.firstElementChild;
      if (ti && ti.matches('p.k-callout__title') && ti.classList.length === 1 && !keys(ti).length && !(tmp.firstChild.nodeType === 3 && tmp.firstChild.textContent.trim())) {
        o.title = need(tryInl(ti)); ti.remove();
      }
      o.blocks = blocksOf(tmp);
      return o;
    }
    if (t === 'DIV' && has('k-compare') && c.length === 1 && !keys(e).length) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      return { type: 'compare', items: ch.map(x => {
        need(x.tagName === 'DIV' && only(x, []) && x.classList.length <= 1);
        const it = {};
        if (x.classList.length) { need(/^k-compare__(good|bad)$/.test(x.className)); it.kind = x.className.slice(11); }
        it.blocks = blocksOf(x);
        return it;
      }) };
    }
    if (t === 'OL' && has('k-flow') && !keys(e).length && c.every(x => x === 'k-flow' || x === 'k-flow--arrows')) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      const o = { type: 'flow' };
      if (has('k-flow--arrows')) o.arrows = true;
      o.items = ch.map(li => {
        need(li.tagName === 'LI' && !keys(li).length && (li.className === '' || li.className === 'is-on'));
        const it = {};
        if (li.className === 'is-on') it.on = true;
        const first = li.firstChild;
        const tmp = li.cloneNode(true);
        if (first && first.nodeType === 1 && first.tagName === 'B' && !first.attributes.length) { it.title = need(tryInl(first)); tmp.removeChild(tmp.firstChild); }
        const s = tryInl(tmp);
        if (s != null) { if (s) it.text = s; } else it.blocks = blocksOf(tmp);
        return it;
      });
      return o;
    }
    if (t === 'DL' && has('k-defs') && c.length === 1 && !keys(e).length) return { type: 'defs', items: pairs(e) };
    if (t === 'DIV' && has('k-formula') && c.length === 1 && !keys(e).length) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      const o = { type: 'formula' }; let i = 0;
      if (ch[i] && ch[i].matches('p.k-label.k-formula__label') && ch[i].classList.length === 2 && !keys(ch[i]).length) { o.label = need(tryInl(ch[i])); i++; }
      const tx = need(ch[i]); need(tx.matches('div.k-formula__tex') && tx.classList.length === 1 && !keys(tx).length && !tx.children.length);
      const raw = tx.textContent.trim(); need(/^\$\$[\s\S]*\$\$$/.test(raw) && mathEnd(raw, 0) === raw.length);
      o.tex = raw.slice(2, -2).replace(/[ \t\n\r]+/g, ' '); i++;
      if (ch[i] && ch[i].matches('dl.k-formula__legend') && ch[i].classList.length === 1 && !keys(ch[i]).length) { o.legend = pairs(ch[i]); i++; }
      if (ch[i] && ch[i].matches('p.k-formula__say') && ch[i].classList.length === 1 && !keys(ch[i]).length) { o.say = need(tryInl(ch[i])); i++; }
      need(i === ch.length);
      return o;
    }
    if (t === 'DIV' && has('k-sheet') && c.every(x => x === 'k-sheet' || x === 'k-sheet--flow') && only(e, ['style'])) {
      const ch = elKids(e); need(ch.length === 1 && kids(e).length === 1 && ch[0].matches('div.k-sheet__scroll') && ch[0].classList.length === 1 && !keys(ch[0]).length);
      const tb = elKids(ch[0]); need(tb.length === 1 && kids(ch[0]).length === 1 && tb[0].tagName === 'TABLE');
      const o = tableOf(tb[0]);
      o.sheet = has('k-sheet--flow') ? 'flow' : true;
      if (e.getAttribute('style')) o.sheetStyle = e.getAttribute('style');
      return o;
    }
    if (t === 'TABLE') return tableOf(e);
    if (t === 'DIV' && has('k-tabs') && c.length === 1 && only(e, ['data-k-tab-default'])) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      const list = ch[0]; need(list && list.matches('div.k-tabs__list') && list.classList.length === 1 && !keys(list).length);
      const btns = elKids(list); need(kids(list).length === btns.length);
      const panels = ch.slice(1); need(panels.length === btns.length);
      const o = { type: 'tabs' };
      if (e.hasAttribute('data-k-tab-default')) o.default = e.getAttribute('data-k-tab-default');
      o.tabs = btns.map((b, i) => {
        need(b.tagName === 'BUTTON' && b.className === 'k-tabs__tab' && !keys(b).length);
        const p = panels[i]; need(p.matches('div.k-tabs__panel') && p.classList.length === 1 && !keys(p).length);
        return { label: need(tryInl(b)), blocks: blocksOf(p) };
      });
      return o;
    }
    if (t === 'DIV' && has('k-stepper') && c.length === 1 && only(e, ['id', 'aria-label'])) {
      const ch = elKids(e); need(ch.length === 1 && kids(e).length === 1 && ch[0].matches('ol.k-stepper__steps') && ch[0].classList.length === 1 && !keys(ch[0]).length);
      const o = { type: 'stepper' };
      if (e.id) o.id = e.id;
      if (e.hasAttribute('aria-label')) o.label = e.getAttribute('aria-label');
      o.steps = elKids(ch[0]).map(li => {
        need(li.matches('li.k-stepper__step') && li.classList.length === 1 && !keys(li).length);
        const h = li.firstElementChild; need(h && h.tagName === 'H4' && !h.attributes.length && kids(li)[0] === h);
        const tmp = li.cloneNode(true); tmp.removeChild(tmp.querySelector(':scope > h4'));
        const b = squeeze(blocksOf(tmp));
        return typeof b === 'string' ? { title: need(tryInl(h)), text: b } : { title: need(tryInl(h)), blocks: b };
      });
      need(kids(ch[0]).length === o.steps.length);
      return o;
    }
    if (t === 'DETAILS' && has('k-details') && c.every(x => x === 'k-details' || x === 'k-details--deep') && only(e, ['open', 'id'])) return detailsOf(e);
    if (t === 'PRE' && !c.length && !keys(e).length) {
      const ch = Array.from(e.childNodes);
      need(ch.length === 1 && ch[0].nodeType === 1 && ch[0].tagName === 'CODE' && !ch[0].children.length && only(ch[0], []));
      const o = { type: 'code', text: ch[0].textContent };
      const lang = cls(ch[0]).find(x => x.startsWith('language-'));
      need(cls(ch[0]).length === (lang ? 1 : 0));
      if (lang) o.lang = lang.slice(9);
      return o;
    }
    if (t === 'DIV' && has('k-papers') && c.length === 1 && !keys(e).length) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      return { type: 'papers', items: ch.map(paperOf) };
    }
    if (t === 'DIALOG' && has('k-modal') && c.every(x => x === 'k-modal' || x === 'k-modal--center') && only(e, ['id'])) {
      const pn = elKids(e); need(pn.length === 1 && kids(e).length === 1 && pn[0].matches('div.k-modal__panel') && pn[0].classList.length === 1 && !keys(pn[0]).length);
      const [hd, bd, ...more] = elKids(pn[0]); need(!more.length && kids(pn[0]).length === 2);
      need(hd.matches('div.k-modal__head') && hd.classList.length === 1 && !keys(hd).length);
      const h2 = elKids(hd); need(h2.length === 1 && kids(hd).length === 1 && h2[0].matches('h2.k-modal__title') && h2[0].classList.length === 1 && !keys(h2[0]).length);
      need(bd.matches('div.k-modal__body') && bd.classList.length === 1 && !keys(bd).length);
      const o = { type: 'modal', id: e.id, title: need(tryInl(h2[0])) };
      if (has('k-modal--center')) o.center = true;
      o.blocks = blocksOf(bd);
      return o;
    }
    if (t === 'DIV' && has('k-quiz') && c.length === 1 && !keys(e).length) {
      const ch = elKids(e); need(kids(e).length === ch.length);
      need(ch[0].matches('p.k-quiz__q') && ch[0].classList.length === 1 && !keys(ch[0]).length);
      need(ch[1] && ch[1].matches('ul.k-quiz__opts') && ch[1].classList.length === 1 && !keys(ch[1]).length);
      const o = { type: 'quiz', q: need(tryInl(ch[0])), options: [], correct: [] };
      elKids(ch[1]).forEach((li, i) => {
        need(li.tagName === 'LI' && !li.attributes.length && li.children.length === 1 && kids(li).length === 1);
        const b = li.firstElementChild; need(b.tagName === 'BUTTON' && b.className === 'k-quiz__opt' && only(b, ['data-correct']));
        o.options.push(need(tryInl(b)));
        if (b.hasAttribute('data-correct')) o.correct.push(i);
      });
      need(kids(ch[1]).length === o.options.length);
      o.correct = o.correct.length === 1 ? o.correct[0] : o.correct;
      if (ch[2]) { need(ch[2].matches('div.k-quiz__explain') && ch[2].classList.length === 1 && !keys(ch[2]).length && ch.length === 3); o.explain = squeeze(blocksOf(ch[2])); }
      else need(ch.length === 2);
      return o;
    }
    if (t === 'FIGURE' && has('k-viz') && e.id) return vizOf(e);
    return null;
  }
  function listItems(e) {
    const ch = elKids(e); need(kids(e).length === ch.length);
    return ch.map(li => {
      need(li.tagName === 'LI' && only(li, ['id']));
      const s = tryInl(li);
      if (s != null && !li.classList.length && !li.id) return s;
      const it = {};
      if (li.id) it.id = li.id;
      if (li.className) { if (li.className === 'is-on') it.on = true; else it.class = li.className; }
      if (s != null) it.text = s; else it.blocks = blocksOf(li);
      return it;
    });
  }
  function pairs(dl) {
    const ch = elKids(dl); need(kids(dl).length === ch.length && ch.length % 2 === 0);
    const out = [];
    for (let i = 0; i < ch.length; i += 2) {
      need(ch[i].tagName === 'DT' && ch[i + 1].tagName === 'DD' && !ch[i].attributes.length && !ch[i + 1].attributes.length);
      out.push([need(tryInl(ch[i])), need(tryInl(ch[i + 1]))]);
    }
    return out;
  }
  function detailsOf(e) {
    const ch = elKids(e); need(ch.length === 2 && kids(e).length === 2);
    need(ch[0].tagName === 'SUMMARY' && !ch[0].attributes.length && ch[1].matches('div.k-details__body') && ch[1].classList.length === 1 && !keys(ch[1]).length);
    const o = { type: 'details' };
    if (e.id) o.id = e.id;
    if (e.classList.contains('k-details--deep')) o.deep = true;
    if (e.hasAttribute('open')) o.open = true;
    o.summary = need(tryInl(ch[0]));
    o.blocks = blocksOf(ch[1]);
    return o;
  }
  function cellOf(td, defNum, isHead) {
    need(only(td, ['data-value', 'colspan', 'rowspan', 'data-label', 'data-sort']) && td.className.replace('num', '').trim() === '');
    const num = td.classList.contains('num');
    const o = {};
    if ((td.tagName === 'TH') !== isHead) o.th = td.tagName === 'TH';
    if (o.th === false) need(false);        // td trong thead: hiếm, để generic
    if (num !== defNum) o.num = num;
    if (td.hasAttribute('data-value')) o.value = td.getAttribute('data-value');
    if (td.hasAttribute('colspan')) o.colspan = +td.getAttribute('colspan');
    if (td.hasAttribute('rowspan')) o.rowspan = +td.getAttribute('rowspan');
    if (td.hasAttribute('data-label')) o.label = td.getAttribute('data-label');
    if (td.hasAttribute('data-sort')) o.sort = td.getAttribute('data-sort');
    const s = tryInl(td);
    if (s != null) o.text = s; else o.blocks = blocksOf(td);
    return Object.keys(o).length === 1 && 'text' in o ? o.text : o;
  }
  function tableOf(e) {
    const c = cls(e);
    need(c.includes('k-table') && c.every(x => x === 'k-table' || x.startsWith('k-table--')) && only(e, ['data-k-sort', 'data-k-filter']));
    const ch = elKids(e); need(kids(e).length === ch.length);
    let i = 0, thead = null, tbody = null, cap = null;
    if (ch[i] && ch[i].tagName === 'THEAD') thead = ch[i++];
    if (ch[i] && ch[i].tagName === 'TBODY') tbody = ch[i++];
    if (ch[i] && ch[i].tagName === 'CAPTION') cap = ch[i++];
    need(tbody && i === ch.length);
    [thead, tbody].forEach(s => s && need(!s.attributes.length && kids(s).length === s.children.length));
    const headRows = thead ? elKids(thead) : [], bodyRows = elKids(tbody);
    headRows.concat(bodyRows).forEach(r => need(r.tagName === 'TR' && kids(r).length === r.children.length));
    const span = Array.from(e.querySelectorAll('td, th')).some(x => x.hasAttribute('colspan') || x.hasAttribute('rowspan'));
    const num = [];
    if (!span) {
      const w = Math.max(...headRows.concat(bodyRows).map(r => r.children.length));
      for (let k = 0; k < w; k++) {
        const col = headRows.concat(bodyRows).map(r => r.children[k]).filter(Boolean);
        if (col.length && col.every(x => x.classList.contains('num'))) num.push(k);
      }
    }
    const o = { type: 'table' };
    const v = c.filter(x => x.startsWith('k-table--')).map(x => x.slice(9));
    if (v.length) o.variants = v;
    if (e.hasAttribute('data-k-sort')) o.sort = true;
    if (e.hasAttribute('data-k-filter')) o.filter = e.getAttribute('data-k-filter') || true;
    if (num.length) o.num = num;
    if (headRows.length) {
      const hs = headRows.map(r => { need(!r.attributes.length); return elKids(r).map((x, k) => cellOf(x, num.includes(k), true)); });
      o.head = hs.length === 1 ? hs[0] : hs;
    }
    o.rows = bodyRows.map(r => {
      need(only(r, []) && (r.className === '' || r.className === 'is-hl'));
      const cells = elKids(r).map((x, k) => cellOf(x, num.includes(k), false));
      return r.className === 'is-hl' ? { hl: true, cells } : cells;
    });
    if (cap) { need(!cap.attributes.length); o.caption = need(tryInl(cap)); }
    return o;
  }
  function paperOf(a) {
    need(a.matches('article.k-paper') && a.classList.length === 1 && !keys(a).length);
    const ch = elKids(a); need(ch.length === 2 && kids(a).length === 2);
    const y = ch[0]; need(y.matches('div.k-paper__year') && y.classList.length === 1 && !keys(y).length);
    const o = {};
    const yk = Array.from(y.childNodes);
    need(yk[0] && yk[0].nodeType === 3);
    o.year = yk[0].textContent.trim();
    if (/^\d+$/.test(o.year)) o.year = +o.year;
    if (yk.length === 2) { need(yk[1].tagName === 'SMALL' && !yk[1].attributes.length); o.venue = need(tryInl(yk[1])); } else need(yk.length === 1);
    const d = ch[1]; need(d.tagName === 'DIV' && !d.attributes.length);
    const dk = elKids(d); need(kids(d).length === dk.length);
    let i = 0;
    const h = dk[i++]; need(h.matches('h3.k-paper__title') && h.classList.length === 1 && !keys(h).length && h.children.length === 1 && kids(h).length === 1);
    const ln = h.firstElementChild;
    need(ln.tagName === 'A' && !ln.classList.length && only(ln, ['href', 'target', 'rel', 'lang']) && ln.target === '_blank' && ln.rel === 'noopener');
    o.title = need(tryInl(ln)); o.href = ln.getAttribute('href');
    if (ln.getAttribute('lang') !== 'en') o.lang = ln.getAttribute('lang');
    if (dk[i] && dk[i].matches('p.k-paper__authors') && dk[i].classList.length === 1 && only(dk[i], ['lang'])) {
      o.authors = need(tryInl(dk[i])); if (dk[i].getAttribute('lang') !== 'en') o.authorsLang = dk[i].getAttribute('lang'); i++;
    }
    if (dk[i] && dk[i].matches('p.k-paper__gist') && dk[i].classList.length === 1 && !keys(dk[i]).length) { o.gist = need(tryInl(dk[i])); i++; }
    if (dk[i] && dk[i].matches('div.k-paper__tags') && dk[i].classList.length === 1 && !keys(dk[i]).length) {
      const tg = elKids(dk[i]); need(kids(dk[i]).length === tg.length);
      o.chips = [];
      tg.forEach((x, j) => {
        if (x.matches('span.k-chip') && !keys(x).length && cls(x).every(k => k === 'k-chip' || /^k-chip--[a-z]+$/.test(k))) {
          need(!o.notes);
          const v = cls(x).filter(k => k !== 'k-chip').map(k => k.slice(8));
          o.chips.push(v.length ? { text: need(tryInl(x)), variant: v.join(' ') } : need(tryInl(x)));
        }
        else {
          need(j === tg.length - 1 && x.tagName === 'BUTTON' && x.className === 'k-btn k-btn--sm' && x.getAttribute('type') === 'button' && only(x, ['type', 'data-k-open']));
          o.notes = x.getAttribute('data-k-open');
          const lb = need(tryInl(x)); if (lb !== 'Paper notes') o.notesLabel = lb;
        }
      });
      if (!o.chips.length) delete o.chips;
      i++;
    }
    need(i === dk.length);
    return o;
  }
  /** Phần tử → h-literal cho Kit.viz.ui. */
  function lit(n) {
    if (n.nodeType === 3) return n.textContent.replace(/[ \t\n\r]+/g, ' ');
    const tag = n.tagName.toLowerCase() + Array.from(n.classList).map(x => '.' + x).join('');
    const a = attrs(n);
    const ch = Array.from(n.childNodes).filter(x => x.nodeType === 1 || (x.nodeType === 3 && x.textContent.trim())).map(lit);
    // bỏ khoảng trắng đầu / cuối của chữ đầu, chữ cuối
    if (typeof ch[0] === 'string') ch[0] = ch[0].replace(/^ /, '');
    if (typeof ch[ch.length - 1] === 'string') ch[ch.length - 1] = ch[ch.length - 1].replace(/ $/, '');
    return Object.keys(a).length ? [tag, a, ...ch] : [tag, ...ch];
  }
  const CONTROL = 'input, select, textarea, button, output, dd[data-k], [data-act]';
  function vizOf(e) {
    need(e.classList.length === 1);
    const o = { type: 'viz', id: e.id };
    const a = attrs(e, ['class', 'id']);
    if (Object.keys(a).length) o.attrs = a;
    const ch = elKids(e); need(kids(e).length === ch.length);
    const slots = {};
    const head = ch[0]; need(head && head.matches('header.k-viz__head') && head.classList.length === 1 && !keys(head).length);
    const hk = elKids(head); need(kids(head).length === hk.length);
    const h3 = hk[0]; need(h3.matches('h3.k-viz__title') && h3.classList.length === 1 && keys(h3).join() === 'data-k-toc-skip');
    const lab = h3.firstElementChild; need(lab && lab.matches('span.k-label') && lab.classList.length === 1 && !keys(lab).length && h3.firstChild === lab);
    const lb = need(tryInl(lab)); if (lb !== 'Interactive') o.label = lb;
    const tmp = h3.cloneNode(true); tmp.removeChild(tmp.firstElementChild);
    o.title = need(tryInl(tmp));
    if (hk.length > 1) slots.head = hk.slice(1).map(lit);
    let i = 1;
    if (ch[i] && ch[i].matches('p.k-viz__goal')) {
      const g = ch[i]; need(g.classList.length === 1 && !keys(g).length);
      const b = g.firstChild; need(b && b.nodeType === 1 && b.tagName === 'B' && b.textContent.trim() === 'Goal.' && !b.attributes.length);
      const gt = g.cloneNode(true); gt.removeChild(gt.firstChild);
      o.goal = need(tryInl(gt));
      i++;
    }
    const layout = [];
    let n = 0;
    for (; i < ch.length - 1; i++) {
      const x = ch[i];
      if (x.matches('div.k-viz__stage')) {
        need(only(x, ['data-stage']) && !x.childNodes.length || (x.children.length === 0 && !x.textContent.trim()));
        const extra = cls(x).filter(k => k !== 'k-viz__stage'); if (extra.length) o.stageClass = extra.join(' ');
        layout.push('stage');
      } else if (x.matches('div.k-viz__body') && x.classList.length === 1 && !keys(x).length && !x.querySelector(CONTROL)) {
        need(!o.body); o.body = blocksOf(x); layout.push('body');
      } else {
        const last = layout[layout.length - 1];
        if (last && last.startsWith('ui')) slots[last].push(lit(x));
        else { const name = n ? 'ui' + (n + 1) : 'ui'; n++; slots[name] = [lit(x)]; layout.push(name); }
      }
    }
    const cap = ch[ch.length - 1]; need(cap.matches('figcaption.k-viz__caption') && cap.classList.length === 1 && !keys(cap).length);
    const ck = elKids(cap);
    const tmpc = cap.cloneNode(true);
    const lastD = ck[ck.length - 1];
    if (lastD && lastD.matches('details.k-details') && lastD.classList.length === 1 && !keys(lastD).length && lastD.querySelector('summary').textContent.trim() === 'Text version') {
      const d = detailsOf(lastD);
      o.alt = squeeze(d.blocks);
      tmpc.removeChild(tmpc.lastElementChild);
    }
    o.caption = squeeze(blocksOf(tmpc));
    const def = o.body ? ['body', 'stage', 'ui'] : ['stage', 'ui'];
    const lay = layout.slice();
    if (!slots.ui && lay[lay.length - 1] !== 'ui') lay.push('ui');      // so với mặc định: slot ui trống ở cuối vẫn khớp
    if (JSON.stringify(lay) !== JSON.stringify(def)) o.layout = layout;
    if (o.body) { const b = o.body; delete o.body; o.body = b; }
    ['caption', 'alt'].forEach(k => { const v = o[k]; if (v !== undefined) { delete o[k]; o[k] = v; } });
    if (Object.keys(slots).length) ui[e.id] = slots;
    return o;
  }

  const blocks = blocksOf(mount);
  return { blocks, ui, warnings, mountTag: mount.tagName.toLowerCase(), mountClass: mount.className,
    mountIndex: Array.prototype.indexOf.call(doc.getElementsByTagName(mount.tagName), mount) };
}

/* ======== Node ======== */
/** JSON dễ đọc: giá trị ngắn (≤ 110 ký tự) nằm một dòng; khoá "type", "id" lên đầu. Cũng dùng được: require('./html-to-content.cjs') không — chép hàm nếu cần. */
const FIRST = ['type', 'id', 'tag', 'class', 'level', 'title', 'toc', 'summary', 'label', 'kind', 'deep', 'q'];
function order(v) {
  if (Array.isArray(v)) return v.map(order);
  if (!v || typeof v !== 'object') return v;
  const o = {};
  FIRST.filter(k => k in v).concat(Object.keys(v).filter(k => !FIRST.includes(k))).forEach(k => { if (v[k] !== undefined) o[k] = order(v[k]); });
  return o;
}
function line(v) {
  if (Array.isArray(v)) return '[' + v.map(line).join(', ') + ']';
  if (v && typeof v === 'object') return '{' + Object.keys(v).map(k => JSON.stringify(k) + ': ' + line(v[k])).join(', ') + '}';
  return JSON.stringify(v);
}
function pretty(v, ind = '') {
  v = order(v);
  const one = line(v);
  if (one.length + ind.length <= 110 || v === null || typeof v !== 'object') return one;
  const nx = ind + '  ';
  if (Array.isArray(v)) return '[\n' + v.map(x => nx + pretty(x, nx)).join(',\n') + '\n' + ind + ']';
  return '{\n' + Object.keys(v).map(k => nx + JSON.stringify(k) + ': ' + pretty(v[k], nx)).join(',\n') + '\n' + ind + '}';
}
module.exports = { pretty };
if (require.main === module) (async () => {
  const [src, out] = process.argv.slice(2);
  if (!src || !out || src.startsWith('--')) { console.error('usage: node common/ui/tools/html-to-content.cjs <page.html> <out.json> [--shell f] [--ui f] [--mount sel] [--src path]'); process.exit(2); }
  const html = fs.readFileSync(src, 'utf8');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const r = await page.evaluate(convert, { html, mountSel: arg('--mount') });
  await browser.close();

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, pretty({ format: 'kit-content/1', blocks: r.blocks }) + '\n');
  console.log('wrote ' + out + ' (' + r.blocks.length + ' top-level blocks)');
  const count = {};
  (function walk(v) {
    if (Array.isArray(v)) return v.forEach(walk);
    if (v && typeof v === 'object') { if (v.type) count[v.type] = (count[v.type] || 0) + 1; Object.values(v).forEach(walk); }
  })(r.blocks);
  console.log('block types: ' + Object.entries(count).map(e => e.join('×')).join(', '));
  if (count.el) console.log('note: ' + count.el + ' "el" block(s) — generic markup; check whether a component block fits (CONTENT-SCHEMA.md).');
  r.warnings.forEach(w => console.log('warning: ' + w));

  const uiFile = arg('--ui');
  const ids = Object.keys(r.ui);
  if (ids.length) {
    const js = ids.map(id => '/* ' + id + ' — dán vào đầu hàm KIT_READY của hình này, trước mọi fig.querySelector(...) */\n' +
      'Kit.viz.ui(fig, ' + JSON.stringify(r.ui[id], null, 1).replace(/\n\s*/g, ' ').replace(/\[ "/g, '["').replace(/" \]/g, '"]') + ');\n').join('\n');
    if (uiFile) { fs.writeFileSync(uiFile, js); console.log('wrote ' + uiFile + ' (' + ids.length + ' viz)'); }
    else console.log('\n' + js);
  }

  const shell = arg('--shell');
  if (shell) {
    const rel = arg('--src') || path.relative(path.dirname(shell), out).split(path.sep).join('/');
    let s = html;
    // Thẻ mở của mount = thẻ <tag> thứ mountIndex trong nguồn (bỏ chú thích HTML để đếm đúng). Trước đây lấy thẻ <div> đầu tiên
    // của file khi mount là div.k-article (trang gốc khoá) → khung bị cắt sai.
    const masked = s.replace(/<!--[\s\S]*?-->/g, c => ' '.repeat(c.length));
    const open = new RegExp('<' + r.mountTag + '\\b[^>]*>', 'g');
    let m = null;
    for (let n = 0, x; (x = open.exec(masked)); n++) if (n === r.mountIndex) { m = x; break; }
    if (m && r.mountClass && !m[0].includes(r.mountClass.split(' ')[0])) m = null;
    if (!m) { console.error('cannot find mount open tag in source; write the shell by hand'); process.exit(1); }
    // thẻ đóng khớp (bỏ qua thẻ cùng tên lồng bên trong, ví dụ article.k-paper)
    const re = new RegExp('<(/?)' + r.mountTag + '\\b[^>]*>', 'g');
    re.lastIndex = m.index + m[0].length;
    let depth = 1, close = -1, mm;
    while ((mm = re.exec(masked))) { depth += mm[1] ? -1 : 1; if (!depth) { close = mm.index; break; } }
    if (close < 0) { console.error('cannot find matching close tag; write the shell by hand'); process.exit(1); }
    const inner = s.slice(m.index + m[0].length, close);
    const pager = /<nav class="k-pager"[^>]*><\/nav>/.exec(inner);
    const tag = m[0].replace(/>$/, ' data-k-content="' + rel + '">');
    s = s.slice(0, m.index) + tag + (pager ? '\n        ' + pager[0] + '\n      ' : '') + s.slice(close);
    fs.writeFileSync(shell, s);
    console.log('wrote ' + shell);
  }
})();
