/* core/strings.js — mọi chữ kit tự viết ra trang đi qua đây. Khoá chính là câu tiếng Anh, nên đọc code là thấy chữ.
   Kit.t('Step {n} of {total}', { n: 2, total: 5 }) → chữ theo thứ tự ưu tiên: window.KIT_STRINGS của trang → bảng theo <html lang> → chính câu tiếng Anh.
   Hai loại chữ:
   - Lời nói với người đọc (kết quả quiz, thông báo, báo lỗi): theo <html lang>. Trang lang="vi" ra tiếng Việt, trang khác ra tiếng Anh.
   - Nhãn (nút, tên vùng, tiêu đề bảng tra, "On this page"): tiếng Anh ở mọi trang. Muốn nhãn tiếng Việt: <html lang="vi" data-k-ui="vi">.
   Trang nhiều ngôn ngữ (data-k-langs): kit.js đặt cả hai thuộc tính, nên cả hai loại chữ theo ngôn ngữ đang chọn.
   Đổi lẻ một câu, hoặc dịch sang thứ tiếng khác, đặt trước hay sau kit.js đều được:
     <script>window.KIT_STRINGS = { 'Try again': 'Làm lại', 'Correct!': 'Đúng rồi!' };</script>
   Thêm chữ mới vào component: viết Kit.t('câu tiếng Anh'); là lời nói thì thêm bản dịch vào vi, là nhãn thì thêm vào viUi.
   Xuất: Kit.t(key, vars), Kit.strings {vi, viUi}. */
(function (Kit) {
  'use strict';
  var vi = {
    'I ask': 'Tự hỏi', 'I think': 'Nghĩ', 'I see': 'Thấy', 'I decide': 'Quyết',
    'Correct!': 'Chính xác!',
    'Not quite. Here is why:': 'Chưa đúng — xem giải thích:',
    '{say}. Here is why:': '{say} — xem giải thích:', 'Not quite': 'Chưa đúng', '{n} of {total} correct': 'Đúng {n} / {total}', 'Answer:': 'Đáp án:',
    'Linked {a} to {b}.': 'Đã nối {a} với {b}.', 'Choose an item on the left to link to {name}.': 'Chọn ô bên trái để nối với {name}.', 'Choose an item on the right to link to {name}.': 'Chọn ô bên phải để nối với {name}.', 'Choose a dot or a name.': 'Bấm một chấm hoặc một tên.',
    'Choose all correct answers.': 'Chọn mọi đáp án đúng.', 'Choose at least one answer.': 'Chọn ít nhất một đáp án.', 'missed': 'bỏ sót',
    '{n} of {total} found': 'Chọn đúng {n} / {total}', '{n} of {total} found, {extra} wrong': 'Chọn đúng {n} / {total}, chọn thừa {extra}',
    'Type a number first.': 'Nhập một số trước đã.', 'Could not read this number. Examples: 9.8 or 1,250.': 'Chưa đọc được số này. Ví dụ: 9.8 hoặc 1,250.',
    'Choose a unit first.': 'Chọn đơn vị trước đã.', 'Wrong unit': 'Sai đơn vị', '(within ± {gap})': '(sai số cho phép ± {gap})',
    'Not quite, the answer is larger': 'Chưa đúng, số cần tìm lớn hơn', 'Not quite, the answer is smaller': 'Chưa đúng, số cần tìm nhỏ hơn',
    'linked to {name}': 'nối với {name}', '{n} left to match.': 'Còn {n} cặp chưa nối.', 'In the right place': 'Đúng chỗ', 'Right place: {n}': 'Chỗ đúng: {n}',
    'Blank {n}': 'Chỗ trống {n}', '{n} left to fill.': 'Còn {n} chỗ trống.', '{n} of {total} cards remembered.': 'Đã nhớ {n} / {total} thẻ.',
    'Choose a box: its causes turn teal, its consequences turn orange.': 'Bấm một ô: nguyên nhân dẫn tới nó màu ngọc, hệ quả của nó màu cam.',
    'Drag the year line to see who lived at the same time; choose a band to read about it.': 'Kéo vạch năm để xem ai cùng thời với ai; bấm một dải để đọc về đời ấy.',
    'Choose a person to see ancestors and descendants, or step through the order of succession.': 'Bấm một người để xem tổ tiên và con cháu, hoặc đi lần lượt theo thứ tự nối ngôi.',
    'Choose a place to read about it.': 'Bấm một địa điểm để xem.',
    'Choose an event to read about it.': 'Bấm một mốc để đọc.',
    'Choose a numbered spot to read its note.': 'Bấm một chỗ có số để đọc chú giải.',
    'Choose an event to read about it. Turn on Measure and choose two events to see the time between them.': 'Bấm một mốc để xem. Bật Measure rồi bấm hai mốc để đo khoảng cách.',
    'moving dashes, in the direction of the data: exists': 'nét chạy theo chiều gửi: đang có', 'solid line: exists': 'nét liền: đang có', 'orange, standing still: not built': 'nét cam đứng yên: chưa có',
    'Choose an arrow to see what it carries.': 'Bấm một mũi tên để xem nó mang gì.', 'Choose a use case to read it, or an actor to see its use cases.': 'Bấm một use case hoặc một máy để đọc.',
    'Uses': 'Dùng', 'Used by': 'Được dùng bởi',
    'Choose a step to read more.': 'Bấm một bước để đọc thêm.', 'Choose a state or an arrow to read it.': 'Bấm một trạng thái hoặc một mũi tên để đọc.', 'Choose a box to read it and see what it is linked to.': 'Bấm một ô để đọc và xem nó nối với ô nào.',
    'Not used yet': 'Chưa dùng tới', 'default': 'mặc định', 'byte {from}–{to}': 'byte {from}–{to}',
    'No format yet': 'Chưa có khuôn dữ liệu', 'test data': 'dữ liệu thử', '{n} items': '{n} mục', 'yes': 'có', 'no': 'không', 'No columns listed.': 'Chưa kể cột nào.', 'Could not load the data description.': 'Không tải được file mô tả dữ liệu.',
    'Not built': 'Chưa có', 'calls': 'gọi xuống', 'Full specification': 'Đặc tả đầy đủ', 'Yes': 'Có', 'No': 'Không',
    'Choose a row to read how that point is weighed.': 'Bấm một dòng để đọc cách cân nhắc chỗ ấy.',
    'Choose a sector to see what flows in and out.': 'Bấm một khu vực để xem dòng vào, dòng ra.',
    'Choose a total to see what it is made of.': 'Bấm một dòng tổng để xem nó gồm những gì.',
    'No glossary entry yet.': 'Chưa có giải thích cho từ này.',
    'Math renderer could not load; formulas are shown as TeX source.': 'Không tải được bộ vẽ công thức; công thức tạm hiện ở dạng TeX.',
    'This page loads its text from {src}, which browsers block on file://. Serve the repo over HTTP: run {cmd} at the repo root, then open {url}.':
      'Trang này đọc nội dung từ {src}, mà trình duyệt chặn việc đó ở file://. Mở qua HTTP: chạy {cmd} ở gốc repo, rồi vào {url}.',
    'Could not load {src}. Reload the page; if it persists, check the file exists and is valid JSON.': 'Không tải được {src}. Tải lại trang; nếu vẫn vậy, kiểm tra file có tồn tại và đúng cú pháp JSON.',
    'Open it over HTTP (python3 -m http.server) to read it as a page.': 'Mở qua HTTP (python3 -m http.server) để đọc thành trang.',
    'The file could not be loaded.': 'Không tải được file.',
    'Source file:': 'File gốc:',
    'Markdown renderer could not load; showing the source of': 'Không tải được bộ dựng markdown; đang hiện bản gốc của'
  };
  var viUi = {
    'Name': 'Tên', 'Type': 'Kiểu', 'Limit': 'Giới hạn', 'Null': 'Null', 'Meaning': 'Nghĩa', 'Sample': 'Mẫu', 'Use case': 'Use case', 'How': 'Bằng cách nào', 'When': 'Khi nào', 'Kind': 'Dạng', 'Whole limit': 'Giới hạn cả khối', 'Direction': 'Chiều', 'Use cases on this line': 'Các use case trên đường này',
    'Carried by': 'Đi trên đường', 'Structure': 'Cấu trúc', 'What': 'Thứ gì', 'Column': 'Cột', 'Where in code': 'Chỗ trong code', 'Open {name}, {n} columns': 'Mở {name}, {n} cột', 'Data on this line': 'Dữ liệu trên đường này', 'Where you are in the data': 'Đang ở đâu trong dữ liệu',
    'Part {n} of {total}': 'Phần {n} / {total}', 'Mark as read': 'Đánh dấu đã đọc', '{n} of {total} read': 'đã đọc {n} / {total}',
    'Try again': 'Làm lại', 'Check': 'Kiểm tra', '← Previous': '← Trước', 'Next →': 'Sau →', 'Show all': 'Hiện tất cả', '← Course': '← Khoá học',
    'Step {n} / {total}': 'Bước {n} / {total}', 'All {total} steps': 'Cả {total} bước', 'Step {n}': 'Bước {n}', 'Step {n}: {title}': 'Bước {n}: {title}', 'step': 'bước', 'generated': 'sinh ra',
    'On this page': 'Mục lục', 'On this page ({n} read)': 'Mục lục (đã đọc {n})', 'Expand all': 'Mở tất cả', 'Collapse all': 'Gập tất cả', '↑ Back to top': '↑ Lên đầu trang',
    'Link to this section': 'Link tới mục này', 'Close': 'Đóng', 'Cancel': 'Huỷ', 'Copy': 'Chép', 'Copied': 'Đã chép', 'Copy failed': 'Không chép được', 'Read more →': 'Đọc thêm →',
    'Clear search': 'Xoá ô tìm', 'Clear filter': 'Xoá bộ lọc', 'Search…': 'Tìm…', 'Filter options': 'Lọc lựa chọn', 'No matches': 'Không có kết quả',
    'Filter rows…': 'Lọc hàng…', 'Filter rows': 'Lọc hàng', 'No matching rows': 'Không có hàng nào khớp', '{n} rows': '{n} hàng', '{n} / {total} rows': '{n} / {total} hàng',
    'Term': 'Thuật ngữ', 'Vietnamese': 'Tiếng Việt', 'Meaning': 'Nghĩa', '~{n} min read': '~{n} phút đọc', 'Dark theme': 'Giao diện tối', 'Charts move only while pressed': 'Hình chỉ đi theo khi nhấn giữ chuột',
    'Finish →': 'Xong →', 'Interactive': 'Tương tác', 'Goal.': 'Mục tiêu.', 'Text version': 'Bản chữ', 'Basics': 'Cơ bản', 'Deeper': 'Sâu hơn', 'Expert': 'Chuyên sâu',
    'Paper notes': 'Ghi chú bài báo', 'Read chapter →': 'Đọc chương →', 'Content not loaded': 'Chưa tải được nội dung',
    'Start over': 'Làm lại từ đầu', 'Score {n} / {total}': 'Điểm {n} / {total}', '{n} of {total} done': 'Đã làm {n} / {total}', 'Unit': 'Đơn vị', 'Left': 'Trái', 'Right': 'Phải', 'Word bank': 'Ngân hàng từ',
    'Card {n}': 'Thẻ {n}', 'Card {n} of {total}': 'Thẻ {n} / {total}', 'Again': 'Chưa nhớ', 'Got it': 'Đã nhớ', 'Back:': 'Mặt sau:', 'Front, press to flip:': 'Mặt trước, bấm để lật:',
    'Review {n} missed': 'Ôn {n} thẻ chưa nhớ', 'Deck finished': 'Hết bộ thẻ', 'Figure {n}': 'Hình {n}', 'Enlarge': 'Phóng to', 'Previous image': 'Ảnh trước', 'Next image': 'Ảnh sau', 'Zoom 2×': 'Phóng 2×', 'Image': 'Ảnh',
    'Go to note': 'Tới chú thích', 'Go to source': 'Tới nguồn', 'Note {n}': 'Chú thích {n}', 'Source {n}': 'Nguồn {n}', 'Back to text': 'Về chỗ đang đọc',
    'Play': 'Phát', 'Pause': 'Dừng', 'Position': 'Vị trí', 'Audio not available': 'Không phát được', 'Loads from {host}': 'Tải từ {host}',
    'Sort by {name}': 'Sắp xếp theo {name}', 'this column': 'cột này',
    'Raw': 'Thô', 'Errors': 'Chỗ sai', 'Fixed': 'Đã sửa', 'Layer': 'Lớp', 'Data table': 'Bảng dữ liệu',
    'Wrong': 'Sai', 'From the future': 'Biết trước', 'Suspicious': 'Đáng ngờ', 'Empty': 'Trống', 'Checked': 'Đã kiểm',
    'Menu': 'Menu', 'Before': 'Trước', 'After': 'Sau', 'Code': 'Mã', 'Files': 'File', 'Chapter navigation': 'Chuyển chương', 'Language': 'Ngôn ngữ',
    'Bar chart': 'Biểu đồ cột', 'Line chart': 'Biểu đồ đường', 'Area chart': 'Biểu đồ miền', 'Scatter plot': 'Biểu đồ phân tán', 'Pie chart': 'Biểu đồ tròn', 'Donut chart': 'Biểu đồ vành', 'Histogram': 'Biểu đồ tần suất',
    'Box plot': 'Biểu đồ hộp', 'arrow keys read the values': 'dùng phím mũi tên để đọc giá trị', 'Table': 'Bảng', 'Share': 'Tỉ lệ', 'Total': 'Tổng', 'Point': 'Điểm', 'Count': 'Số lượng',
    'Highest': 'Cao nhất', 'Upper quartile': 'Tứ phân vị trên', 'Median': 'Trung vị', 'Lower quartile': 'Tứ phân vị dưới', 'Lowest': 'Thấp nhất', 'Values': 'Số giá trị', 'Other': 'Khác',
    'Mode': 'Chế độ', 'Learn': 'Học', 'Test yourself': 'Tự kiểm tra', 'Done.': 'Xong.', '{n} missed': 'sai {n} lần', 'No misses.': 'Không sai lần nào.', 'Find:': 'Tìm:',
    'Correct.': 'Đúng.', 'Not that one.': 'Chưa phải.', 'Point {n}': 'Điểm {n}', '{n}, hidden': '{n}, đang giấu', 'Image not loaded.': 'Không tải được ảnh.', 'Visualization': 'Hình',
    'Filter': 'Lọc', 'All': 'Tất cả', 'Measure': 'Đo', 'Zoom': 'Thu phóng', 'Zoom in': 'Phóng to', 'Zoom out': 'Thu nhỏ', 'Fit': 'Vừa khung', 'Fit all': 'Xem toàn bộ', 'Timeline: {names}': 'Dòng thời gian: {names}', 'Visible part of the timeline': 'Phần đang xem của dòng thời gian', 'to': 'đến',
    'BCE': 'TCN', 'CE': 'SCN', 'c.': 'khoảng', 'about': 'khoảng', '{nth} century': 'thế kỷ {n}', '{n} day': '{n} ngày', '{n} days': '{n} ngày', '{n} year': '{n} năm', '{n} years': '{n} năm',
    '{day} {month} {year}': '{day}/{n}/{year}', '{month} {year}': '{n}/{year}', '{day} {month}': '{day}/{n}',
    'Jan': 'thg 1', 'Feb': 'thg 2', 'Mar': 'thg 3', 'Apr': 'thg 4', 'May': 'thg 5', 'Jun': 'thg 6', 'Jul': 'thg 7', 'Aug': 'thg 8', 'Sep': 'thg 9', 'Oct': 'thg 10', 'Nov': 'thg 11', 'Dec': 'thg 12'
  };
  var html = document.documentElement;
  function is(attr) { return /^vi\b/i.test(html.getAttribute(attr) || ''); }
  function find(key) {
    var own = window.KIT_STRINGS;
    if (own && own[key] != null) return String(own[key]);
    if (vi[key] != null) return is('lang') ? vi[key] : key;
    return is('data-k-ui') && viUi[key] != null ? viUi[key] : key;
  }
  Kit.t = function (key, vars) {
    var s = find(key);
    return vars ? s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] == null ? m : vars[k]; }) : s;
  };
  Kit.strings = { vi: vi, viUi: viUi };
})(window.Kit);
