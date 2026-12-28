/* tools/root.cjs — chỗ đứng của kit, dùng chung cho mọi công cụ. Kit đặt ở thư mục nào cũng được.
   KIT: thư mục của kit · ROOT: gốc repo chứa kit (không có git thì chính là KIT) · UI: đường từ ROOT tới KIT, có '/' cuối, rỗng khi hai nơi là một. */
'use strict';
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const KIT = path.resolve(__dirname, '..');
let ROOT = KIT;
try { ROOT = fs.realpathSync(execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: KIT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()); } catch (e) { /* kit đứng riêng */ }
const slash = p => p.split(path.sep).join('/');
const UI = slash(path.relative(ROOT, fs.realpathSync(KIT))).replace(/(.)$/, '$1/');
const BASE = (process.env.BASE || 'http://127.0.0.1:8000/').replace(/\/?$/, '/');

/* Đường gõ ở dòng lệnh (tính từ thư mục đang đứng hay từ gốc repo) → đường tính từ ROOT. */
function rel(p) {
  const abs = path.resolve(p);
  return fs.existsSync(abs) && abs.startsWith(ROOT + path.sep) ? slash(path.relative(ROOT, abs)) : p;
}
/* Trang có gắn kit.js của chính kit này (không tính fields/<ngành>/kit.js). */
function usesKit(page) {
  const file = path.join(ROOT, page), html = fs.readFileSync(file, 'utf8');
  return [...html.matchAll(/<script[^>]*\ssrc="([^":]*\bkit\.js)"/g)].some(m => path.resolve(path.dirname(file), m[1]) === path.join(ROOT, UI, 'kit.js'));
}
/* Mọi trang .html, trừ khuôn, mẫu nhúng của kit, dữ liệu mẫu. */
function pages() {
  const out = [], skip = new Set([UI + 'templates', UI + 'demo']);
  (function walk(d) {
    for (const f of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
      const p = path.posix.join(d, f.name);
      if (f.name[0] === '.' || f.name === 'node_modules' || f.name === 'samples' || skip.has(p)) continue;
      if (f.isDirectory()) walk(p); else if (f.name.endsWith('.html') && p !== '404.html') out.push(p);
    }
  })('');
  return out.sort();
}
/* Component dựng từ dữ liệu: tên khối data-figure → ngành ('' là bộ chung). Đọc từ chỗ đăng ký: Kit.dataFigure.module('k-<tên>', …). */
function figures() {
  const out = new Map(), scan = (dir, field) => {
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.js')) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/dataFigure\.module\(\s*['"]k-([\w-]+)['"]/g)) out.set(m[1], field);
  };
  scan(path.join(KIT, 'js/components'), '');
  for (const d of fs.readdirSync(path.join(KIT, 'fields'))) if (fs.existsSync(path.join(KIT, 'fields', d, 'js'))) scan(path.join(KIT, 'fields', d, 'js'), d);
  return out;
}
module.exports = { KIT, ROOT, UI, BASE, rel, usesKit, pages, figures };
