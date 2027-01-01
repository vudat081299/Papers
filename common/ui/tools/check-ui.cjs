#!/usr/bin/env node
/* common/ui/tools/check-ui.cjs — chụp và đo UI trong trình duyệt thật (Playwright, Chromium). smoke.cjs lo lỗi console lúc mở trang và tràn ngang; file này lo dáng và độ đứng yên.
   Mọi lệnh đều báo lỗi JS, lỗi console gặp trên đường đi.
     node common/ui/tools/check-ui.cjs shot  <trang[#id]> <out.png> [--w 1280] [--h 900] [--dark] [--full] [--sheet]
     node common/ui/tools/check-ui.cjs sheet <trang…> [--w 1280] [--only id,id]   mở từng ô của lưới bằng chuột, bấm mọi nút: tấm và hình không đổi chiều cao, nút không rời chỗ;
                                                                       ô nào cũng được dựng, không hình nào tự chạy khi chưa bấm
     node common/ui/tools/check-ui.cjs still <trang…> [--w 1280]                  hình trên trang không tự chạy khi người đọc chưa bấm gì
     node common/ui/tools/check-ui.cjs cls   <trang…> [--w 1280] [--slow]         tổng layout shift lúc tải ≤ 0.05
     node common/ui/tools/check-ui.cjs drag  <trang…> [--only id,id]              ngón tay kéo mọi tay cầm của hình: tay cầm đi, trang không cuộn
     node common/ui/tools/check-ui.cjs text  <trang…> [--w 1280] [--only id,id]   chữ trong SVG đè lên nhau, kể cả khi kéo thanh trượt (thử năm mức)
     node common/ui/tools/check-ui.cjs gap   <trang[#id]> '<selector>' [--at 0.5]  khe giữa các phần tử cạnh nhau (hay các vạch trong một
                                                                       phần tử) bằng nhau, ≥ 2px, ở 8 cỡ màn × tỉ lệ điểm ảnh
   --sheet: chỉ chụp tấm đang mở (#id). --w < 700: màn cảm ứng. gap --at: đo ở bao nhiêu phần chiều cao phần tử (tránh chữ).
   BASE đổi gốc URL (mặc định http://127.0.0.1:8000/). -v: in cả trang sạch. Thoát mã 1 khi có lỗi, 2 khi gọi sai. */
'use strict';
const { chromium } = require('playwright'), { BASE } = require('./root.cjs');
const FLAGS = { '--dark': 0, '--full': 0, '--sheet': 0, '--slow': 0, '-v': 0, '--w': 1, '--h': 1, '--only': 1, '--at': 1 };
const opt = {}, args = [];
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a in FLAGS) opt[a.replace(/^-+/, '')] = FLAGS[a] ? process.argv[++i] : true;
  else if (/^--?[a-z]/.test(a)) usage('không có tuỳ chọn ' + a);
  else args.push(a);
}
const cmd = args.shift(), W = +opt.w || 1280, H = +opt.h || (W < 700 ? 844 : 900), only = (opt.only || '').split(',').filter(Boolean);
const WAIT = 60000;
let browser, bad = 0;

function usage(msg) {
  console.log((msg ? msg + '\n' : '') + require('fs').readFileSync(__filename, 'utf8').split('\n').slice(3, 12).map(s => s.trim()).join('\n'));
  process.exit(2);
}
function report(name, lines, note) {
  if (lines.length) { bad++; console.log('✗ ' + name + '\n   ' + lines.join('\n   ')); } else if (note || opt.v) console.log('· ' + name + (note ? '  ' + note : ''));
}
async function open(page, o) {
  o = Object.assign({ w: W, h: H }, o);
  const touch = o.touch || o.w < 700;
  const ctx = await (o.real || browser).newContext(o.real ? { viewport: null, colorScheme: opt.dark ? 'dark' : 'light' } : { viewport: { width: o.w, height: o.h }, deviceScaleFactor: o.dpr || 1, hasTouch: touch, isMobile: touch, colorScheme: opt.dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  p.errs = [];
  p.at = '';                                             // ô đang mở, ghi kèm lỗi
  p.on('pageerror', e => p.errs.push(p.at + 'js: ' + e.message.split('\n')[0]));
  p.on('console', m => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && p.errs.push(p.at + 'console: ' + m.text().split('\n')[0].slice(0, 200)));
  p.on('response', r => r.status() >= 400 && p.errs.push(r.status() + ' ' + r.url()));
  if (o.before) await o.before(p, ctx);
  await p.goto(new URL(page, BASE).href, { waitUntil: 'load', timeout: WAIT });
  await p.waitForFunction(() => !window.Kit || document.documentElement.classList.contains('k-ready'), null, { timeout: WAIT });
  return p;
}
async function pool(list, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async (_, k) => { while (i < list.length) await fn(list[i++], k); }));
}
/* Mở ô id trong lưới gallery bằng chuột, như người đọc: lúc ấy module đã nạp sẵn mà ô chưa dựng, khác với mở thẳng bằng #id. Đợi tấm đứng yên. */
const openSheet = async (p, id) => {
  p.at = '#' + id + '  ';
  await p.evaluate(async id => {
    document.querySelectorAll('dialog[open]').forEach(x => x.close());
    await new Promise(r => setTimeout(r, 80));
    window.__shown = new Promise(r => Kit.on('gallery', d => { if (d.open && d.id === id) r(); }));
  }, id);
  await p.locator(`[id="${id}"]`).click({ timeout: 20000 });
  await p.mouse.move(0, 0);                              // không để con trỏ nằm trên hình: hiệu ứng khi rê
  await p.evaluate(async () => {
    const frame = () => new Promise(r => requestAnimationFrame(r)), wait = t => new Promise(r => setTimeout(r, t));
    await Promise.race([window.__shown, wait(20000)]);
    const d = document.querySelector('dialog.k-gallery-sheet[open]');
    if (!d) throw new Error('không mở được tấm');
    const panel = d.querySelector('.k-modal__panel'), body = d.querySelector('.k-modal__body');
    let last = '', t = performance.now();
    const start = t;
    while (performance.now() - t < 300 && performance.now() - start < 6000) {
      await frame();
      const v = [panel.offsetHeight, body.scrollHeight, panel.getBoundingClientRect().top].join();
      if (v !== last) { last = v; t = performance.now(); }
    }
  });
};
/* Module nào tìm phần tử bằng selector: đọc từ MANIFEST của loader.js. */
const MODULES = [...require('fs').readFileSync(require('path').join(__dirname, '../js/core/loader.js'), 'utf8').matchAll(/\{ name: '([\w-]+)', files: [^\]]*\], sel: '([^']+)'/g)].map(m => [m[1], m[2]]);
/* Ô mở bằng cú bấm phải dựng ra giống hệt khi mở thẳng bằng #id. Chỉ so ô dùng module có init() mà không có mount(root):
   init chạy lúc nạp sẵn, khi ô chưa có trong trang, nên phần ấy dễ bị bỏ trống. */
const parts = p => p.evaluate(mods => {
  const v = document.querySelector('dialog.k-gallery-sheet[open] .k-gallery__view:not([hidden])'), n = {};
  v.querySelectorAll('*').forEach(e => { const k = e.nodeName.toLowerCase() + (e.classList[0] ? '.' + e.classList[0] : ''); n[k] = (n[k] || 0) + 1; });
  return { n, bare: mods.filter(m => { const a = window.Kit.modules[m[0]]; return a && a.init && !a.mount && v.querySelector(m[1]); }).map(m => m[0]) };
}, MODULES);
async function raw(p, page, id) {
  const a = await parts(p);
  if (!a.bare.length) return [];
  const q = await open(page.replace(/#.*/, '') + '#' + id);
  await q.waitForSelector('dialog.k-gallery-sheet[open]');
  let gap = [];
  for (let i = 0; i < 6; i++) {
    await p.mouse.move(1 + i % 2, 1);                    // tấm trượt lên dưới con trỏ lúc bấm: nhả hiệu ứng rê của hình rồi mới so
    await q.waitForTimeout(400);
    const x = await parts(p), y = (await parts(q)).n;
    gap = [...new Set([...Object.keys(x.n), ...Object.keys(y)])].filter(k => (x.n[k] || 0) !== (y[k] || 0));
    if (!gap.length) break;
  }
  await q.context().close();
  return gap.length ? [`mở bằng cú bấm khác mở thẳng bằng link (${gap.slice(0, 4).join(', ')}): module ${a.bare.join(', ')} có init() mà thiếu mount(root)`] : [];
}
/* Chạy trong trang: hình đang thấy mà còn đổi sau 3 giây dù không ai bấm. Đứng yên trọn 250 ms là đạt. Quầng (…halo) được phép;
   trong sơ đồ .k-uml thì nét đứt chảy theo chiều gửi (k-dash-flow, k-uml-sample) cũng được phép. */
const restless = async () => {
  const top = document.querySelector('dialog.k-gallery-sheet[open]') || document, wait = t => new Promise(r => setTimeout(r, t));
  let figs = [...top.querySelectorAll('figure.k-viz')].filter(f => { const r = f.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && f.checkVisibility(); });
  const halo = e => /halo/.test(e.getAttribute('class') || ''), all = figs, flows = a => /^k-(dash-flow|uml-sample)$/.test(a.animationName || '') && a.effect.target.closest('.k-uml');
  const print = f => [...f.querySelectorAll('canvas')].map(c => { const s = document.createElement('canvas'); s.width = s.height = 48; const x = s.getContext('2d', { willReadFrequently: true }); try { x.drawImage(c, 0, 0, 48, 48); return x.getImageData(0, 0, 48, 48).data.join(); } catch (e) { return ''; } }).join();
  const start = performance.now(), why = new Map();
  while (figs.length && performance.now() - start < 3000) {
    const hits = new Map(figs.map(f => [f, 0])), pic = new Map(figs.map(f => [f, print(f)]));
    const obs = new MutationObserver(l => { const seen = new Set(); l.forEach(m => { if (!halo(m.target)) { const f = m.target.closest && m.target.closest('figure.k-viz'); if (hits.has(f)) seen.add(f); } }); seen.forEach(f => hits.set(f, hits.get(f) + 1)); });
    figs.forEach(f => obs.observe(f, { subtree: true, childList: true, attributes: true }));
    await wait(250); obs.disconnect();
    const css = new Set(document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.target && !halo(a.effect.target) && !flows(a)).map(a => a.effect.target.closest('figure.k-viz')));
    figs = figs.filter(f => hits.get(f) > 2 || css.has(f) || pic.get(f) !== print(f));      // một hai lần đổi: vẽ xong muộn, không phải đang chạy
  }
  return figs.map(f => `hình ${f.id ? '#' + f.id : [...all].indexOf(f) + 1} “${((f.querySelector('.k-viz__title') || {}).textContent || '').trim().slice(0, 50)}” tự chạy khi chưa bấm gì. Sửa: chỉ chạy sau khi bấm Play`);
};
const itemIds = p => p.$$eval('.k-gallery__item', e => e.map(x => x.id)).then(ids => only.length ? ids.filter(i => only.includes(i)) : ids);

const CMD = {
  async shot([page, out]) {
    if (!out) usage('shot cần trang và file ảnh');
    const p = await open(page);
    await p.waitForLoadState('networkidle').catch(() => {});
    await p.waitForTimeout(700);
    const sheet = opt.sheet && p.locator('dialog.k-gallery-sheet[open] .k-modal__panel');
    if (sheet && !await sheet.count()) p.errs.push('không có tấm nào mở: dùng <trang>#<id của ô>');
    else await (sheet || p).screenshot(sheet ? { path: out } : { path: out, fullPage: !!opt.full });
    report(page, p.errs, out);
  },

  async sheet(pages) {
    for (const page of pages) {
      const probe = await open(page), ids = await itemIds(probe), out = [];
      await probe.context().close();
      if (!ids.length) { report(page, only.length ? ['không có ô ' + only] : [], 'không có lưới gallery'); continue; }
      let clicks = 0;
      const tabs = await Promise.all(Array.from({ length: Math.min(ids.length > 30 ? 6 : 4, ids.length) }, () => open(page)));
      await pool(ids, tabs.length, async (id, k) => {
        const p = tabs[k];
        let r;
        for (let turn = 0; turn < 2; turn++) {           // máy bận thì hình dựng muộn, đo lệch: chỉ báo khi lần hai vẫn dời
          try { await openSheet(p, id); if (!turn) for (const m of [...await raw(p, page, id), ...await p.evaluate(restless)]) out.push('#' + id + '  ' + m); r = await p.evaluate(pressAll); } catch (e) { r = { n: 0, moved: [e.message.split('\n')[0]] }; }
          if (!r.moved.length) break;
          await p.waitForTimeout(400);
        }
        clicks += r.n;
        r.moved.forEach(m => out.push('#' + id + '  ' + m));
      });
      tabs.forEach(p => out.push(...p.errs));
      await Promise.all(tabs.map(p => p.context().close()));
      report(`${page} ${W}px`, [...new Set(out)].sort(), `${ids.length} tấm, ${clicks} nút`);
    }
    /* Chạy trong trang: bấm từng nút trong tấm hai lần (bật, tắt), theo dõi mọi khung hình. */
    async function pressAll() {
      const frame = () => new Promise(r => requestAnimationFrame(r)), d = document.querySelector('dialog.k-gallery-sheet[open]');
      const panel = d.querySelector('.k-modal__panel'), view = [...d.querySelectorAll('.k-gallery__view')].find(x => !x.hidden) || d, moved = [];
      const name = x => (x.textContent.trim() || x.getAttribute('aria-label') || x.className.baseVal || x.className).replace(/\s+/g, ' ').slice(0, 28);
      const kinds = {}, list = [...view.querySelectorAll('[aria-controls^=k-spec], summary, [role=tab], figure.k-viz button, .k-hot')].filter(x => {
        if (x.disabled || !x.getClientRects().length || x.closest('dialog') !== d || x.matches('[data-k-open], [aria-haspopup]')) return false;
        const fig = x.closest('figure'), key = (x.matches('.k-hot') ? 'hot' : x.closest('.k-viz__stage') ? 'stage' : name(x)) + [...view.querySelectorAll('figure')].indexOf(fig);
        return (kinds[key] = (kinds[key] || 0) + 1) <= 2;              // ô giống nhau trong một hình: thử hai ô là đủ
      });
      let n = 0;
      for (const x of list) {
        if (!x.isConnected || !x.getClientRects().length || x.disabled) continue;
        x.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        await frame(); await frame();
        const fig = x.closest('figure.k-viz'), inStage = x.matches('.k-viz__stage *');     // phần tử trong sân khấu được dời theo hình; khung hình thì không được cao lên
        const at = () => [panel.offsetHeight, x.isConnected ? x.getBoundingClientRect().top : null, fig && fig.isConnected ? fig.offsetHeight : 0], a = at(), label = name(x);
        n++;
        for (const step of x.matches('[role=tab], .k-hot') ? ['bấm'] : ['bấm', 'bấm lại']) {
          let dh = 0, dt = 0, df = 0;
          const t = performance.now();
          x.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
          while (performance.now() - t < 280) {
            await frame();
            const b = at();
            if (Math.abs(b[0] - a[0]) > Math.abs(dh)) dh = b[0] - a[0];
            if (b[1] != null && x.getClientRects().length && Math.abs(b[1] - a[1]) > Math.abs(dt) && !inStage) dt = b[1] - a[1];
            if (Math.abs(b[2] - a[2]) > Math.abs(df)) df = b[2] - a[2];
          }
          const off = [['tấm', dh], ['nút', dt], ['hình', df]].filter(q => Math.abs(q[1]) >= 1).map(q => `${q[0]} ${q[1] > 0 ? '+' : ''}${Math.round(q[1])}px`);
          if (off.length) moved.push(`"${label}" ${step}: ${off.join(', ')}`);
          if (!x.isConnected) break;
        }
      }
      return { n, moved };
    }
  },

  async still(pages) {
    await pool(pages, 3, async page => {
      const p = await open(page, { h: 3000 }), out = [];      // màn cao: xét nhiều hình một lượt
      await p.mouse.move(0, 0);
      for (let y = 0, end = 1; y < end; y += 2600) {
        end = await p.evaluate(async y => { scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 300)); return document.documentElement.scrollHeight; }, y);
        out.push(...await p.evaluate(restless));
      }
      report(`${page} ${W}px`, [...new Set(out.concat(p.errs))], 'đứng yên');
      await p.context().close();
    });
  },

  async cls(pages) {
    await pool(pages, 3, async page => {
      const p = await open(page, {
        before: async (p, ctx) => {
          if (opt.slow) {
            const s = await ctx.newCDPSession(p);
            await s.send('Network.enable');
            await s.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 2e5, uploadThroughput: 9e4 });
          }
          await p.addInitScript(() => {
            window.__cls = [];
            new PerformanceObserver(l => l.getEntries().forEach(e => { if (!e.hadRecentInput) __cls.push([e.value, e.sources.slice(0, 3).map(s => { const n = s.node && (s.node.nodeType === 1 ? s.node : s.node.parentElement); return (n ? n.tagName.toLowerCase() + '.' + n.classList.value.split(' ')[0] : '?') + ' y ' + Math.round(s.previousRect.y) + '→' + Math.round(s.currentRect.y); }).join(', ')]); })).observe({ type: 'layout-shift', buffered: true });
          });
        }
      });
      await p.waitForTimeout(opt.slow ? 3000 : 1500);
      const r = await p.evaluate(() => __cls), sum = r.reduce((a, x) => a + x[0], 0);
      report(`${page} ${W}px`, sum > .05 ? [`CLS ${sum.toFixed(3)}`, ...r.sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[0].toFixed(3) + '  ' + x[1])] : [], 'CLS ' + sum.toFixed(3));
      await p.context().close();
    });
  },

  async drag(pages) {
    for (const page of pages) {
      const mk = async () => { const p = await open(page, { w: 393, h: 851, touch: true }); return { p, cdp: await p.context().newCDPSession(p) }; };
      const first = await mk(), ids = await itemIds(first.p), out = [];
      const tabs = [first, ...await Promise.all(Array.from({ length: Math.min(4, ids.length - 1) }, mk))];
      let n = 0;
      /* Ô nào có điểm kéo thì phải mở ra mới biết: mở tất cả. Trang không có lưới: kéo ngay trên trang. */
      await pool(ids.length ? ids : [null], tabs.length, async (id, k) => {
        const { p, cdp } = tabs[k];
        if (id) try { await openSheet(p, id); } catch (e) { out.push('#' + id + '  ' + e.message.split('\n')[0]); return; }
        /* Tay cầm: phần tử trong hình tự nhận cử chỉ (touch-action: none). Hình vẽ lại khi kéo nên tìm lại theo thứ tự, không giữ phần tử. */
        const count = await p.evaluate(() => {
          const top = document.querySelector('dialog.k-gallery-sheet[open]') || document;
          window.__pt = k => [...top.querySelectorAll('figure.k-viz')].flatMap(f => [...f.querySelectorAll('svg *')].filter(e => getComputedStyle(e).touchAction === 'none' && e.getClientRects().length)
            .filter((e, i, all) => !all.some(q => q !== e && q.contains(e))).slice(0, 2))[k];
          let n = 0; while (__pt(n)) n++;
          return n;
        });
        for (let i = 0; i < count; i++) {
          n++;
          let why = 'x';
          for (let turn = 0; why && turn < 3; turn++) {          // máy bận thì chậm nhịp: chỉ báo khi lần ba vẫn sai
            await p.evaluate(i => __pt(i).scrollIntoView({ block: 'center', behavior: 'instant' }), i);
            await p.waitForTimeout(150 + 500 * turn);
            /* x, y: một điểm chạm trúng tay cầm (tâm của đường xiên hay nhóm có nhãn thường nằm ngoài nét). */
            const pos = () => p.evaluate(i => {
              const e = __pt(i), s = [scrollY];
              if (!e) return { s: '' };
              for (let q = e; q; q = q.parentElement) s.push(q.scrollTop);
              const r = e.getBoundingClientRect(), at = [];
              for (const v of [.5, .3, .7, .1, .9]) for (const u of [.5, .3, .7, .1, .9]) at.push([r.x + r.width * u, r.y + r.height * v]);
              const hit = at.find(q => { const t = document.elementFromPoint(q[0], q[1]); return t && e.contains(t); });
              return { s: s.join(), hit, cx: r.x + r.width / 2, cy: r.y + r.height / 2, d: e.closest('figure').innerHTML };
            }, i);
            let far = 0, scrolled = false, missed = true;
            for (const dir of [1, -1]) {                          // tay cầm nằm sát biên thì chỉ đi được một phía
              const f = await pos();
              if (!f.hit) continue;
              missed = false;
              const [x0, y0] = f.hit, touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
              await touch('touchStart', x0, y0);
              for (let k = 1; k <= 8; k++) { await touch('touchMove', x0 + 4 * k * dir, y0 - 8 * k * dir); await p.waitForTimeout(16); }
              await p.waitForTimeout(60 + 200 * turn);
              const z = await pos();
              far = Math.max(far, z.d ? Math.hypot(z.cx - f.cx, z.cy - f.cy) : 0, z.d && z.d !== f.d ? 3 : 0);      // vạch xiên tự xoay quanh tâm: hình đổi là đủ
              await touch('touchEnd');
              await p.waitForTimeout(80);
              scrolled = scrolled || (await pos()).s !== f.s;
            }
            why = missed ? '' : scrolled ? 'trang cuộn khi kéo tay cầm' : far < 3 ? 'tay cầm không đi theo ngón tay' : '';
          }
          if (why) out.push(`${id ? '#' + id : 'hình ' + (i + 1)}  ${why}`);
        }
      });
      report(page, [...new Set(out.concat(...tabs.map(t => t.p.errs)))], n + ' tay cầm');
      await Promise.all(tabs.map(t => t.p.context().close()));
    }
  },

  async text(pages) {
    for (const page of pages) {
      const first = await open(page), ids = await itemIds(first), out = [];
      const tabs = [first, ...await Promise.all(Array.from({ length: Math.min(3, Math.max(0, ids.length - 1)) }, () => open(page)))];
      await pool(ids.length ? ids : [null], tabs.length, async (id, k) => {
        const p = tabs[k];
        if (id) try { await openSheet(p, id); } catch (e) { out.push('#' + id + '  ' + e.message.split('\n')[0]); return; } else await p.waitForTimeout(800);
        (await p.evaluate(overlaps)).forEach(m => out.push((id ? '#' + id + '  ' : '') + m));
      });
      report(`${page} ${W}px`, [...new Set(out)].sort(), (ids.length || 1) + ' chỗ');
      await Promise.all(tabs.map(p => p.context().close()));
    }
    /* Chạy trong trang: từng hình, ở trạng thái đầu rồi với mỗi thanh trượt ở năm mức. */
    async function overlaps() {
      const top = document.querySelector('dialog.k-gallery-sheet[open]') || document, wait = t => new Promise(r => setTimeout(r, t)), bad = [];
      const seen = e => { for (let q = e; q && q.tagName !== 'svg'; q = q.parentElement) { const s = getComputedStyle(q); if (+s.opacity < .15 || s.visibility !== 'visible' || s.display === 'none') return false; } return true; };
      const look = (fig, when) => fig.querySelectorAll('svg').forEach(svg => {
        const list = [...svg.querySelectorAll('text')].filter(t => t.textContent.trim() && t.getClientRects().length && seen(t)).map(t => {
          const m = t.getScreenCTM(), r = t.getBoundingClientRect(), turned = Math.abs(m.b) > .01, h = r.height * .2;      // bỏ phần lề trên dưới của dòng chữ
          return { s: t.textContent.trim().slice(0, 18), turned, x0: r.left, x1: r.right, y0: r.top + h, y1: r.bottom - h };
        }).filter(q => !q.turned);
        list.forEach((a, i) => list.slice(i + 1).forEach(b => {
          const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
          if (w > 2 && h > 2 && w * h > .12 * Math.min((a.x1 - a.x0) * (a.y1 - a.y0), (b.x1 - b.x0) * (b.y1 - b.y0))) bad.push(`"${a.s}" đè "${b.s}"${when}`);
        }));
      });
      for (const fig of top.querySelectorAll('figure.k-viz')) {
        if (!fig.getClientRects().length) continue;
        look(fig, '');
        for (const r of [...fig.querySelectorAll('input[type=range]')]) {
          const keep = r.value, name = (r.closest('label') || r).textContent.trim().slice(0, 20) || r.getAttribute('aria-label') || 'range';
          for (const t of [0, .25, .5, .75, 1]) {
            r.value = +(r.min || 0) + t * ((r.max || 100) - (r.min || 0));                                        // trình duyệt tự làm tròn theo step
            r.dispatchEvent(new Event('input', { bubbles: true })); await wait(250); look(fig, ` khi ${name} = ${r.value}`);
          }
          r.value = keep; r.dispatchEvent(new Event('input', { bubbles: true })); await wait(60);
        }
      }
      return [...new Set(bad)].slice(0, 6);
    }
  },

  async gap([page, sel]) {
    if (!sel) usage('gap cần trang và selector của các phần tử cạnh nhau');
    await pool([[1280, 1], [1280, 2], [1164, 1.1], [1024, 1.25], [900, 1.5], [1440, 1.75], [390, 3], [393, 2.75]], 3, async ([w, dpr]) => {
      /* Tỉ lệ thật của trình duyệt, không phải giả lập: giả lập thì ô HTML ở tỉ lệ lẻ bị làm tròn khác máy thật. */
      const real = await chromium.launch({ args: ['--force-device-scale-factor=' + dpr, `--window-size=${w},900`] });
      try {
        const p = await open(page, { w, dpr, real });
        await p.waitForFunction(sel => [...document.querySelectorAll(sel)].some(e => e.checkVisibility() && e.getBoundingClientRect().width), sel, { timeout: 8000 }).catch(() => {});
        await p.waitForTimeout(700);
        /* Nhóm theo cha và dòng; dòng nhiều phần tử nhất trước. Phần tử đứng một mình: tự nó là một nhóm. */
        const groups = await p.evaluate(sel => {
          const by = new Map();
          for (const e of document.querySelectorAll(sel)) {
            const r = e.getBoundingClientRect();
            if (!r.width || !r.height || !e.checkVisibility()) continue;
            if (!by.has(e.parentElement)) by.set(e.parentElement, []);
            const rows = by.get(e.parentElement), row = rows.find(q => { const t = q[0].getBoundingClientRect(); return Math.abs(t.y + t.height / 2 - r.y - r.height / 2) < 2; });
            if (row) row.push(e); else rows.push([e]);
          }
          window.__g = [...by.values()].flat().sort((a, b) => b.length - a.length).slice(0, 8);
          return __g.length;
        }, sel), out = [], good = [];
        for (let g = 0; g < groups; g++) {
          await p.evaluate(g => __g[g][0].scrollIntoView({ block: 'center', behavior: 'instant' }), g);
          await p.waitForTimeout(120);
          const row = await p.evaluate(g => __g[g].map(e => e.getBoundingClientRect()).map(r => [r.left, r.right, r.top, r.height]).sort((a, b) => a[0] - b[0]).filter(r => r[0] >= 0 && r[1] <= innerWidth), g);
          if (!row.length) continue;
          const png = (await p.screenshot()).toString('base64');
          const gaps = await p.evaluate(async ([png, row, dpr, at]) => {
            const im = new Image(); im.src = 'data:image/png;base64,' + png; await im.decode();
            const c = document.createElement('canvas'); c.width = im.width; c.height = 1;
            const x = c.getContext('2d'), y = Math.floor((row[0][2] + row[0][3] * at) * dpr); x.drawImage(im, 0, -y);
            const px = x.getImageData(0, 0, im.width, 1).data, same = (i, j) => [0, 1, 2].every(k => Math.abs(px[4 * i + k] - px[4 * j + k]) < 10);
            if (row.length > 1) return row.slice(1).map((r, i) => { const m = Math.floor((row[i][1] + r[0]) / 2 * dpr); let a = m, b = m; while (a > 0 && same(a - 1, m) && m - a < 60) a--; while (b < im.width - 1 && same(b + 1, m) && b - m < 60) b++; return b - a + 1; });
            /* Một phần tử tô vạch bằng gradient: các dải trong lòng nó; khe là màu có dải hẹp hơn. */
            const runs = [], end = Math.floor(row[0][1] * dpr);
            for (let i = Math.ceil(row[0][0] * dpr); i < end; i++) { const l = runs[runs.length - 1]; if (l && same(l.at, i)) l.n++; else runs.push({ at: i, n: 1 }); }
            const kinds = [];
            runs.slice(1, -1).forEach(r => { const k = kinds.find(k => same(k[0].at, r.at)); if (k) k.push(r); else kinds.push([r]); });
            return kinds.filter(k => k.length > 1).sort((a, b) => a.reduce((s, r) => s + r.n, 0) / a.length - b.reduce((s, r) => s + r.n, 0) / b.length).map(k => k.map(r => r.n))[0] || [];
          }, [png, row, dpr, +opt.at || .5]);
          if (gaps.length < 2) continue;
          if (new Set(gaps).size > 1 || gaps[0] < 2) out.push('khe (điểm ảnh thật): ' + gaps.slice(0, 24).join(' ')); else good.push(gaps[0]);
        }
        if (!out.length && !good.length) out.push(groups ? 'không hàng nào có từ hai khe trở lên' : 'không thấy phần tử nào khớp ' + sel);
        report(`${page} ${w}px × ${dpr}`, out, good.length + ' hàng, khe ' + [...new Set(good)].join(', '));
      } finally { await real.close(); }
    });
  }
};

if (!CMD[cmd] || !args.length) usage();
(async () => {
  browser = await chromium.launch(W < 700 || cmd === 'drag' ? {} : { ignoreDefaultArgs: ['--hide-scrollbars'] });
  try { await CMD[cmd](args); } catch (e) { bad++; console.log('✗ ' + e.message.split('\n')[0]); }
  await browser.close();
  if (bad) console.log(bad + ' failing');
  process.exit(bad ? 1 : 0);
})();
