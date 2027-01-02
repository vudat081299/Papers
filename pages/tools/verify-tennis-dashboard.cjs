/* pages/tools/verify-tennis-dashboard.cjs — bấm thử khung Tennis Dashboard trong trình duyệt: gộp file của hai người, bản đọc cũ, chỗ cuộn khi đổi trang con, Back và Forward, trang Health, bộ lọc ngày, pha chọn sẵn của Replay, tờ in Overview.
   Phép tính và đọc file: verify-tennis-dashboard.py. Tự mở server riêng, mất khoảng nửa phút.
   NODE_PATH=<thư mục có playwright> node pages/tools/verify-tennis-dashboard.cjs     # thoát mã 1 khi có phép kiểm sai */
'use strict';
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '../..'), PAGE = '/pages/tennis-dashboard.html';
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', woff2: 'font/woff2' };
const MADE = JSON.parse(fs.readFileSync(path.join(ROOT, 'pages/data/tennis-dashboard-sample.json'), 'utf8'));
let bad = 0, n = 0;
function is(name, got, want) { n++; if (JSON.stringify(got) !== JSON.stringify(want)) { bad++; console.log('SAI', name, '\n  ra  ', JSON.stringify(got), '\n  cần ', JSON.stringify(want)); } }
/** File xuất giả của một người: ba buổi của bộ mẫu, đổi mã buổi. */
function exported(tag, who, day) {
  const sessions = MADE.sessions.slice(0, 3).map((s, i) => Object.assign({}, s, { session_id: tag + i, synthetic: false }, who ? { player_id: who } : {}));
  return { name: tag + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ kind: MADE.kind, schema: 2, exported_at: day, source: 'iphone', synthetic: false, sessions, answers: MADE.answers })) };
}

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => {
    r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); r.end(d);
  }));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + server.address().port + PAGE, browser = await chromium.launch();

  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage(), at = ' (' + w + ' px)';
    p.on('pageerror', e => is('lỗi trên trang' + at, e.message, ''));
    const state = () => p.evaluate(() => { const t = history.state && history.state.td; return t ? [t.sample, t.view] : null; });
    const tab = async name => { await p.locator('.td-bar-top button', { hasText: name }).first().evaluate(b => b.click()); await p.waitForTimeout(300); };
    const shown = () => p.locator('.td-stage .td-view').first().waitFor();
    await p.goto(url); await p.waitForSelector('#td.is-ready');
    await p.getByRole('button', { name: 'Try a made-up season' }).first().click(); await shown(); await p.waitForTimeout(500);
    is('mở mẫu thì về đầu trang' + at, await p.evaluate(() => scrollY), 0);
    for (const v of ['Session', 'Health', 'Swing', 'Questions', 'Strokes']) {
      await p.evaluate(() => scrollTo(0, 900)); await tab(v);
      const gap = await p.evaluate(() => document.querySelector('.td-stage').getBoundingClientRect().top - document.querySelector('.td-bar-top').getBoundingClientRect().bottom);
      is('đổi sang ' + v + ' khi đang cuộn: đầu nội dung nằm ngay dưới thanh' + at, gap >= 0 && gap < 60, true);
    }
    await p.goBack(); await p.waitForTimeout(300); is('Back về trang con trước' + at, await state(), ['made', 'questions']);
    for (let i = 0; i < 5; i++) { await p.goBack(); await p.waitForTimeout(200); }
    is('Back hết thì về màn mở file' + at, await p.locator('.td-empty').isVisible(), true);
    await p.goForward(); await shown(); is('Forward mở lại mẫu' + at, await state(), ['made', 'overview']);
    await p.reload(); await shown();
    is('tải lại trang vẫn còn mẫu' + at, await state(), ['made', 'overview']);

    await tab('Session'); const replay = await p.evaluate(() => { const r = document.querySelector('.td-rally__name').innerText, o = document.querySelector('.td-player__at').textContent; return { strokes: parseInt(r, 10), long: (r.match(/([\d:]+) long/) || [])[1], bar: o }; });
    is('Replay chọn sẵn pha từ ba cú' + at, replay.strokes > 2, true); is('độ dài ghi ra bằng độ dài thanh chạy' + at, replay.long, replay.bar);

    if (w > 700) {
      await tab('Overview'); const pdf = (await p.pdf({ preferCSSPageSize: true })).toString('latin1');
      is('Overview in ra một tờ', (pdf.match(/\/Type\s*\/Page\b/g) || []).length, 1);
      await p.emulateMedia({ media: 'print' }); is('tờ in không có nút', await p.evaluate(() => [...document.querySelectorAll('#td button')].filter(b => b.offsetParent && !b.classList.contains('td-log__row')).map(b => b.textContent)), []); await p.emulateMedia({ media: 'screen' });
    }

    /* Health: số trống không bao giờ là 0; nhịp tối đa gõ ở đây chỉ nằm trong trình duyệt, số từ app thắng */
    const nums = () => p.locator('.td-fit__nums dd').allTextContents(), put = async (tag, answers, edit) => { await p.setInputFiles('#td input[type=file]', { name: tag + '.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ kind: MADE.kind, schema: 3, exported_at: '2026-11-30T00:00:00Z', source: 'iphone', synthetic: false, answers: Object.assign({}, MADE.answers, answers), sessions: MADE.sessions.slice(0, 2).map((s, i) => edit(Object.assign({}, s, { session_id: 'h' + i, synthetic: false, started_at: new Date(Date.now() - (i ? 2 : 20) * 864e5).toISOString() }), i)) })) }); await p.waitForTimeout(900); await tab('Health'); };
    const period = async name => { await p.locator('.td-fit__pick .k-btn-group button', { hasText: name }).click(); await p.waitForTimeout(200); };
    const wipe = async () => { await p.locator('.td-top button', { hasText: 'Clear data' }).click(); await p.locator('dialog[open] .k-btn--danger').click(); await p.waitForTimeout(500); };
    await put('h', {}, (s, i) => Object.assign(s, { duration_s: 1000, gap_s: 40, energy_kcal: 100 + i, distance_watch_m: i ? null : 1234, heart: { t: [0, 5, 10], bpm: [100, 150, 200] }, track: null, film_s: null, film_paused_s: null }));
    is('Health mở ở 7 ngày, số thiếu là “–”' + at, await nums(), ['16 min', '101 kcal', '–', '–', '150 bpm', '200 bpm']);
    await period('30 days'); is('30 ngày cộng hai buổi' + at, await nums(), ['32 min', '201 kcal', '1.2 km', '–', '150 bpm', '200 bpm']); is('nói mấy buổi có số' + at, await p.getByText('Có số ở 1 trên 2 buổi.').count(), 1);
    is('chưa có nhịp tối đa thì chưa chia vùng' + at, await p.locator('.td-zones').count(), 0);
    await p.locator('#td-hr-max').fill('90'); await p.locator('#td-hr-max').press('Enter'); is('số ngoài mức thì báo, không nhận' + at, [await p.locator('.td-hrmax__say.is-bad').count(), await p.locator('.td-zones').count()], [1, 0]);
    await p.locator('#td-hr-max').fill('200'); await p.locator('#td-hr-max').press('Enter'); await p.waitForTimeout(200); is('gõ xong thì có sáu vùng' + at, await p.locator('.td-zones__time b').allTextContents(), ['0 min', '0 min', '10 s', '0 min', '10 s', '0 min']);
    await p.goto(url + '?h#health'); await shown(); is('tải lại vẫn nhớ' + at, await p.locator('.td-zones').count(), 1);
    await p.locator('.td-fit__plot [role=group]').first().press('ArrowRight'); await p.keyboard.press('Enter'); await p.waitForTimeout(200); is('Enter ở một cột thì xem riêng buổi ấy' + at, await nums(), ['16 min', '100 kcal', '1.2 km', '–', '150 bpm', '200 bpm']);
    await p.getByRole('button', { name: 'Open session' }).click(); await p.waitForTimeout(300); await p.getByRole('button', { name: 'Health numbers' }).click(); await p.waitForTimeout(300); is('Session sang Health giữ nguyên buổi' + at, (await nums())[1], '100 kcal');
    is('không tràn ngang' + at, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await wipe(); is('Clear data xoá cả nhịp tối đa' + at, await p.evaluate(() => localStorage.getItem('tennis-dashboard-heart-max')), null);
    await p.evaluate(() => localStorage.setItem('tennis-dashboard-heart-max', '150')); await put('g', { hr_max_bpm: 200 }, s => s); is('số từ app thắng số đã gõ' + at, [await p.getByText('Nhịp tim tối đa: 200 bpm').count(), await p.locator('#td-hr-max').count()], [1, 0]); await wipe();

    /* Bộ lọc ngày: Today tính từ nửa đêm trên máy người xem; Choose dates mở tới hôm nay dù buổi mới nhất đã cũ */
    const pick = async v => { await p.locator('select[aria-label="Period"]').evaluate((el, v) => { el.value = v; el.dispatchEvent(new Event('change')); }, v); await p.waitForTimeout(300); }, kept = () => p.locator('.td-count').textContent().then(s => s.split('· ')[1]);
    const dawn = new Date().setHours(0, 0, 0, 0), local = new Date(dawn), today = local.getFullYear() + '-' + String(local.getMonth() + 1).padStart(2, '0') + '-' + String(local.getDate()).padStart(2, '0');
    await put('t', {}, (s, i) => Object.assign(s, { started_at: new Date(dawn - (i ? 0 : 1000)).toISOString() })); await pick('today'); is('Today chỉ giữ buổi từ nửa đêm' + at, await kept(), '1 session'); await wipe();
    await put('u', {}, s => s); await pick('today'); is('hôm nay chưa có buổi nào' + at, await kept(), '0 sessions'); await pick('custom'); is('Choose dates mở tới hôm nay' + at, await p.locator('input[aria-label="To date"]').inputValue(), today); await wipe();

    /* Swing: đổi danh sách thì các dòng phải đổi theo; cú không thấy giật có nhãn riêng */
    let hidden = 0;
    await put('w', {}, s => Object.assign(s, { strokes: s.strokes.map(q => q.kind === 'forehand' && q.wrist && q.snap_s != null && hidden < 3 ? (hidden++, Object.assign({}, q, { snap_s: null })) : q) }));
    await tab('Swing'); await p.locator('.td-list button', { hasText: 'No jolt (' }).waitFor(); await p.locator('.td-list button', { hasText: 'No jolt (' }).click(); await p.waitForTimeout(200);
    is('bấm No jolt thì chỉ còn cú không thấy giật' + at, await p.locator('.td-line').count(), 3); await p.locator('.td-line').first().click(); await p.waitForTimeout(200);
    is('cú ấy có nhãn No jolt, danh sách giữ nguyên' + at, [await p.locator('.td-sel .k-chip').allTextContents(), await p.locator('.td-line').count()], [['No jolt'], 3]); await tab('Health'); await wipe();

    /* Hai người */
    const count = () => p.locator('.td-count').textContent().then(s => parseInt(s.split('·')[1], 10)), asks = () => p.locator('dialog[open]').count(), opens = async f => { await p.setInputFiles('#td input[type=file]', f); await p.waitForTimeout(900); };
    const a = exported('a', 'one', '2026-12-01T00:00:00Z'), b = exported('b', 'two', '2026-12-02T00:00:00Z'), c = exported('c', null, '2026-12-03T00:00:00Z');
    await opens(a); is('file đầu mở luôn' + at, [await asks(), await count()], [0, 3]);
    await opens(b); is('khác mã thì hỏi' + at, await asks(), 1); await p.getByRole('button', { name: 'Someone else' }).click(); await p.waitForTimeout(600); is('người khác thì không gộp' + at, await count(), 3);
    await opens(c); is('không mã, không trùng buổi thì hỏi' + at, await asks(), 1); await p.getByRole('button', { name: 'Someone else' }).click(); await p.waitForTimeout(600);
    await opens(b); await p.getByRole('button', { name: 'Same player' }).click(); await p.waitForTimeout(900);
    is('cùng người thì gộp, không mời xoá' + at, [await count(), await p.getByRole('button', { name: 'Remove them' }).isVisible()], [6, false]);
    await p.goto(url + '?z'); await shown(); await opens(b); is('nhớ lựa chọn sau khi tải lại' + at, await asks(), 0);

    /* Bản đọc cũ */
    await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('tennis-dashboard'); r.onsuccess = () => { const t = r.result.transaction('sessions', 'readwrite'), s = t.objectStore('sessions'), g = s.getAll(); g.onsuccess = () => g.result.forEach(x => { delete x.reader; s.put(x); }); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await p.goto(url + '?w'); await shown(); const old = p.getByText('Open the file again');
    is('bản đọc cũ thì nhắc mở lại file' + at, await old.isVisible(), true); await opens([a, b]); is('mở lại rồi thì hết nhắc' + at, await old.isVisible(), false);
    await p.context().close();
  }
  await browser.close(); server.close();
  console.log(bad ? bad + ' phép kiểm sai' : n + ' phép kiểm đúng'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
