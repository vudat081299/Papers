#!/usr/bin/env node
/* tools/check.cjs — một lệnh kiểm trước khi commit. Tự suy ra trang cần kiểm từ git, tự mở server, chạy song song.
     node tools/check.cjs                       # mọi file khác origin/main (đã commit hay chưa)
     node tools/check.cjs --since HEAD          # chỉ phần chưa commit
     node tools/check.cjs kits/biology.html …   # đúng các trang này
     node tools/check.cjs --quick | --list      # chỉ kiểm tĩnh + smoke | chỉ in việc sẽ chạy
     node tools/check.cjs --full                # sửa kit chung: đo dáng cả trang chỉ bị ảnh hưởng gián tiếp
     node tools/check.cjs --all                 # mọi trang, mọi script kiểm của repo; kèm --quick được
   Kiểm tĩnh: chữ của khuôn còn sót, bảng component (kit-catalog.cjs), glossary, phần tính của ngành, tools/check.sh của phần độc lập.
   Trên trình duyệt, mỗi trang: smoke.cjs, ui-audit.cjs (nếu có), check-ui.cjs cls; trang đổi trực tiếp thêm text; có lưới gallery thêm sheet, drag.
   Sửa kit chung: kit.html là trang đổi trực tiếp, mọi trang khác gắn kit.js là gián tiếp. Mất vài phút: chạy nền.
   BASE: dùng server đang chạy thay vì tự mở. --jobs <n>: số việc cùng lúc (mặc định 3). Thoát mã 1 khi có lỗi. */
'use strict';
const fs = require('fs'), path = require('path'), net = require('net'), { spawn, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '..'), has = p => fs.existsSync(path.join(ROOT, p));
const argv = process.argv.slice(2), take = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv.splice(i, 2)[1]; }, flag = k => { const i = argv.indexOf(k); return i >= 0 && !!argv.splice(i, 1); };
const JOBS = +take('--jobs', 3), quick = flag('--quick'), full = flag('--full'), list = flag('--list'), all = flag('--all');
let since = take('--since', '');
if (argv.some(a => a.startsWith('-'))) { console.log('không có tuỳ chọn ' + argv.find(a => a.startsWith('-')) + '; xem đầu file tools/check.cjs'); process.exit(2); }
const git = (...a) => execFileSync('git', ['-c', 'core.quotePath=false', ...a], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
const htmlIn = d => fs.readdirSync(path.join(ROOT, d)).filter(f => f.endsWith('.html')).map(f => (d === '.' ? '' : d + '/') + f);

const pages = new Set(), direct = new Set(), jsonFiles = new Set(), scripts = new Map();      // scripts: nhãn → [lệnh, tham số…]
let hit = false;                                                       // file đang xét có phép kiểm nào không
const near = p => { if (has(p)) { hit = true; pages.add(p); } }, page = p => { if (has(p)) { near(p); direct.add(p); } };     // near: bị ảnh hưởng gián tiếp
const script = (label, ...cmd) => { hit = true; scripts.set(label, cmd); }, node = (label, ...a) => script(label, process.execPath, ...a);
const tracked = () => [...new Set([...git('ls-files'), ...git('ls-files', '--others', '--exclude-standard')])].filter(has);
const usesKit = p => /common\/ui\/kit\.js/.test(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const sitePages = () => tracked().filter(p => p.endsWith('.html') && !/^(templates|common)\/|\/samples\//.test(p));
const chapters = () => htmlIn('llm-foundations/chapters');
/* Trang của một file trong pages/data, pages/js, pages/tools: tên trang dài nhất đứng đầu tên file (epl-data-thinking-figures → epl-data-thinking). */
const ownerPage = n => htmlIn('pages').filter(p => (n + '-').startsWith(p.slice(6, -5) + '-')).sort((a, b) => b.length - a.length)[0];
const glossary = () => node('glossary', 'llm-foundations/tools/check-glossary.cjs');
function field(id) {
  page(`kits/${id}.html`);
  const dir = `common/ui/fields/${id}`;
  for (const d of [dir + '/tools', dir]) if (has(d)) fs.readdirSync(path.join(ROOT, d)).filter(f => /^check\.cjs$|\.test\.cjs$/.test(f)).forEach(f => node(`${d}/${f}`, `${d}/${f}`));
}
const SAMPLE = ['kits/biology.html', 'llm-foundations/chapters/06-transformer.html'];
/* Một file đổi → trang và script cần chạy. */
function affect(f) {
  let m;
  if (has(f) && /\.json$/.test(f)) jsonFiles.add(f);
  if (has(f) && (/\.cjs$/.test(f) || /^(templates|common\/ui|llm-foundations|pages|data)\/.*\.js$/.test(f))) node('cú pháp ' + f, '--check', f);
  if ((m = f.match(/^common\/ui\/fields\/([\w-]+)\//) || f.match(/^kits\/(?:data\/)?([\w-]+)\.(?:html|json)$/))) return field(m[1]);
  if (/^common\/ui\/.*\.md$|^kit-reference\.html$/.test(f)) return page('kit-reference.html');
  if (/^common\/ui\/demo\/|^kit\.html$/.test(f)) return page('kit.html');
  if (/^common\/ui\//.test(f)) {
    page('kit.html');
    sitePages().filter(usesKit).forEach(near);
    return glossary();
  }
  if (/^llm-foundations\//.test(f)) {
    glossary();
    if ((m = f.match(/(?:chapters|data)\/([\w-]+)\.(?:html|json)$/))) return page(`llm-foundations/chapters/${m[1]}.html`);
    if ((m = f.match(/(?:js|css)\/ch(\d+)\b/))) return chapters().filter(p => p.includes(`/${m[1]}-`)).forEach(page);
    if (/\.md$|\/tools\//.test(f)) return;
    htmlIn('llm-foundations').forEach(page);
    return chapters().forEach(near);
  }
  if (/^data\//.test(f)) return page('index.html');
  if (/^web-builder\//.test(f)) return sitePages().filter(p => fs.readFileSync(path.join(ROOT, p), 'utf8').includes('web-builder/' + path.basename(f))).forEach(page);
  if ((m = f.match(/^pages\/(?:data\/|js\/|css\/|tools\/verify-)?([\w-]+)\.\w+$/)) && (m = ownerPage(m[1]))) {
    const v = `pages/tools/verify-${m.slice(6, -5)}.py`;
    if (has(v)) script(path.basename(v, '.py'), 'python3', v);
    return page(m);
  }
  if (/^tools\//.test(f)) {
    if (/\/(check|smoke|check-ui|ui-audit)\.cjs$/.test(f)) SAMPLE.forEach(page);          // công cụ đo đổi: chạy thử trên hai trang mẫu
    return;
  }
  if (/^templates\/|\.md$/.test(f) || !f.includes('/')) { if (f.endsWith('.html') && !f.startsWith('templates/')) page(f); return; }
  for (let d = path.dirname(f); d !== '.'; d = path.dirname(d)) {        // phần độc lập: check.sh và trang ở thư mục gần nhất
    if (has(d + '/tools/check.sh')) script(d + '/tools/check.sh', 'bash', d + '/tools/check.sh');
    if (has(d) && htmlIn(d).length) { htmlIn(d).forEach(page); break; }
  }
}

let files = [];
if (all) {
  sitePages().forEach(page);
  glossary();
  tracked().filter(f => /\.json$/.test(f)).forEach(f => jsonFiles.add(f));
  tracked().filter(f => /^common\/ui\/fields\/.*(?:\/check\.cjs|\.test\.cjs)$/.test(f)).forEach(f => node(f, f));
  tracked().filter(f => /\/tools\/check\.sh$/.test(f)).forEach(f => script(f, 'bash', f));
  tracked().filter(f => /^pages\/tools\/verify-.*\.py$/.test(f)).forEach(f => script(path.basename(f, '.py'), 'python3', f));
} else if (argv.length) argv.map(p => path.isAbsolute(p) ? path.relative(ROOT, p) : p).forEach(p => { if (!has(p)) { console.log('không có trang ' + p); process.exit(2); } if (p.endsWith('.html')) page(p); affect(p); });
else {
  if (!since) try { since = git('merge-base', 'HEAD', 'origin/main')[0]; } catch (e) { since = 'HEAD'; }
  files = [...new Set([...git('diff', '--name-only', since), ...git('ls-files', '--others', '--exclude-standard')])];
  if (!files.length) { console.log('Không có gì để kiểm: không file nào khác ' + (since === 'HEAD' ? 'HEAD' : 'origin/main') + '. Kiểm trang đã push: ghi tên trang, hoặc --all.'); process.exit(0); }
  const none = files.filter(f => { hit = false; affect(f); return !hit && !/\.md$|(^|\/)\.git\w+$/.test(f); });
  if (none.length) console.log('! chưa có phép kiểm riêng cho: ' + none.join(', '));
}
node('kit-catalog', 'tools/kit-catalog.cjs', '--check');

const P = [...pages].sort(), kitPage = usesKit, shape = P.filter(p => full || direct.has(p)), gallery = shape.filter(p => /data-k-gallery=/.test(fs.readFileSync(path.join(ROOT, p), 'utf8')));
const web = [];
if (P.length) {
  P.forEach(p => web.push(['smoke ' + p, [process.execPath, 'tools/smoke.cjs', p]]));
  const own = P.filter(kitPage);
  if (own.length && has('tools/ui-audit.cjs')) web.push(['ui-audit', [process.execPath, 'tools/ui-audit.cjs', ...own]]);
  if (!quick) {
    if (own.length) for (const w of ['1280', '390']) web.push([`cls ${w}px`, [process.execPath, 'tools/check-ui.cjs', 'cls', ...own, '--w', w]]);
    const drawn = shape.filter(kitPage);
    if (drawn.length) for (const w of ['1280', '390']) web.push([`text ${w}px`, [process.execPath, 'tools/check-ui.cjs', 'text', ...drawn, '--w', w]]);
    for (const p of gallery) for (const w of ['1280', '390']) web.push([`sheet ${w}px ${p}`, [process.execPath, 'tools/check-ui.cjs', 'sheet', p, '--w', w]]);
    for (const p of gallery) web.push(['drag ' + p, [process.execPath, 'tools/check-ui.cjs', 'drag', p]]);
  }
}
console.log((files.length ? files.length + ' file đổi → ' : '') + `${P.length} trang, ${scripts.size + web.length} việc`);
if (list) { console.log([...P, ...scripts.keys(), ...web.map(w => w[0])].map(s => '  ' + s).join('\n')); process.exit(0); }

const env = Object.assign({}, process.env);
if (!env.NODE_PATH) try { env.NODE_PATH = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(); } catch (e) { /* playwright cài trong repo hoặc NODE_PATH sẵn */ }
let bad = 0;
/* Chữ của khuôn (templates/) còn sót trong trang và file JSON của nó. */
function leftovers() {
  const re = /\bTODO\b|\bPAGE\b|\bFIELD\b|NN-slug|chNN|KHUÔN |Dùng khi nào, một câu|prefix-name|>Component name</;
  for (const p of P.filter(kitPage)) for (const f of [p, p.replace(/^(.*\/)?([\w-]+)\.html$/, (_, d, n) => (d || '').replace(/chapters\/$/, '') + 'data/' + n + '.json')]) {
    if (!has(f)) continue;
    fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').forEach((line, i) => { const m = line.match(re); if (m) { bad++; console.log(`✗ chữ của khuôn còn sót: ${f}:${i + 1}  ${m[0].trim()}`); } });
  }
}
/* File JSON đổi phải đọc được. */
function badJson() {
  for (const f of jsonFiles) try { JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')); } catch (e) { bad++; console.log(`✗ JSON hỏng: ${f}  ${e.message}`); }
}
const run = ([label, cmd]) => new Promise(done => {
  const t = Date.now(), c = spawn(cmd[0], cmd.slice(1), { cwd: ROOT, env });
  let out = '';
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; });
  c.on('error', e => { out += e.message; });
  c.on('close', code => {
    if (code) bad++;
    console.log(`${code ? '✗' : '·'} ${label}  ${Math.round((Date.now() - t) / 1000)}s` + (code ? '\n' + out.trim().split('\n').slice(0, 40).map(s => '    ' + s).join('\n') : ''));
    done();
  });
});
async function runAll(jobs, n) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < jobs.length) await run(jobs[i++]); })); }
const freePort = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => r(p)); }); });

(async () => {
  let server;
  leftovers(); badJson();
  if (web.length) {
    if (!env.BASE) {
      const port = await freePort();
      env.BASE = `http://127.0.0.1:${port}/`;
      server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
      process.on('exit', () => server.kill());
      for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
      for (let k = 0; k < 50; k++) { if (await fetch(env.BASE + 'index.html', { method: 'HEAD' }).then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 100)); }
    }
  }
  await runAll([...scripts, ...web], JOBS);                            // chung một hàng: script chạy lâu không chặn phần trình duyệt
  console.log(bad ? `${bad} việc lỗi` : 'sạch');
  process.exit(bad ? 1 : 0);
})();
