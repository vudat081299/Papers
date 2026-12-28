# Cổng — canh gì, kêu thì sửa sao

File này ghi cổng đo gì, kêu thì sửa thế nào, và cách bảo nó bỏ qua một chỗ cố ý (mục Thoát cửa).

## Danh sách

Cổng chặn:

| cổng | kêu khi |
|---|---|
| `G-DATA` | một file `data/` của trang bị thiếu, không phải JSON, thiếu khối, hoặc `html` không phải mảng dòng (các cổng khác chưa chạy); lời ở `figures.json`, `ui.json` lệch khoá với code, thiếu hay thừa |
| `G-SYNTAX` | script chính không phân tích được; hay gặp nhất là backtick (CLAUDE.md §4) |
| `G-TOC-STRUCT` | cấu trúc `TOC.md` khác `data/` |
| `G-NODE` | bài thiếu file, file bài không có trong `TREE`, hoặc một khoá khai hai lần |
| `G-REF` | `data-aside`, `data-math`, `data-goto`, `#/id` trỏ tới chỗ không có |
| `G-ORPHAN` | nhánh phụ không bài nào mở |
| `G-PAYOFF` | bài thiếu `PAYOFF` |
| `G-NO-DETAILS` | có `<details>` |
| `G-FWD` | tiêu chí đạt, deliverable tuần đòi thứ chưa dạy; ở thân bài thì chỉ nhắc (CLAUDE.md §8) |
| `G-PLAN` | lịch 14 ngày, 8 tuần không nhất quán |
| `G-QUIZ` | câu hỏi thiếu trường, `a` trỏ ô không có, id không có trong `TREE` |
| `G-QUIZ-ESC` | trình duyệt làm mất chữ của câu hỏi |

Cổng nhắc:

| cổng | kêu khi |
|---|---|
| `G-TOC-STALE` | chữ trong `TOC.md` cũ (`PAYOFF`, `WEEKS`…); `--ci` thì chặn |
| `G-ROADMAP` | `roadmap.html` khác bản sinh lại; `--ci` thì chặn |
| `G-ROADMAP-SUM` | thiếu tóm tắt, hoặc bài đã đổi sau khi tóm tắt |
| `G-ROADMAP-4` | bước `core` thiếu một trong bốn vật |
| `G-LAYER` | tiêu đề tự khai là phụ ("có thể bỏ qua", "đọc thêm"), hoặc bài dài quá 200 dòng |
| `G-DUMP` | đọc lại bảng số thành câu |
| `G-ABS` | ngưỡng `%` viết như quy luật |
| `G-VIZ` | bài chưa có hình, bảng hay code |
| `G-MEASURE` | `max-width` cứng |
| `G-SPACING` | `margin` dọc viết px trần trong `<style>` |
| `G-NEXT` | bài đứng sau đã đổi |
| `G-DOC` | cổng trong code chưa có tên ở file này |
| `G-HANDOFF` | đổi trang hay `tools/` mà không ghi `HISTORY.md` hay `HANDOFF.md` |
| `G-LEARN` | sổ học có dòng sai khuôn, hoặc nhiều bài tắc cùng một khái niệm |
| `G-QUIZ-COV` | bài có ít câu hơn số mục |
| `G-QUIZ-POS` | giải thích gọi lựa chọn theo vị trí |
| `G-QUIZ-GUESS` | đáp án đúng lộ ra vì độ dài |
| `G-QUIZ-TIE` | lựa chọn sai chênh đáp án dưới 3 ký tự |

## Chạy ở đâu

- `tools/check.sh` (khi nào chạy: CLAUDE.md §3) gọi `gate.mjs --ci`, đỏ khi commit sửa HTML hay `data/` mà `TOC.md` /
  `roadmap.html` sinh lại chưa add, và chạy `gate.test.mjs` khi `tools/` đổi (luôn chạy khi đặt `CI=1`).
- `viz-check.mjs` chạy riêng (CLAUDE.md §3). Không có Chrome thì nó in một dòng rồi thoát 0, không báo lỗi.

## Mục lục và tham chiếu

- `G-TOC-STRUCT` so chữ ký cấu trúc (bài, tên, chặng, ưu tiên, thời lượng, tuần, tiêu chí đạt), không so
  chữ; chữ cũ chỉ là `G-TOC-STALE`. Nổ thì trả lời bốn câu ở CLAUDE.md §6 rồi mới `gate.mjs --write`.
- `G-NEXT` biết bài sau đã đổi nhưng không đọc được câu: đọc lại `PAYOFF[id][1]` của những bài nó nêu tên.

## Trang và nội dung

- `G-DUMP` bắt mô tả hình sinh bằng `map(...).join(...)` trên cả mảng dữ liệu, và đoạn văn dày cụm số ngăn
  bằng phẩy. Nó không bắt đoạn lan man không có số (writing.md mục 8).
- `G-ABS` chỉ bắt một hình dạng câu: ngưỡng `%` đi với mệnh lệnh, không có từ hạ giọng gần đó
  (`cột thiếu > 60% → bỏ cột`). Quét cả từ tuyệt đối (`luôn`, `duy nhất`) thì gần hết là báo nhầm.
- `G-SPACING` không tính padding và chỗ nhích ≤5px (design.md §0.6).

## Quiz (`data/quiz.json`)

- `G-QUIZ-ESC` chặn ba dạng làm mất chữ khi render bằng `innerHTML`: `<` trần ngay trước chữ cái (trình
  duyệt mở thẻ và ăn chữ tới `>` kế tiếp), `&` trần thành một entity khác, thẻ hở hay đóng lệch.
  `>` trần và `< 0,05` render đúng nên không bị bắt; đừng chuẩn hoá escape cả file.
- `G-QUIZ-COV` so số câu với số mục `h2`/`h3` của mạch chính (DS-010); chỉ nhắc, vì không mục nào cũng đáng một câu.
- `G-QUIZ-GUESS` xem đáp án đúng dài thứ mấy trong bốn lựa chọn, tính trên cả bộ câu hỏi (DS-011). Mỗi hạng nên
  quanh 25%; một hạng vượt 40% thì cổng kêu.
  - Sửa: nới hoặc rút lựa chọn sai để mỗi cái mang lý lẽ sai của riêng nó. Đừng cắt đáp án cho ngắn — phần
    bị cắt thường là lý lẽ, thuộc về `why`.
  - Câu có đáp án rất ngắn (dưới ~40 ký tự) không thể đứng hạng 1: ngoại lệ đã biết.
- `G-QUIZ-TIE`: lựa chọn sai chênh đáp án dưới 3 ký tự làm nhiễu thước của `G-QUIZ-GUESS`, vì hạng nhảy khi
  chênh 1 ký tự. Độ dài đếm sau khi bỏ thẻ. Sửa bằng cách rút hẳn hoặc nới hẳn lựa chọn sai, không đổi hạng
  của đáp án.
- `G-QUIZ-POS`: giải thích gọi lựa chọn bằng nội dung (`Phương án "…" sai ở chỗ…`), không bằng vị trí
  ("đáp án cuối"): rải lại vị trí đáp án là câu theo vị trí thành sai.

## Roadmap (`roadmap.html`)

- `G-ROADMAP`: file trên đĩa khác bản sinh lại; sửa bằng `node tools/build-roadmap.mjs` rồi add. Bộ sinh
  ném lỗi khi không trích được CSS/JS từ trang chính (đổi tên class, dời khối).
- `G-ROADMAP-SUM`: cổng nhớ nội dung bài lúc viết tóm tắt. Kêu thì đọc lại tóm tắt của những bài nó nêu, sửa nếu
  lệch, rồi `node tools/build-roadmap.mjs --stamp` để ghi mốc mới. Chưa đọc thì đừng chạy `--stamp`.
- `G-ROADMAP-4` canh hợp đồng tự chứa (DS-002): mỗi bước `core` có `tldr` (mental model một câu), một hình
  (`viz` hoặc khối `data-viz`), `example` (chạy được hoặc có số) và `check` (self-check có đáp án). Bước
  `good`/`skim` mặc định ẩn nên không đòi.
  - `example` và `check` là dữ liệu trong `tools/roadmap-summaries.json`, gõ lại được trong một phút.
  - Mỗi dòng `example.code` ≤ 76 ký tự (ngăn 47% ở cửa sổ 1440 vừa ~78 ký tự mono; bề rộng ngăn đang chờ
    chủ trang). `out` có ít nhất một chữ số.

## Quy trình

- `G-HANDOFF`: đổi trang hoặc `tools/` mà cả `HISTORY.md` lẫn `HANDOFF.md` đều không đổi; một trong hai đổi
  là đủ, `DECISIONS.md` không tính. Lúc commit nó xét file đang commit; lúc chạy tay, cây làm việc.
- `G-LEARN`: luật ở `tools/learn.mjs`; không có `LEARNING-LOG.md` thì im.

## viz-check.mjs

- Mở một server riêng trả bản trang đã tiêm script, chạy Chrome headless, thử mọi trạng thái điều khiển của mọi mount
  hình: mỗi lựa chọn phân đoạn × min, giữa, max của mỗi thanh trượt.
- Bài không tải được thì báo lỗi. Với mỗi hình kiểm sáu thứ: mount có render; hai nhãn đè nhau; nhãn tràn ngoài `viewBox`; `.ds-viz__alt` có chữ; nhãn
  dài hơn `<rect>` chứa nó (`chu-tran-hop`, khoảng hở < 0,5 đơn vị `viewBox`); chữ in ra `undefined` hoặc `{khoá}` chưa điền.
- `chu-tran-hop` chỉ soi `<rect>`: nhãn đặt lên đúng thứ nó gọi tên (`"0"` trên đường 0) là direct
  labelling, không phải lỗi.
- Khi sửa nó:
  - đọc nét của `<rect>` bằng `getAttribute`: `getComputedStyle(rect).stroke` trả `none` khi nét viết bằng
    presentation attribute có `var()`;
  - đo khoảng hở, đừng co hộp chữ rồi hỏi viền có xuyên qua không — nhãn vừa khít chỉ chạm viền;
  - toạ độ nhãn là `svg.getScreenCTM().inverse().multiply(text.getScreenCTM())`: `getBBox()` trần tố oan
    nhãn xoay 90°, `getCTM()` trả pixel viewport chứ không phải đơn vị `viewBox`;
  - bỏ chữ có `opacity: 0` (có hình vẽ mỗi số hai lần để đổi màu), và đừng đòi mọi mount có `<svg>` (có
    hình dựng bằng HTML).

## Thoát cửa

Mỗi thoát cửa kèm lý do nói vì sao cổng bắt sai ở chỗ đó, không phải "đã xem rồi".

| cách | viết ở đâu | dùng khi |
|---|---|---|
| `<!-- gate:main -->` | ngay trước `<h2>`/`<h3>` | tiêu đề trông như nhánh phụ nhưng mục nằm trên mạch chính |
| `<!-- gate:long: lý do -->` | trong thân bài | bài dài hơn 200 dòng đã soát, và dài là đúng |
| `<!-- gate:abs: lý do -->` | trong thân bài | con số thật sự là ràng buộc cứng (hạn mức, quy định) |
| `/* gate:sp: lý do */` | dòng đó hoặc ngay trên, trong `<style>` | `margin` dọc buộc phải là px trần |
| `allowEarly` + `allowWhy` | `tools/concepts.json` | nhắc khái niệm trước bài dạy nó chỉ để định vị |
| `tools/waivers.json` | `match`, `since`, `why`, `fix` | lỗi chặn thật, cách sửa là quyết định giáo trình cần phiên riêng |

- Năm cách đầu đóng một phát hiện vĩnh viễn. Waiver là nợ: nó in lại mỗi lần chạy, và kêu khi không còn
  khớp lỗi nào.
- Đừng dùng waiver thay cho thoát cửa, và đừng dùng thoát cửa để làm im một lỗi thật.

## Thêm một cổng

1. Chặn hay nhắc? Chặn chỉ khi lỗi chắc chắn sai và cổng chắc chắn bắt đúng; nghi ngờ thì cho nhắc.
2. Ở trạng thái bình thường nó có im không? Vừa sinh ra đã kêu hàng chục lần thì thu hẹp, hoặc gộp theo nhóm như `G-FWD`.
3. Có cách nói "chỗ này cố ý" không? Cổng đoán bằng dấu hiệu nào cũng cần một thoát cửa.

- Rồi thêm dòng vào `GATES` trong `gate.mjs`, thêm một dòng vào bảng ở mục Danh sách, thêm một ca NỔ vào
  `tools/gate.test.mjs`, và chạy `node tools/gate.test.mjs`.
- Test chạy hai chiều: vi phạm thì cổng phải kêu đúng tên, hết vi phạm thì phải im. Nó in ra cổng nào chưa có ca NỔ.
