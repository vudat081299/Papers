/* .claude/hooks/guard-git.cjs — hook của Bash, xét lệnh git của agent trong repo này:
     git commit, git push                                          → chạy common/ui/tools/lint.cjs --changed; có lỗi thì chặn
     git push --force (hay --force-with-lease, +ref, --delete)     → hỏi chủ repo
     git commit --amend khi commit cuối đã push                    → chặn
   PreToolUse xét trước khi lệnh chạy. PostToolUse chạy lint lại khi cùng lệnh ấy còn làm việc khác (sửa file rồi commit luôn), và báo lỗi để sửa tiếp.
   Lint chỉ xét code mới hoặc vừa đổi so với origin/main, và kiến trúc của page mới. Lỗi có sẵn ở file không đụng tới không chặn; muốn xem thì chạy lint không cờ.
   Kiểm đúng thứ sắp vào commit: dựng cây file từ index (cộng git add, commit -a trong cùng lệnh) hoặc từ HEAD khi push, nên file nháp chưa add không chặn.
   Lệnh còn làm việc khác thì không đoán trước được index: kiểm cây làm việc trước, kiểm HEAD sau khi chạy.
   Lệnh khác: im lặng cho qua. Bài thử: guard-git.test.cjs cùng thư mục. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os'), { execFileSync, spawnSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../..');

/* Lệnh shell → danh sách lệnh đơn, mỗi lệnh là mảng từ. Bỏ thân heredoc; chữ trong nháy là một từ, nên lời commit không bị đọc nhầm thành lệnh. */
function split(cmd) {
  cmd = cmd.replace(/\\\n/g, ' ').replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n[ \t]*\2(?=\n|$|\))/g, '$3');
  const out = [[]];
  let word = null, q = '';
  const end = () => { if (word !== null) out[out.length - 1].push(word); word = null; };
  for (let i = 0; i < cmd.length; i++) {
    const c = cmd[i];
    if (q) { if (c === q) q = ''; else if (c === '\\' && q === '"') word += cmd[++i] || ''; else word += c; continue; }
    if (c === '\'' || c === '"') { q = c; if (word === null) word = ''; continue; }
    if (c === '\\') { word = (word || '') + (cmd[++i] || ''); continue; }
    if (c === '#' && word === null) { while (i + 1 < cmd.length && cmd[i + 1] !== '\n') i++; continue; }
    if (/[;&|\n(){}]/.test(c)) { end(); if (out[out.length - 1].length) out.push([]); continue; }
    if (/\s/.test(c)) { end(); continue; }
    word = (word || '') + c;
  }
  end();
  return out.filter(a => a.length);
}
/* Lệnh đơn → { sub, args, dir } nếu là git, kèm theo dõi cd. */
function gitCalls(cmd, cwd) {
  const calls = [];
  for (let w of split(cmd)) {
    while (w.length && (/^\w+=/.test(w[0]) || /^(then|do|else|if|while|until|!|time|command|exec|env|sudo|nohup)$/.test(w[0]))) w = w.slice(1);
    if (w[0] === 'timeout') { w = w.slice(1); while (w.length && w[0] !== 'git') w = w.slice(1); }
    if (w[0] === 'cd') { if (w[1]) cwd = path.resolve(cwd, w[1]); continue; }
    if (!w.length || path.basename(w[0]) !== 'git') continue;
    let i = 1, dir = cwd;
    for (; i < w.length && w[i].startsWith('-'); i++) {
      if (w[i] === '-C') dir = path.resolve(dir, w[++i] || '.');
      else if (/^(-c|--git-dir|--work-tree|--namespace)$/.test(w[i])) i++;
    }
    calls.push({ sub: w[i], args: w.slice(i + 1), dir });
  }
  return calls;
}
function here(dir) {
  try { return fs.realpathSync(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()) === fs.realpathSync(ROOT); } catch (e) { return false; }
}
const forced = a => a.some(x => /^--(force|force-with-lease|force-if-includes|delete|mirror|prune)(=|$)/.test(x) || /^-[a-zA-Z]*[fd]/.test(x) || /^[+:]./.test(x));
const pushed = () => { try { return !!execFileSync('git', ['branch', '-r', '--contains', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch (e) { return false; } };

/* Lệnh vừa chạy đã push xong thì origin/main trùng HEAD, không còn gì khác: lùi về origin/main trước lần push ấy. */
function beforePush() {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  try { return git('rev-parse', 'origin/main') === git('rev-parse', 'HEAD') && git('reflog', 'show', '-1', '--format=%gs', 'origin/main') === 'update by push' ? git('rev-parse', '--verify', 'origin/main@{1}') : ''; } catch (e) { return ''; }
}
/* Các bước đưa index về đúng thứ sắp commit hay push: ['read-tree', 'HEAD'] hoặc các git add. null: không chắc. */
function plan(cmd, cwd) {
  const steps = [];
  let commit = false;
  for (const w of split(cmd)) {
    if (/^(tail|head|true|echo|\d)$/.test(w[0]) && !w.some(x => /[<>]/.test(x))) continue;           // "2>&1 | tail" sau lệnh git
    if (!/^(git|cd)$/.test(w[0]) || (w[0] === 'cd' && !/^[^$`*?~<>-][^$`*?~<>]*$/.test(w[1] || ''))) return null;
  }
  for (const c of gitCalls(cmd, cwd)) {
    const args = c.args.filter(x => !/^\d?>(\/dev\/null)?$/.test(x));
    if (!here(c.dir)) return null;
    if (/^(status|diff|log|show|rev-parse|fetch|push)$/.test(c.sub)) { if (args.some(x => /^--output/.test(x))) return null; continue; }
    if (commit) return null;                                               // commit rồi còn đổi index nữa
    if (c.sub === 'add') {
      if (args.some(x => /[$`*?~<>]/.test(x) || /^-[a-zA-Z]*[pie]|^--(patch|interactive|edit|pathspec)/.test(x))) return null;
      steps.push([c.dir, 'add', ...args]);
    } else if (c.sub === 'commit') {
      commit = true;
      for (let i = 0; i < args.length; i++) {
        const x = args[i];
        if (/^--(message|file|author|date|template|trailer|cleanup|fixup|squash|reuse-message|reedit-message)$/.test(x)) i++;
        else if (x === '--all') steps.push([ROOT, 'add', '-u']);
        else if (/^--(include|only|patch|interactive|pathspec|$)/.test(x) || x[0] !== '-') return null;
        else if (x[1] !== '-') for (let k = 1; k < x.length; k++) {
          if (x[k] === 'a') steps.push([ROOT, 'add', '-u']);
          else if (/[iop]/.test(x[k])) return null;
          else if (/[mFCct]/.test(x[k])) { if (k === x.length - 1) i++; break; }
          else if (/[Su]/.test(x[k])) break;
        }
      }
    } else return null;
  }
  return commit ? steps : [[ROOT, 'read-tree', 'HEAD']];
}
/* Chạy các bước trên một index tạm, trải ra thư mục tạm, rồi lint ở đó. Kho object tạm: repo thật không đổi gì. → kết quả spawnSync, hoặc null. */
function inSnapshot(steps, args) {
  const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'guard-git-'))), tree = path.join(tmp, 'tree');
  try {
    fs.mkdirSync(tree); fs.mkdirSync(path.join(tmp, 'objects'));
    const real = a => path.resolve(ROOT, execFileSync('git', ['rev-parse', ...a], { cwd: ROOT, encoding: 'utf8' }).trim());
    const env = Object.assign({}, process.env, { GIT_DIR: real(['--absolute-git-dir']), GIT_WORK_TREE: ROOT, GIT_INDEX_FILE: path.join(tmp, 'index'), GIT_OBJECT_DIRECTORY: path.join(tmp, 'objects'), GIT_ALTERNATE_OBJECT_DIRECTORIES: real(['--git-path', 'objects']) });
    fs.copyFileSync(real(['--git-path', 'index']), env.GIT_INDEX_FILE);
    const git = (cwd, ...a) => execFileSync('git', a, { cwd, env, stdio: 'ignore' });
    steps.forEach(s => git(...s));
    env.GIT_WORK_TREE = tree;
    git(tree, 'checkout-index', '-a', '-u', '-f', '-q');
    const tool = path.join(tree, 'common/ui/tools/lint.cjs');
    return fs.existsSync(tool) ? spawnSync(process.execPath, [tool, ...args], { cwd: tree, env, encoding: 'utf8' }) : null;
  } catch (e) { return null; } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
function lint(steps, since) {
  const args = ['--changed', '--quiet', ...(since ? ['--since', since] : [])];
  const r = (steps && inSnapshot(steps, args)) || spawnSync(process.execPath, [path.join(ROOT, 'common/ui/tools/lint.cjs'), ...args], { cwd: ROOT, encoding: 'utf8' });
  if (!r.status) return '';
  const out = (r.stdout + r.stderr).trim().split('\n');
  return out.slice(0, 30).join('\n') + (out.length > 30 ? `\n… còn ${out.length - 30} dòng: node common/ui/tools/lint.cjs --changed` : '');
}

/* → null (cho qua) hoặc [quyết định, lý do]. */
function decide(cmd, cwd, after) {
  if (!/\bgit\b/.test(cmd)) return null;
  const calls = gitCalls(cmd, cwd || ROOT).filter(c => /^(push|commit)$/.test(c.sub) && here(c.dir) && !c.args.includes('--dry-run'));
  if (!calls.length) return null;
  if (after) {
    if (split(cmd).every(w => /^(git|cd)$/.test(w[0]))) return null;
    const bad = lint([[ROOT, 'read-tree', 'HEAD']], calls.some(c => c.sub === 'push') ? beforePush() : '');
    return bad ? ['block', 'Đã commit hoặc push nhưng code vừa đổi có lỗi lint. Sửa rồi commit tiếp:\n' + bad] : null;
  }
  if (calls.some(c => c.sub === 'commit' && c.args.includes('--amend')) && pushed()) return ['deny', 'Commit cuối đã push: đừng amend. Tạo commit mới.'];
  const bad = lint(plan(cmd, cwd || ROOT));
  if (bad) return ['deny', 'Code mới hoặc vừa đổi có lỗi lint, sửa rồi chạy lại lệnh:\n' + bad];
  if (calls.some(c => c.sub === 'push' && forced(c.args))) return ['ask', 'Force-push hoặc xoá nhánh trên GitHub: CLAUDE.md đòi hỏi chủ repo trước.'];
  return null;
}

module.exports = { decide, split, gitCalls, forced };
if (require.main === module) {
  let r = null, after = false;
  try {
    const d = JSON.parse(fs.readFileSync(0, 'utf8'));
    after = d.hook_event_name === 'PostToolUse';
    r = decide((d.tool_input || {}).command || '', d.cwd, after);
  } catch (e) { console.error('guard-git: ' + e.message); process.exit(1); }                    // mã 1: báo lỗi, không chặn
  if (r) console.log(JSON.stringify(after ? { decision: r[0], reason: r[1] } : { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: r[0], permissionDecisionReason: r[1] } }));
}
