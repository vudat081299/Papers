/* Tab Compare (MDAN-099): bên trái bản đang dùng (D.text), bên phải bản mới dán vào (D.next = { text, picks }), chưa lưu.
   Mọi loại file. Hai cột chung một vùng cuộn; không đủ chỗ thì một cột, cũ trên mới dưới. Phần giống nhau gập lại. Mỗi chỗ
   đổi chọn giữ bản cũ (Use old) hay nhận bản mới (Accept new); không chọn thì lấy bản mới và để lại như chưa đọc.
   Save: bản kết quả thay D.text, D.next bị xoá, không giữ lịch sử; toast Undo trả lại tất cả. Ở đây không nhận xét, không
   đánh dấu đã đọc; nhận xét cũ chỉ hiện để đọc cạnh chỗ đổi. Mọi luật (chỗ đổi, ghép, dấu, nhận xét) ở core/compare.js.
   D.next chỉ ghi ở store(), setNext(), save() và Undo của chúng.
   Xuất: initCompare, openNext, paintCompare.
   Dùng: core/compare.js, core/blocks.js, core/review.js, core/session.js, core/text.js, ui/dom.js, ui/state.js, ui/markdown.js,
     ui/render.js, ui/editor.js, ui/views.js, ui/review.js, ui/files.js. */
import { afterSave, commentsOn, compareTexts, goneComments, undoSave, wordDiff } from '../core/compare.js';
import { lexSpans } from '../core/blocks.js';
import { reviewUnits } from '../core/review.js';
import { docOf } from '../core/session.js';
import { hasNul, isTextFile, normNewlines, plural } from '../core/text.js';
import { $, h, icon, mqTouch, reduceMotion, shortcut, toast, typing } from './dom.js';
import { canLeave, D, docKey, openType, S, saveClosed, saveNow, scheduleSave, sessionFor } from './state.js';
import { mdLex } from './markdown.js';
import { renderAll } from './render.js';
import { syncInputs } from './editor.js';
import { lastRead, setView, view } from './views.js';
import { stepOpen } from './review.js';
import { refreshTree } from './files.js';

var CONTEXT = 2, FOLD_MIN = 4, FIRST = 200;   // dòng giữ quanh chỗ đổi; gập từ chừng này dòng; dòng đầu của bản cũ khi chưa có bản mới
var UNDO_MS = 12000;   // Undo của Save, Discard: quá hạn thì bản cũ mất hẳn

/* Đang vẽ: cmp (kết quả so), hits (nhận xét ở chỗ đổi), cur (chỗ đổi hiện tại), opened (phần gập đã mở, theo chỉ số seg). */
var cmp = null, hits = {}, cur = 0, opened = new Set(), key = null;

function picks() { return D.next.picks; }
function pickOf(s) { return picks()[s.key] || ''; }

/* ── VẼ ── */

/* Một dòng: số (không bôi đen được), chữ. runs: [{ t, ch }] của wordDiff, hoặc null. */
function lineEl(n, text, runs) {
  var t = h('span', { class: 'ma-cl__t' });
  (runs || [{ t: text }]).forEach(function (r) { t.append(r.ch ? h('mark', { class: 'ma-cw' }, r.t) : r.t); });
  return h('div', { class: 'ma-cl' }, h('span', { class: 'ma-cl__n', 'aria-hidden': 'true' }, String(n + 1)), t);
}
/* Các mảnh của wordDiff theo từng dòng. */
function byLine(runs) {
  var out = [[]];
  runs.forEach(function (r) {
    r.t.split('\n').forEach(function (t, k) { if (k) out.push([]); if (t) out[out.length - 1].push({ t: t, ch: r.ch }); });
  });
  return out;
}
function sameRow(r) {
  return h('div', { class: 'ma-cr' + (r[1] < 0 ? ' is-gone' : '') },
    r[0] < 0 ? h('div', { class: 'ma-cl' }) : lineEl(r[0], cmp.a[r[0]]), r[1] < 0 ? h('div', { class: 'ma-cl' }) : lineEl(r[1], cmp.b[r[1]]));
}
function foldBtn(n, word, fn) {
  return h('button', { class: 'ma-fold', type: 'button', onclick: fn, title: 'Show these lines' }, plural(n, word));
}
function sameEl(s, k) {
  var rows = s.rows, n = rows.length, box = h('div', { class: 'ma-csame' });
  var a = k > 0 ? CONTEXT : 0, b = k < cmp.segs.length - 1 ? CONTEXT : 0;
  if (opened.has(k) || n - a - b < FOLD_MIN) { rows.forEach(function (r) { box.append(sameRow(r)); }); return box; }
  rows.slice(0, a).forEach(function (r) { box.append(sameRow(r)); });
  box.append(foldBtn(n - a - b, 'unchanged line', function () { opened.add(k); box.replaceWith(sameEl(s, k)); }));
  rows.slice(n - b).forEach(function (r) { if (b) box.append(sameRow(r)); });
  return box;
}
/* Chữ của nút, chữ thay cho bên trống, theo loại chỗ đổi. */
var WORDS = {
  edit: { old: 'Use old', now: 'Accept new' },
  add: { old: 'Leave it out', now: 'Accept new', a: 'Not in the current version' },
  del: { old: 'Keep it', now: 'Accept removal', b: 'Removed' }
};
function pickBtn(s, side, label) {
  return h('button', { class: 'ma-btn ma-cpick', type: 'button', 'data-pick': side, 'aria-pressed': 'false', onclick: function () { choose(s.id, side); } },
    icon('check'), label);
}
function sideEl(s, side, runs) {
  var rg = s[side], lines = side === 'a' ? cmp.a : cmp.b, w = WORDS[s.kind], box = h('div', { class: 'ma-chg__s is-' + side });
  var ls = h('div', { class: 'ma-chg__l' });
  if (w[side]) ls.append(h('p', { class: 'ma-chg__none' }, w[side]));
  else for (var i = rg[0]; i < rg[1]; i++) ls.append(lineEl(i, lines[i], runs && runs[i - rg[0]]));
  box.append(ls);
  if (side === 'a') D.comments.forEach(function (c) {
    if (hits[c.id] && hits[c.id].indexOf(s.id) >= 0) box.append(h('p', { class: 'ma-chg__cm' }, h('b', null, 'Your comment'), ' ' + c.comment));
  });
  box.append(pickBtn(s, side === 'a' ? 'old' : 'new', side === 'a' ? w.old : w.now));
  return box;
}
function changeEl(s) {
  var wd = s.kind === 'edit' ? wordDiff(cmp.a.slice(s.a[0], s.a[1]).join('\n'), cmp.b.slice(s.b[0], s.b[1]).join('\n')) : null;
  return h('section', { class: 'ma-chg is-' + s.kind, 'data-i': String(s.id), 'aria-label': 'Change ' + (s.id + 1) + ' of ' + cmp.changes.length },
    sideEl(s, 'a', wd && byLine(wd.a)), sideEl(s, 'b', wd && byLine(wd.b)));
}
/* Chưa có bản mới: bản đang dùng (dài thì gập phần đuôi) cạnh thẻ dán (#cmp-start, markup ở index.html). */
function paintCurrent() {
  var lines = D.text.split('\n'), box = $('cmp-rows'), frag = document.createDocumentFragment();
  function put(a, b) { for (var i = a; i < b; i++) frag.append(lineEl(i, lines[i])); }
  put(0, Math.min(FIRST, lines.length));
  box.replaceChildren(frag);
  if (lines.length > FIRST) box.append(foldBtn(lines.length - FIRST, 'more line', function (e) {
    put(FIRST, lines.length); e.currentTarget.replaceWith(frag);
  }));
}
/* Vẽ tab từ D. Ngoài tab Compare chỉ cập nhật chấm báo có bản chưa lưu. Gọi từ renderAll() và setView(). */
export function paintCompare() {
  var next = D.next;
  $('tab-cmp').hidden = !D.text && !next;
  $('tab-cmp').classList.toggle('has-next', !!next);
  $('tab-cmp').title = next ? 'A new version is waiting here, not saved yet' : 'Paste a new version and see what changed';
  if (view !== 'cmp') return;
  var body = $('cmp-body'), top = body.scrollTop, k = docKey() + (next ? '\u0000' + next.text : '');
  $('pane-cmp').classList.toggle('is-ready', !!next);
  if (next) { $('cmp-hand').hidden = true; $('cmp-in').value = ''; }
  if (k !== key) { key = k; cur = 0; top = 0; opened = new Set(); }
  if (!next) { cmp = null; paintCurrent(); }
  else {
    cmp = compareTexts(D.text, next.text, openType().md);
    hits = commentsOn(cmp, D.text, D.comments);
    cur = Math.max(0, Math.min(cur, cmp.changes.length - 1));
    $('cmp-rows').replaceChildren.apply($('cmp-rows'), cmp.segs.map(function (s, i) { return s.same ? sameEl(s, i) : changeEl(s); }));
    restyle();
  }
  body.scrollTop = top;
}
/* Lựa chọn hay chỗ hiện tại đổi: chỉ đổi lớp, nút, các dòng đếm. */
function restyle() {
  var n = cmp.changes.length, done = 0, old = 0;
  document.querySelectorAll('#cmp-rows .ma-chg').forEach(function (el) {
    var s = cmp.changes[+el.dataset.i], p = pickOf(s);
    if (p) done++;
    if (p === 'old') old++;
    el.classList.toggle('is-old', p === 'old'); el.classList.toggle('is-new', p === 'new'); el.classList.toggle('is-cur', s.id === cur);
    el.querySelectorAll('.ma-cpick').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.pick === p)); });
  });
  $('cmp-sum').textContent = n ? plural(n, 'change') + ' · ' + done + ' decided' : 'No changes';
  $('cmp-at').textContent = n ? (cur + 1) + '/' + n : '';
  $('cmp-nav').hidden = !n;
  $('cmp-all').hidden = !n || done === n;
  $('cmp-save').disabled = D.next.text === D.text;
  $('cmp-note').textContent = note(old);
}
function note(old) {
  if (!cmp.changes.length) return 'The new version reads the same as the current one.';
  if (cmp.alike < 0.1) return 'Almost nothing here matches the current text. Check that you pasted the right file.';
  var gone = Object.keys(goneComments(D.comments, hits)).length, stay = D.comments.length - gone, out = [];
  if (gone) out.push(plural(gone, 'old comment') + ' will be removed');
  if (stay) out.push(plural(stay, 'comment') + (stay === 1 ? ' stays' : ' stay') + ' for the next round');
  if (old) out.push(plural(old, 'comment') + ' will tell the AI to keep your old text');
  return (out.length ? 'On save: ' + out.join(' · ') + '. ' : '') + 'Undecided changes are saved as new and left to review.' +
    (openType().md && cmp.changes.some(function (s) { return s.kind === 'del' && !pickOf(s); }) ? ' For a removal, that is the block next to it.' : '');
}

/* ── CHỌN, ĐI TỚI ── */

function go(i) {
  var n = cmp.changes.length, el, body = $('cmp-body');
  if (!n) return;
  cur = Math.max(0, Math.min(n - 1, i));
  restyle();
  el = $('cmp-rows').querySelector('[data-i="' + cur + '"]');
  body.scrollTo({ behavior: reduceMotion.matches ? 'auto' : 'smooth',
    top: body.scrollTop + el.getBoundingClientRect().top - body.getBoundingClientRect().top - body.clientHeight / 5 });
}
function store(p) { D.next = { text: D.next.text, picks: p }; scheduleSave(); restyle(); }
/* Bấm lại lựa chọn đang có là bỏ nó. Trả true khi chỗ i vừa được quyết. */
function choose(i, side) {
  var s = cmp.changes[i], p = Object.assign({}, picks()), on = p[s.key] !== side;
  if (on) p[s.key] = side; else delete p[s.key];
  cur = i;
  store(p);
  return on;
}
/* X, U: quyết chỗ hiện tại rồi tới chỗ chưa quyết kế tiếp (vòng lại đầu), như X của tab Review. */
function decide(side) {
  var n = cmp.changes.length;
  if (!n || !choose(cur, side)) return;
  for (var k = 1; k < n; k++) if (!pickOf(cmp.changes[(cur + k) % n])) { go((cur + k) % n); return; }
}
function acceptAll() {
  var text = D.next.text, p = Object.assign({}, picks()), doc = docKey(), added = [];
  cmp.changes.forEach(function (s) { if (!p[s.key]) { p[s.key] = 'new'; added.push(s.key); } });
  store(p);
  toast('Accepted every change you had not decided.', { label: 'Undo', fn: function () {
    if (docKey() !== doc || !D.next || D.next.text !== text) return;
    var q = Object.assign({}, picks());
    added.forEach(function (k) { if (q[k] === 'new') delete q[k]; });
    D.next = { text: text, picks: q }; scheduleSave(); paintCompare();
  } });
}

/* ── GHI ── */

/* Toast có nút label (Undo) cho lần ghi vừa rồi, thông báo khác không đè mất nút: back(d) trả doc d về như trước, hay trả câu
   báo khi không trả được. Đã sang file hay phiên khác thì ghi vào doc của nó; phiên đã xoá thì thôi. */
function undoable(label, msg, back) {
  var doc = docKey(), sid = S.id, fid = S.open;
  var act = { label: label, ms: UNDO_MS, keep: true, fn: function () {
    var here = docKey() === doc, s = here ? S : sessionFor(sid), d = here ? D : s && docOf(s, fid);
    if (!d) return;
    if (here && !canLeave()) { toast('Save or cancel the comment first, then undo.', act); return; }   // giữ cả chữ đang gõ lẫn nút
    var no = back(d);
    if (no) toast(no);
    else if (here) { redraw('cmp'); saveNow(); }
    else if (s === S) { scheduleSave(); refreshTree(); } else saveClosed(s);
  } };
  toast(msg, act);
}
function redraw(v) { syncInputs(); renderAll(); setView(v); }
/* Đặt bản mới (chữ) hay bỏ nó (null). Thay hay bỏ một bản đang chờ thì có Undo. */
function setNext(text) {
  var before = D.next;
  $('toast').hidden = true;   // Undo của lần trước sẽ đè bản sắp đặt
  if (text == null) delete D.next; else D.next = { text: text, picks: {} };
  var ok = saveNow(true);
  if (view === 'cmp' && !D.text && !D.next) setView('edit'); else paintCompare();   // không còn gì để so
  var full = ok ? '' : text == null ? ' Browser storage is full: it may come back when you reload.' : ' Browser storage is full: the new version is kept only until you close this page.';
  if (before) undoable(text == null ? 'Undo discard' : 'Undo paste', (text == null ? 'Discarded the new version.' : 'Replaced the new version.') + full, function (d) { d.next = before; });
  else if (full) toast(full.trim());
}
function receive(t) {
  if (!t || !t.trim()) { toast('The clipboard has no text.'); return; }
  setNext(normNewlines(t));
  $('cmp-body').focus({ preventScroll: true });
}
/* Bản mới từ một file (nút Open, thả vào thẻ khi đang ở Compare). */
export function openNext(file) {
  if (!isTextFile(file.name, file.type)) { toast('Only text files can be opened.'); return; }
  var doc = docKey();
  file.text().then(function (t) {
    if (hasNul(t)) toast('"' + file.name + '" is not a text file.');
    else if (docKey() !== doc || view !== 'cmp') toast('Compare was closed before "' + file.name + '" finished loading. Nothing was added.');
    else if (!t.trim()) toast('"' + file.name + '" is empty.');
    else receive(t);
  }, function () { toast('Could not read the file.'); });
}
function paste() {
  var doc = docKey();
  /* Trình duyệt không cho đọc clipboard: màn cảm ứng không có Ctrl + V nên hiện ô để dán; nút cạnh ô vì bàn phím chèn từ gợi ý
     clipboard không phát sự kiện paste. */
  var ask = function () {
    if (mqTouch.matches && D.next) { toast('Discard this version first, then paste the new one.'); return; }
    if (mqTouch.matches) { $('cmp-hand').hidden = false; $('cmp-in').focus({ preventScroll: true }); $('cmp-hand').scrollIntoView({ block: 'nearest' }); return; }
    $('cmp-body').focus(); toast('Press ' + shortcut(['mod', 'V']) + ' to paste.');
  };
  if (!navigator.clipboard || !navigator.clipboard.readText) { ask(); return; }
  navigator.clipboard.readText().then(function (t) { if (docKey() === doc && view === 'cmp') receive(t); }, ask);
}
/* Đơn vị đọc của bản kết quả; file không phải markdown hay chưa có marked: không có. */
function unitsOf(text) { return openType().md ? unitsMd(text) : []; }
function unitsMd(text) { try { return reviewUnits(text, lexSpans(text, mdLex)); } catch (e) { return []; } }
function save() {
  if (!canLeave()) return;   // nhận xét đang sửa dở (mở từ danh sách ngay trong tab này)
  var before = Object.assign({}, D), r = afterSave(D, cmp, picks(), unitsOf), md = openType().md;
  var added = r.comments.length - (D.comments.length - Object.keys(goneComments(D.comments, hits)).length);
  D.text = r.text; D.comments = r.comments; D.reviews = r.reviews; delete D.next;
  redraw(lastRead);
  var ok = saveNow(true);
  undoable('Undo save', (ok ? 'Saved. ' : 'Browser storage is full: this version is kept only until you close the page. ') + (r.left ? plural(r.left, md ? 'block' : 'change') + ' left to review.' : 'Nothing left to review.') +
    (r.near ? ' ' + plural(r.near, 'removed or hidden passage') + ': check the block next to it.' : '') +
    (added ? ' Added ' + plural(added, 'comment') + ' for the AI.' : ''), function (d) {
    if (d.text !== r.text) return 'The text was edited after saving, so it cannot be undone.';
    Object.assign(d, undoSave(d, before, r, md ? unitsMd : function () { return []; }));
    if (before.rvPct === undefined) delete d.rvPct; else d.rvPct = before.rvPct;
  });
  if (md && r.left) requestAnimationFrame(function () { stepOpen(1, -1); });
}

export function initCompare() {
  $('cmp-paste').addEventListener('click', paste);
  $('cmp-again').addEventListener('click', paste);
  $('cmp-in').addEventListener('paste', function (e) { e.preventDefault(); receive(e.clipboardData && e.clipboardData.getData('text/plain')); });
  $('cmp-use').addEventListener('click', function () { if ($('cmp-in').value.trim()) receive($('cmp-in').value); else $('cmp-in').focus(); });
  document.querySelectorAll('.js-paste-kbd').forEach(function (k) { k.textContent = shortcut(['mod', 'V']); });
  $('cmp-prev').addEventListener('click', function () { go(cur - 1); });
  $('cmp-next').addEventListener('click', function () { go(cur + 1); });
  $('cmp-all').addEventListener('click', acceptAll);
  $('cmp-drop').addEventListener('click', function () { setNext(null); });
  $('cmp-save').addEventListener('click', save);
  $('cmp-rows').addEventListener('click', function (e) {
    var el = e.target.closest('.ma-chg');
    if (el && +el.dataset.i !== cur) { cur = +el.dataset.i; restyle(); }
  });
  document.addEventListener('paste', function (e) {
    if (view !== 'cmp' || typing(e.target) || document.querySelector('dialog[open]')) return;
    var t = e.clipboardData && e.clipboardData.getData('text/plain');
    if (t) { e.preventDefault(); receive(t); }
  });
  /* J / K: chỗ đổi sau / trước; X nhận bản mới, U giữ bản cũ. Cùng điều kiện như phím của tab Review. */
  document.addEventListener('keydown', function (e) {
    if (view !== 'cmp' || !cmp || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.isComposing || e.repeat) return;
    if (typing(e.target) || document.querySelector('dialog[open]')) return;
    var k = (e.key || '').toLowerCase();
    if (k === 'j') go(cur + 1); else if (k === 'k') go(cur - 1);
    else if (k === 'x') decide('new'); else if (k === 'u') decide('old'); else return;
    e.preventDefault();
  });
}
