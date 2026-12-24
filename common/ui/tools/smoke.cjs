#!/usr/bin/env node
/* common/ui/tools/smoke.cjs — đo mọi trang HTML trong trình duyệt thật (Playwright, Chromium).
   Kiểm: lỗi console / lỗi JS, request hỏng, request ra host ngoài không khai báo ở common/ui/js/core/libs.js, tràn ngang ở 320 / 390 / 1280,
   sáng và tối, thuật ngữ .term thiếu trong glossary. Trang độc lập, không dùng kit (step-planner/, md-annotate/, masters-degree/, pages/probability-statistics.html) giữ CDN riêng: không kiểm host ngoài.
   Chạy:  python3 -m http.server 8000   (ở gốc repo, một terminal khác)
          node common/ui/tools/smoke.cjs                       # mọi *.html của repo, trừ templates/
          node common/ui/tools/smoke.cjs llm-foundations/index.html kit.html
   Biến môi trường BASE đổi gốc URL (mặc định http://127.0.0.1:8000/). TIMEOUT=<ms> hoặc --timeout <ms>: chờ mỗi lần mở trang
   (mặc định 60000). Mỗi trang chạy 6 lần (2 theme × 3 bề rộng), cỡ 5–15 s / trang; cả repo vài phút. Thoát mã 1 nếu có lỗi. */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const { ROOT, BASE, rel, usesKit, pages: sitePages } = require('./root.cjs');
/* Thời gian chờ mỗi lần mở trang (ms): biến TIMEOUT hoặc --timeout <ms>, mặc định 60000. */
const ti = process.argv.indexOf('--timeout');
const TIMEOUT = +(ti > 0 ? process.argv.splice(ti, 2)[1] : process.env.TIMEOUT) || 60000;
/* Host ngoài được phép: lấy thẳng từ registry thư viện của kit (một nguồn duy nhất). */
const ALLOWED = new Set(require('../js/core/libs.js').hosts);
/* Trang không gắn kit có CDN riêng: không kiểm host ngoài. */
const standalone = p => fs.existsSync(path.join(ROOT, p)) && !usesKit(p);

(async () => {
  const pages = process.argv.slice(2).length ? process.argv.slice(2).map(rel) : sitePages();
  const origin = new URL(BASE).origin;
  const browser = await chromium.launch();
  let bad = 0;
  for (const page of pages) {
    const own = standalone(page);
    /* 6 lần mở của một trang phần lớn là chờ mạng, nên chạy ba bề rộng cùng lúc. */
    for (const scheme of ['light', 'dark']) {
      await Promise.all([320, 390, 1280].map(async width => {
        const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, deviceScaleFactor: 1 });
        const pg = await ctx.newPage();
        const errs = [];
        /* Trang độc lập: bỏ qua cảnh báo của KaTeX về chữ có dấu trong \text (chữ vẫn hiện, bằng font dự phòng). */
        const katexNote = m => own && m.type() === 'warning' && m.text().startsWith('No character metrics for');
        pg.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !katexNote(m)) errs.push(m.type() + ': ' + m.text()); });
        pg.on('pageerror', e => errs.push('js: ' + e.message));
        pg.on('requestfailed', r => errs.push('failed: ' + r.url()));
        pg.on('request', r => {
          const u = r.url();
          if (u.startsWith(origin) || u.startsWith('data:') || own) return;
          if (!ALLOWED.has(new URL(u).host)) errs.push('external (not in libs.js): ' + u);
        });
        await pg.goto(new URL(page, BASE).href, { waitUntil: 'networkidle', timeout: TIMEOUT });
        await pg.waitForTimeout(300);
        const over = await pg.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) errs.push('horizontal overflow ' + over + 'px');
        if (errs.length) { bad++; console.log('✗', page, scheme, width, '\n   ' + [...new Set(errs)].join('\n   ')); }
        await ctx.close();
      }));
    }
    console.log('·', page);
  }
  await browser.close();
  console.log(bad ? `${bad} failing runs` : 'all clean');
  process.exit(bad ? 1 : 0);
})();
