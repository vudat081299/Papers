/* .claude/hooks/guard-git.cjs — hook của Bash, xét lệnh git của agent trong repo này:
     git commit, git push                                          → chạy common/ui/tools/lint.cjs; có lỗi thì chặn
     git push --force (hay --force-with-lease, +ref, --delete)     → hỏi chủ repo
     git commit --amend khi commit cuối đã push                    → chặn
   PreToolUse xét trước khi lệnh chạy. PostToolUse chạy lint lại khi cùng lệnh ấy còn làm việc khác (sửa file rồi commit luôn), và báo lỗi để sửa tiếp.
   Lệnh khác: im lặng cho qua. Bài thử: guard-git.test.cjs cùng thư mục. */
'use strict';
const path = require('path'), fs = require('fs'), { execFileSync, spawnSync } = require('child_process');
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

function lint() {
  const r = spawnSync(process.execPath, [path.join(ROOT, 'common/ui/tools/lint.cjs'), '--quiet'], { cwd: ROOT, encoding: 'utf8' });
  return r.status ? (r.stdout + r.stderr).trim().split('\n').slice(0, 30).join('\n') : '';
}

/* → null (cho qua) hoặc [quyết định, lý do]. */
function decide(cmd, cwd, after) {
  if (!/\bgit\b/.test(cmd)) return null;
  const calls = gitCalls(cmd, cwd || ROOT).filter(c => /^(push|commit)$/.test(c.sub) && here(c.dir) && !c.args.includes('--dry-run'));
  if (!calls.length) return null;
  if (after) {
    if (split(cmd).every(w => /^(git|cd)$/.test(w[0]))) return null;
    const bad = lint();
    return bad ? ['block', 'Đã commit hoặc push nhưng lint có lỗi. Sửa rồi commit tiếp:\n' + bad] : null;
  }
  if (calls.some(c => c.sub === 'commit' && c.args.includes('--amend')) && pushed()) return ['deny', 'Commit cuối đã push: đừng amend. Tạo commit mới.'];
  const bad = lint();
  if (bad) return ['deny', 'Lint có lỗi, sửa rồi chạy lại lệnh:\n' + bad];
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
