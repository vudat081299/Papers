/* Bài thử guard-git.cjs + common/ui/tools/lint.cjs trên một bản sao tạm có origin riêng. Chạy: node .claude/hooks/guard-git.test.cjs */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync, spawnSync } = require('child_process');
const SRC = path.resolve(__dirname, '../..'), TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'papers-hook-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const R = path.join(TMP, 'work'), other = path.join(TMP, 'other');
const id = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'];
const git = (dir, ...a) => execFileSync('git', [...id, ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const at = f => path.join(R, f), read = f => fs.readFileSync(at(f), 'utf8');

/* Bản sao: kit, các thư mục page, trang chủ. Trang độc lập không cần nên cấu hình để trống. */
fs.mkdirSync(R);
for (const f of git(SRC, '-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard').split('\n')) {
  if (!/^(common|llm-foundations|english|cooking|pages|data|tools|\.claude)\/|^(index\.html|CLAUDE\.md)$/.test(f) || !fs.existsSync(path.join(SRC, f))) continue;
  fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.copyFileSync(path.join(SRC, f), at(f));
}
/* Hai trang cũ có lỗi sẵn từ trước khi có hook: một trang gắn kit, một trang độc lập. */
const OLD = 'pages/old-page.html', ALONE = 'old-app/index.html', json = (f, v) => put(f, JSON.stringify(v, null, 2));
function put(f, s) { fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.writeFileSync(at(f), s); }
put(OLD, '<!doctype html>\n<title>x</title>\n<script src="../common/ui/kit.js"></script>\n<main>Chữ cũ. <a href="khong-co.html">x</a> <a href="epl-data-thinking.html">y</a></main>\n');
put('tools/old.cjs', 'const a = ;\n');
put(ALONE, '<!doctype html><title>x</title><p>Trang cũ. <a href="../pages/epl-data-thinking.html">x</a></p>\n' + '<p>Dòng cũ.</p>\n'.repeat(20));
json('tools/lint.json', { standalone: [ALONE] });
/* Danh mục: chỉ giữ các page có trong bản sao. */
fs.writeFileSync(at('data/collection.js'), read('data/collection.js') + '\nwindow.HUB.pages = window.HUB.pages.filter(function (p) { return !/^(masters-degree|step-planner|md-annotate)\\//.test(p.href); });\n');
git(TMP, 'init', '--bare', 'origin.git'); git(R, 'init');
git(R, 'add', '-A'); git(R, 'commit', '-m', 'gốc'); git(R, 'remote', 'add', 'origin', path.join(TMP, 'origin.git')); git(R, 'push', '-u', 'origin', 'HEAD:main'); git(R, 'fetch', 'origin');
git(TMP, 'clone', '-b', 'main', path.join(TMP, 'origin.git'), 'other');

function hook(command, cwd, event) {
  const r = spawnSync(process.execPath, [at('.claude/hooks/guard-git.cjs')], { input: JSON.stringify({ hook_event_name: event || 'PreToolUse', tool_input: { command }, cwd: cwd || R }), encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  if (!r.stdout) return ['pass', ''];
  const o = JSON.parse(r.stdout);
  return o.hookSpecificOutput ? [o.hookSpecificOutput.permissionDecision, o.hookSpecificOutput.permissionDecisionReason] : [o.decision, o.reason];
}
let n = 0;
const is = (want, command, why, cwd, event) => { const [got, reason] = hook(command, cwd, event); assert.strictEqual(got, want, `${why}: ${command}\n${reason}`); n++; };

/* ---- Lệnh git ---- */
is('pass', 'git push', 'lỗi cũ ở file không đổi');
is('pass', 'git commit -m "x; git push --force"', 'chữ trong lời commit');
is('deny', 'git commit --amend -m x', 'amend commit đã push');
is('ask', 'cd . && git -c a=b push -uf', 'force');
const { gitCalls, forced } = require('./guard-git.cjs');
for (const c of ['git push --force', 'git push -f origin main', 'git push --force-with-lease=main origin main', 'git push origin +main', 'git push origin --delete x', 'git push origin :x']) { assert(forced(gitCalls(c, R)[0].args), c); n++; }
is('pass', 'git push --dry-run --force', 'chạy thử');
is('pass', 'cat <<\'EOF\' > x\ngit push --force\nEOF\necho xong', 'chữ trong heredoc');
is('pass', 'echo "git push --force"', 'chữ trong nháy');
fs.writeFileSync(at('tools/new.cjs'), 'const a = ;\n'); git(R, 'add', 'tools/new.cjs'); git(R, 'commit', '-m', 'một');
is('deny', 'git push', 'lỗi trong commit chưa push');
git(R, 'push', 'origin', 'HEAD:main');
is('block', 'echo x > y && git push', 'lỗi vừa push trong cùng lệnh', R, 'PostToolUse');
git(R, 'rm', '-q', 'tools/new.cjs'); git(R, 'commit', '-m', 'hai');
is('pass', 'git commit --amend -m x', 'amend commit chưa push');

const PAGE = 'pages/epl-data-thinking.html', JS = 'pages/js/epl-data-thinking.js', DATA = 'pages/data/epl-data-thinking.json';
fs.writeFileSync(at('tools/hỏng.cjs'), 'const a = ;\n');
for (const c of ['git add -A && git commit -m x', 'git -C ' + R + ' add tools && git commit -m x 2>&1 | tail -3', 'if true; then git commit -m x; fi', '(cd ' + R + ' && timeout 60 git push)']) is('deny', c, 'lint có lỗi');
for (const c of ['git commit -am x', 'git add data && git commit -m x', 'git push', 'git -C ' + R + ' push', 'git status\ngit push origin HEAD']) is('pass', c, 'file nháp chưa add');
git(R, 'add', 'tools/hỏng.cjs'); put('tools/hỏng.cjs', 'const a = 1;\n');
is('deny', 'git commit -m x', 'bản lỗi đã stage, cây làm việc đã sửa');
is('pass', 'git commit -am x', 'commit -a lấy bản đã sửa');
git(R, 'reset', '-q'); put('tools/hỏng.cjs', 'const a = ;\n');
assert.match(hook('true; git add -A; ls; git commit -m x')[1], /hỏng\.cjs:1: .*chưa được theo dõi/); n++;
is('pass', 'ls && git status', 'lệnh khác');
is('pass', 'git push', 'repo khác', other);
is('pass', 'cd ' + other + ' && git push', 'cd sang repo khác');
is('pass', 'echo x > y && git commit -am x', 'commit không chứa file nháp', R, 'PostToolUse');
git(R, 'add', '-A'); git(R, 'commit', '-m', 'hỏng');
is('block', 'echo x > y && git commit -am x', 'sửa và commit trong một lệnh', R, 'PostToolUse');
is('pass', 'git commit -am x', 'chỉ có git: đã xét trước khi chạy', R, 'PostToolUse');
git(R, 'reset', '-q', '--hard', 'HEAD~1');

/* ---- Mỗi lỗi lint phải thấy, đúng file ----
   Gọi thẳng lệnh hook dùng, cho nhanh; đường đi từ hook tới lint đã thử ở trên. */
function lint() {
  const o = spawnSync(process.execPath, [at('common/ui/tools/lint.cjs'), '--changed', '--quiet'], { cwd: R, encoding: 'utf8' });
  assert(o.status === 0 || /^lint: \d+ dòng lỗi/m.test(o.stdout), 'lint sập:\n' + o.stderr);
  return [o.status ? 'deny' : 'pass', o.stdout];
}
function breaks(file, change, expect) {
  const had = fs.existsSync(at(file)), old = had ? read(file) : '';
  const now = change(old); assert.notStrictEqual(now, old, 'không đổi được ' + file);
  fs.mkdirSync(path.dirname(at(file)), { recursive: true }); fs.writeFileSync(at(file), now);
  const [got, reason] = lint();
  assert.strictEqual(got, 'deny', `lint bỏ sót (${expect}) ở ${file}`); assert.match(reason, expect); n++;
  if (had) fs.writeFileSync(at(file), old); else fs.rmSync(at(file));
}
const inMain = t => s => s.replace(/(data-k-content="[^"]*">)/, '$1' + t);
breaks(DATA, s => s.replace('{', '{,'), /JSON hỏng/);
breaks(JS, s => s + '\nfunction (', /epl-data-thinking\.js/);
breaks('common/ui/css/components/hub.css', s => s + '\n.x {', /ngoặc/);
breaks('pages/tools/sai.py', () => 'def f(:\n', /sai\.py/);
breaks('tools/sai.sh', () => 'if true; then\n', /sai\.sh/);
breaks(PAGE, inMain('<p>Hello world</p>'), /<main>.*Hello world/);
breaks(PAGE, s => s.replace('</body>', '<p>Một câu tiếng Việt.</p></body>'), /chữ nội dung/);
breaks(PAGE, s => s.replace('</head>', '<style>p{}</style></head>'), /tại chỗ/);
breaks(PAGE, s => s.replace('</body>', '<script>alert(1)</script></body>'), /tại chỗ/);
breaks(PAGE, s => s.replace('</body>', '<div style="color:red"></div></body>'), /tại chỗ/);
breaks(PAGE, s => s.replace(/\sdata-k-content="[^"]*"/, ''), /không có mount/);
breaks(PAGE, s => s.replace(/(data-k-content=")[^"]*/, '$1data/khong-co.json'), /không có file nội dung/);
breaks(PAGE, s => s.replace('</head>', '<script src="https://cdn.example.com/a.js"></script></head>'), /ra ngoài/);
breaks(PAGE, s => s.replace('href="../index.html"', 'href="/index.html"'), /tuyệt đối/);
breaks(PAGE, s => s.replace('href="../index.html"', 'href="../khong-co.html"'), /không có file/);
breaks(PAGE, s => s.replace('</body>', '<i id="main"></i></body>'), /id trùng/);
breaks(JS, s => s + '\nvar loi = "Đây là một câu giải thích dài nằm sai chỗ trong file JS của trang.";', /câu văn nằm trong JS/);
breaks(DATA, s => s.replace(/"title": "/, '"title": "TODO '), /khuôn còn sót/);
breaks(DATA, s => s.replace(/\[\[[^\]]+\]\]/, '[[Khái niệm không có]]'), /glossary/);
breaks(PAGE, s => s.replace('</body>', "<div style='color:red'></div></body>"), /tại chỗ/);
breaks(PAGE, s => s.replace('</body>', "<i onclick='go()'></i></body>"), /tại chỗ/);
breaks(PAGE, s => s.replace('href="../index.html"', 'href="100%.html"'), /epl-data-thinking\.html:\d+: không có file 100%\.html/);
breaks(JS, s => s + '\nvar loi = "Đây là một câu giải" +\n  " thích dài bị cắt" + loi + " làm ba để lọt qua.";', /câu văn nằm trong JS/);
breaks(JS, s => s + '\n// TODO sửa sau\n', /khuôn còn sót/);
breaks(JS, s => s + '\nvar kho = ' + JSON.stringify(Array(200).fill({ name: 'Ha Long', vi: 'Hạ Long', brief: 'Vịnh biển đẹp có nhiều đảo đá' })) + ';', /dữ liệu nằm trong JS: 1\d{3} từ/);
breaks(DATA, s => s.replace('"title": "', '"goal": "Xem [bài kia](khong-co.html#x).", "title": "'), /epl-data-thinking\.json:\d+: không có file khong-co\.html/);

/* ---- Trang song ngữ ---- */
const BI = 'pages/philosophy-political-economy.html', biData = lang => `pages/data/philosophy-political-economy-${lang}.json`;
breaks(biData('vi'), s => s.replace(/"id": "([^"]*)"/, '"id": "$1-khac"'), /philosophy-political-economy-vi\.json:\d+: khác khung với philosophy-political-economy-en\.json/);
breaks(biData('en'), s => s.replace(/("title": ")/, '$1[[neuron]] '), /philosophy-political-economy-en\.json:\d+: thuật ngữ chưa có trong glossary của trang, bản en: "neuron"/);
breaks(BI, s => s.replace(/data-k-langs="[^"]*"/, 'data-k-langs="en vi fr"'), /không có file nội dung data\/philosophy-political-economy-fr\.json/);
breaks(BI, s => s.replace(' data-k-in="vi"', ''), /chữ nội dung nằm trong HTML/);

/* ---- Danh mục ---- */
const entry = (key, to) => s => s.split('\n    {').map(e => e.includes("href: 'pages/probability-statistics.html'") ? e.replace(new RegExp(`\\n( +)${key}: '[^']*',`), to === null ? '' : `\n$1${key}: '${to}',`) : e).join('\n    {');
breaks('data/collection.js', entry('section', 'khong-co'), /collection\.js:\d+: mục .* section "khong-co" không có/);
breaks('data/collection.js', entry('desc', null), /collection\.js:\d+: mục .* thiếu desc/);
breaks('data/collection.js', entry('key', 'v'), /key "v" không dùng được/);
breaks('data/collection.js', entry('key', 'l'), /key "l" trùng với/);
breaks('data/collection.js', s => s.replace(/thumb: '[^']*'/, "thumb: 'khong-co'"), /không có hình "khong-co"/);
breaks('pages/moi.html', () => '<!doctype html><title>x</title><p>Trang mới tự viết.</p>', /mọi trang mới dùng kit/);
breaks(OLD, s => s + '\n', /old-page\.html:4: chữ nằm trong <main>/);                        // đụng tới file cũ thì phải sạch
is('pass', 'git commit -am x', 'trả lại như cũ thì sạch');

/* ---- Thay đổi làm hỏng file khác ---- */
const undo = () => { git(R, 'reset', '-q', '--hard'); git(R, 'clean', '-fdq'); };
function hurts(why, change, ...expect) {
  change();
  const [got, reason] = lint();
  if (expect.length) { assert.strictEqual(got, 'deny', 'bỏ sót: ' + why); expect.forEach(e => assert.match(reason, e, why)); }
  else assert.strictEqual(got, 'pass', `chặn oan: ${why}\n${reason}`);
  n++; undo();
  return reason;
}
const old = hurts('xoá trang mà trang khác, danh mục còn trỏ tới', () => fs.rmSync(at(PAGE)), /old-page\.html:4: không có file epl-data-thinking\.html/, /old-app\/index\.html:1: không có file/, /collection\.js:\d+: không có trang/);
assert(!/khong-co|tools\/old/.test(old), 'báo cả lỗi cũ:\n' + old);
git(R, 'reset', '-q', '--hard');
const OTHER = 'pages/data/probability-statistics.json';
put(OTHER, read(OTHER).replace('{', '{ "goal": "Xem [bài kia](epl-data-thinking.html#main), `[mã](khong-co)`, $f[x](y)$.",')); git(R, 'commit', '-qam', 'link'); git(R, 'push', '-q', 'origin', 'HEAD:main');
hurts('đổi tên trang mà câu trong JSON còn trỏ tới', () => git(R, 'mv', PAGE, 'pages/epl.html'), /probability-statistics\.json:\d+: không có file epl-data-thinking\.html.*đổi tên thành pages\/epl\.html/);
hurts('đổi tên file mà trang khác gắn', () => git(R, 'mv', JS, 'pages/js/epl-data-thinking-main.js'), /epl-data-thinking\.html:\d+: không có file js\/epl-data-thinking\.js.*đổi tên thành pages\/js\/epl-data-thinking-main\.js/);
hurts('bỏ thuật ngữ còn trang dùng', () => put('pages/js/epl-data-thinking-glossary.js', 'window.GLOSSARY = {};\n'), /epl-data-thinking\.json:\d+: thuật ngữ chưa có/);
hurts('trang độc lập cũ bị bỏ khỏi standalone', () => json('tools/lint.json', { standalone: [] }), /old-app\/index\.html:1: không gắn/);

/* ---- Page mới ---- */
const HUB = 'data/collection.js';
const listed = href => put(HUB, read(HUB).replace(/\n  pages: \[/, `$&\n    { section: 'tools', href: '${href}', title: 'X', kind: 'X', desc: 'x', hint: 'x' },`));
/* Trang đúng chuẩn dựng từ khuôn của kit; up: đường từ trang về gốc repo. */
function page(file, o) {
  o = Object.assign({ up: '../', data: 'data/' + path.basename(file, '.html') + '.json', js: '', href: file }, o);
  put(file, read('common/ui/templates/page.html').replace(/<!--[\s\S]*?-->\n?/g, '').replace(/TODO[^"]*/, 'Trang thử.').replace(/PAGE title/g, 'New topic').replaceAll('../', o.up).replace('data/PAGE.json', o.data).replace(/\n\s*<script src="js\/PAGE-main\.js"><\/script>/, o.js && `\n  <script src="${o.js}"></script>`));
  const dir = path.dirname(file);
  if (o.json !== false) json(path.join(dir, o.data), { blocks: [{ type: 'p', text: 'Một câu nội dung.' }] });
  if (o.js) put(path.join(dir, o.js), 'KIT_READY.push(function () {});\n');
  if (o.href) listed(o.href);
}
const P = 'pages/new-topic.html';
hurts('page đúng chuẩn', () => page(P, { js: 'js/new-topic-main.js' }));
hurts('page đúng chuẩn trong hold', () => { page(P, { href: '' }); put(HUB, read(HUB).replace(/hold: \{[\s\S]*?pages: \[/, `$&{ href: '${P}', title: 'X', hint: 'x', thumb: 'units' },`)); });
hurts('thiếu JSON', () => page(P, { json: false }), /new-topic\.html:\d+: không có file nội dung/);
hurts('chữ nằm trong HTML', () => { page(P); put(P, read(P).replace('</article>', '<p>Hello</p></article>')); }, /new-topic\.html:\d+: chữ nằm trong <main>/);
hurts('JSON sai chỗ', () => page(P, { data: 'new-topic.json' }), /lấy nội dung sai chỗ/);
hurts('JS sai tên', () => page(P, { js: 'js/main.js' }), /gắn file sai chỗ hoặc sai tên: pages\/js\/main\.js/);
hurts('thiếu kit.css', () => { page(P); put(P, read(P).replace(/.*kit\.css.*\n/, '')); }, /không gắn common\/ui\/kit\.css/);
hurts('không có <main>', () => { page(P); put(P, read(P).replace(/<main[^>]*>/, '<div>').replace('</main>', '<p>This page explains everything about the topic in plain words.</p></div>')); }, /không có <main> chứa mount/, /có chữ ngoài <main>/);
hurts('JS mới nhiều chữ', () => { page(P, { js: 'js/new-topic-main.js' }); put('pages/js/new-topic-main.js', 'KIT_READY.push(function () {\n' + "  add('Vịnh biển đẹp có nhiều đảo đá');\n".repeat(40) + '});\n'); }, /new-topic-main\.js:1: quá nhiều chữ trong JS: 280 từ/);
hurts('JS chép từ khuôn, đã điền', () => { page(P, { js: 'js/new-topic-main.js' }); put('pages/js/new-topic-main.js', read('common/ui/templates/viz.js').replace(/^\/\*[\s\S]*?\*\/\n/, '')); });
hurts('JS chép từ khuôn, còn ghi chú', () => { page(P, { js: 'js/new-topic-main.js' }); put('pages/js/new-topic-main.js', read('common/ui/templates/viz.js')); }, /new-topic-main\.js:1: chữ của khuôn còn sót/);
hurts('nằm ở gốc', () => page('new-topic.html', { up: '' }), /nằm ở gốc repo/);
hurts('nằm trong thư mục con của pages', () => page('pages/sub/new-topic.html', { up: '../../' }), /nằm trong thư mục con/);
hurts('tên sai', () => page('pages/Trang_Moi.html'), /sai tên: "Trang_Moi"/);
hurts('không có trong danh mục', () => page(P, { href: '' }), /new-topic\.html:1: trang mới chưa có mục trong data\/collection\.js/);
hurts('tự thêm vào standalone', () => { put(P, '<!doctype html><title>x</title><p>Tự viết.</p>\n'); listed(P); json('tools/lint.json', { standalone: [ALONE, P] }); }, /lint\.json:\d+: thêm trang vào standalone/, /new-topic\.html:1: không gắn/);
hurts('đổi tên trang độc lập cũ', () => { fs.mkdirSync(at('old-app/x')); git(R, 'mv', ALONE, 'old-app/x/index.html'); put('old-app/x/index.html', read('old-app/x/index.html').replace('../', '../../')); json('tools/lint.json', { standalone: ['old-app/x/index.html'] }); listed('old-app/x/'); });
const T = 'new-course/', doc = f => put(T + f, '# x\n');
hurts('thư mục mới thiếu tài liệu, thiếu dòng bản đồ', () => { page(T + 'index.html', { href: T }); doc('README.md'); }, /new-course\/ thiếu CLAUDE\.md, HANDOFF\.md/, /CLAUDE\.md:\d+: bản đồ chưa có thư mục mới new-course\//);
hurts('thư mục mới đủ, trang con không cần mục riêng', () => {
  page(T + 'index.html', { href: T }); page(T + 'chapters/01-start.html', { up: '../../', data: '../data/01-start.json', href: '' });
  ['README.md', 'CLAUDE.md', 'HANDOFF.md'].forEach(doc); put('CLAUDE.md', read('CLAUDE.md') + '\n| `new-course/` | page nhiều file | khoá mới |\n');
});
const CH = 'llm-foundations/chapters/11-new-topic.html', chapter = () => page(CH, { up: '../../', data: '../data/11-new-topic.json', href: '' });
hurts('chương mới không có trong course.js', chapter, /chưa có trong llm-foundations\/course\.js/);
hurts('chương mới của khoá', () => { chapter(); put('llm-foundations/course.js', read('llm-foundations/course.js') + "\n// href: 'chapters/11-new-topic.html'\n"); });

/* ---- Không có origin/main ---- */
git(R, 'update-ref', '-d', 'refs/remotes/origin/main');
put('tools/new.cjs', 'const a = ;\n');
is('deny', 'git add -A && git commit -m x', 'lùi về mốc khác vẫn thấy lỗi mới');
fs.rmSync(at('tools/new.cjs'));
is('pass', 'git commit -am x', 'lùi về mốc khác, lỗi cũ vẫn cho qua');
console.log(`guard-git: ${n} ca đạt`);
