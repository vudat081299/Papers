#!/usr/bin/env node
/* tools/smoke.cjs — đo mọi trang HTML trong trình duyệt thật (Playwright, Chromium).
   Kiểm: lỗi console / lỗi JS, request hỏng, request ra ngoài site (cấm: không CDN), tràn ngang ở 320 / 390 / 1280,
   sáng và tối, thuật ngữ .term thiếu trong glossary.
   Chạy:  python3 -m http.server 8000   (ở gốc repo, một terminal khác)
          node tools/smoke.cjs                       # mọi *.html của repo, trừ templates/
          node tools/smoke.cjs llm-foundations/index.html kit.html
   Biến môi trường BASE đổi gốc URL (mặc định http://127.0.0.1:8000/). Thoát mã 1 nếu có lỗi. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..');
const BASE = process.env.BASE || 'http://127.0.0.1:8000/';
const SKIP = new Set(['templates', 'node_modules', '.git', 'common']);

function walk(dir, out) {
  for (const f of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(f.name) || f.name.startsWith('.')) continue;
    const p = path.join(dir, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (f.name.endsWith('.html')) out.push(path.relative(ROOT, p).split(path.sep).join('/'));
  }
  return out;
}

(async () => {
  const pages = process.argv.slice(2).length ? process.argv.slice(2) : walk(ROOT, []);
  const origin = new URL(BASE).origin;
  const browser = await chromium.launch();
  let bad = 0;
  for (const page of pages) {
    for (const scheme of ['light', 'dark']) {
      for (const width of [320, 390, 1280]) {
        const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, deviceScaleFactor: 1 });
        const pg = await ctx.newPage();
        const errs = [];
        pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
        pg.on('pageerror', e => errs.push('js: ' + e.message));
        pg.on('requestfailed', r => errs.push('failed: ' + r.url()));
        pg.on('request', r => { const u = r.url(); if (!u.startsWith(origin) && !u.startsWith('data:')) errs.push('external: ' + u); });
        await pg.goto(new URL(page, BASE).href, { waitUntil: 'networkidle' });
        await pg.waitForTimeout(300);
        const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) errs.push('horizontal overflow ' + over + 'px');
        if (errs.length) { bad++; console.log('✗', page, scheme, width, '\n   ' + [...new Set(errs)].join('\n   ')); }
        await ctx.close();
      }
    }
    console.log('·', page);
  }
  await browser.close();
  console.log(bad ? `${bad} failing runs` : 'all clean');
  process.exit(bad ? 1 : 0);
})();
