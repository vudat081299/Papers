/* Bài thử guard-git.cjs + common/ui/tools/lint.cjs trên một bản sao tạm có origin riêng. Chạy: node .claude/hooks/guard-git.test.cjs */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert'), { execFileSync, spawnSync } = require('child_process');
const SRC = path.resolve(__dirname, '../..'), TMP = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'papers-hook-')));
process.on('exit', () => fs.rmSync(TMP, { recursive: true, force: true }));
const R = path.join(TMP, 'work'), other = path.join(TMP, 'other');
const id = ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', '-c', 'init.defaultBranch=main'];
const git = (dir, ...a) => execFileSync('git', [...id, ...a], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const at = f => path.join(R, f), read = f => fs.readFileSync(at(f), 'utf8');

/* Bản sao: kit, khoá LLM, page một file, trang chủ. Trang độc lập không cần nên cấu hình để trống. */
fs.mkdirSync(R);
for (const f of git(SRC, '-c', 'core.quotePath=false', 'ls-files', '-co', '--exclude-standard').split('\n')) {
  if (!/^(common|llm-foundations|pages|data|tools|\.claude)\/|^index\.html$/.test(f) || /probability-statistics/.test(f) || !fs.existsSync(path.join(SRC, f))) continue;
  fs.mkdirSync(path.dirname(at(f)), { recursive: true }); fs.copyFileSync(path.join(SRC, f), at(f));
}
fs.writeFileSync(at('tools/lint.json'), '{ "standalone": [] }');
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
is('pass', 'git push', 'repo sạch');
is('pass', 'git commit -m "x; git push --force"', 'chữ trong lời commit');
is('deny', 'git commit --amend -m x', 'amend commit đã push');
for (const c of ['git push --force', 'git push -f origin main', 'git push --force-with-lease=main origin main', 'git push origin +main', 'git push origin --delete x', 'git push origin :x', 'cd . && git -c a=b push -uf']) is('ask', c, 'force hoặc xoá');
is('pass', 'git push --dry-run --force', 'chạy thử');
is('pass', 'cat <<\'EOF\' > x\ngit push --force\nEOF\necho xong', 'chữ trong heredoc');
is('pass', 'echo "git push --force"', 'chữ trong nháy');
git(R, 'commit', '--allow-empty', '-m', 'một');
is('pass', 'git commit --amend -m x', 'amend commit chưa push');

const PAGE = 'pages/epl-data-thinking.html', JS = 'pages/js/epl-data-thinking.js', DATA = 'pages/data/epl-data-thinking.json';
fs.writeFileSync(at('tools/hỏng.cjs'), 'const a = ;\n');
for (const c of ['git commit -am x', 'git push', 'git -C ' + R + ' push', '(cd ' + R + ' && timeout 60 git push)', 'if true; then git commit -m x; fi', 'git status\ngit push origin HEAD']) is('deny', c, 'lint có lỗi');
is('pass', 'ls && git status', 'lệnh khác');
is('pass', 'git push', 'repo khác', other);
is('pass', 'cd ' + other + ' && git push', 'cd sang repo khác');
is('block', 'echo x > y && git commit -am x', 'sửa và commit trong một lệnh', R, 'PostToolUse');
is('pass', 'git commit -am x', 'chỉ có git: đã xét trước khi chạy', R, 'PostToolUse');
fs.rmSync(at('tools/hỏng.cjs'));

/* ---- Mỗi lỗi lint phải thấy, đúng file ---- */
function breaks(file, change, expect) {
  const had = fs.existsSync(at(file)), old = had ? read(file) : '';
  const now = change(old); assert.notStrictEqual(now, old, 'không đổi được ' + file);
  fs.mkdirSync(path.dirname(at(file)), { recursive: true }); fs.writeFileSync(at(file), now);
  const [got, reason] = hook('git commit -am x');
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
breaks('pages/moi.html', () => '<!doctype html><title>x</title><p>Trang mới tự viết.</p>', /mọi trang mới dùng kit/);
is('pass', 'git commit -am x', 'trả lại như cũ thì sạch');
console.log(`guard-git: ${n} ca đạt`);
