#!/usr/bin/env node
/* tools/ui-audit.cjs — tìm UI không lấy từ kit, trong trình duyệt thật (Playwright, Chromium).
     node tools/ui-audit.cjs [trang…] [--w 1280] [-v]      mặc định: mọi trang dùng kit
   Mở trang, cuộn hết, mở từng ô của lưới gallery, rồi xét nút, ô nhập, bảng, thẻ có vai trò điều khiển đang hiện:
     - không mang class của kit (k-…) và không nằm trong thành phần nào của kit;
     - ô tích, nút chọn, công tắc không dùng đúng hộp chung (css/components/marks.css, choice.css);
     - nút, ô nhập có bo góc ngoài thang --r-*, hoặc nút có chữ cao ngoài khoảng 22px tới 44px mà không phải thẻ / ô hình.
   Khác có chủ ý thì thêm vào OK, kèm lý do. BASE đổi gốc URL (mặc định http://127.0.0.1:8000/). Thoát mã 1 khi có lỗi. */
'use strict';
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), BASE = (process.env.BASE || 'http://127.0.0.1:8000/').replace(/\/?$/, '/');
const argv = process.argv.slice(2), wi = argv.indexOf('--w'), W = wi < 0 ? 1280 : +argv.splice(wi, 2)[1], vi = argv.indexOf('-v'), verbose = vi >= 0 && !!argv.splice(vi, 1);

/* selector → lý do */
const OK = {
  '.k-md table, .k-prose table': 'bảng trong bài markdown: kiểu của bài',
  '.k-code *, pre *': 'mã nguồn'
};

function pages() {
  const out = [], SKIP = new Set(['node_modules', '.git', 'common', 'samples', 'step-planner', 'md-annotate', 'masters-degree', 'web-builder', 'templates']);
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      if (SKIP.has(f.name) || f.name[0] === '.') continue;
      const p = path.posix.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (f.name.endsWith('.html') && /common\/ui\/kit\.js/.test(fs.readFileSync(path.join(ROOT, p), 'utf8'))) out.push(p);
    }
  })('.');
  return out;
}

/* Chạy trong trang. */
function audit(okSel) {
  const root = getComputedStyle(document.documentElement), probe = document.createElement('i');
  document.body.append(probe);
  const px = v => { probe.style.width = `var(${v})`; probe.style.position = 'absolute'; return parseFloat(getComputedStyle(probe).width); };
  const RADII = ['--r-2xs', '--r-xs', '--r-box', '--r-sm', '--r', '--r-lg'].map(px).concat(0);
  probe.remove();
  const out = new Map();
  const name = e => e.nodeName.toLowerCase() + [...e.classList].filter(c => !/^is-/.test(c)).map(c => '.' + c).join('') + (e.type && e.nodeName === 'INPUT' ? `[type=${e.type}]` : '') + (e.getAttribute('role') ? `[role=${e.getAttribute('role')}]` : '');
  const add = (e, why) => {
    const p = e.parentElement, k = `${why}: ${name(e)}  trong ${p ? name(p) : '—'}`;
    if (!out.has(k)) out.set(k, (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30));
  };
  const kit = e => [...e.classList].some(c => /^k-/.test(c));
  const inKit = e => { for (let p = e, i = 0; p && p !== document.body && i < 6; p = p.parentElement, i++) if (kit(p) && !/^k-(page|main|hero|section|viz__stage|specimen|gallery__view)/.test(p.className)) return true; return false; };
  document.querySelectorAll('button, input:not([type=hidden]), select, textarea, table, summary, [role=checkbox], [role=radio], [role=switch], [role=button], [role=tab], [role=option]').forEach(e => {
    if (e.ownerSVGElement || e.matches(okSel) || !e.getClientRects().length) return;
    const s = getComputedStyle(e), r = e.getBoundingClientRect(), role = e.getAttribute('role') || '';
    if (s.visibility === 'hidden' || r.width < 2 || s.position === 'absolute' && +s.opacity === 0) return;
    if (!kit(e) && !inKit(e)) { add(e, 'không phải UI của kit'); return; }
    const type = e.nodeName === 'INPUT' ? e.type : '';
    if ((type === 'checkbox' && role !== 'switch' || role === 'checkbox') && !e.matches('.k-check, .k-choice > input') && !e.querySelector('.k-check')) add(e, 'ô tích không dùng .k-check');
    if ((type === 'radio' || role === 'switch') && !e.closest('.k-choice, .k-switch')) add(e, 'nút chọn / công tắc không dùng .k-choice');
    if (e.nodeName === 'TABLE' || ['checkbox', 'radio', 'range', 'color', 'file'].includes(type)) return;
    const rad = [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomLeftRadius, s.borderBottomRightRadius].map(parseFloat), h = r.height;
    const shown = parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none' || s.backgroundColor !== 'rgba(0, 0, 0, 0)';
    if (shown && rad.some(v => v < h / 2 - 1 && v < 90 && !RADII.some(t => Math.abs(t - v) < .6))) add(e, `bo góc ${[...new Set(rad)].join('/')} ngoài thang`);
    if (matchMedia('(pointer: fine)').matches && shown && e.matches('.k-btn, .k-input, .k-select, select, input:not([type=file])') && e.nodeName !== 'TEXTAREA' && (h < 21.5 || h > 44.5)) add(e, `cao ${Math.round(h)}px ngoài thang`);
  });
  return [...out];
}

(async () => {
  const browser = await chromium.launch(), okSel = Object.keys(OK).join(', ');
  let bad = 0;
  for (const pg of argv.length ? argv : pages()) {
    const ctx = await browser.newContext({ viewport: { width: W, height: 1200 }, reducedMotion: 'reduce' }), p = await ctx.newPage(), found = new Map();
    try {
      await p.goto(new URL(pg, BASE).href, { waitUntil: 'load', timeout: 60000 });
      await p.waitForFunction(() => document.documentElement.classList.contains('k-ready'), null, { timeout: 60000 });
      await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 900) { scrollTo(0, y); await new Promise(r => setTimeout(r, 40)); } });
      const take = async at => (await p.evaluate(audit, okSel)).forEach(([k, t]) => { if (!found.has(k)) found.set(k, `${k}  “${t}”  ${at}`); });
      await take('');
      for (const id of await p.$$eval('.k-gallery__item[id]', a => a.map(e => e.id))) {
        await p.evaluate(async id => {
          document.querySelectorAll('dialog[open]').forEach(d => d.close());
          window.Kit.gallery.open(id);
          for (let i = 0; i < 50; i++) { await new Promise(r => setTimeout(r, 40)); if (i > 4 && document.querySelector('dialog.k-gallery-sheet[open]:not(.is-wait)')) break; }
          await new Promise(r => setTimeout(r, 150));
        }, id);
        await take('#' + id);
      }
    } catch (e) { found.set('x', 'không đo được: ' + e.message.split('\n')[0]); }
    if (found.size) { bad++; console.log(`✗ ${pg}\n   ${[...found.values()].join('\n   ')}`); } else if (verbose || argv.length) console.log('· ' + pg);
    await ctx.close();
  }
  await browser.close();
  console.log(bad ? `${bad} trang có UI ngoài kit` : 'all from the kit');
  process.exit(bad ? 1 : 0);
})();
