#!/usr/bin/env node
/* common/ui/tools/compare-snapshots.cjs — so hai thư mục do common/ui/tools/snapshot-text.cjs ghi ra, báo chữ mất / thêm / đổi của từng trang.
   Chạy:  node common/ui/tools/compare-snapshots.cjs <trước> <sau> [tên-file.json …]
   Khác nhau chỉ ở khoảng trắng (bỏ hết khoảng trắng thì bằng nhau): báo "whitespace only", không tính lỗi.
   Không tính lỗi: thời gian đọc "~N min read" (kit tự đếm), tên thẻ trong attrs (<i lang=en> ≈ <span lang=en><em>).
   Thoát mã 1 nếu có khác biệt thật. */
const fs = require('fs');
const path = require('path');

const [A, B, ...only] = process.argv.slice(2);
if (!A || !B) { console.error('usage: node common/ui/tools/compare-snapshots.cjs <before-dir> <after-dir> [file.json …]'); process.exit(2); }

const squash = x => JSON.stringify(x).replace(/\s+/g, '');

/** Diff hai mảng chuỗi (LCS) → [{op:'-'|'+', i, s}]. */
function diff(a, b) {
  const n = a.length, m = b.length;
  if (n * m > 25e6) return a.filter(x => !b.includes(x)).map(s => ({ op: '-', s })).concat(b.filter(x => !a.includes(x)).map(s => ({ op: '+', s })));
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push({ op: '-', i, s: a[i++] }); else out.push({ op: '+', i: j, s: b[j++] });
  }
  while (i < n) out.push({ op: '-', i, s: a[i++] });
  while (j < m) out.push({ op: '+', i: j, s: b[j++] });
  return out;
}

const files = only.length ? only : fs.readdirSync(A).filter(f => f.endsWith('.json'));
let bad = 0;
for (const f of files) {
  const pa = path.join(A, f), pb = path.join(B, f);
  if (!fs.existsSync(pb)) { console.log('✗ ' + f + ': missing in ' + B); bad++; continue; }
  const a = JSON.parse(fs.readFileSync(pa, 'utf8')), b = JSON.parse(fs.readFileSync(pb, 'utf8'));
  const report = [];
  let real = false;
  // Thời gian đọc (~N min read) do kit tự đếm chữ lúc nạp; điều khiển viz dựng bằng JS sau đó nên không được đếm → số có thể giảm.
  // Chỉ ghi chú, không tính là khác.
  const RT = /~(\d+) min read/;
  [a, b].forEach(s => { s.lines = s.lines.map(l => { const m = RT.exec(l); if (m) s.readtime = +m[1]; return l.replace(RT, '~N min read'); }); });
  if (a.readtime !== b.readtime) report.push('  ~ readtime: ' + a.readtime + ' → ' + b.readtime + ' min (computed from word count, not an error)');
  // attrs: so thuộc tính, không so tên thẻ (<i lang=en> và <span lang=en><em> cùng nghĩa).
  [a, b].forEach(s => { s.attrs = (s.attrs || []).map(x => x.replace(/^\S+ /, '')); });
  const keys = ['title', 'lines', 'tex', 'rawDollar', 'terms', 'links', 'headings', 'ids', 'viz', 'quiz', 'attrs', 'components', 'errors'];
  for (const k of keys) {
    const x = a[k], y = b[k];
    if (JSON.stringify(x) === JSON.stringify(y)) continue;
    if (k !== 'errors' && squash(x) === squash(y)) { report.push('  ~ ' + k + ': whitespace only'); continue; }
    if (k === 'lines' && squash(x.join('')) === squash(y.join(''))) { report.push('  ~ lines: line breaks / whitespace only'); continue; }
    real = true;
    if (Array.isArray(x) && Array.isArray(y)) {
      const sx = x.map(v => typeof v === 'string' ? v : JSON.stringify(v)), sy = y.map(v => typeof v === 'string' ? v : JSON.stringify(v));
      const d = diff(sx, sy);
      report.push('  ✗ ' + k + ': ' + d.filter(e => e.op === '-').length + ' removed, ' + d.filter(e => e.op === '+').length + ' added');
      d.slice(0, 40).forEach(e => report.push('     ' + e.op + ' ' + (e.s.length > 220 ? e.s.slice(0, 220) + '…' : e.s)));
      if (d.length > 40) report.push('     … ' + (d.length - 40) + ' more');
    } else if (x && y && typeof x === 'object') {
      report.push('  ✗ ' + k + ':');
      new Set([...Object.keys(x), ...Object.keys(y)]).forEach(s => { if (x[s] !== y[s]) report.push('     ' + s + ': ' + x[s] + ' → ' + y[s]); });
    } else report.push('  ✗ ' + k + ': ' + JSON.stringify(x) + ' → ' + JSON.stringify(y));
  }
  if (real) bad++;
  console.log((real ? '✗ ' : '✓ ') + f + (report.length ? '\n' + report.join('\n') : ''));
}
console.log(bad ? bad + ' page(s) differ' : 'all clean');
process.exit(bad ? 1 : 0);
