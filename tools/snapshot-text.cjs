#!/usr/bin/env node
/* tools/snapshot-text.cjs — chụp "chữ" của trang (sau khi kit chạy xong) ra JSON, để so trước / sau khi đổi cấu trúc.
   Ghi lại: mọi dòng chữ của <body> kể cả khối gập đóng, popup, đáp án quiz, bảng (ô nối bằng " | "); công thức ghi bằng
   nguồn TeX (⟦…⟧ trong dòng, ⟦⟦…⟧⟧ cho khối); thuật ngữ (data-term = chữ); link (chữ → href); tiêu đề (id, data-toc);
   id của mọi phần tử; hình viz (id + thuộc tính); quiz (câu, lựa chọn, đáp án đúng, giải thích); thuộc tính mang nội dung
   (data-tip, data-value, aria-label, lang, data-k-filter, data-stars, data-label, title); số lượng từng component.
   Không chụp: chữ do hình tương tác vẽ trong .k-viz__stage (đổi theo thời gian / bề rộng), <script>, <style>.
   Chạy (server ở gốc repo):
     python3 -m http.server 8000
     node tools/snapshot-text.cjs <thư-mục-ra> [trang.html …]     # không ghi trang: mọi *.html trừ templates/
   BASE đổi gốc URL (mặc định http://127.0.0.1:8000/); TIMEOUT=<ms> chờ mỗi trang (mặc định 60000). So hai lần chụp: tools/compare-snapshots.cjs. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
/* Gốc URL: biến BASE (mặc định http://127.0.0.1:8000/, luôn thêm '/' cuối để chạy được dưới thư mục con, ví dụ …/Papers). */
const BASE = (process.env.BASE || 'http://127.0.0.1:8000/').replace(/\/?$/, '/');
/* Trang: đường tính từ gốc repo; đường tuyệt đối / tính từ thư mục đang đứng cũng nhận (đổi về đường từ gốc repo). */
const rel = p => { const abs = path.resolve(p); return fs.existsSync(abs) && abs.startsWith(ROOT + path.sep) ? path.relative(ROOT, abs).split(path.sep).join('/') : p; };
const SKIP = new Set(['templates', 'node_modules', '.git', 'common', 'samples']);

function walk(dir, out) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(f.name) || f.name.startsWith('.')) continue;
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (f.name.endsWith('.html')) out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}

/* Chạy trong trang. */
async function capture() {
  const html = document.documentElement;
  await new Promise(r => {
    if (html.classList.contains('k-ready')) return r();
    document.addEventListener('k:ready', () => r(), { once: true });
    setTimeout(r, 15000);
  });
  if (window.Kit && Kit.math && Kit.math.ready) { try { await Kit.math.ready; } catch (e) { /* bỏ qua */ } }
  await new Promise(r => setTimeout(r, 400));

  const norm = s => String(s == null ? '' : s).replace(/[\s\u00a0\u200b]+/g, ' ').trim();
  const texOf = k => { const a = k.querySelector('annotation[encoding="application/x-tex"]'); return a ? norm(a.textContent) : '?'; };

  const body = document.body.cloneNode(true);
  body.querySelectorAll('script, style, noscript, template, svg, .k-tip').forEach(n => n.remove());
  body.querySelectorAll('.k-viz__stage').forEach(n => { n.textContent = ''; });
  body.querySelectorAll('.katex-display').forEach(n => n.replaceWith(document.createTextNode(' ⟦⟦' + texOf(n) + '⟧⟧ ')));
  body.querySelectorAll('.katex').forEach(n => n.replaceWith(document.createTextNode('⟦' + texOf(n) + '⟧')));

  const BLOCK = new Set(('P DIV LI UL OL H1 H2 H3 H4 H5 H6 DT DD DL TR TABLE THEAD TBODY TFOOT CAPTION SECTION ARTICLE HEADER FOOTER ' +
    'NAV ASIDE MAIN FIGURE FIGCAPTION DETAILS SUMMARY DIALOG PRE BLOCKQUOTE BUTTON LABEL FORM FIELDSET LEGEND HR SELECT OPTION').split(' '));
  let buf = '';
  const lines = [];
  const flush = () => { const t = norm(buf); if (t) lines.push(t); buf = ''; };
  (function rec(n, inPre) {
    for (const c of n.childNodes) {
      if (c.nodeType === 3) {
        if (inPre) { const parts = c.textContent.split('\n'); parts.forEach((p, i) => { if (i) flush(); buf += p; }); }
        else buf += c.textContent;
      } else if (c.nodeType === 1) {
        const t = c.tagName;
        if (t === 'BR') { flush(); continue; }
        if (t === 'TD' || t === 'TH') { buf += ' | '; rec(c, inPre); continue; }
        if (t === 'INPUT') { buf += ' [input ' + (c.type || '') + '=' + (c.getAttribute('value') || '') + '] '; continue; }
        const blk = BLOCK.has(t);
        if (blk) flush();
        rec(c, inPre || t === 'PRE');
        if (blk) flush();
      }
    }
  })(body, false);
  flush();

  const all = sel => Array.from(document.querySelectorAll(sel));
  const live = el => {           // chữ của phần tử thật, công thức → TeX
    const c = el.cloneNode(true);
    c.querySelectorAll('svg, script, style').forEach(n => n.remove());
    c.querySelectorAll('.katex-display').forEach(n => n.replaceWith('⟦⟦' + texOf(n) + '⟧⟧'));
    c.querySelectorAll('.katex').forEach(n => n.replaceWith('⟦' + texOf(n) + '⟧'));
    return norm(c.textContent);
  };
  const inStage = el => !!el.closest('.k-viz__stage');

  const out = {
    url: location.pathname,
    title: document.title,
    lines,
    tex: all('.katex').filter(k => !inStage(k)).map(texOf),
    rawDollar: lines.filter(l => /(^|[^\\])\$/.test(l)),
    terms: all('[data-term]').filter(e => !inStage(e)).map(e => e.getAttribute('data-term') + ' = ' + live(e)),
    links: all('a[href]').filter(e => !inStage(e)).map(e => live(e) + ' → ' + e.getAttribute('href') + (e.target ? ' [' + e.target + ']' : '')),
    headings: all('h1, h2, h3, h4, h5, h6').filter(e => !inStage(e)).map(e => e.tagName + (e.id ? '#' + e.id : '') +
      (e.dataset.toc ? ' {' + e.dataset.toc + '}' : '') + (e.hasAttribute('data-k-toc-skip') ? ' [skip]' : '') + ' ' + live(e)),
    ids: all('[id]').filter(e => !inStage(e) && !/^k-[0-9a-z]+$/.test(e.id)).map(e => e.tagName.toLowerCase() + '#' + e.id),
    viz: all('.k-viz, [data-k-viz]').map(f => f.tagName.toLowerCase() + '#' + f.id + ' ' +
      Array.from(f.attributes).filter(a => !/^(class|id|style)$/.test(a.name)).map(a => a.name + '=' + a.value).sort().join(' ')),
    quiz: all('.k-quiz').map(q => ({
      q: live(q.querySelector('.k-quiz__q') || q),
      opts: Array.from(q.querySelectorAll('.k-quiz__opt')).map(o => (o.hasAttribute('data-correct') ? '✓ ' : '· ') + live(o)),
      explain: q.querySelector('.k-quiz__explain') ? live(q.querySelector('.k-quiz__explain')) : ''
    })),
    attrs: all('[data-tip], [data-value], [aria-label], [lang], [data-k-filter], [data-stars], [data-label], [title], [data-k-open]')
      .filter(e => !inStage(e) && e !== document.documentElement)
      .map(e => e.tagName.toLowerCase() + ' ' + ['data-tip', 'data-value', 'aria-label', 'lang', 'data-k-filter', 'data-stars', 'data-label', 'title', 'data-k-open']
        .filter(a => e.hasAttribute(a)).map(a => a + '=' + norm(e.getAttribute(a))).join(' ')),
    components: {}
  };
  ['.k-hero', '.k-tldr', '.k-section', '.k-callout', '.k-callout--warn', '.k-callout--note', '.k-callout--analogy', '.k-callout--tip',
    '.k-callout--deep', '.k-callout--danger', 'details.k-details', '.k-details--deep', 'details.k-reveal', '.k-tabs', '.k-tabs__panel', '.k-stepper',
    '.k-stepper__step', 'table', 'table[data-k-sort]', 'table[data-k-filter]', 'tr.is-hl', '.k-sheet', 'td.num', 'th.num', '.k-formula',
    '.k-formula__legend', '.k-compare', '.k-compare__good', '.k-compare__bad', '.k-flow', '.k-flow li.is-on', '.k-defs', '.k-paper', 'dialog.k-modal',
    '.k-quiz', '.k-quiz__opt', '.k-viz', '.k-viz__goal', '.k-viz__caption', '.k-arch', '.k-level', '.term', 'pre', 'code', 'ul', 'ol', 'li', 'p', 'b, strong', 'em, i',
    'a[href]', '.k-chip', '[data-k-pager]', '[data-k-toc]', '.k-btn', '.k-range', 'dl.k-readouts']
    .forEach(s => { out.components[s] = document.querySelectorAll(s).length; });
  return out;
}

(async () => {
  const [dir, ...rest] = process.argv.slice(2);
  if (!dir) { console.error('usage: node tools/snapshot-text.cjs <out-dir> [page.html …]'); process.exit(2); }
  const pages = rest.length ? rest.map(rel) : walk(ROOT, []);
  fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch();
  let bad = 0;
  for (const page of pages) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
    const pg = await ctx.newPage();
    const errs = [];
    pg.on('pageerror', e => errs.push('js: ' + e.message));
    pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await pg.goto(new URL(page, BASE).href, { waitUntil: 'networkidle', timeout: +process.env.TIMEOUT || 60000 });
    const snap = await pg.evaluate(capture);
    snap.page = page;
    snap.errors = errs;
    const file = path.join(dir, page.replace(/[\/\\]/g, '__').replace(/\.html$/, '') + '.json');
    fs.writeFileSync(file, JSON.stringify(snap, null, 1));
    if (errs.length) bad++;
    console.log((errs.length ? '✗ ' : '· ') + page + '  lines=' + snap.lines.length + ' tex=' + snap.tex.length + ' terms=' + snap.terms.length +
      (errs.length ? '\n   ' + errs.join('\n   ') : ''));
    await ctx.close();
  }
  await browser.close();
  process.exit(bad ? 1 : 0);
})();
