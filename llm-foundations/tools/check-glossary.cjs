#!/usr/bin/env node
/* tools/check-glossary.cjs — mọi data-term trong llm-foundations/ (mọi .html) và mọi [[Term]] / [[key|chữ]] trong data/*.json phải có trong glossary
   (thuật ngữ chung common/ui/glossary/common-terms.js + thuật ngữ khoá llm-foundations/glossary.js, khớp khoá hoặc alias).
   Chạy: node llm-foundations/tools/check-glossary.cjs   — thoát mã 1 nếu thiếu. Không cần trình duyệt. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const DIR = path.resolve(__dirname, '..');
const ROOT = path.resolve(DIR, '..');

/* Cùng cách chuẩn hoá khoá với kit: Kit.slug(bỏ phần trong ngoặc). */
function slug(s) {
  return String(s || '').replace(/\(.*?\)/g, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const known = new Set();
function absorb(obj) {
  for (const [k, e] of Object.entries(obj || {})) {
    known.add(slug(k));
    for (const a of (e.aliases || []).concat([e.en || ''])) if (a) known.add(slug(a));
  }
}
const sandbox = { window: {}, Kit: { glossary: { addBase: absorb } } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'common/ui/glossary/common-terms.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(DIR, 'glossary.js'), 'utf8'), sandbox);
absorb(sandbox.window.GLOSSARY);

function walk(d, out) {
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) { if (!['content', 'tools', 'node_modules'].includes(f.name)) walk(p, out); }
    else if (f.name.endsWith('.html') || (f.name.endsWith('.json') && path.basename(d) === 'data')) out.push(p);
  }
  return out;
}

let bad = 0, total = 0;
for (const file of walk(DIR, [])) {
  const html = fs.readFileSync(file, 'utf8');
  const json = file.endsWith('.json');
  // JSON: [[key|chữ]] → key; [[Chữ]] → chữ (kit lấy Kit.slug(chữ) làm khoá). "data-term" trong attrs của khối el cũng được đọc.
  const re = json ? /(?<!\\)\[\[([^\]|]+)(\|[^\]]*)?\]\]|"data-term": ?"([^"]*)"/g
    : /data-term="([^"]*)"|<span class="term"(?![^>]*data-term)[^>]*>([^<]*)</g;
  let m;
  while ((m = re.exec(html))) {
    total++;
    const t = json ? (m[3] != null ? m[3] : m[1]) : (m[1] != null ? m[1] : m[2]);
    if (!known.has(slug(t))) {
      bad++;
      const line = html.slice(0, m.index).split('\n').length;
      console.log('✗ ' + path.relative(ROOT, file) + ':' + line + '  "' + t + '"');
    }
  }
}
console.log(bad ? bad + ' unknown of ' + total + ' terms' : 'all ' + total + ' terms known (' + known.size + ' keys + aliases)');
process.exit(bad ? 1 : 0);
