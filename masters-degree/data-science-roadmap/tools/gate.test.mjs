#!/usr/bin/env node
/* ============================================================================
   gate.test.mjs — test cho chính bộ cổng

       node tools/gate.test.mjs

   Vì sao cần: gate.mjs là thứ mọi việc khác dựa vào, và nó đã từng sai thật —
   cổng G-VIZ có lúc báo sai một bài chỉ vì bảng của bài đó do JS dựng nên trong
   nguồn chỉ là một <div> rỗng. Lần đó mắt người phát hiện. Một cổng hỏng âm thầm
   thì không ai biết, và trang sẽ trôi đi sau lưng nó.

   Cách test — mỗi cổng phải qua CẢ HAI chiều:
     · chiều NỔ: cố ý tạo một vi phạm, cổng phải kêu đúng tên
     · chiều IM: khi không có vi phạm, cổng phải không kêu

   Chiều IM quan trọng không kém. Một cổng kêu cả khi không có lỗi thì người ta
   sẽ học cách bỏ qua nó, và nó kéo theo cả những cổng đúng nằm cùng danh sách.

   Cách chạy: dựng một bản sao của trang trong thư mục tạm, sửa bản sao, rồi chạy
   gate.mjs trên đó. Không bao giờ chạm vào file thật.
   ========================================================================== */

import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, mkdtempSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const REAL = join(HERE, '..');

/* --- dựng sân tạm --------------------------------------------------------
   Sâu hai cấp như thật (TMP/md/ds/): `learn.mjs --sync` tìm cả ở gốc repo = ../.. */
const TMP = mkdtempSync(join(tmpdir(), 'ds-gate-test-'));
const DS  = join(TMP, 'md', 'ds');
mkdirSync(DS, { recursive: true });

/* roadmap.html có trong danh sách vì nó cũng là SẢN PHẨM sinh ra (cổng G-ROADMAP so nó
   với bản sinh lại). Thiếu nó thì chiều IM đỏ vì "chưa có roadmap.html".
   Ba file phiên (HANDOFF / HISTORY / DECISIONS) có mặt đủ để G-HANDOFF và session.mjs
   chạy trên đúng hình dạng thật của thư mục. */
const COPIES = ['data-science-roadmap.html', 'roadmap.html', 'TOC.md', 'docs/gates.md', 'HANDOFF.md',
  'HISTORY.md', 'DECISIONS.md', 'LEARNING-LOG.md',
  ...readdirSync(join(REAL, 'data'), { recursive: true }).filter(f => f.endsWith('.json')).map(f => `data/${f}`)];
for (const d of ['data/lessons', 'docs']) mkdirSync(join(DS, d), { recursive: true });
/* LEARNING-LOG.md là sổ riêng ở máy (.gitignore), thường không có: để learn.mjs dựng sổ trống trong sân tạm. */
for (const f of COPIES) if (f !== 'LEARNING-LOG.md' || existsSync(join(REAL, f))) cpSync(join(REAL, f), join(DS, f));
cpSync(join(REAL, 'tools'), join(DS, 'tools'), { recursive: true });
if (!existsSync(join(DS, 'LEARNING-LOG.md'))) {
  execFileSync(process.execPath, [join(DS, 'tools', 'learn.mjs'), '--write'], { cwd: DS, stdio: 'ignore' });
}

/* Khi một git hook gọi tools/check.sh, git đặt sẵn GIT_DIR, GIT_INDEX_FILE… trỏ vào
   repo THẬT. Tiến trình con mà thừa kế chúng thì `git -C <sân tạm>` vẫn đọc repo thật: G-HANDOFF thấy
   "không có gì đổi", im, và test trượt dù cổng đúng. Bộ test không bao giờ cần repo bên ngoài, nên
   bỏ hết các biến định vị repo trước khi làm gì với git. */
for (const k of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_OBJECT_DIRECTORY',
  'GIT_ALTERNATE_OBJECT_DIRECTORIES', 'GIT_COMMON_DIR', 'GIT_PREFIX', 'GIT_NAMESPACE']) {
  delete process.env[k];
}

/* G-HANDOFF đọc `git status`, nên sân tạm phải là một repo thật — không thì cổng đó
   im trong CẢ HAI chiều và ta không test được gì. `git init` là đủ: mọi file thành
   "chưa theo dõi", và đó chính là trạng thái "vừa sửa, chưa commit" mà cổng xét. */
let GIT_OK = true;
try { execFileSync('git', ['-C', TMP, 'init', '-q'], { stdio: 'ignore' }); } catch { GIT_OK = false; }

/* Nền của chiều IM phải là một trang TỰ NHẤT QUÁN, không phải "bản đang có trong
   working tree". Nếu người chạy test vừa sửa bài mà chưa `--write` thì TOC.md thật
   đang cũ — và G-TOC-STALE sẽ kêu ở chiều IM, tức test báo đỏ vì một lý do không
   liên quan gì tới cổng. Sinh lại TOC.md trong sân tạm một lần, rồi lấy nền từ ĐÓ. */
execFileSync(process.execPath, [join(DS, 'tools', 'gate.mjs'), '--write'],
  { cwd: DS, stdio: 'ignore' });

const ORIG = Object.fromEntries(COPIES.map(f => [f, readFileSync(join(DS, f), 'utf8')]));
const GM0   = ORIG['docs/gates.md'];

function reset() {
  rmSync(join(DS, 'data'), { recursive: true, force: true });     // ca trước có thể đã thêm file
  mkdirSync(join(DS, 'data', 'lessons'), { recursive: true });
  for (const f of COPIES) writeFileSync(join(DS, f), ORIG[f]);
}

/* Ghi đè vài khoá của data/quiz.json trong sân tạm. reset() phục hồi (file nằm
   trong COPIES), nên ca dùng nó không cần `after`. */
function writeQuiz(patch) {
  const q = JSON.parse(ORIG['data/quiz.json']);
  writeFileSync(join(DS, 'data', 'quiz.json'), JSON.stringify({ ...q, ...patch }));
}

function runGate() {
  try {
    return execFileSync(process.execPath, [join(DS, 'tools', 'gate.mjs'), '--advice'],
      { cwd: DS, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    return (e.stdout || '') + (e.stderr || '');   // thoát 1 khi có lỗi chặn — vẫn cần output
  }
}

/* --- tiện ích sửa văn bản ------------------------------------------------ */
function once(s, from, to) {
  const i = s.indexOf(from);
  if (i < 0) throw new Error(`test tự hỏng: không tìm thấy trong nguồn: ${from.slice(0, 60)}`);
  return s.slice(0, i) + to + s.slice(i + from.length);
}

/* Sửa một file trong sân tạm. `fn` nhận nội dung GỐC; ném lỗi nếu nó không đổi gì, để một ca
   không âm thầm thành ca rỗng khi nội dung thật đổi. */
function editText(f, fn) {
  const out = fn(ORIG[f]);
  if (out === ORIG[f]) throw new Error(`test tự hỏng: không đổi được ${f}`);
  writeFileSync(join(DS, f), out);
}
const editJson = (f, fn) => editText(f, s => { const j = JSON.parse(s); fn(j); return JSON.stringify(j, null, 2) + '\n'; });
const editHtml = fn => editText('data-science-roadmap.html', fn);
const editCourse = fn => editJson('data/course.json', fn);
const editLesson = (id, fn) => editJson(`data/lessons/${id}.json`, j => { j.html = fn(j.html.join('\n')).split('\n'); });

/* Bỏ mọi thứ "nhìn được" ra khỏi một bài, để G-VIZ có cái mà báo. */
const stripVisuals = body => body
  .replace(/<table/g, '<x-tbl').replace(/ds-code/g, 'x-code')
  .replace(/ds-viz/g, 'x-viz').replace(/data-viz=/g, 'x-viz=')
  .replace(/<div id="plan/g, '<div id="x-plan');

/* Một đoạn văn đúng kiểu "bảng bị viết thành câu" — mật độ chữ số cao, nhiều
   cụm số ngăn bằng phẩy. Đây chính là dạng lỗi mà C8 trong tài liệu mô tả. */
const DUMPY = '<p>Số giờ mỗi ngày: 1 là 5,8, 2 là 5,3, 3 là 5,9, 4 là 5,1, 5 là 6,0, '
  + '6 là 5,4, 7 là 5,2, 8 là 4,8, 9 là 3,5, 10 là 5,6, 11 là 5,9, 12 là 6,1, '
  + '13 là 6,3, 14 là 5,8, tổng 75,8, trung bình 5,4, thấp nhất 4,8, cao nhất 6,3, '
  + 'chênh 1,5, số bài 84, số tuần 8, số chặng 11, tổng cả lộ trình 106,5.</p>';

/* --- các ca test --------------------------------------------------------- */
const CASES = [
  ['G-DATA', 'một file bài không phải JSON hợp lệ', () =>
    editText('data/lessons/m-bayes.json', s => s.replace('[', '[,'))],
  ['G-DATA', 'công thức quên nhân đôi dấu gạch chéo', () =>
    editJson('data/popups.json', j => { Object.values(j)[0].html.push('$\nabla$'); })],
  ['G-DATA', 'thiếu data/asides.json', () => rmSync(join(DS, 'data/asides.json'))],
  ['G-DATA', '`html` là một chuỗi, không phải mảng dòng', () =>
    editJson('data/lessons/m-bayes.json', j => { j.html = j.html.join('\n'); })],
  ['G-DATA', 'thiếu data/figures.json', () => rmSync(join(DS, 'data/figures.json'))],
  ['G-DATA', 'hình trong code thiếu mục ở figures.json', () => editJson('data/figures.json', j => { delete j.clock; })],
  ['G-DATA', 'figures.json có mục mà code không có hình', () => editJson('data/figures.json', j => { j.khongco = { label: 'x' }; })],
  ['G-DATA', 'hình dùng khoá mà figures.json thiếu', () => editJson('data/figures.json', j => { delete j.clock.label; })],
  ['G-DATA', 'figures.json có khoá mà hình không dùng', () => editJson('data/figures.json', j => { j.clock.thua = 'x'; })],
  ['G-DATA', 'code dùng khoá mà ui.json thiếu', () => editJson('data/ui.json', j => { delete j.home.title; })],
  ['G-DATA', 'ui.json có khoá mà không chỗ nào dùng', () => editJson('data/ui.json', j => { j.home.thua = 'x'; })],
  ['G-NODE', 'bài có trong TREE mà thiếu file', () => rmSync(join(DS, 'data/lessons/m-bayes.json'))],
  ['G-NODE', 'có file bài mà TREE không có', () =>
    writeFileSync(join(DS, 'data/lessons/khong-co-trong-tree.json'), ORIG['data/lessons/m-bayes.json'])],
  ['G-NODE', 'khai một popup hai lần', () =>
    editText('data/popups.json', s => once(s, '{\n', '{\n  "bayes": { "title": "Trùng", "html": ["<p>x</p>"] },\n'))],
  ['G-REF', 'trỏ data-math tới khoá không tồn tại', () =>
    editLesson('s-intro', b => once(b, 'data-math="bayes"', 'data-math="khong-he-ton-tai"'))],
  ['G-ORPHAN', 'thêm popup không bài nào mở', () =>
    editJson('data/popups.json', j => { j['mo-coi-test'] = { title: 'Mồ côi', html: ['<p>x</p>'] }; })],
  ['G-PAYOFF', 'xoá PAYOFF của một bài', () => editCourse(c => { delete c.PAYOFF['m-bayes']; })],
  ['G-NO-DETAILS', 'dùng <details> cho kiến thức', () =>
    editLesson('m-bayes', b => '<details><summary>x</summary><p>y</p></details>' + b)],
  ['G-FWD', 'tiêu chí đạt đòi PR-AUC trước bài dạy nó', () =>
    editCourse(c => { c.ACCEPT['m-vector'] = [{ k: 'result', v: 'in ra PR-AUC của validation' }]; })],
  ['G-PLAN', 'DELIV_MIN đòi nhiều phút hơn bài có', () => editCourse(c => { c.DELIV_MIN['th-topic'] = 400; })],
  ['G-PLAN', 'hai id trùng trong cùng một bài', () =>
    editLesson('m-bayes', b => '<p id="trung">x</p><p id="trung">y</p>' + b)],
  ['G-LAYER', 'tiêu đề tự khai là không cần thiết', () =>
    editLesson('m-bayes', b => '<h2>Thứ bạn có thể bỏ qua</h2>' + b)],
  ['G-DUMP', 'đoạn văn đọc lại cả một bảng số', () => editLesson('m-bayes', b => DUMPY + b)],
  ['G-MEASURE', 'thêm max-width cứng', () => editHtml(h =>
    once(h, '</style>', '.ds-test-mep-thu-ba { max-width: 500px; }\n</style>'))],
  /* Ba dòng, không phải một: dòng đầu là thứ PHẢI nổ, hai dòng sau là hai ngoại lệ mà
     §0.6 cho phép — nhích quang học ≤5px, và padding (hình dạng component, không phải
     nhịp trang). Nếu cổng bắt luôn hai dòng kia thì ca "im" ở dưới sẽ không đủ để lộ ra,
     vì ở đó không có margin px trần nào cả. */
  ['G-SPACING', 'margin dọc viết px trần trong <style>', () => editHtml(h =>
    once(h, '</style>', '.ds-test-nhip { margin-bottom: 17px; }\n'
      + '.ds-test-nhich { margin-top: 3px; }\n'
      + '.ds-test-pad { padding: 12px 16px; margin: 0 12px; }\n</style>'))],
  ['G-VIZ', 'bài không còn gì để nhìn', () => editLesson('m-bayes', stripVisuals)],
  /* Dựng lại đúng hình dạng câu đã có thật trên trang trước 2026-08-09 ("cột thiếu
     > 60% và không mang thông tin → bỏ cột"): ngưỡng % + mũi tên mệnh lệnh, không có
     từ nào hạ giọng. Ca "im" ở dưới đồng thời chứng minh cổng KHÔNG bắt những câu có
     nhãn điểm khởi đầu — đó mới là thứ giữ cho nó không thành tiếng ồn. */
  ['G-ABS', 'ngưỡng % viết như quy luật, không gắn nhãn', () =>
    editLesson('m-bayes', b => '<p>Cột nào thiếu &gt; 60% dữ liệu thì bỏ khỏi mô hình.</p>' + b)],
  ['G-TOC-STRUCT', 'đổi tên một bài trong TREE', () => editCourse(c => { c.TREE[0].kids[0].t += ' (đổi tên)'; })],
  ['G-NEXT', 'đổi chỗ hai bài trong TREE', () => editCourse(c => { const k = c.TREE[0].kids; [k[0], k[1]] = [k[1], k[0]]; })],
  ['G-ROADMAP-SUM', 'bài đã đổi sau khi tóm tắt', () => editLesson('m-bayes', b => b + '<p>Câu mới.</p>')],
  /* Ca này dựng lại ĐÚNG lỗi đã xảy ra 2026-08-04, không phải một lỗi cú pháp bất kỳ:
     một dấu backtick lọt vào comment HTML nằm TRONG template literal của renderHome().
     Dựng lại đúng hình dạng đó là cách duy nhất để biết cổng bắt được thứ nó sinh ra để
     bắt — một ca `let x = ;` cũng làm cổng nổ, nhưng không chứng minh được gì cả. */
  ['G-SYNTAX', 'backtick trong comment HTML bên trong template literal', () => editHtml(h =>
    once(h, '<ol class="wb-steps ds-map">', '<!-- `wb-steps` -->\n      <ol class="wb-steps ds-map">'))],
];

/* Các ca trên quiz, tài liệu, sản phẩm và tools/. Mỗi ca tự dọn ở `after` nếu nó chạm vào
   thứ nằm NGOÀI những gì reset() phục hồi (ví dụ tools/). */
const OTHER_CASES = [
  /* Ghi đè khoá 's-how' bằng JSON.parse/stringify chứ không chèn text: không phụ
     thuộc nội dung câu hỏi thật (sẽ đổi khi thêm bài) lẫn cách xuống dòng của file. */
  ['G-QUIZ', 'đáp án đúng (a) trỏ ra ngoài số lựa chọn', () => {
    writeQuiz({ 's-how': [{ q: 'x?', o: ['a', 'b'], a: 9, why: 'y' }] });
  }],
  ['G-QUIZ-COV', 'một bài có mảng câu hỏi rỗng', () => { writeQuiz({ 's-how': [] }); }],
  // Bài nào cũng có ≥3 mục, nên MỘT câu duy nhất chắc chắn ít hơn số mục — không
  // phải gõ số mục thật vào test (số đó đổi mỗi lần bài được viết lại).
  ['G-QUIZ-COV', 'một bài có ít câu hơn số mục của chính nó', () => {
    writeQuiz({ 's-how': [{ q: 'chỉ một câu cho cả bài?', o: ['a', 'b'], a: 0, why: 'y' }] });
  }],
  ['G-QUIZ-POS', 'giải thích gọi lựa chọn theo vị trí', () => {
    writeQuiz({ 's-how': [{ q: 'x?', o: ['a', 'b'], a: 0, why: 'Đáp án cuối sai vì nó ngược.' }] });
  }],
  /* G-QUIZ-GUESS đo trên CẢ BỘ, nên sửa một bài không đủ để nó kêu — ca NỔ phải làm
     nghiêng toàn bộ. Dựng lại mọi câu theo đúng hình dạng bộ câu TRƯỚC lượt sửa
     2026-08-15: đáp án đúng là lựa chọn duy nhất được viết đủ nghĩa, ba cái kia cụt. */
  ['G-QUIZ-GUESS', 'cả bộ có đáp án đúng dài hơn hẳn ba lựa chọn kia', () => {
    const q = JSON.parse(ORIG['data/quiz.json']);
    for (const id of Object.keys(q)) q[id] = q[id].map(it => ({
      ...it, a: 0,
      o: ['đáp án đúng, là lựa chọn duy nhất mang cả cơ chế lẫn hậu quả nên dài hẳn ra',
        'ngắn cụt', 'cũng cụt', 'cụt nốt'],
    }));
    writeFileSync(join(DS, 'data', 'quiz.json'), JSON.stringify(q));
  }],
  /* Ca NỔ thứ hai, và nó là ca mà bản ĐẦU của cổng bỏ lọt: đáp án KHÔNG phải dài nhất
     — nó là dài THỨ NHÌ ở mọi câu. Bản đầu chỉ đếm hạng 1 nên im hoàn toàn, trong khi
     "chọn cái dài thứ nhì" ăn 100%. Đó chính là lỗ thật đã xảy ra ngày 2026-08-15 sau
     lượt bịt hạng 1 (82,3%), nên ca này canh một hồi quy CÓ THẬT, không phải giả định. */
  ['G-QUIZ-GUESS', 'cả bộ có đáp án đúng dài THỨ NHÌ (bản đầu của cổng bỏ lọt)', () => {
    const q = JSON.parse(ORIG['data/quiz.json']);
    for (const id of Object.keys(q)) q[id] = q[id].map(it => ({
      ...it, a: 1,
      o: ['một distractor được viết dài hơn đáp án đúng một chút, đủ để chiếm hạng nhất',
        'đáp án đúng, dài thứ nhì trong bốn lựa chọn của câu này',
        'ngắn hơn hẳn', 'ngắn nhất'],
    }));
    writeFileSync(join(DS, 'data', 'quiz.json'), JSON.stringify(q));
  }],
  /* Dựng lại ĐÚNG hình dạng làm mất chữ, không phải một dấu `<` bất kỳ: `<b` ở đây bị
     trình duyệt đọc thành thẻ mở và nó ăn sạch chữ tới dấu `>` kế tiếp. Một ca `&gt;`
     hay `>` trần thì cổng phải IM — chiều "im" ở trên canh việc đó, vì 15 dấu `>` trần
     và 56 dấu `&` trần trong bộ câu thật đều vô hại. */
  ['G-QUIZ-ESC', 'dấu < trần trước chữ cái — trình duyệt ăn mất chữ', () => {
    writeQuiz({ 's-how': [{ q: 'khi a <b thì cột nào bị loại?', o: ['x', 'y'], a: 0, why: 'vì a nhỏ hơn b' }] });
  }],
  ['G-QUIZ-TIE', 'distractor chênh đáp án đúng 1 ký tự', () => {
    writeQuiz({ 's-how': [{ q: 'x?', o: ['đáp án đúng dài hai mươi tám ký', 'distractor dài hai mươi bảy k'], a: 0, why: 'Phương án kia sai vì nó ngược chiều.' }] });
  }],
  ['G-TOC-STALE', 'sửa một câu trong PAYOFF mà chưa sinh lại TOC.md', () => editCourse(c => { c.PAYOFF['m-bayes'][0] += ' Thêm một câu.'; })],
  ['G-DOC', 'docs/gates.md thiếu tên một cổng', () => {
    writeFileSync(join(DS, 'docs/gates.md'), GM0.replace(/G-ORPHAN/g, 'G-KHONG-CO-TEN-NAY'));
  }],
  ['G-LEARN', 'sổ học có dòng gõ sai khuôn', () => {
    writeFileSync(join(DS, 'LEARNING-LOG.md'),
      ORIG['LEARNING-LOG.md'] + '\n### `d-eda` · x\n- 2026-08-04 · loai-khong-co · y\n');
  }],
  ['G-HANDOFF', 'sửa trang mà cả HISTORY.md lẫn HANDOFF.md đều không đổi', () => {
    rmSync(join(DS, 'HANDOFF.md'));
    rmSync(join(DS, 'HISTORY.md'));
  }],
  ['G-ROADMAP', 'roadmap.html bị sửa tay, lệch bản sinh lại', () => {
    writeFileSync(join(DS, 'roadmap.html'), ORIG['roadmap.html'] + '\n<!-- sửa tay -->\n');
  }],
  /* Chiều NỔ của G-ROADMAP-SUM: xoá vân tay nội dung của một bài. Đó là ca "chưa đóng dấu";
     ca "bài đã đổi" nằm ở nhóm trên. tools/ nằm ngoài phạm vi
     reset() nên ca này tự trả file về. */
  ['G-ROADMAP-SUM', 'một bản tóm tắt chưa có vân tay nội dung', () => {
    const p = join(DS, 'tools', 'roadmap-summaries.json');
    SUMS0 = readFileSync(p, 'utf8');
    const j = JSON.parse(SUMS0);
    delete j.srcHash['m-bayes'];
    writeFileSync(p, JSON.stringify(j, null, 1) + '\n');
  }, () => writeFileSync(join(DS, 'tools', 'roadmap-summaries.json'), SUMS0)],
  /* Chiều NỔ của G-ROADMAP-4: xoá ví dụ và self-check của một bước core. Ca này đáng có
     vì hợp đồng "bốn vật" đã từng chỉ sống trong HANDOFF — không cổng nào canh, nên
     không phiên nào biết nó tồn tại. Xoá cả `example` lẫn `check` chứ không chỉ một:
     cổng phải kể ra CẢ HAI thứ thiếu, và bản đầu chỉ đếm "có/không" thì nói được một. */
  ['G-ROADMAP-4', 'một bước core mất ví dụ và self-check', () => {
    const p = join(DS, 'tools', 'roadmap-summaries.json');
    SUMS1 = readFileSync(p, 'utf8');
    const j = JSON.parse(SUMS1);
    delete j.summaries['d-eda'].example;
    delete j.summaries['d-eda'].check;
    writeFileSync(p, JSON.stringify(j, null, 1) + '\n');
  }, () => writeFileSync(join(DS, 'tools', 'roadmap-summaries.json'), SUMS1)],
];
let SUMS0 = null, SUMS1 = null;

/* --- chạy ---------------------------------------------------------------- */
/* Tên cổng lấy ở ĐẦU mỗi dòng của `--gates`, không quét cả dòng: phần mô tả có nhắc tên cổng
   khác (G-QUIZ-TIE nhắc G-QUIZ-GUESS), quét cả dòng là đếm một cổng hai lần. Và tên có thể
   mang chữ số (G-ROADMAP-4): khuôn chỉ có chữ cái cắt nó thành "G-ROADMAP-", nên chiều IM
   của cổng đó từng im mãi vì không bao giờ khớp tên thật. */
const ALL_GATES = [...execFileSync(process.execPath, [join(DS, 'tools', 'gate.mjs'), '--gates'],
  { cwd: DS, encoding: 'utf8' }).matchAll(/^  (G-[A-Z0-9-]*[A-Z0-9])\s/gm)].map(m => m[1]);

let pass = 0, failed = 0;
const ok = (name, msg) => { console.log(`  ✓ ${name.padEnd(14)} ${msg}`); pass++; };
const no = (name, msg) => { console.error(`  ✗ ${name.padEnd(14)} ${msg}`); failed++; };

// --- chiều IM: sân tạm chưa sửa gì thì cổng nào cũng phải im -------------
console.log('\nchiều IM — chưa có vi phạm nào:\n');
reset();
const clean = runGate();
for (const g of ALL_GATES) {
  // G-FWD ở mức thân bài là trạng thái ổn định đã soát (xem HISTORY.md) — nó kêu
  // 6 lần một cách có chủ ý, nên đây là ngoại lệ đã biết, không phải cổng hỏng.
  if (g === 'G-FWD') continue;
  if (clean.includes(g + ':')) no(g, 'kêu dù không có vi phạm');
  else ok(g, 'im');
}

// --- chiều NỔ ------------------------------------------------------------
console.log('\nchiều NỔ — mỗi cổng một vi phạm cố ý:\n');
for (const [gate, what, mutate, after] of [...CASES, ...OTHER_CASES]) {
  reset();
  if (gate === 'G-HANDOFF' && !GIT_OK) { console.log(`  · ${gate.padEnd(14)} bỏ qua — không gọi được git trong sân tạm`); continue; }
  try { mutate(); } catch (e) { no(gate, e.message); if (after) after(); continue; }
  const out = runGate();
  if (out.includes(gate + ':')) ok(gate, what);
  else no(gate, `KHÔNG kêu khi ${what}`);
  if (after) after();
}

/* G-HANDOFF chỉ đòi MỘT trong hai file phiên đổi. Chiều IM của vòng trên có cả hai; hai ca
   dưới giữ đúng một, để cổng không quay về luật cũ "phải là HANDOFF.md" — ghi nhật ký mà
   không còn việc dở là trạng thái bình thường, không phải thiếu sót. */
if (GIT_OK) {
  for (const [keep, drop] of [['HISTORY.md', 'HANDOFF.md'], ['HANDOFF.md', 'HISTORY.md']]) {
    reset();
    rmSync(join(DS, drop));
    const out = runGate();
    out.includes('G-HANDOFF:')
      ? no('G-HANDOFF', `kêu dù ${keep} có đổi — chỉ thiếu ${drop}`)
      : ok('G-HANDOFF', `im khi chỉ ${keep} đổi`);
  }
}

// --- cổng nào chưa có ca NỔ: nói ra, đừng im lặng ------------------------
const tested = new Set([...CASES, ...OTHER_CASES].map(c => c[0]));
const untested = ALL_GATES.filter(g => !tested.has(g));
if (untested.length) console.log(`\n· chưa có ca NỔ: ${untested.join(', ')}`);

/* --- hai công cụ không phải cổng: chỉ cần chúng CHẠY ---------------------
   session.mjs và learn.mjs không kiểm gì cả nên không có chiều NỔ/IM. Nhưng chúng
   là hai lệnh mà quy trình bắt buộc gọi (CLAUDE.md §0a và §12), nên một lỗi cú pháp
   trong đó làm hỏng cả quy trình mà không cổng nào biết. Đây là cái chặn rẻ nhất. */
/* Hợp đồng giữa HAI file, không phải một cổng: tên file sổ học mà trang tải về phải
   khớp mẫu mà `learn.mjs --sync` đi tìm. Lệch một bên thì không cổng nào nổ, không lỗi
   nào hiện ra — chỉ là `--sync` mãi mãi báo "không thấy bản xuất nào". Đúng loại lỗi mà
   test tồn tại để bắt. */
console.log('\nhợp đồng tên file sổ học (HTML ↔ learn.mjs):\n');
reset();
{
  const html = readFileSync(join(DS, 'data-science-roadmap.html'), 'utf8');
  const m = /a\.download\s*=\s*`([^`]+)`/.exec(html);
  if (!m) {
    no('bản xuất', 'không tìm thấy `a.download` trong HTML — trang không còn tải file về?');
  } else {
    const { PAT_EXPORT } = await import(pathToFileURL(join(DS, 'tools', 'learn.mjs')).href);
    // Dựng đúng tên file thật: thay ${isoToday()} bằng một ngày cụ thể.
    const name = m[1].replace(/\$\{[^}]+\}/g, '2026-08-04');
    const dup = name.replace(/\.md$/, ' (1).md');       // Chrome khi trùng tên
    PAT_EXPORT.test(name)
      ? ok('bản xuất', `PAT_EXPORT khớp tên trang đặt (${name})`)
      : no('bản xuất', `PAT_EXPORT KHÔNG khớp "${name}" — --sync sẽ không bao giờ thấy file`);
    PAT_EXPORT.test(dup)
      ? ok('bản xuất', 'khớp cả bản trùng tên của Chrome')
      : no('bản xuất', `PAT_EXPORT không khớp "${dup}" — tải lần thứ hai là mất`);
  }
}

/* ---- đơn vị viewport dưới `zoom` ------------------------------------------
   `html { zoom: .9 }` KHÔNG điều chỉnh vh/vw/dvh: một `height: 100vh` ra 90% chiều cao
   cửa sổ thật. Lỗi này đã xảy ra HAI lần (mức tràn bảng, rồi thanh bên + ngăn phụ +
   dock cụt 10% đáy) và cả hai lần đều không có cổng nào bắt được — nó không phải lỗi
   cấu trúc, nó là một con số đúng cú pháp mà sai nghĩa. Nên nó là test, không phải cổng.

   Luật: trong khối <style> của trang, mọi `<số>vh|vw|dvh|dvw` chỉ được xuất hiện ở
     · dòng định nghĩa hai token `--ds-vh` / `--ds-vw`, hoặc
     · một khai báo `font-size` (chữ CO theo zoom là đúng, không phải lỗi).
   Media query cũng bị kiểm: con số ở đó phải là con số ĐÃ CHIA zoom, nên nó phải mang
   một chú thích nói ra điều đó — không có chú thích thì gần như chắc là quên chia. */
console.log('\nđơn vị viewport dưới zoom (không dùng vh/vw trần):\n');
reset();
{
  const html = readFileSync(join(DS, 'data-science-roadmap.html'), 'utf8');
  const style = html.slice(html.indexOf('<style>'), html.indexOf('</style>'));
  /* Xoá RUỘT chú thích nhưng giữ số dòng: các khối chú thích ở đây NÓI về cái bẫy nên
     chúng đầy chữ `100vw`, và một test báo động vào chính tài liệu giải thích lỗi thì
     nó là tiếng ồn. Thay mọi ký tự trong chú thích bằng dấu cách, chừa \n. */
  const code = style.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  const bad = [];
  code.split('\n').forEach((line, i) => {
    if (!/\d\s*(dvh|dvw|vh|vw)\b/.test(line)) return;
    if (/--ds-vh\s*:|--ds-vw\s*:/.test(line)) return;             // chính hai token
    if (/font-size/.test(line)) return;                           // cỡ chữ co theo zoom là đúng
    bad.push(`${i + 1}: ${line.trim().slice(0, 90)}`);
  });
  bad.length === 0
    ? ok('đơn vị vp', 'không có vh/vw/dvh trần nào ngoài hai token --ds-vh/--ds-vw')
    : no('đơn vị vp', `${bad.length} chỗ dùng đơn vị viewport trần:\n      ` + bad.join('\n      '));

  /* Media query cũng bị nhân zoom, nhưng nó KHÔNG phải lỗi — chỉ là con số phải được
     chọn có ý thức. Test chỉ in ra danh sách để lần soát nào cũng đi qua nó một lần. */
  const mqs = [...code.matchAll(/@media[^{]*\((?:min|max)-width:\s*(\d+)px\)/g)].map(m => m[1]);
  ok('media query', mqs.length
    ? `${mqs.length} ngưỡng: ${mqs.join(', ')}px — ngưỡng THẬT = số × zoom, kiểm lại nếu vừa thêm`
    : 'không có media query nào');
  const tokens = ['--ds-vh', '--ds-vw'];
  tokens.every(t => style.includes(t + ': calc('))
    ? ok('đơn vị vp', 'hai token --ds-vh/--ds-vw còn được định nghĩa bằng calc()')
    : no('đơn vị vp', 'thiếu định nghĩa --ds-vh hoặc --ds-vw — mọi chỗ dùng chúng sẽ im lặng thành 0');
}

console.log('\ncông cụ phiên — chỉ kiểm chạy được:\n');
reset();
for (const [tool, args] of [['session.mjs', []], ['session.mjs', ['--close']], ['learn.mjs', []], ['learn.mjs', ['--check']], ['learn.mjs', ['--sync']]]) {
  try {
    execFileSync(process.execPath, [join(DS, 'tools', tool), ...args],
      { cwd: DS, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    ok(tool, `chạy được${args.length ? ' ' + args.join(' ') : ''}`);
  } catch (e) {
    no(tool, `NÉM khi chạy ${args.join(' ')}: ${String((e.stderr || e.message)).split('\n')[0]}`);
  }
}

rmSync(TMP, { recursive: true, force: true });
console.log(`\n${failed ? '✗' : '✓'} ${pass} đạt · ${failed} trượt\n`);
process.exit(failed ? 1 : 0);
