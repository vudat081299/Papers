/* pages/tools/verify-tennis-dashboard.cjs — bấm thử khung Tennis Dashboard trong trình duyệt: gộp file của hai người, bản đọc cũ, chỗ cuộn khi đổi trang con, Back và Forward, trang Health, bộ lọc ngày, pha chọn sẵn của Replay, tờ in Overview; và tài khoản với máy chủ giả: buổi mới tới, mất mạng, hết phiên, xem trực tiếp, sửa cú.
   Phép tính và đọc file: verify-tennis-dashboard.py. Tự mở server riêng, mất chừng một phút.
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

const copy = x => JSON.parse(JSON.stringify(x)), UID = '11111111-1111-4111-8111-111111111111', code = i => '00000000-0000-4000-8000-' + String(i).padStart(12, '0');
const some = (a, b) => MADE.sessions.slice(a, b).map((s, i) => Object.assign(copy(s), { session_id: code(a + i), synthetic: false }));
/** Máy chủ giả, không có gì ra mạng. mode: ok | off | expired. hold: chờ từng ấy ms rồi mới trả số của buổi. table: có bảng stroke_edits. lag: ms chờ trước mỗi lần ghi. */
function cloud(list) {
  const S = { list, mode: 'ok', hold: 0, table: true, lag: 0, slow: 0, edits: [], log: [] }, later = ms => new Promise(ok => setTimeout(ok, ms));
  S.route = async r => {
    const q = r.request(), u = new URL(q.url()), to = u.pathname.split('/').pop(), send = (s, b) => r.fulfill({ status: s, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(b) }).catch(() => {});
    if (q.method() === 'OPTIONS') return send(200, {}); if (S.mode === 'off') return r.abort();
    if (S.mode === 'expired') return u.pathname.includes('/auth/') ? send(400, { error_code: 'refresh_token_not_found' }) : send(401, { code: 'PGRST301' });
    if (to === 'live') return send(200, S.live ? [{ updated_at: new Date().toISOString(), data: S.live }] : []);
    if (to === 'stroke_edits') {
      if (!S.table) return send(404, { code: 'PGRST205' }); if (q.method() === 'GET') { const had = S.edits; await later(S.slow); return send(200, had); }
      const e = q.postDataJSON(); await later(S.lag); if (S.refuse === 'off') return r.abort();
      if (S.refuse === 'expired') { S.mode = 'expired'; return send(401, { code: 'PGRST301' }); }
      if (S.refuse === 'gone') { S.list = S.list.filter(s => s.session_id !== e.session_id); return send(409, { code: '23503' }); }
      S.edits = S.edits.filter(x => x.stroke_id + x.field !== e.stroke_id + e.field).concat(e); S.log.push(e.value); return S.refuse === 'lost' ? r.abort() : send(201, null);
    }
    if (to !== 'sessions') return send(200, []);
    const ids = u.searchParams.get('session_id'), hash = s => 'h' + (s.v || 0);
    if (!ids) return send(200, S.list.map(s => ({ session_id: s.session_id, hash: hash(s) })));
    await later(S.hold); return send(200, S.list.filter(s => ids.includes(s.session_id)).map(s => ({ session_id: s.session_id, hash: hash(s), updated_at: '2026-12-31T00:00:00Z', data: s })));
  };
  return S;
}

/** Các trang có tài khoản, mỗi phần một cửa sổ riêng, chạy cùng lúc. */
function account(browser, url, w, h, at) {
  const open = async (S, signed = true) => {
    const c = await browser.newContext({ viewport: { width: w, height: h } }); await c.route('**/*.supabase.co/**', r => S.route(r));
    if (signed) await c.addInitScript(u => { if (sessionStorage.in) return; sessionStorage.in = 1; localStorage.setItem('tennis-dashboard-account', JSON.stringify({ access: 'a', refresh: 'r', until: Date.now() + 36e5, id: u, email: 'a@example.com' })); }, UID);
    const p = await c.newPage(); p.setDefaultTimeout(8000); p.bad = []; p.on('pageerror', e => p.bad.push(e.message)); await p.goto(url); await p.waitForSelector('#td.is-ready'); return p;
  };
  const txt = (p, s) => p.locator(s).first().innerText(), tab = async (p, name) => { await p.locator('.td-bar-top button', { hasText: name }).first().evaluate(b => b.click()); await p.waitForTimeout(300); }, poke = p => p.evaluate(() => [0, 300, 800].forEach(ms => setTimeout(() => dispatchEvent(new Event('online')), ms)));   // đang dở một lượt hỏi thì lần gọi bị bỏ qua
  const until = async (name, fn, want) => { let got; for (let i = 0; i < 60; i++) { got = await fn().catch(e => e.message); if (JSON.stringify(got) === JSON.stringify(want)) break; await new Promise(ok => setTimeout(ok, 150)); } is(name + at, got, want); };
  const done = async p => { is('tài khoản: không lỗi trang' + at, p.bad, []); is('tài khoản: không tràn ngang' + at, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true); await p.context().close(); };
  const shownBy = p => txt(p, '.td-what').then(s => s.split('\n').pop());

  return Promise.all([(async () => {                                                          // buổi mới tới khi đang xem một buổi; hết phiên
    const S = cloud(some(0, 5)), p = await open(S); await until('đầu trang nói dữ liệu từ tài khoản', () => shownBy(p), '5 sessions, from your account'); await tab(p, 'Session');
    const look = () => p.evaluate(() => [document.querySelector('.td-head__pick select').options.length, document.querySelector('.td-head__pick .td-hop.is-next').disabled, document.querySelector('.td-past__row[aria-pressed=true] .td-past__name')?.innerText, document.querySelector('.td-rally__name').innerText]);
    await p.locator('.td-past__row').nth(1).click(); await p.locator('.td-break').last().click(); const old = await look(); S.list = S.list.concat(some(5, 7)); await poke(p);
    await until('buổi mới tới: đi tới được, pha và con số đang xem vẫn giữ', look, [7, false].concat(old.slice(2))); S.list = S.list.slice(0, 6); await poke(p); await until('xoá buổi thì ô chọn bớt', async () => (await look())[0], 6);
    S.list = [Object.assign(copy(S.list[0]), { session_id: code(50), strokes: MADE.sessions.flatMap(s => s.strokes.filter(q => q.kind === 'overhead')).slice(0, 60).map((q, i) => Object.assign({}, q, { id: 'k' + i, t: i * 9, outcome: i % 4 ? 'in' : 'net' })) })]; await poke(p); await p.waitForTimeout(600); await tab(p, 'Session'); await until('giao bóng: số nhiều viết đúng', async () => /75% of serves, smashes in/.test(await txt(p, '.td-facts')), true);
    S.mode = 'expired'; await poke(p); await until('hết phiên thì nói ra', async () => /Phiên đăng nhập đã hết\. Hãy đăng nhập lại\./.test(await txt(p, '.td-says')), true); await done(p);
  })(), (async () => {                                                                        // mất mạng lần đầu, đang tải, tài khoản trống, bản đọc cũ, tự đăng xuất
    const S = cloud(some(0, 3)), claim = p => async () => [await p.getByText('Tài khoản này chưa có buổi nào').isVisible(), await p.locator('.td-empty .k-empty__title').first().innerText()]; S.mode = 'off'; const p = await open(S);
    await until('mất mạng lần đầu: không nói tài khoản trống', claim(p), [false, 'Not connected']); S.mode = 'ok'; S.hold = 1500; await poke(p); await until('đang tải: không nói tài khoản trống', claim(p), [false, 'Loading your sessions']); await until('tải xong thì mở', () => shownBy(p), '3 sessions, from your account');
    S.mode = 'off'; await p.evaluate(() => new Promise(ok => { const r = indexedDB.open('tennis-dashboard-account'); r.onsuccess = () => { const t = r.result.transaction('sessions', 'readwrite'), s = t.objectStore('sessions'), g = s.getAll(); g.onsuccess = () => g.result.forEach(x => { x.reader = 1; s.put(x); }); t.oncomplete = () => { r.result.close(); ok(); }; }; }));
    await p.reload(); await until('mở lại khi mất mạng: vẫn còn buổi', () => shownBy(p), '3 sessions, from your account'); is('dữ liệu tài khoản: không bảo mở lại file' + at, await p.getByText('Open the file again').isVisible(), false);
    await p.getByRole('button', { name: 'Manage account' }).click(); await p.getByRole('button', { name: 'Sign out' }).click(); await p.waitForTimeout(400); is('tự đăng xuất thì không báo' + at, await txt(p, '.td-says'), ''); await done(p);
    const e = await open(cloud([])); await until('tài khoản trống thật thì nói', claim(e), [true, 'No sessions yet']); await done(e);
  })(), (async () => {                                                                        // trực tiếp: ghi tiếp một buổi thì lần Stop thứ hai cũng báo, và đợi bản mới
    const S = cloud(some(0, 3)), p = await open(S), start = new Date(Date.now() - 6e5).toISOString(), again = (v, count) => { const s = Object.assign(some(3, 4)[0], { started_at: start, v }); s.strokes = s.strokes.slice(0, count); return s; };
    const beat = state => { S.live = { v: 1, session_id: code(3), started_at: start, state, measures_swing: true, bpm: 130, count: 1, strokes: [{ id: '1', t_s: 1, at: Date.now() / 1000, kind: 'forehand', swing_dps: 1400, settled: true }] }; };
    const live = () => p.evaluate(() => [document.querySelector('.td-live-box').dataset.state, !!document.querySelector('.td-live').offsetParent || !!document.querySelector('.td-live-bar').offsetParent]), head = () => txt(p, '.td-facts').then(s => s.split(' · ')[0]);
    beat('playing'); await until('trực tiếp: đang đánh', live, ['playing', true]); beat('over'); await until('trực tiếp: Stop', live, ['over', true]); S.list = S.list.concat(again(1, 60)); await until('trực tiếp: buổi tự mở', head, '60 strokes');
    beat('playing'); await until('ghi tiếp: lại thấy đang đánh', live, ['playing', true]); await p.locator('.td-live-bar button').click().catch(() => {}); beat('over'); await until('ghi tiếp: Stop lần hai cũng báo', live, ['over', true]); await p.waitForTimeout(3300); is('ghi tiếp: bản cũ đang có thì chưa mở' + at, await live(), ['over', true]);
    S.list = S.list.slice(0, 3).concat(again(2, 90)); await until('ghi tiếp: bản mới tự mở', head, '90 strokes'); await done(p);
  })(), (async () => {                                                                        // sửa cú
    const S = cloud(some(0, 5)); S.list[1].synthetic = true; S.table = false; const p = await open(S), box = p.locator('.td-fix'), dd = i => box.locator('.k-dd__btn').nth(i), choose = async (i, label) => { await dd(i).click(); await p.locator('.k-dd__opt', { hasText: new RegExp('^' + label) }).first().click(); };
    const cell = () => p.evaluate(() => [TD.app.sel.outcome, TD.app.sel.kind]), chip = () => box.locator('.k-chip').isVisible(), head = () => p.locator('.td-data .k-chip--warn').allInnerTexts(), say = () => box.locator('.td-fix__say').innerText(), next = () => p.getByRole('button', { name: 'Next stroke' }).click();
    await until('máy chủ chưa có bảng sửa: trang vẫn như cũ', () => shownBy(p), '5 sessions, from your account'); await tab(p, 'Session'); is('chưa có bảng thì không có ô sửa' + at, await box.isVisible(), false); S.table = true; await p.reload(); await until('có bảng thì có ô sửa', () => box.isVisible(), true); is('chưa chọn cú: ô tắt' + at, await dd(0).isDisabled(), true); await next();
    const one = S.list[4].strokes.slice().sort((a, b) => a.t - b.t)[0], was = [one.outcome, one.kind]; is('cú đầu là cú hỏng ra ngoài' + at, was, ['out', 'backhand']); S.lag = 700;
    await dd(0).focus(); await p.keyboard.press('Enter'); await p.keyboard.type('net'); await p.keyboard.press('Enter'); await until('sửa bằng bàn phím, hiện ngay', async () => [await cell(), await say()], [['net', 'backhand'], 'Đang lưu…']); is('giữ focus' + at, await p.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Result');
    await until('đã lưu, chờ iPhone', async () => [await chip(), await head()], [true, ['1 edit waiting for iPhone']]); S.lag = 0; is('dòng gửi đi' + at, S.edits, [{ session_id: code(4), stroke_id: one.id, field: 'outcome', value: 'net', was: 'out', t_s: one.t }]);
    await choose(1, 'Forehand$'); await until('đổi loại cú', cell, ['net', 'forehand']); await p.reload(); await p.locator('.td-facts').waitFor(); await next(); is('tải lại vẫn phủ bản sửa' + at, await cell(), ['net', 'forehand']); await choose(1, 'App’s guess'); await until('về loại app đoán', cell, ['net', 'backhand']);
    S.refuse = 'off'; await choose(0, 'In$'); await until('mất mạng: về giá trị đã lưu, nói rõ', async () => [(await cell())[0], /^Chưa lưu được cú lúc .*Chưa nối được máy chủ/.test(await say())], ['net', true]); S.refuse = null;
    await box.getByRole('button', { name: 'Undo' }).click(); await until('Undo: như cũ, hết chờ', async () => [await cell(), await chip(), await head()], [was, false, []]);
    await choose(0, 'Net'); await until('sửa lại', chip, true); await p.getByRole('button', { name: 'Delete from web' }).click(); is('hộp xoá nhắc chỗ sửa còn chờ' + at, /còn 1 cú đã sửa/.test(await p.locator('dialog[open]').innerText()), true); await p.getByRole('button', { name: 'Keep' }).click(); await p.waitForTimeout(300);
    S.list[4].v = 1; S.list[4].strokes.find(s => s.id === one.id).outcome = 'net'; S.edits = []; await poke(p); await until('iPhone đã lấy', async () => [(await cell())[0], await chip(), await head()], ['net', false, []]);
    S.refuse = 'lost'; S.slow = 1200; await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(100); await choose(0, 'Unsure'); await until('máy chủ đã nhận mà mất câu trả lời, giữa một lượt hỏi đang dở: hỏi lại ngay, gỡ lời báo lỗi', async () => [(await cell())[0], await chip(), await say()], ['unsure', true, 'Đã lưu. iPhone nhận ở lần đồng bộ sau, cần bản app mới nhất.']);
    S.slow = 0; S.refuse = 'gone'; await choose(0, 'In$'); await until('buổi vừa bị xoá ở nơi khác: nói rõ', async () => [/Chưa lưu được cú lúc .*không còn trên máy chủ[^]*vừa bị xoá ở nơi khác/.test(await txt(p, '.td-says')), await p.evaluate(() => { const r = document.querySelector('.td-says').getBoundingClientRect(); return [r.top > 0 && r.bottom < innerHeight, document.querySelector('.td-head__pick select').options.length]; })], [true, [true, 4]]); await p.evaluate(i => TD.app.open(i), code(1)); await p.waitForTimeout(300); is('buổi dựng sẵn: không có ô sửa' + at, await box.isVisible(), false);
    S.refuse = null; await p.getByRole('button', { name: 'Close message' }).click(); await p.evaluate(i => TD.app.open(i), code(3)); await next(); await dd(0).click(); S.list = S.list.slice(0, 3); await poke(p); await until('buổi bị xoá lúc danh sách đang mở: đóng danh sách, nói rõ, focus ở lời báo', async () => [await p.locator('.k-dd__pop').count(), /^Note\s*Buổi ngày .* vừa bị xoá ở nơi khác/.test(await txt(p, '.td-says')), await p.evaluate(() => document.activeElement.getAttribute('aria-label'))], [0, true, 'Close message']);
    await p.evaluate(i => TD.app.open(i), code(2)); await next(); S.refuse = 'expired'; await choose(0, 'Unsure'); await until('hết phiên lúc đang sửa: nói cả cú chưa lưu', async () => /Chưa lưu được cú lúc [\d:]+\. Phiên đăng nhập đã hết/.test(await txt(p, '.td-says')), true); await done(p);
  })(), (async () => {                                                                        // không có tài khoản: buổi chỉ quay; vào sân gần 100% mà tháng này vung mạnh hơn; tên hai tốc độ; hai tay
    let day = 0; const p = await open(cloud([]), false), put = async (name, sessions) => { await p.setInputFiles('#td input[type=file]', { name, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ kind: MADE.kind, schema: 4, exported_at: new Date(Date.UTC(2026, 11, 28 + day++)).toISOString(), source: 'iphone', synthetic: false, sessions, answers: null })) }); await p.waitForTimeout(1200); }, wipe = async () => { await p.locator('.td-top button', { hasText: 'Clear data' }).click(); await p.locator('dialog[open] .k-btn--danger').click(); await p.waitForTimeout(400); };
    await put('film.json', [Object.assign(some(0, 1)[0], { strokes: [], duration_s: null, gap_s: null, film_s: 600, heart: null, devices: [{ kind: 'phone', channels: [{ name: 'video' }] }], plays: [{ start_s: 1, end_s: 10, sure: true }] })]); await tab(p, 'Session'); is('buổi chỉ quay: nói vì sao trống' + at, /Không có Watch nên không có cú để đếm/.test(await p.locator('.td-notes').innerText()), true); await wipe();
    const last = Date.parse(MADE.sessions[MADE.sessions.length - 1].started_at), hard = copy(MADE.sessions).map(s => { const now = last - Date.parse(s.started_at) < 30 * 864e5; s.synthetic = false; ['forehand', 'backhand'].forEach(k => s.strokes.filter(q => q.kind === k).sort((a, b) => (b.swing_dps || 0) - (a.swing_dps || 0)).forEach((q, i, v) => { q.outcome = i < (now ? 1 : v.length * .12) ? 'out' : 'in'; if (now && q.curve) q.curve = q.curve.map(x => x == null ? null : Math.round(x * 1.12)); })); return s; });
    const wrong = () => p.evaluate(() => [(document.querySelector('#td').innerText.match(/\d+%/g) || []).filter(x => parseInt(x, 10) > 100), [...document.querySelectorAll('#td svg *')].filter(e => [...e.attributes].some(a => /NaN|Infinity/.test(a.value))).length]);
    await put('hard.json', hard); is('Overview: không tỉ lệ nào quá 100%' + at, await wrong(), [[], 0]); await tab(p, 'Questions'); await p.locator('.td-ask__item', { hasText: 'better this month' }).click(); await p.waitForTimeout(500); is('hình từng buổi của tháng này: không quá 100%, không NaN' + at, await wrong(), [[], 0]); await wipe();
    await put('hands.json', copy(MADE.sessions).map((s, i) => { s.synthetic = false; s.racket_hand = i % 2 ? 'left' : 'right'; s.strokes.forEach((q, j) => { if (q.outcome && ['forehand', 'backhand'].includes(q.kind)) q.outcome = (i % 2 === 1) === (q.kind === 'forehand') ? (j % 9 < 4 ? 'net' : 'in') : (j % 9 ? 'in' : 'net'); }); return s; }));
    is('hai tay: lời khuyên ghi tay nào, mỗi tay một bộ sân' + at, [/^Forehand, left hand|^Backhand, right hand/.test(await txt(p, '.td-lead__name')), await p.locator('.td-spots__name').allTextContents().then(a => a.length)], [true, 4]); await wipe();
    await p.getByRole('button', { name: 'Try a made-up season' }).first().click(); await p.waitForTimeout(900); is('một tay: không ghi tay; cuối hàng là tỉ lệ cả vùng' + at, [/, (left|right) hand/.test(await txt(p, '.td-lead__name')), (await p.locator('.td-spots__all').evaluateAll(a => a.map(x => x.firstChild.textContent))).length], [false, 8]); await tab(p, 'Session'); is('bộ mẫu: không có ô sửa' + at, await p.locator('.td-fix').isVisible(), false);
    const told = await p.evaluate(async () => {
      const U = TD.ui, base = { sessions: 5, same: 5, n: 300, mixed: null }, part = (grade, d) => ({ grade, d }), rate = (rate) => ({ n: 200, k: 200 * rate, rate, ci: [rate - .05, rate + .05] });
      const chase = (d, lo, hi, style, same) => { const s = U.askSays({ ...base, id: 'chase', grade: 'hint', d, lo, hi, parts: style && { style, same }, plot: { stand: rate(.2), run: rate(.35) } }); return [s.long].concat(s.more); };
      const tired = (measure, lo, hi) => U.askSays({ ...base, id: 'tired', grade: 'hint', worse: true, measure, drill: 'Rally', d: -.3, lo, hi, from: null }).long;
      const fig = { id: 'tired', measure: 'turn', plot: { measures: [{ id: 'turn' }], bins: [[0, 0, 0], [-.2, null, null], [-.3, -.5, -.1]].map(([d, lo, hi], i) => ({ from: i * 10, to: i * 10 + 10, n: 50, change: { turn: { d, lo, hi, p: 1 } } })) } };
      const card = U.card('x', {}); document.querySelector('#td').append(card.el); U.askFigure.tired(card, fig); await new Promise(k => setTimeout(k, 300)); const rings = card.stage.querySelectorAll('svg line[stroke-opacity]').length, svg = card.stage.querySelector('svg'), dots = [...svg.querySelectorAll('circle')].map(c => +c.getAttribute('cy')); card.el.remove();
      return [chase(.15, -.4, 3.04), chase(.15, .1, .2, part('clear', -.17), part('clear', .32)).slice(1), chase(.15, .1, .2, part('hint', .05), part('hint', .1)).slice(1), chase(.15, .1, .2, part('hint', -.17), part('none', .1)).slice(1), tired('turn', -.5, -.1), tired('main', -.5, -.1), rings, Math.round((dots[2] - dots[0]) / (dots[1] - dots[0]) * 100)];
    });
    is('lời: khoảng quá rộng, chiều từng phần, ln đọc thành phần trăm; hình: không vẽ vạch khi không có khoảng' + at, told, [
      ['Khi phải chạy, cú hỏng nhiều hơn lúc đứng vững khoảng 15 điểm % (chưa đủ đều giữa các buổi để nêu khoảng).', 'Chưa đủ rõ để chia phần nào đi cùng việc đổi kiểu, phần nào nằm trong cùng một kiểu.'],
      ['Đánh kiểu khác khi chạy đi cùng việc hỏng ít hơn khoảng 17 điểm; giữ nguyên kiểu thì lúc chạy hỏng nhiều hơn khoảng 32 điểm.'], ['Khoảng 5 điểm đi cùng việc đổi sang kiểu khác, 10 điểm vẫn có khi giữ nguyên kiểu.'], ['Đánh kiểu khác khi chạy đi cùng việc hỏng ít hơn khoảng 17 điểm.'],
      'Ở bài “Rally”, cứ thêm 10 phút thì cùng một kiểu cú vung nhẹ đi khoảng 26% (có thể từ 10 tới 39).', 'Ở bài “Rally”, cứ thêm 10 phút thì kiểu quen bớt khoảng 30 điểm % (có thể từ 10 tới 50).', 2, 143]);
    const more = p.locator('.td-unlike__list .k-btn--ghost'); if (await more.isVisible()) await more.click(); await p.waitForTimeout(200); is('hai số tốc độ có hai tên' + at, await p.locator('.td-past__row').evaluateAll(r => r.filter(b => /°\/s/.test(b.querySelector('.td-past__now').textContent) && b.querySelector('small')?.textContent === 'Forehand').map(b => b.querySelector('b').textContent).sort()), ['Peak swing speed', 'Speed into the ball']); await done(p);
  })()].map(job => job.catch(e => { n++; bad++; console.log('ĐỨT' + at, String(e.stack).slice(0, 400)); })));
}

(async () => {
  const server = http.createServer((q, r) => fs.readFile(path.join(ROOT, decodeURIComponent(q.url.split('?')[0])), (e, d) => {
    r.writeHead(e ? 404 : 200, { 'content-type': TYPE[q.url.split('?')[0].split('.').pop()] || 'application/octet-stream' }); r.end(d);
  }));
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  const url = 'http://127.0.0.1:' + server.address().port + PAGE, browser = await chromium.launch(), online = Promise.all([[1440, 900], [390, 844]].map(([w, h]) => account(browser, url, w, h, ' (' + w + ' px)')));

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
  await online; await browser.close(); server.close();
  console.log(bad ? bad + ' phép kiểm sai' : n + ' phép kiểm đúng'); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
