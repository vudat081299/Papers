#!/usr/bin/env node
/* verify-rubik-playground-ui.cjs — bấm thật trên pages/rubik-playground.html bằng Playwright, so mọi phần hiện trên màn với thí nghiệm bên dưới.
     python3 -m http.server 8000      # ở gốc repo, rồi:
     NODE_PATH=$(npm root -g) node pages/tools/verify-rubik-playground-ui.cjs        # -v: in từng mục; BASE đổi gốc URL
   tools/check.cjs pages/rubik-playground.html tự chạy file này qua verify-rubik-playground.py. */
'use strict';
const assert = require('assert'), fs = require('fs'), path = require('path'), { chromium } = require('playwright');
for (const f of ['engine', 'scoring', 'decision', 'experiment']) require(path.join(__dirname, '../js/rubik-playground-' + f + '.js'));
const Lab = globalThis.RubikLab, E = Lab.engine, BASE = process.env.BASE || 'http://127.0.0.1:8000/', verbose = process.argv.includes('-v'), eq = assert.deepStrictEqual, ok = assert.ok;

(async () => {
  const browser = await chromium.launch(), ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => /error|warning/.test(m.type()) && errs.push(m.text()));
  let passed = 0, failed = 0;
  const act = (a, o) => p.click(`#cube [data-act=${a}]`, Object.assign({ timeout: 5000 }, o)), off = a => p.$eval(`#cube [data-act=${a}]`, b => b.disabled);
  const setting = async (label, on) => { const box = p.locator('.rk-settings .k-choice', { hasText: label }).locator('input'); if (await box.isChecked() !== on) await box.click(); };
  const select = (sel, v) => p.$eval(sel, (s, v) => { s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }, v), SPEED = '#cube .rk-dd:not(.rk-dd-steps) select', TIE = '.rk-settings .k-control:nth-child(2) select', STOP = '.rk-settings .k-control:nth-child(3) select', DEPTH = '.rk-settings .k-control:nth-child(4) select', COMMIT = '.rk-settings .k-control:nth-child(5) select';
  const field = async (n, v) => { await p.fill(`.rk-settings .k-control:nth-child(${n}) input`, String(v)); await p.locator(`.rk-settings .k-control:nth-child(${n}) input`).blur(); };
  const mix = v => p.fill('.rk-shuffle input', String(v));
  const idle = () => p.waitForFunction(() => !window.RubikLab.app.running(), null, { timeout: 30000 });
  const away = () => p.mouse.move(2, 2);
  /* Thứ đang hiện trên màn, đọc từ DOM. */
  const screen = () => p.evaluate(() => {
    const t = s => document.querySelector(s).textContent, all = s => [...document.querySelectorAll(s)];
    return { cells: all('.rk-cell').map(c => c.textContent).join(''), stat: Object.fromEntries(all('[data-stat]').map(d => [d.dataset.stat, d.textContent])), faces: all('.rk-face output').map(o => o.textContent),
      cands: Object.fromEntries(all('.rk-cand').map(b => [b.dataset.move, [+b.children[1].textContent, b.className.includes('is-best'), b.className.includes('is-chosen')]])), rows: all('.rk-history tbody tr').map(r => [...r.cells].map(c => c.textContent)),
      chart: { step: t('#score-chart [data-k=step]'), move: t('#score-chart [data-k=move]'), score: t('#score-chart [data-k=score]') }, status: t('.rk-status'), note: t('.rk-note'), preview: document.querySelector('#cube').classList.contains('is-preview') };
  });
  const truth = () => p.evaluate(() => { const x = window.RubikLab.app.exp, e = x.current(), d = x.decisionAt(), n = x.next(); return { cursor: x.cursor, length: x.entries.length, key: e.key, entry: Object.assign({}, e, { state: null }), prev: x.cursor ? x.entries[x.cursor - 1].score : null, initial: x.entries[0].score, max: x.scorer.max, faces: E6(x), next: n && n.move, best: d.best.map(c => c.move), cands: Object.fromEntries(d.candidates.map(c => [c.move, c.reach])), moves: x.entries.map(v => v.move).slice(1) }; function E6(x) { return [0, 1, 2, 3, 4, 5].map(f => x.scorer.face(e.state, f) + '/' + x.scorer.maxFace); } });
  /* Ma trận, thống kê, bảng 18 phương án, biểu đồ, lịch sử: tất cả cùng nói về một trạng thái. */
  async function synced() {
    await away(); const s = await screen(), t = await truth(), sg = v => v > 0 ? '+' + v : v < 0 ? '−' + -v : '0';
    eq(s.cells, t.key); eq(s.faces, t.faces); ok(!s.preview);
    eq([s.stat['current-step'].replace(',', ''), s.stat['current-score'], s.stat['initial-score'], s.stat['best-score'], s.stat['score-delta'], s.stat['full-faces']], [String(t.cursor), t.entry.score + '/' + t.max, t.initial + '/' + t.max, t.entry.best + '/' + t.max, t.cursor ? sg(t.entry.delta) : '—', t.entry.fullFaces + '/6']);
    eq(['unique-states', 'repeated-states', 'improving-moves', 'neutral-moves', 'worsening-moves'].map(k => +s.stat[k].replace(',', '')), [t.entry.unique, t.entry.repeated, t.entry.up, t.entry.same, t.entry.down]);
    eq(Object.keys(s.cands).length, 18); for (const m in t.cands) eq(s.cands[m], [t.cands[m], t.best.includes(m), m === t.next], m);
    eq(s.chart, { step: String(t.cursor), move: t.entry.move || '—', score: t.cursor ? t.prev + ' → ' + t.entry.score : String(t.entry.score) });
    if (t.cursor) eq(s.rows[0].slice(0, 6), [String(t.cursor), t.entry.move, String(t.prev), String(t.entry.score), sg(t.entry.delta), String(t.entry.best)]); else eq(s.rows.length, 0);
    return t;
  }
  async function test(name, fn) { try { await fn(); passed++; if (verbose) console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n      ' + e.message.split('\n').slice(0, 14).join('\n      ')); } }

  await p.goto(new URL('pages/rubik-playground.html', BASE).href); await p.waitForFunction(() => window.RubikLab && window.RubikLab.app && document.documentElement.classList.contains('k-ready'));
  await p.click('#settings > summary');

  await test('mở trang: khối hoàn chỉnh, đã full, không xoay tiếp được', async () => { const t = await synced(); eq(t.key, '123456'.split('').map(c => c.repeat(9)).join('')); ok(/All 6 faces full · 0 steps/.test((await screen()).status)); eq([await off('next'), await off('run20'), await off('run')], [true, true, true]); });
  await test('Shuffle: đúng chuỗi của seed, 25 bước xáo, bước giải bằng 0', async () => { await field(1, 'ui-1'); await act('shuffle'); const t = await synced(), m = E.shuffle(25, Lab.random.seed('ui-1|shuffle')).moves; eq(t.key, E.key(E.applyAll(E.solved(), m))); eq(t.cursor, 0); ok((await p.textContent('.rk-shuffle .rk-note')).includes(m.join(' '))); });
  await test('Next step: đúng một bước, đúng phương án đang tô, mọi phần khớp nhau (25 lần)', async () => { for (let i = 1; i <= 25; i++) { const chosen = Object.entries((await screen()).cands).filter(([, v]) => v[2]).map(([m]) => m); eq(chosen.length, 1); await act('next'); const t = await synced(); eq(t.cursor, i); eq(t.entry.move, chosen[0]); } });
  await test('Run 20 steps: đúng 20 bước, từng bước hiện ra; bấm dồn không tạo lượt chạy thứ hai', async () => {
    await select(SPEED, '60'); const a = (await truth()).cursor;
    await p.evaluate(() => { window.seenSteps = new Set(); new MutationObserver(() => window.seenSteps.add(document.querySelector('[data-stat=current-step]').textContent)).observe(document.querySelector('[data-stat=current-step]'), { childList: true, characterData: true, subtree: true }); const c = n => document.querySelector(`#cube [data-act=${n}]`).click(); for (let i = 0; i < 30; i++) { c('run20'); c('next'); c('run'); c('undo'); c('shuffle'); c('reset'); } });
    eq([await off('next'), await off('run20'), await off('shuffle'), await off('undo'), await off('stop')], [true, true, true, true, false]);
    await idle(); await p.waitForTimeout(200); eq((await synced()).cursor, a + 20); eq(await p.evaluate(() => window.seenSteps.size), 20);
  });
  await test('Next bấm dồn 40 lần trong một nhịp: đúng 40 bước', async () => { const a = (await truth()).cursor; await p.evaluate(() => { for (let i = 0; i < 40; i++) document.querySelector('#cube [data-act=next]').click(); }); eq((await synced()).cursor, a + 40); });
  await test('Pause, Next khi đang dừng, Resume, Stop', async () => {
    const a = (await truth()).cursor; await select(SPEED, '120'); await act('run20'); await p.waitForTimeout(300); await act('pause'); const b = (await truth()).cursor; await p.waitForTimeout(400); eq((await truth()).cursor, b); ok(b > a && b < a + 20);
    await act('next'); eq((await truth()).cursor, b + 1); await act('pause'); await idle(); eq((await synced()).cursor, a + 20);
    await act('run20'); await p.waitForTimeout(200); await act('stop'); const c = (await synced()).cursor; await p.waitForTimeout(400); eq((await truth()).cursor, c); ok(c < a + 40);
  });
  await test('Undo, Redo: đồng bộ mọi phần, về đúng trạng thái cũ', async () => { const t = await truth(), keys = await p.evaluate(() => window.RubikLab.app.exp.entries.map(e => e.key)); for (let i = 1; i <= 8; i++) { await act('undo'); const u = await synced(); eq([u.cursor, u.key], [t.cursor - i, keys[t.cursor - i]]); } for (let i = 7; i >= 0; i--) { await act('redo'); eq((await synced()).key, keys[t.cursor - i]); } eq(await truth(), t); ok(await off('redo')); });
  await test('xem trước (rê, bấm giữ, Esc): ma trận đổi, thí nghiệm không đổi', async () => {
    const t = await truth(), st = await p.evaluate(() => Array.from(window.RubikLab.app.exp.current().state));
    for (const m of ['R2', "B'", 'U']) { await p.hover(`.rk-cand[data-move="${m}"]`); const s = await screen(); ok(s.preview); eq(s.cells, E.key(E.applyMove(st, m))); eq(await truth(), t); }
    await away(); ok(!(await screen()).preview); await p.click('.rk-cand[data-move=F]'); await away(); eq((await screen()).cells, E.key(E.applyMove(st, 'F'))); eq(await truth(), t);
    await p.keyboard.press('Escape'); eq((await synced()).key, t.key); await p.click('.rk-cand[data-move=F]'); await act('next'); eq((await synced()).entry.move, t.next);
  });
  await test('lịch sử, biểu đồ: xem lại bước cũ kèm 18 phương án lúc ấy, rồi về hiện tại', async () => {
    const t = await truth(), i = t.cursor - 5, past = await p.evaluate(i => { const x = window.RubikLab.app.exp; return { key: x.entries[i].key, move: x.entries[i].move, cands: x.decisionAt(i - 1).candidates.map(c => c.reach) }; }, i);
    const seen = async () => { await away(); const s = await screen(); eq(s.cells, past.key); eq(Object.values(s.cands).map(v => v[0]), past.cands); eq(Object.entries(s.cands).filter(([, v]) => v[2]).map(([m]) => m), [past.move]); ok(s.cands[past.move][1]); eq(s.chart.step, String(i)); eq(await truth(), t); };
    await p.click(`.rk-history tr[data-step="${i}"]`); await seen(); await p.click('#cube [data-act=live]'); await synced();
    await p.locator('#score-chart').scrollIntoViewIfNeeded(); const box = await p.locator('#score-chart .k-svg').boundingBox(), at = await p.evaluate(i => { const s = document.querySelector('#score-chart .k-svg'), n = window.RubikLab.app.exp.cursor; return (44 + i * (s.W - 58) / Math.max(10, n)) / s.W; }, i);
    await p.mouse.move(box.x + at * box.width, box.y + 60); eq((await screen()).chart.step, String(i)); await p.mouse.click(box.x + at * box.width, box.y + 60); await seen(); await act('next'); eq((await synced()).cursor, t.cursor + 1);
  });
  await test('Restart: đúng khối sau xáo, đi lại đúng đường cũ; sau Reset vẫn Restart được', async () => { const m = (await truth()).moves, k = E.key(E.applyAll(E.solved(), E.shuffle(25, Lab.random.seed('ui-1|shuffle')).moves)); await act('restart'); let t = await synced(); eq([t.key, t.cursor], [k, 0]); await select(SPEED, '0'); await act('run20'); await idle(); eq((await synced()).moves, m.slice(0, 20)); await act('reset'); ok(E.isFull((await synced()).key.split('').map(Number))); await act('restart'); eq((await synced()).key, k); });
  await test('chạy 1,000 bước tức thời, số bước tự nhập, phân trang lịch sử', async () => { await select('.rk-dd-steps select', '1000'); await act('run'); await idle(); eq((await synced()).cursor, 1000); await select('.rk-dd-steps select', 'custom'); await p.fill('.rk-controls .k-input', '37'); await act('run'); await idle(); eq((await synced()).cursor, 1037); await p.click('#history [data-act=older]'); eq((await screen()).rows[0][0], '987'); await act('undo'); eq((await screen()).rows[0][0], '1036'); });
  await test('phá hoà First: báo Confirmed cycle, và chu kỳ ấy lặp thật', async () => { await select(TIE, 'first'); eq((await synced()).cursor, 0); await act('run'); await select('.rk-dd-steps select', '100'); await act('run'); await idle(); const s = await screen(); ok(/Confirmed cycle/.test(s.status), s.status); const n = +s.note.match(/Period (\d+)/)[1]; const keys = await p.evaluate(() => window.RubikLab.app.exp.entries.slice(-60).map(e => e.key)); for (let i = n; i < keys.length; i++) eq(keys[i], keys[i - n]); });
  await test('đổi cách chấm: điểm tối đa, thống kê, biểu đồ đổi theo; Restore defaults trả về 48', async () => { await setting('Include diagonal', true); let t = await synced(); eq([t.max, t.cursor], [72, 0]); await act('run20'); await idle(); await synced(); ok((await p.$$eval('#score-chart .k-axis text', a => a.map(x => x.textContent))).includes('72')); ok(/Modified/.test(await p.textContent('#settings > summary'))); await p.click('[data-act=defaults]'); eq((await synced()).max, 48); ok(/Default algorithm/.test(await p.textContent('#settings > summary'))); });
  await test('6 mặt full giữa lúc chạy: dừng ngay, khoá nút, hiện số bước', async () => {
    let seed = 0, x; do { x = new Lab.Experiment(); x.shuffle('s' + ++seed, 3); for (let i = 0; i < 20 && x.step(); i++); } while (x.stop() !== 'all-faces' || x.cursor < 2);
    await mix(3); await field(1, 's' + seed); await act('shuffle'); await select(SPEED, '60'); await act('run20'); await idle(); const t = await synced(), s = await screen(); eq(t.moves, x.entries.slice(1).map(e => e.move)); ok(s.status.includes(`All 6 faces full · ${x.cursor} steps`), s.status); eq([await off('next'), await off('run20'), await off('run'), await off('pause')], [true, true, true, true]);
    await act('undo'); await synced(); ok(!await off('next')); await act('next'); ok((await screen()).status.includes('All 6 faces full'));
  });
  await test('nhìn trước, đi hết đường: đổi cài đặt thì bảng, dòng Chosen path và lịch sử đổi theo; nước ngược luôn bị gạch', async () => {
    await mix(25); await field(1, 'ui-3'); await act('shuffle'); await synced();
    for (const [depth, commit] of [['1', 'first'], ['2', 'first'], ['3', 'path']]) { await select(DEPTH, depth); await select(COMMIT, commit); for (let i = 0; i < 4; i++) { await act('next'); const t = await synced(); eq(await p.$$eval('.rk-cand.is-blocked', b => b.map(x => x.dataset.move)), [E.move(t.entry.move).inverse]); } const x = new Lab.Experiment({ depth: +depth, commit }); x.shuffle('ui-3', 25); for (let i = 0; i < 4; i++) x.step(); eq((await truth()).moves, x.entries.slice(1).map(e => e.move)); eq((await screen()).rows[2][8].startsWith('↳'), commit === 'path'); }
    await p.click('[data-act=defaults]');
  });
  await test('Moves in 3D: mở đúng nước sắp đi; số trên hai hình sau khi xoay đúng với engine, cả 18 nước', async () => {
    const next = (await truth()).next, before = await truth(); await p.click('[data-k-open=turns]'); await p.waitForFunction(() => document.querySelector('#turns').open && !document.querySelector('#turns').classList.contains('is-measure')); eq(await p.$eval('[data-turn][aria-pressed=true]', b => b.dataset.turn), next);
    /* Ô của mỗi mặt nhìn thấy, xếp theo vị trí trên màn, so với cùng cách xếp ở khối đứng yên: số phải bằng trạng thái sau khi xoay. */
    const dots = q => q.$$eval('.rk-3d svg', a => a.map(s => [...s.querySelectorAll('text')].map(t => { const m = t.getAttribute('transform').match(/-?[\d.]+/g).map(Number); return [m[4].toFixed(0) + ',' + m[5].toFixed(0), +t.textContent]; }).sort((x, y) => x[0] < y[0] ? -1 : 1)));
    const still = await p.evaluate(() => { const E = window.RubikLab.engine, Y = 35 * Math.PI / 180, P = 28 * Math.PI / 180; return [1, -1].map(g => { const c = [Math.sin(Y) * Math.cos(P) * g, Math.sin(P) * g, Math.cos(Y) * Math.cos(P) * g], r = [c[2], 0, -c[0]], l = Math.hypot(...r), R = r.map(v => v / l), U = [c[1] * R[2] - c[2] * R[1], c[2] * R[0] - c[0] * R[2], c[0] * R[1] - c[1] * R[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; return E.STICKERS.map((s, i) => { const q = s.pos.map((v, k) => v + s.n[k] / 2); return d(s.n, c) > 0 ? [(260 + 100 * d(q, R)).toFixed(0) + ',' + (260 - 100 * d(q, U)).toFixed(0), i] : null; }).filter(Boolean); }); });
    /* Sáu trang chạy cùng lúc, mỗi trang một mặt: mỗi nước phải đợi hình quay xong. */
    await Promise.all(E.FACES.map(async (_, f) => { const q = await ctx.newPage(); await q.goto(p.url()); await q.waitForFunction(() => window.RubikLab && window.RubikLab.app && document.documentElement.classList.contains('k-ready')); await q.click('[data-k-open=turns]');
      for (const m of E.MOVES.slice(f * 3, f * 3 + 3)) { await q.click(`[data-turn="${m.name}"]`); const s = E.applyMove(E.solved(), m), want = still.map(v => v.map(([at, i]) => [at, s[i]]).sort((x, y) => x[0] < y[0] ? -1 : 1)); let got; for (let k = 0; k < 40; k++) { await q.waitForTimeout(150); got = await dots(q); if (JSON.stringify(got) === JSON.stringify(want)) break; } eq(got, want, m.name); const said = await q.textContent('.rk-3d__say'); ok(said.startsWith(m.name + ':') && said.includes('mặt ' + (m.face + 1)) && !/[{}]|undefined/.test(said), said); }
      await q.close(); }));
    await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#turns').open); eq(await truth(), before);
  });
  await test('số bước shuffle nằm cạnh nút: đúng số bước đã nhập, Enter cũng xáo, ngoài khoảng thì kéo về', async () => {
    for (const n of [1, 5, 12]) { await mix(n); await act('shuffle'); eq(await p.evaluate(() => window.RubikLab.app.exp.last.moves.length), n); eq((await synced()).cursor, 0); ok((await p.textContent('.rk-shuffle .rk-note')).includes(` · ${n} ${n === 1 ? 'move' : 'moves'}: `)); }
    await mix(7); await p.press('.rk-shuffle input', 'Enter'); eq(await p.evaluate(() => window.RubikLab.app.exp.last.moves.length), 7); await mix(0); await act('shuffle'); eq(await p.inputValue('.rk-shuffle input'), '1');
  });
  await test('điều kiện dừng One face: dừng khi có một mặt xong; đổi lại thì đi tiếp được', async () => { await mix(1); await field(1, 'f'); await select(STOP, 'any-face'); await act('shuffle'); ok(/one face full/.test((await screen()).status)); ok(await off('next')); await select(STOP, 'all-faces'); ok(!await off('next')); });
  await test('Batch: chạy ở luồng riêng, thí nghiệm vẫn bấm được, kết quả trùng với tính lại, xuất CSV và JSON', async () => {
    await mix(25); await field(1, 'ui-2'); await act('shuffle'); const t = await truth(); await p.fill('#batch .k-control:nth-child(1) input', '600'); await p.fill('#batch .k-control:nth-child(4) input', 'b');
    await p.click('[data-act=batch-run]'); await p.waitForFunction(() => /^[1-9][\d,]* \/ 600$/.test(document.querySelector('#batch .rk-status__text').textContent)); await act('next'); const u = await synced(); eq(u.cursor, t.cursor + 1); await p.waitForFunction(() => /runs in/.test(document.querySelector('#batch .rk-status__text').textContent), null, { timeout: 60000 }); eq(await truth(), u);
    const cfg = { trials: 600, shuffleSteps: 25, maxSteps: 100, seed: 'b', rules: Lab.decision.DEFAULT_RULES }, all = Lab.batch.collector(cfg); for (let i = 1; i <= 600; i++) all.add(Lab.batch.runTrial(cfg, i)); const r = all.result();
    eq(await p.$eval('#batch [data-k=final]', e => e.textContent), r.summary.meanFinal.toFixed(2)); eq(await p.$eval('#batch [data-k=peak]', e => e.textContent), (100 * r.summary.localMaxRate).toFixed(1) + '%');
    const get = async a => { const [d] = await Promise.all([p.waitForEvent('download'), p.click(`[data-act=${a}]`)]); return fs.readFileSync(await d.path(), 'utf8'); }; eq(await get('csv'), Lab.batch.toCsv(r.rows)); eq(JSON.parse(await get('json')).summary, r.summary);
    await p.click('[data-act=batch-run]'); await p.click('[data-act=batch-cancel]'); ok(/Cancelled/.test(await p.textContent('#batch .rk-status__text')));
  });
  await test('chuỗi bấm ngẫu nhiên 300 lần: luôn đồng bộ', async () => { await select(SPEED, '0'); let r = 9; const A = ['next', 'next', 'next', 'undo', 'redo', 'run20', 'restart', 'shuffle', 'reset', 'stop', 'pause']; for (let i = 0; i < 300; i++) { const d = Lab.random.below(r, A.length); r = d.rng; await p.evaluate(a => document.querySelector(`#cube [data-act=${a}]`).click(), A[d.value]); if (i % 15 === 0) { if (!await off('stop')) await act('stop'); await synced(); } } });
  await test('không lỗi console, không thuật ngữ thiếu lời', async () => { eq(errs, []); eq(await p.evaluate(() => { window.Kit.tooltip.audit(); return window.Kit.tooltip.missing(); }), []); });

  await browser.close();
  console.log(failed ? `${failed} mục sai, ${passed} mục đạt` : `${passed} mục đạt`);
  process.exit(failed ? 1 : 0);
})();
