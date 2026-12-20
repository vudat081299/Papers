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

/* JSON: đọc bằng JSON.parse, chỉ quét giá trị chuỗi (không quét chữ thô của file, nên mảng lồng như [["$p_g$", …]] không bị
   nhầm là [[thuật ngữ]]). [[key|chữ]] → key; [[Chữ]] → chữ (kit lấy Kit.slug(chữ) làm khoá); "\[" là dấu [ thường.
   "data-term" trong attrs của khối el cũng được đọc. */
function termsInString(s, out) {
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '[' && s[i + 1] === '[') {
      const j = s.indexOf(']]', i + 2);
      if (j < 0) return;
      const raw = s.slice(i + 2, j), bar = raw.indexOf('|');
      out.push(bar >= 0 ? raw.slice(0, bar) : raw);
      i = j + 1;
    }
  }
}
function termsInJson(v, out) {
  if (typeof v === 'string') termsInString(v, out);
  else if (Array.isArray(v)) v.forEach(x => termsInJson(x, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) {
    if (k === 'data-term' && typeof x === 'string') out.push(x); else termsInJson(x, out);
  }
  return out;
}

let bad = 0, total = 0;
function check(file, t, where) {
  total++;
  if (known.has(slug(t))) return;
  bad++;
  console.log('✗ ' + path.relative(ROOT, file) + where + '  "' + t + '"');
}
for (const file of walk(DIR, [])) {
  const text = fs.readFileSync(file, 'utf8');
  if (file.endsWith('.json')) {
    let data;
    try { data = JSON.parse(text); } catch (e) { bad++; console.log('✗ ' + path.relative(ROOT, file) + '  invalid JSON: ' + e.message); continue; }
    for (const t of termsInJson(data, [])) {
      const at = text.indexOf('[[' + t), line = at >= 0 ? ':' + text.slice(0, at).split('\n').length : '';
      check(file, t, line);
    }
    continue;
  }
  const re = /data-term="([^"]*)"|<span class="term"(?![^>]*data-term)[^>]*>([^<]*)</g;
  let m;
  while ((m = re.exec(text))) check(file, m[1] != null ? m[1] : m[2], ':' + text.slice(0, m.index).split('\n').length);
}
console.log(bad ? bad + ' unknown of ' + total + ' terms' : 'all ' + total + ' terms known (' + known.size + ' keys + aliases)');
process.exit(bad ? 1 : 0);
