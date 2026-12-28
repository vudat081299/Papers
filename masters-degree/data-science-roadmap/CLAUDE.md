# Trang dạy Data Science

Mục tiêu: đưa người đọc được Python cơ bản từ số 0 tới chỗ tự làm một product AI thật và viết được luận văn về nó.
Trang hứa một quỹ đạo: lộ trình, giải thích, tiêu chí đạt; năng lực đến từ artifact người học làm ra.
Chỗ nào trang chỉ tạo nhận biết thì nói thẳng bằng nhãn `SCOPE`. Hứa quá là lỗi nội dung.

## 0a. Bắt đầu

- Lệnh trong file này và `docs/` chạy từ thư mục này.
- Cổng: một phép kiểm tự động trong `tools/gate.mjs`, tên bắt đầu bằng `G-`. Cổng chặn kêu thì phải sửa mới
  được commit; cổng nhắc chỉ khuyên.
- Mở phiên: `node tools/session.mjs` (phiên khác đang làm dở, nền local cũ, việc dở, cổng xanh hay đỏ).
- `docs/editing.md`: đổi cái này phải đổi gì nữa, gõ ở đâu. `docs/writing.md`: viết cho người đọc hiểu.
- `docs/design.md`: trông thế nào, nằm ở đâu. `docs/gates.md`: cổng canh gì, kêu thì sửa sao.
- Tài liệu chỉ ghi luật và con số đang dùng (DS-033). Quyết định: `DECISIONS.md`; nhật ký: `HISTORY.md`; việc dở: `HANDOFF.md`.
- Token, component hay hàm dùng chung mới hoặc dùng lại thì ghi vào design.md hoặc file này (DS-034).

| định làm | đọc | xong khi |
|---|---|---|
| sửa chữ một bài | `gate.mjs --show <id>`, writing.md, editing.md (*Khuôn của `html`*); sửa ở `data/lessons/<id>.json` | cổng chặn qua, `--advice` không có nhắc mới |
| thêm, xoá, dời bài hay chặng | §6, editing.md việc 1–3 | `gate.mjs --write`, đọc lại `G-NEXT`; `id` của bài và chặng cũ không đổi |
| thêm hình, bảng, code | §10, design.md; hình: editing.md việc 5 | `node tools/viz-check.mjs` sạch; không cuộn ngang ở 1440, 1100, 375px |
| đổi giao diện, lớp vỏ, cỡ chữ, cột | design.md, §7, §10, §11 (cột: hỏi chủ trang) | xem cả sáng lẫn tối; đếm lại bằng script trong design.md |
| sửa lịch 8 tuần, 14 ngày | §8, editing.md (bảng khối dữ liệu) | `G-PLAN` qua |
| sửa trang Roadmap học nhanh | §2, gates.md (`G-ROADMAP*`) | `node tools/build-roadmap.mjs` |
| thêm, sửa câu hỏi | editing.md việc 7 | các cổng `G-QUIZ*` im |
| thêm, sửa một cổng | gates.md | `node tools/gate.test.mjs` xanh |
| chủ trang chốt, hoặc nhắc tới việc học | §12, §13 | mục `DS-NNN`; `learn.mjs --check` im |
| đóng phiên | §12 | `node tools/session.mjs --close`; `HISTORY.md` có mục của phiên |

## 0. Đừng đọc cả trang

Đọc `TOC.md` (mỗi bài một dòng), rồi `node tools/gate.mjs --show <id>` (in bài) hoặc `--where <id>` (file, dải dòng).
`data-science-roadmap.html` rất dài: grep rồi đọc đúng đoạn. `data/quiz.json` hơn 1 MB, cũng vậy.

## 1. Mô hình

- Trang tĩnh, không cần build: HTML giữ khung, CSS, JS; chữ ở `data/`; router theo hash.
- Trang nạp `course.json`, `ui.json` rồi mới dựng. Thân bài nạp khi mở, bài có hình chờ thêm `figures.json`; bài còn lại, popup, ngăn phải nạp nền để tìm kiếm toàn văn.
- Các khối viết HOA dưới đây nằm trong `data/course.json` (bảng đủ: editing.md).
- `TREE` là mục lục nguồn: id, tiêu đề, `r` đọc, `x` thực hành, `d` deliverable, `p` ưu tiên. Mọi con số giờ tính từ `r`, `x`, `d`.
- `PAYOFF[id]` = `[bạn có gì, nó dẫn đi đâu]`, hiện ở dải mục tiêu đầu bài và hộp kết bài.
- `ACCEPT[id]` là tiêu chí đạt, ranh giới giữa "đã đọc" và "làm được".
- `auditPlan()` kiểm lịch và tham chiếu mỗi lần trang nạp xong; `tools/plan.mjs` là bản node của nó (`G-PLAN`).

## 2. Nguồn và sản phẩm

- `data-science-roadmap.html` là nguồn của khung, CSS, JS. Trong repo nó cần `../../web-builder/web-builder.css` và `data/`.

| file ở `data/` | giữ gì |
|---|---|
| `course.json` | mục lục, lịch, tiêu chí đạt và các bảng khác của khoá |
| `lessons/<id>.json` | thân một bài; `home.json` là thân trang chủ |
| `popups.json`, `asides.json` | popup (`data-math`), ngăn phải (`data-aside`), theo khoá |
| `figures.json` | lời của hình tương tác, theo tên hình |
| `ui.json` | câu chữ của lớp vỏ: trang chủ, hai lịch, khung bài, `Notes`, tìm kiếm, quiz |
| `quiz.json` | câu hỏi; `roadmap.html` cũng fetch file này |

- `TOC.md` và `roadmap.html` là sản phẩm của `node tools/gate.mjs --write`. Lệch thì nguồn đúng.
- `tools/build-roadmap.mjs` dựng `roadmap.html` từ `data/` (nhúng lời của các hình nó vẽ), CSS/JS trích ở trang chính, và `tools/roadmap-summaries.json`.
- `tools/read-html.mjs`: mọi script đọc HTML và `data/` qua file này.
- `tools/concepts.json`: khái niệm nào được dạy ở bài nào, cho cổng `G-FWD`.
- `tools/waivers.json`: lỗi chặn đã biết mà tạm hoãn, kèm lý do và cách sửa.

Luật:

1. HTML không phụ thuộc `tools/` hay `docs/`: xoá hai thư mục đó thì trang vẫn chạy.
2. Đừng sửa tay `TOC.md` hay `roadmap.html`.
3. Mỗi nội dung chỉ có một nguồn; cần bản tra cứu thì sinh ra.
4. Mọi nội dung chữ ở `data/` (DS-004), kể cả loại mới. Trong HTML và JS chỉ còn tên nút, nhãn điều khiển, `aria-label`, thanh trên,
   chân trang, `<noscript>`, thông báo lỗi, câu của `auditPlan()`.
5. Một file `data/` tải hỏng thì trang báo ở đúng chỗ của nó, phần còn lại vẫn chạy. Riêng `quiz.json` hỏng thì phần quiz không hiện.
6. `LEARNING-LOG.md` là dữ liệu riêng ở máy, không phải nội dung trang (§13).

Định thêm một mục vào file này thì xem trước nó có thuộc một file trong `docs/` không.

## 3. Chạy cổng

```bash
node tools/gate.mjs [--advice]      # mọi cổng; --write sinh lại TOC.md và roadmap.html; --gates liệt kê
node tools/gate.test.mjs            # test của bộ cổng
node tools/audit.mjs                # riêng lịch học
node tools/build-roadmap.mjs        # riêng roadmap.html; --stamp đóng dấu lại tóm tắt
node tools/learn.mjs                # sổ học; --add, --sync, --write, --check
node tools/viz-check.mjs            # hình có đọc được không; cần Chrome, không nằm trong check.sh
sh tools/check.sh                   # chạy tay trước mỗi commit
```

- Commit có file của thư mục này thì chạy `tools/check.sh` trước, sau khi `git add`; lệnh commit không tự chạy nó.
- Cổng không thấy layout: sửa giao diện thì mở trang bằng mắt (design.md §8).

## 4. Cổng tự động

Danh sách cổng và cách sửa: `docs/gates.md`.

- Chú thích trong template literal của JS không dùng backtick: một backtick làm `SyntaxError` cả `<script>`.
  Gọi tên class bằng chữ trần, hoặc đưa chú thích ra comment JS phía trên hàm.
- Danh sách nhắc phải gần 0. Dài ra thì sửa nội dung, hoặc sửa cổng nếu nó bắt sai.
- Cổng kêu ở một chỗ cố ý: đánh dấu để nó bỏ qua, kèm lý do (gates.md, mục Thoát cửa). Lỗi chặn thật mà chưa sửa
  được: ghi vào `waivers.json`.

## 5. Cổng cần phán đoán

Máy không kiểm được bài có làm người đọc hiểu không: tự soi tám mục của `docs/writing.md`.

## 6. Kỷ luật mục lục

- `TREE` là thứ agent nhìn để quyết định mà không đọc chi tiết: nó phải đúng và khớp `TOC.md`.
- Chỉ soi lại mục lục khi thêm, xoá, dời hay đổi vai một bài; `G-TOC-STRUCT` chỉ nổ khi đó.
- Thêm một bài thì trả lời trước bốn câu:
  1. Nó thuộc chặng nào, và vì sao không phải chặng liền trước hay liền sau?
  2. Đặt ở đâu trong chặng để thứ tự vẫn là bao quát → chi tiết, dễ → khó?
  3. Nó có làm bài nào phía trước thành dư không? Có thì gộp, hoặc hạ bài kia xuống `skim`.
  4. Nó có dùng khái niệm chưa được dạy ở vị trí đó không (§8)?
- Xoá một bài: nói rõ mất gì, sửa mọi chỗ trỏ tới nó (danh sách: bảng đầu editing.md).
- Xong: `node tools/gate.mjs --write`, commit `TOC.md`, `roadmap.html` cùng `data/`.

## 7. Mạch chính và mạch phụ

- Chính là thứ không biết thì không đi tiếp được: hiện đầy đủ trên trang.
- Phụ là thứ bỏ qua vẫn học được bài: popup `data-math` là mặc định; ngăn phải `data-aside` chỉ khi phải đọc
  song song với mạch chính, như bảng so sánh công cụ `cmp-*`.
- Cách thử: xoá khối khỏi mạch chính, người học vẫn làm được `ACCEPT` thì khối là phụ.
- Ba tầng đọc: mạch chính, popup, ngăn phải; hai tầng sau là lớp phủ. `Notes` là tầng thứ tư, dock không phủ
  (design.md §0.5). Thêm tầng thứ năm thì ghi lý do.
- Không `<details>` hay gập tại chỗ cho kiến thức (`G-NO-DETAILS`).
- Mục thuộc mạch chính mà tiêu đề trông như nhánh phụ: `<!-- gate:main -->` ngay trước tiêu đề, kèm lý do.
- Rút quá nhiều vào popup thì mạch chính rỗng, cũng là lỗi; trừ bài tra cứu `s-lookup`, `r-stack`.
- Dấu hiệu một khối ở sai tầng: design.md §1.

## 8. Thứ tự và phụ thuộc

- Trình tự: bao quát → chi tiết, dễ → khó, nhỏ → to, cụ thể → trừu tượng.
- Không dùng khái niệm trước khi dạy nó. Trong `ACCEPT` hay deliverable tuần: lỗi chặn (`G-FWD`). Trong thân bài:
  nhắc; được nếu bài định nghĩa một câu tại chỗ rồi trỏ tới bài dạy đầy đủ. Chỉ nêu tên để định vị ("sẽ học ở
  chặng 5"): được, khai vào `allowEarly` ở `tools/concepts.json`.
- `concepts.json` chỉ giữ khái niệm mà dùng sớm là sai thật; danh sách vô hại biến cổng thành tiếng ồn.
- `auditPlan()` chỉ kiểm phụ thuộc đã khai (`WEEKS.needs`); phụ thuộc nằm trong chữ là việc của `G-FWD`.

## 9. Đầu mỗi bài trả lời bốn câu

- Nói về gì: `<h1>` và đoạn đầu. Xong có gì: dải `.ds-obj` từ `PAYOFF[id][0]`. Ưu tiên: chip `Bắt buộc`,
  `Nên biết`, `Định vị là đủ` (`TREE.p`). Cần đến đâu: chip `14 ngày`, thời lượng, nhãn `SCOPE`.
- `PAYOFF[id][0]` là kết quả cầm được, không phải chủ đề (ví dụ: writing.md mục 6).
- Câu đó lặp lại ở hộp kết bài là chủ ý: đầu bài là lời hứa, cuối bài là biên nhận.

## 10. Hình và khổ chữ

- Ý nào vẽ được thì vẽ, nhưng không thêm hình trang trí.
- Hình chỉ rõ cái gì ánh xạ sang cái gì, có `.ds-viz__alt` chứa mọi thông tin của SVG; kéo được thì tốt hơn tĩnh.
- Cả trang một mép phải (DS-013): cột nội dung bằng khổ chữ; chỉ bảng được tràn tới `--ds-wide` (design.md §2).
- Đổi khổ chữ, cỡ chữ (`--ds-measure`, `--ds-fs`): hỏi chủ trang trước (DS-014; design.md §0.3).
- Không gõ cỡ chữ, `max-width`, `margin` dọc, `vh`/`vw` rời: trỏ vào token. Bậc nào dùng khi nào, chỗ nào được
  ngoại lệ: design.md §0.1–0.7.

## 11. Thuật ngữ và ngôn ngữ

- Thuật ngữ bắt buộc: định nghĩa ngay lần đầu, kèm ví dụ, rồi dùng nhất quán; khái niệm lõi dạy sớm nhất
  (`s-intro` giữ bộ từ vựng tối thiểu).
- Thuật ngữ không bắt buộc: bỏ; người học sẽ gặp lại thì nêu tên chính thức một lần để tra được.
- Không đổi cách gọi giữa chừng. Đổi một từ ở lớp vỏ thì đổi luôn trong bài.
- Tiếng Anh: thanh trên, chân trang, hero của `roadmap.html` (DS-016, DS-017). Lớp vỏ còn lại và bài: tiếng Việt.
  Từng vùng gồm gì: design.md §0.1.
- `khối lượng`: chỉ ghi kèm tiếng Anh một lần, ở trang chủ.
- Viết tắt và khái niệm khó: giải thích tại chỗ, bằng `title=`, hoặc chip `data-math`; `r-glossary` không thay việc đó.

## 12. Đóng phiên

- `node tools/session.mjs --close` in lệnh cần chạy, dòng đổi thuộc bài nào, khung `HISTORY.md` và câu commit.
- Trước commit: `node tools/gate.mjs --advice`; sửa `tools/` thì `node tools/gate.test.mjs`; mục lục đổi thì `--write`.
- `HISTORY.md`: mỗi phiên một mục mới trên đầu — đã sửa gì, cố ý không sửa gì và vì sao. Không sửa mục cũ.
- `HANDOFF.md`: chỉ việc dở, đủ bốn mục (trống thì "Không có."), mỗi việc một `###` tự nói nó là gì; xong thì xoá.
  Việc đang làm ghi cả phạm vi chủ trang đã duyệt và câu chưa quyết.
- `DECISIONS.md`: chỉ điều chủ trang chốt hoặc xác nhận; không chắc thì đừng ghi. Khuôn: theo các mục đang có,
  thêm một dòng ở mục lục đầu file; thay một quyết định thì xoá mục cũ, mục mới ghi `· thay cho <mã cũ>`.
- Commit: `<loại>(ds-roadmap): <việc, tiếng Việt, không chấm cuối>`; loại `feat`, `fix`, `docs` (chỉ `.md`),
  `chore` (công cụ). Chạm cả nội dung lẫn công cụ thì tách hai commit.
- Push `main` là deploy, không có lớp chặn nào sau đó: `tools/check.sh` đỏ thì đừng push.
- Hay có phiên song song: file đổi so với lúc đọc thì đọc lại vùng sắp sửa; đừng commit hộ phiên khác.

## 13. Sổ học (`Notes`)

- `LEARNING-LOG.md` giữ phản hồi của chủ trang, người vừa viết vừa học trang này. Agent ghi, chủ trang nói.
  File nằm ở máy, `.gitignore` chặn (repo public); chưa có thì `node tools/learn.mjs --write` tạo.
- `node tools/learn.mjs --add <id> <loại> <nội dung>` khi chủ trang nhắc tới một bài; `--sync` trộn bản xuất từ trang.
- Sáu loại: `m1`, `m2`, `m3` (mức), `tac` (đọc mà không hiểu), `go` (đã gỡ), `ghi`.
- `tac` đáng giá nhất: ≥2 bài tắc cùng một khái niệm là khái niệm đó dạy muộn hơn chỗ cần dùng (`G-LEARN`).
- Hình có đọc được không thì agent tự kiểm (`viz-check.mjs`). Có dạy được không chỉ biết qua dòng `tac`; đừng hỏi
  chủ trang về hình của bài chưa học (DS-035).
- Mục `## Sổ` là nguồn, chỉ thêm vào cuối, kể cả khi hạ mức. Khối `learn:summary` do `learn.mjs --write` sinh.
- Nút `Notes` (phím `n`) ghi vào bộ nhớ trình duyệt và xuất đúng khuôn `## Sổ`; trang không tự ghi vào repo.
- `session.mjs` báo khi còn bản xuất chưa nạp.
