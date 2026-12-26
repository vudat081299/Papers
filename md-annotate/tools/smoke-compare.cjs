/* Bấm thật trong Chromium, chỉ tab Compare (MDAN-099): dán bản mới, chọn từng chỗ, lưu, Undo, bỏ, tải lại trang, đổi file,
 * file code, điện thoại. Chạy: python3 -m http.server 8347 (ở gốc repo), rồi
 *       node md-annotate/tools/smoke-compare.cjs http://127.0.0.1:8347/md-annotate/
 * Thiếu playwright thì thoát mã 2 (BỎ QUA). */
'use strict';
const BASE = process.argv[2] || 'http://127.0.0.1:8347/md-annotate/';
let chromium;
for (const name of ['playwright-core', 'playwright']) { try { ({ chromium } = require(name)); break; } catch (e) { /* thử tên tiếp theo */ } }
if (!chromium) { console.log('BỎ QUA: chưa có playwright.'); process.exit(2); }

let fails = 0;
const check = (name, ok, detail = '') => { if (!ok) fails++; console.log(`${ok ? '  ok  ' : '  LỖI'} ${name}${detail ? '  — ' + detail : ''}`); };
const LONG = Array.from({ length: 12 }, (_, i) => 'Filler paragraph number ' + (i + 1) + '.').join('\n\n');
const A = ['# Plan', '', 'Goal: ship login by May.', '', '## Scope', '', '- Email login', '- Google login', '', LONG, '', '## Risks', '',
  'The token may leak if we store it in localStorage.', '', 'We will test on staging first.', ''].join('\n');
const B = A.replace('by May', 'by the end of June').replace('- Google login\n', '- Google login\n- Apple login\n')
  .replace('store it in localStorage', 'log it').replace('We will test on staging first.\n', '');

(async () => {
  const browser = await chromium.launch(), errors = [];
  const open = async (o) => {
    const c = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 860 }, reducedMotion: 'reduce' }, o));
    await c.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(BASE).origin });
    const p = await c.newPage();
    p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    p.on('pageerror', (e) => errors.push(String(e)));
    await p.goto(BASE); await p.waitForFunction(() => window.marked && window.DOMPurify);
    return p;
  };
  /* Đọc phiên đã lưu (chờ lưu xong). */
  const doc = async (p) => { await p.waitForTimeout(400); return p.evaluate(() => { const s = JSON.parse(localStorage.getItem('md-annotate:s:' + JSON.parse(localStorage.getItem('md-annotate:current')))); return s.docs[s.open]; }); };
  const text = async (p, t) => { await p.click('#tab-edit'); await p.fill('#src-input', t); await p.waitForTimeout(350); };
  const clip = async (p, t) => { await p.evaluate((x) => navigator.clipboard.writeText(x), t); };
  const comment = async (p, para, words) => {
    await p.click('#tab-view');
    await p.evaluate((q) => { const el = [...document.querySelectorAll('#v-md p, #v-md li')].find((x) => x.textContent === q), r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }, para);
    await p.waitForSelector('#fab:not([hidden])'); await p.click('#fab'); await p.fill('#pop-text', words); await p.click('#pop-save');
  };
  const pick = (p, i, side) => p.click(`.ma-chg[data-i="${i}"] .ma-cpick[data-pick="${side}"]`);
  const kinds = (p) => p.$$eval('.ma-chg', (els) => els.map((e) => e.className.match(/is-(edit|add|del)/)[1]).join());
  const sum = (p) => p.textContent('#cmp-sum');

  await Promise.all([
    (async () => {   // luồng chính
      const p = await open();
      check('trang trống: không có tab Compare', await p.isHidden('#tab-cmp'));
      await text(p, A);
      await comment(p, 'Goal: ship login by May.', 'Lùi hạn'); await comment(p, 'Email login', 'Bỏ mục này');
      await p.click('#tab-cmp');
      check('chưa có bản mới: thẻ dán, chưa có thanh Save', await p.isVisible('#cmp-paste') && await p.isHidden('#cmp-save'));
      check('bản đang dùng hiện đủ dòng', await p.$$eval('#cmp-rows .ma-cl', (e) => e.length) === A.split('\n').length);
      await clip(p, B); await p.keyboard.press('Control+V'); await p.waitForSelector('.ma-chg');
      check('Ctrl+V: hiện các chỗ đổi', await kinds(p) === 'edit,add,edit,del' && await sum(p) === '4 changes · 0 decided', await kinds(p) + ' ' + await sum(p));
      check('chỉ tô từ đổi', await p.$$eval('.ma-chg[data-i="0"] .ma-cw', (e) => e.map((x) => x.textContent).join('|')) === 'May|the end of June');
      check('phần giống nhau gập, bấm thì mở', await p.$$eval('.ma-fold', (e) => e.length) === 1 && await p.evaluate(() => { const n = document.querySelectorAll('.ma-cr').length; document.querySelector('.ma-fold').click(); return document.querySelectorAll('.ma-cr').length > n; }));
      check('nhận xét cũ hiện cạnh chỗ đổi', /Lùi hạn/.test(await p.textContent('.ma-chg[data-i="0"]')) && await p.$$eval('.ma-chg__cm', (e) => e.length) === 1);
      check('hai cột, trang không cuộn', await p.evaluate(() => { const [a, b] = document.querySelectorAll('.ma-chg__s'); return b.getBoundingClientRect().left > a.getBoundingClientRect().right - 2 && document.documentElement.scrollHeight <= innerHeight + 1; }));
      let d = await doc(p);
      check('chưa lưu: bản chính còn nguyên, bản mới lưu tạm', d.text === A && d.next.text === B && d.comments.length === 2);
      await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector('.ma-chg .ma-cl__t')); getSelection().removeAllRanges(); getSelection().addRange(r); });
      await p.waitForTimeout(250);
      check('bôi đen ở Compare: không hộp, không nút nhận xét', await p.isHidden('#fab') && await p.isHidden('#pop'));
      await p.keyboard.press('x');
      check('X nhận bản mới rồi tới chỗ sau', await p.getAttribute('.ma-chg.is-cur', 'data-i') === '1' && await p.$eval('.ma-chg[data-i="0"]', (e) => e.classList.contains('is-new')));
      await p.keyboard.press('u');
      check('U giữ bản cũ', await p.$eval('.ma-chg[data-i="1"]', (e) => e.classList.contains('is-old')) && await sum(p) === '4 changes · 2 decided');
      await p.click('#tab-view');
      check('rời tab: có chấm báo', await p.$eval('#tab-cmp', (e) => e.classList.contains('has-next')));
      await doc(p); await p.reload(); await p.waitForFunction(() => window.marked); await p.click('#tab-cmp'); await p.waitForSelector('.ma-chg');
      check('tải lại trang: bản mới và lựa chọn còn', await sum(p) === '4 changes · 2 decided');
      await p.click('#cmp-save'); await p.waitForTimeout(500);
      const want = B.replace('- Apple login\n', '');
      d = await doc(p);
      check('Save: bản kết quả thành bản chính, bản tạm bị xoá', d.text === want && !('next' in d), JSON.stringify(d.text.slice(0, 80)));
      check('Save: về Preview, không bản lưu nào còn văn bản cũ', await p.isVisible('#v-md') && await p.evaluate((a) => !Object.values(localStorage).some((v) => v.includes(JSON.stringify(a).slice(1, -1))), A));
      check('Save: nhận xét ở chỗ đổi bỏ, còn lại giữ, thêm nhận xét báo agent', d.comments.length === 2 && d.comments[0].comment === 'Bỏ mục này' && /Bỏ đoạn bạn đã thêm/.test(d.comments[1].comment), JSON.stringify(d.comments.map((c) => c.comment)));
      check('Save: prompt đi theo', /Apple login/.test(await p.textContent('#out')) && !/Lùi hạn/.test(await p.textContent('#out')));
      check('Save: chỉ chỗ chưa quyết là chưa đọc', await p.$$eval('#wrap-md .ma-lane__b.is-todo:not(.is-head)', (e) => e.length) === 1 && /1 block left/.test(await p.textContent('#toast')), await p.textContent('#toast'));
      check('Save: đứng ở chỗ chưa đọc', await p.evaluate(() => { const b = document.querySelector('#wrap-md .ma-lane__b.is-cur').getBoundingClientRect(), t = [...document.querySelectorAll('#v-md p')].find((x) => /log it/.test(x.textContent)).getBoundingClientRect(); return Math.abs(b.top - t.top) < 12; }));
      await comment(p, 'Filler paragraph number 1.', 'Mới ghi');
      if (await p.isHidden('#toast')) check('Undo còn trên toast', false);
      await p.click('.ma-toast__btn'); d = await doc(p);
      check('Undo: trả bản cũ, nhận xét, bản tạm; giữ nhận xét mới ghi', d.text === A && d.next.text === B && Object.keys(d.next.picks).length === 2 && d.comments.map((c) => c.comment).join() === 'Lùi hạn,Bỏ mục này,Mới ghi', JSON.stringify(d.comments.map((c) => c.comment)));
      check('Undo: về tab Compare', await p.isVisible('.ma-chg'));
      await p.click('#cmp-all');
      check('Accept all: chỉ chỗ chưa quyết', await sum(p) === '4 changes · 4 decided' && await p.$eval('.ma-chg[data-i="1"]', (e) => e.classList.contains('is-old')) && await p.isHidden('#cmp-all'));
      await p.click('#cmp-save'); await p.waitForTimeout(300);
      check('quyết hết rồi Save: không còn gì phải đọc', /Nothing left/.test(await p.textContent('#toast')) && await p.textContent('#rv-pct') === '100%');
      await p.context().close();
    })(),
    (async () => {   // Discard, dán lại, bản giống hệt, bản lạ, sửa bản đang dùng, đổi file, file code
      const p = await open();
      await text(p, A); await p.click('#tab-cmp'); await clip(p, B); await p.click('#cmp-paste'); await p.waitForSelector('.ma-chg');
      await pick(p, 1, 'old'); await pick(p, 1, 'old');
      check('bấm lại lựa chọn là bỏ nó', await sum(p) === '4 changes · 0 decided');
      await pick(p, 1, 'old');
      await p.click('#tab-edit'); await p.fill('#src-input', A.replace('# Plan', '# Plan 2')); await p.waitForTimeout(350); await p.click('#tab-cmp');
      check('sửa bản đang dùng: so lại, lựa chọn chỗ khác còn', await sum(p) === '5 changes · 1 decided', await sum(p));
      await text(p, A); await p.click('#tab-cmp');
      await p.click('#cmp-drop'); let d = await doc(p);
      check('Discard: bỏ bản mới, bản chính nguyên', !('next' in d) && d.text === A && await p.isVisible('#cmp-paste'));
      await p.click('.ma-toast__btn'); d = await doc(p);
      check('Discard: Undo trả cả lựa chọn', d.next.text === B && await sum(p) === '4 changes · 1 decided');
      await clip(p, A); await p.click('#cmp-again'); await p.waitForTimeout(200);
      check('dán bản giống hệt: No changes, không Save được', await sum(p) === 'No changes' && await p.isDisabled('#cmp-save'));
      await clip(p, 'Something else entirely\n\nnot related'); await p.click('#cmp-again'); await p.waitForTimeout(200);
      check('dán bản không liên quan: có cảnh báo', /right file/.test(await p.textContent('#cmp-note')));
      await p.setInputFiles('#file-in', { name: 'b.md', mimeType: 'text/markdown', buffer: Buffer.from(B) }); await p.waitForTimeout(200);
      check('mở file ở Compare: là bản mới, không thêm vào cây', await sum(p) === '4 changes · 0 decided');
      await p.click('#tab-view');
      await p.setInputFiles('#file-in', { name: 'main.py', mimeType: 'text/plain', buffer: Buffer.from('def f():\n    return 1\n\nprint(f())\n') }); await p.waitForTimeout(300);
      check('file khác: không có bản mới của file kia', !(await p.$eval('#tab-cmp', (e) => e.classList.contains('has-next'))) && await p.isVisible('#v-src'));
      await p.click('#tab-cmp'); await clip(p, 'def f():\n    return 2\n\nprint(f())\n'); await p.click('#cmp-paste'); await p.waitForSelector('.ma-chg');
      check('file code: so được', await kinds(p) === 'edit');
      await p.click('#cmp-save'); d = await doc(p);
      check('file code: Save về Source', /return 2/.test(d.text) && await p.isVisible('#v-src') && /1 change left/.test(await p.textContent('#toast')), await p.textContent('#toast'));
      await p.click('.ma-tree__list [data-id]:has-text("untitled")'); await p.waitForTimeout(200);
      const t2 = await p.isVisible('.ma-toast__btn'); if (t2) await p.click('.ma-toast__btn');
      const s = await p.evaluate(async () => { await new Promise((r) => setTimeout(r, 400)); const s = JSON.parse(localStorage.getItem('md-annotate:s:' + JSON.parse(localStorage.getItem('md-annotate:current')))); return Object.values(s.docs).map((x) => [x.text, x.next && x.next.text]); });
      check('Undo sau khi đổi file: trả đúng file code, không đụng file đang mở', t2 && s.some((x) => /return 1/.test(x[0]) && /return 2/.test(x[1])) && s.some((x) => x[0] === A && x[1] === B), JSON.stringify(s.map((x) => x[0].slice(0, 20))));
      await p.context().close();
    })(),
    (async () => {   // Undo không nuốt việc làm sau đó; bộ nhớ đầy; dán trễ
      const p = await open(), undo = () => p.click('.ma-toast__btn');
      const start = async () => { await p.click('#tab-cmp'); await clip(p, B); await p.click('#cmp-paste'); await p.waitForSelector('.ma-chg'); };
      await text(p, A); await start();
      await p.click('#cmp-drop'); await comment(p, 'Filler paragraph number 1.', 'Sau Discard'); await text(p, A + 'Typed later.\n'); await undo();
      let d = await doc(p);
      check('Undo của Discard: chỉ trả bản mới, chữ gõ và nhận xét sau đó còn', d.next.text === B && d.text === A + 'Typed later.\n' && d.comments.map((c) => c.comment).join() === 'Sau Discard', JSON.stringify([d.text.slice(-20), d.comments.length]));
      await pick(p, 0, 'new'); await p.click('#cmp-all'); await pick(p, 2, 'old'); await undo();
      check('Undo của Accept all: giữ lựa chọn khác', /· 2 decided/.test(await sum(p)), await sum(p));
      await p.click('#cmp-save'); await p.waitForTimeout(200);
      await p.click('.ma-item [aria-label*="dit"], #list [aria-label*="dit"]').catch(() => {});
      if (await p.isVisible('#pop')) {
        await p.fill('#pop-text', 'Đang gõ dở'); await undo();
        check('Undo của Save: hộp nhận xét đang gõ thì giữ', await p.inputValue('#pop-text') === 'Đang gõ dở' && !('next' in await doc(p)));
        check('Undo của Save: hộp đang gõ thì nút Undo vẫn còn', /Undo save/.test(await p.textContent('#toast')));
        await p.click('#pop-cancel'); await undo();
        check('Undo của Save: huỷ nhận xét rồi thì Undo được', (await doc(p)).next.text === B);
      } else check('mở được hộp sửa nhận xét', false);
      await p.click('#cmp-drop'); await start(); await p.click('#cmp-save'); await p.waitForTimeout(200);
      const saved = (await doc(p)).text; await text(p, saved + 'After save.\n'); await undo(); d = await doc(p);
      check('Undo của Save: văn bản đã sửa thì từ chối, không mất chữ', d.text === saved + 'After save.\n' && /cannot be undone/.test(await p.textContent('#toast')));
      await start();
      await p.evaluate(() => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/:s:/.test(k)) throw new DOMException('full', 'QuotaExceededError'); return set.call(this, k, v); }; window.__fix = () => { Storage.prototype.setItem = set; }; });
      await p.click('#cmp-save'); await p.waitForTimeout(200);
      check('Save khi bộ nhớ đầy: báo, không nói Saved', /storage is full/.test(await p.textContent('#toast')) && !/Saved\./.test(await p.textContent('#toast')), await p.textContent('#toast'));
      await p.evaluate(() => { window.__fix(); navigator.clipboard.readText = () => new Promise((r) => { window.__late = r; }); });
      await p.click('#tab-cmp'); await p.click('#cmp-paste'); await p.click('#btn-new'); await p.evaluate((t) => window.__late(t), B); await p.waitForTimeout(200);
      check('dán xong khi đã sang phiên khác: không ghi nhầm file', await p.isHidden('#tab-cmp'));
      await p.context().close();
    })(),
    (async () => {   // nút Undo của Save không bị thông báo khác đè; chỗ xoá chưa quyết; Save khi đang sửa nhận xét; bộ nhớ đầy
      const p = await open(), one = A.replace('by May', 'by June'), msg = () => p.textContent('#toast');
      const start = async (t) => {   // sự kiện dán riêng: clipboard dùng chung với các trang chạy song song
        await p.click('#tab-cmp');
        await p.evaluate((x) => { const d = new DataTransfer(); d.setData('text/plain', x); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, t);
        await p.waitForSelector('.ma-chg');
      };
      await text(p, A); await start(one); await p.click('#cmp-save'); await p.waitForTimeout(300);
      await p.keyboard.press('x'); await p.waitForTimeout(100);
      check('Save rồi X ở khối cuối: thông báo mới, nút Undo còn', /Every block is reviewed/.test(await msg()) && /Undo save/.test(await msg()), await msg());
      await comment(p, 'Filler paragraph number 7.', 'Ghi rồi xoá'); await p.click('#list [aria-label="Delete comment"]');
      check('xoá nhận xét sau Save: có cả hai nút Undo', await p.$$eval('.ma-toast__btn', (e) => e.map((x) => x.textContent).join()) === 'Undo,Undo save', await msg());
      await p.click('.ma-toast__btn >> nth=0');
      check('bấm Undo của nhận xét: nút Undo của Save còn', await p.$$eval('.ma-toast__btn', (e) => e.map((x) => x.textContent).join()) === 'Undo save', await msg());
      await p.click('.ma-toast__btn'); let d = await doc(p);
      check('Undo của Save: chỗ vừa đọc xong là đã nhận, nhận xét sau đó còn', d.text === A && Object.values(d.next.picks).join() === 'new' && d.comments.length === 1, JSON.stringify(d.next.picks));
      await p.click('#cmp-drop'); await start(A.replace('We will test on staging first.\n', ''));
      check('chỗ xoá chưa quyết: có báo trước', /block next to it/.test(await p.textContent('#cmp-note')));
      await p.click('#cmp-save'); await p.waitForTimeout(300);
      check('chỗ xoá chưa quyết: khối cạnh nó chưa đọc', /1 block left to review\. 1 removed or hidden passage/.test(await msg()), await msg());
      await text(p, one.replace('Filler paragraph number 7.', 'Gone.')); await start(A);   // nhận xét mất neo: hộp sửa mở ngay trong Compare
      await p.click('#list [aria-label="Edit comment"]');
      check('nhận xét mất neo: hộp sửa mở ở Compare', await p.isVisible('#pop') && await p.isVisible('#pane-cmp'));
      await p.fill('#pop-text', 'Đang sửa'); await p.evaluate(() => document.getElementById('cmp-save').click());
      check('Save khi đang sửa nhận xét: chờ, chữ còn', await p.isVisible('#pop') && await p.inputValue('#pop-text') === 'Đang sửa' && !!(await doc(p)).next);
      await p.click('#pop-cancel');
      await p.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; });
      await p.click('#cmp-drop');
      check('Discard khi bộ nhớ đầy: báo đúng, có Undo', /Discarded/.test(await msg()) && !/is kept/.test(await msg()) && /Undo discard/.test(await msg()), await msg());
      await p.click('.ma-toast__btn');
      check('Discard khi bộ nhớ đầy: Undo trả bản mới', await p.isVisible('.ma-chg'));
      await p.context().close();
    })(),
    (async () => {   // hết chữ và hết bản mới; màn cảm ứng không đọc được clipboard
      const p = await open();
      await text(p, A); await p.click('#tab-cmp'); await clip(p, B); await p.click('#cmp-paste'); await p.waitForSelector('.ma-chg');
      await text(p, ''); await p.click('#tab-cmp'); await p.click('#cmp-drop'); await p.waitForTimeout(100);
      check('bỏ bản mới khi văn bản trống: về Edit', await p.isVisible('#src-input') && await p.isHidden('#pane-cmp'));
      await p.context().close();
      const t = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await text(t, A); await clip(t, B); await t.click('#tab-cmp');
      await t.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('denied')); });
      await t.click('#cmp-paste'); await t.waitForSelector('#cmp-hand:not([hidden])'); await t.focus('#cmp-in');
      await t.evaluate((x) => { const d = new DataTransfer(); d.setData('text/plain', x); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, B); await t.waitForTimeout(200);
      check('cảm ứng, không đọc được clipboard: dán vào ô', await sum(t) === '4 changes · 0 decided');
      await t.click('#cmp-drop'); await t.click('#cmp-paste'); await t.waitForSelector('#cmp-hand:not([hidden])'); await t.fill('#cmp-in', B);
      check('cảm ứng: ô và nút không tràn', await t.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.getElementById('cmp-use').getBoundingClientRect().height >= 40));
      await t.click('#cmp-use');
      check('cảm ứng: chữ vào ô không qua sự kiện paste thì bấm nút', await sum(t) === '4 changes · 0 decided');
      await t.context().close();
    })(),
    (async () => {   // điện thoại; màu chữ ở cả hai theme
      const p = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await text(p, A); await p.click('#tab-cmp'); await clip(p, B); await p.click('#cmp-paste'); await p.waitForSelector('.ma-chg');
      const m = await p.evaluate(() => { const [a, b] = document.querySelectorAll('.ma-chg__l'), [k, k2] = [...document.querySelectorAll('.ma-cpick')].map((x) => x.getBoundingClientRect()); return { stack: b.getBoundingClientRect().top >= a.getBoundingClientRect().bottom - 1, wide: document.documentElement.scrollWidth <= innerWidth, touch: k.height >= 44, row: k.top === k2.top && k.top >= b.getBoundingClientRect().bottom && k2.right <= innerWidth, body: document.getElementById('cmp-body').clientHeight }; });
      check('điện thoại: một cột kiểu inline, hai nút một hàng, không tràn ngang, nút đủ cỡ chạm, vùng so ≥ 240px', m.stack && m.wide && m.touch && m.row && m.body >= 240, JSON.stringify(m));
      check('điện thoại: không có viên thuốc đã đọc ở Compare', await p.isHidden('#rv-pill'));
      await p.context().close();
    })()
  ]);
  check('không lỗi console', !errors.length, errors.join(' | '));
  await browser.close();
  console.log(fails ? `md-annotate compare: ${fails} LỖI` : 'md-annotate compare: OK');
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
