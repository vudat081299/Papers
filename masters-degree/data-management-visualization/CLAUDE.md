# `masters-degree/data-management-visualization/` — môn IT5425

- `data-management-visualization.html` (trang môn): tự chứa, dạy lại môn Data Management and Visualization theo
  đúng thứ tự mười bảy file slide (1, 2.1, 2.2, 3.2, 3.3, 4, 5.1, 5.2, 6, 7, 8, 10, 11, 14, 15, 16, 17). Mở thẳng là chạy.
  Số bài là số file slide (DMV-008), trừ bài 9: gộp file 10 và file 9 (chỉ có ở bộ slide cũ).
- `mock-exam.html` (trang thi thử): đọc `data/exam/*.json` nên phải mở qua `http.server`; luật ở mục "Trang thi thử".
- Đồ án có một trang, `sports-monitoring-build.html` (DMV-006, DMV-007): trang học, bốn câu hỏi trên 26 mùa
  Premier League. Đoạn văn riêng và sơ đồ ở HTML; phần lặp cùng một khuôn (các bước, bốn câu hỏi, bảng, thuật ngữ) ở
  `data/sports-monitoring-build.json`. Đáp án tham chiếu: `starter/`.
- `project/premier-league-tracker/`: bản chép repo của nhóm, không sửa ở đây. `CLAUDE.md`, `AGENTS.md` trong đó là luật của
  repo nhóm, không áp ở đây.
- `project/data-handoff/`: phần data giao cho BE ở môn làm theo nhóm, theo khuôn `02-data-layer` của tài liệu nhóm;
  số và luật lấy từ `starter/`. Trang đồ án không nhắc tới nó.
- `sports-monitoring-project.html` chỉ chuyển địa chỉ cũ sang trang đồ án. Đừng thêm nội dung vào đó, đừng link tới nó.
- Chỉ nạp font Google. Không build. Trang môn, trang thi thử, trang đồ án mỗi trang có một mục ở trang chủ; hero trang môn
  có nút sang trang đồ án.
- Không có script kiểm riêng. Kiểm, từ gốc repo: `node tools/check.cjs masters-degree/data-management-visualization/<file>`.
- Đụng `starter/`: chạy `python -m pytest` trong `starter/`.
- Đo hai chế độ đọc (chạy tay, không bắt buộc):
  `python3 masters-degree/data-management-visualization/tools/measure-modes.py <file> -v`.

## Bảng màu (DMV-002)

- Một bản giao diện, màu trang chủ: đen, trắng, một xanh lá, tiêu đề Space Grotesk.
- Năm màu: trắng, đen, xanh lá, trắng pha xanh (`--a-soft`), đen pha xanh (`--a`). Cả hai phần dùng `--a` làm `--acc`.
- Xanh tươi `--green` / `--green-hi` chỉ cho chi tiết nhỏ (gạch nhãn, thanh tiến độ, mục đang đọc, gạch chân link,
  mục đã xem); không tô khối lớn. Trong `.map`, `--a` đổi sang `--green-hi` cho tuyến A.
- Hình, `.demo`, `summary` đóng và `.f-bg` nằm trong thẻ trắng nên tô `--inset` (trắng ở theme sáng);
  không đặt `--bg` xám trong thẻ trắng.

## Cấu trúc trang môn

- Thứ tự: thanh trên → `#tong-quan` (hero, cách đọc, lộ trình gợi ý, thẻ câu hỏi từng bài, bản đồ môn) →
  `#vao-thi` (thẻ dẫn sang trang thi thử, chỉ ở chế độ Ôn thi) → Phần A (bài 1–5.2) → Phần B (bài 6–17) → `#nguon`.
- Một bài là `<section class="chap part-a|part-b" data-no data-short data-map>`. Mục lục, thẻ câu hỏi, số phút,
  ga trên bản đồ, dòng tiến độ, link bài trước/sau, số hình và số liệu hero đều do JS dựng; đừng viết tay.
- Toạ độ ga trên bản đồ khai trong JS theo id bài (`POS`); thêm bài thì thêm toạ độ.
- Thứ tự trong bài: `.chap-head` (`h2`, `p.chap-q`, `p.chap-links`) → `.skel` (bản đồ bài) → `.chap-tools` (JS điền)
  → `.nodes` (mỗi khái niệm một `article.node`, luôn mở) → `.recap` → `details.quiz`.
- `p.chap-links`: "Dựa vào: … · Dùng lại ở: …", link tới bài hoặc mục khác.
- Chữ hiện của điều hướng bằng tiếng Anh: thanh trên, mục lục, link bài trước/sau, trang thi thử; `data-short` là tên bài tiếng
  Anh theo tiêu đề file slide. `data-map` là nhãn ga trên bản đồ môn, ngắn, tiếng Anh. aria-label vẫn tiếng Việt. Thân bài và hero giữ tiếng Việt.
- Hộp trong `.skel` ứng với một mục thì bọc bằng `<a href="#<id mục>" class="sk">` (cả rect lẫn chữ).
- Dòng đầu mỗi `.demo`: `<p class="try"><b>Thử:</b> …</p>`.
- `figcaption` không tự ghi số; JS thêm "Hình <bài>.<k>" và id `hinh-<bài>-<k>` cho figure chưa có id.
- `id` trong bài bắt đầu bằng id của bài: `b1-…`, `b2-1-…`, `b12-…`. Không đổi id đã có: nơi khác link vào.
- Id bài và số bài khác nhau: id giữ từ bản đầu, số (`data-no`) theo số file slide. Bảng id → số:
  b1=1, b2-1=2.1, b2-2=2.2, b3-2=3.2, b3-3=3.3, b3=4, b4=5.1, b5=5.2, b6=6, b7=7, b13=8, b8=9, b9=11, b10=14,
  b14=15, b11=16, b12=17. Thứ tự trên trang là thứ tự số.
- Ngoại lệ tiền tố: `b3-kho` và `b3-mo-hinh` nằm trong bài 3.2 (id cũ, có trang khác link vào).
- Số mục (`node-k`), số trong bản đồ bài và chữ link "Bài N" / "N.k" theo số bài; đổi số thì đánh lại cả ba.

## Hai độ sâu: khung xương và Đọc liền

- Mục: `article.node` > `header.node-h` (`span.node-k`, `h3.node-t`) + `div.node-body`. Không dùng `section` cho mục.
- Phần luôn mở của mục: tối đa một hình cơ chế, rồi 1–3 câu ý lõi. Không bảng, code, danh sách, `h4`, ghi chú slide.
- Chi tiết: `details.more` > `summary` + `div.more-body`, đặt ngay sau ý nó mở rộng; một mục có nhiều khối được; không lồng.
- Nhãn `summary` nói rõ bên trong có gì, tốt nhất là câu người đọc sẽ hỏi tiếp; không ghi "Xem thêm".
- Khung xương đứng một mình: không trỏ tới thứ chỉ có trong khối gập; thuật ngữ ở câu lõi, recap, câu quiz được giải
  nghĩa ngay ở phần mở.
- Mở hết thì đọc liền: câu đầu khối gập nối từ ý ngay trên, không lặp, không định nghĩa lại.
- Cỡ khung xương khoảng 25–35% số chữ của bài: chỉ báo để phát hiện bài lệch xa, đo bằng `tools/measure-modes.py`;
  không cắt khung xương cho đạt số.
- Trong một mục và trong một khối gập: hình trước, chữ sau; đoạn văn tối đa ba câu.
- Ghi chú đối chiếu slide: `<p class="slide-note">` cuối `more-body` của khối nó đối chiếu; CSS thêm nhãn "Đối chiếu slide".

## Giao diện

- Màu chỉ khai ở token `:root` / `[data-theme="dark"]`, chép lại bản sáng trong `@media print`.
- Bảng màu biểu đồ `--c1…--c6` trầm: lục, lam than, vàng đất, mận, xám, xanh đá. Chú giải gọi tên màu phải khớp.
- Chữ trắng `.t-on` trên `--c1…--c6`, `--a`, `--b` đạt 4.5:1 ở theme sáng; đổi token thì tính lại.
- SVG tô bằng lớp `f-*`, `s-*`, `t-*`; không ghi mã màu. Mũi tên dùng chung: `url(#arr)`, `url(#arr-a)`, `url(#arr-b)`.
- Marker cố định 8 đơn vị hình (`markerUnits="userSpaceOnUse"`, `refX="4"`): đầu nhọn nằm 4.8 đơn vị sau điểm cuối
  của nét. Nét có mũi tên dừng ở mép đích − 6 (đầu nhọn cách mép 1.2); nét không mũi tên chạm đúng mép hộp.
- Mỗi `path` mang marker chỉ có một nét con (một `M`); nhiều nhánh thì nhiều `path`.
- Nhãn chữ trong hình không nằm đè lên nét.
- `rect.s-line` dùng `--stroke` (3:1 với nền); `path`/`line` `.s-line` giữ `--line-2` cho lưới.
- SVG có `min-width` theo bề rộng viewBox (JS gán `--vbw`), hẹp hơn thì cuộn ngang kèm gợi ý; `.fit` bỏ min-width.
- localStorage: `hub-theme` (theme, chỉ ghi khi bấm nút), `dmv-opened` (mục đã xem), `dmv-read-all` (công tắc Đọc liền),
  `dmv-mode` (`study` | `exam`); trang thi thử ghi `dmv-exam-draft` (bài đang làm hoặc vừa nộp) và `dmv-exam-history`
  (điểm các lần làm), trang môn chỉ đọc. Không đổi tên các khoá: mất lịch sử của người dùng.
- Mục tính "đã xem" khi nằm trên màn hình ít nhất 1,5 giây; khi in thì không tính.
- Đọc liền mở mọi `details` trừ `details.quiz` và giữ chỗ đang đọc; đáp án quiz chỉ mở khi in.
- Viền một hoặc hai cạnh thì không bo góc.

## Chế độ ôn thi

- Công tắc "Course | Exam prep" (Giáo trình | Ôn thi) ở thanh trên; `#on-thi` mở thẳng chế độ ôn thi.
- Ôn thi chỉ hiện chín bài thi (`EXAM_LESSONS` trong khối JS "Chế độ ôn thi"): b1, b2-1, b2-2, b3-2, b3, b4, b6, b7, b13
  (DMV-009). Link tới bài bị ẩn chuyển về Giáo trình rồi cuộn tới.
- Giữ hash cũ `#thi-thu`: chuyển sang `mock-exam.html`.

## Trang thi thử `mock-exam.html` (DMV-010)

- Đọc `data/exam/<khoá chương>.json` (mỗi câu có `explain_vi`, `src`). Chữ câu hỏi, giải thích vào DOM bằng `textContent`.
- Chín chương ở `CH` trong JS (khoá, tỉ trọng `w`, id bài `lesson`, số bài `les`); đổi bài thi thì sửa cả `EXAM_LESSONS` ở trang môn.
- "Check answer" chỉ ở luyện theo chương và làm lại câu sai (`PRACTICE`). Đề cố định và đề ngẫu nhiên chấm khi
  nộp; chỉ hai loại này có đếm ngược.
- Giải thích mỗi câu: đúng sai, `explain_vi` ngay dưới đáp án, `explain` gập, `src`, link `data-management-visualization.html#<lesson>`.

## Nội dung trang môn

- Văn ngắn, ý lõi trước. Khái niệm tiếng Anh ghi tiếng Anh; không ghi song song "Việt (English)" hay "English (Việt)".
- Giải thích tiếng Việt của thuật ngữ: `<span class="term" data-vi="…">English</span>`, lần đầu trong mỗi `article.node`; lần sau
  ghi trơn. Không bọc trong `h2`, `h3`, `summary`, link, SVG.
- Không ghi tên giảng viên hay người soạn slide.
- Slide chỉ có hình mà mang kiến thức thì vẽ lại bằng SVG, không nhúng ảnh.
- Kiến thức đề cương có mà slide không dạy: mục ngắn trong bài gần nhất, `p.slide-note` ghi theo đề cương nằm trong khối
  gập của mục ấy.

## Đồ án `sports-monitoring-build.html` (DMV-006, DMV-007)

Từ dùng trong ba mục dưới:

- BQ: câu hỏi nghiệp vụ, `BQ-1`…`BQ-4`.
- Mẫu: mẫu “Giám sát Premier League 2000–2026” (`epl-performance-monitoring`) trong app `step-planner/`, là danh sách việc để
  người làm đánh dấu và ghi chú. Mẫu chia thành bước, mỗi bước có vài thẻ việc, và link vào id của trang này.
- Mục: một `section` của trang. Mỗi mục làm một bước của mẫu, hoặc một phần của bước.

### Cấu trúc

- Trang và mẫu chia việc: giải thích, lệnh, số phải ra chỉ ở trang; mẫu chỉ có danh sách việc và link.
- Hai tầng: nền tảng (nguồn → Bronze → Silver → cổng chất lượng → Gold → Dagster → Superset) và câu hỏi (mỗi BQ một phần
  riêng). Thêm BQ không sửa nền tảng; cần nguồn mới thì thêm Bronze, model Silver và luật chất lượng của nguồn ấy.
- Thứ tự mục theo thứ tự bước của mẫu: `#khoi-dong` (có `#so-phai-ra`) → `#bai-toan` (có `#hoi-nhom`) →
  `#tang-nen` → `#nguon-du-lieu`, `#kien-truc`, `#thu-nap`, `#lam-sach`, `#mo-hinh-du-lieu`, `#luong` → `#tang-cau-hoi`
  → `#so-bq`, `#eda`, `#ke-hoach-phan-tich`, `#kiem-chung`, `#phuong-phap` (`#bq-1`…`#bq-4`), `#truc-quan`, `#them-bq`
  → `#tang-ra` → `#gioi-han`, `#demo`, `#bao-cao`, `#tai-lap` (`#xong`) → tham chiếu, đều gập: `#repo`, `#quyet-dinh`,
  `#kiem-so`, `#phu-luc`.
- Không đổi, không bỏ id nào ở trên: mẫu link vào. Id phải viết sẵn trong HTML, không để JS tạo (lint của `step-planner/`
  tìm `id="…"`). Giữ cả `#lich`, `#vai` cho link cũ; hash cũ chuyển qua `MOVED` trong JS.
- Thêm, bớt mục thì chỉ sửa HTML và JSON; danh sách bước, số bước, link “Tiếp” tự dựng.
- Trang không đánh số mục; mỗi mục ghi nó ứng với bước nào của mẫu (`tplNote`).

### Một mục (`steps[]`)

- Luôn hiện: câu hỏi, vào → ra, ý lõi của khái niệm, “Làm gì”, “Xong khi”, link “Tiếp”.
- Trong khối gập: ví dụ số của khái niệm; các chỗ phải chọn, kèm phương án khác và công sức; bẫy; code.
- Mục có `fold: true` (mục Luồng, vì tuỳ chọn): gập cả phần luôn hiện, trừ câu hỏi và vào → ra.
- Khái niệm (`learn[]`): `core_html` 1–3 câu, luôn hiện; `more_html` là ví dụ số nhỏ, gập.
- `h2` trùng `steps[].title`.
- “Làm gì” ghi lệnh thật của starter (`make …`, `dbt …`, `dagster …`) và điều phải thấy khi xanh, theo `starter/infra/README.md`.
- Chỗ phải chọn thì chọn một phương án, không để “tuỳ”. Phương án khác chỉ ghi khi có lúc nên chọn nó.

### Một BQ (`bqs[]`)

- `q`, `q_detail` là nguyên văn của thành viên product trong nhóm (Part 1): không sửa chữ.
- Luôn hiện: câu hỏi, khái niệm, cách làm, câu kết luận và hình, “Xong khi”.
- Trong khối gập: bảng số, chỗ sửa so với tài liệu nhóm, bẫy, code (gồm test riêng của phương pháp).
- Sổ BQ (`#so-bq`) dựng từ `bqs[]`.
- Công thức thêm một BQ (`add_bq.steps`) chi tiết hơn mẫu: một thẻ việc của mẫu ứng với một hay vài bước liền nhau của công
  thức. Trường `card` của mỗi bước ghi tên thẻ ấy, đúng thứ tự của mẫu; `tools/sync-build-data.py` báo lỗi khi lệch.
- Ký hiệu: `h`, `k` chỉ cho CUSUM; số chiều BQ-1 là `D`; giá trị tới hạn ANOM là `c`, số trọng tài `K`.
- Không tên trọng tài, HLV: biểu đồ ANOM chỉ giữ số trận, E, O/E, giới hạn; trọng tài gọi bằng chữ cái.
- Phần cầu thủ FPL trong tài liệu nhóm chỉ làm khi nhóm xác nhận (`#hoi-nhom`).

### Số, code, hình

- Mỗi dữ kiện có một chỗ chính trên trang, chỗ khác một mệnh đề và link. Chuyện xG không khớp trận: `#lam-sach` (DQ-301).
- Trên trang, số test, số dòng `PASS` và số dbt phải in chỉ ghi ở `#so-phai-ra` (bảng `targets`, luôn mở); chỗ khác link tới.
  Số đổi thì sửa cả `starter/infra/README.md` và `starter/docs/demo.md`.
- Ba khối gập của `#khoi-dong`: `#cong-suc` dựng từ `effort_html` của các mục; `#duong-toi-thieu` (`min_path_html`) và
  `#khi-nao-lui` (`fallback`) theo mục cùng tên của `starter/infra/README.md`, README đổi thì sửa theo.
- Hạ tầng trên trang dạy đúng quyết định của `starter/` (`starter/docs/adr/0001-stack.md`, `starter/infra/README.md`).
  Đổi thì đổi ở starter trước, rồi trang và mẫu.
- Bảng panel ở `#truc-quan` (`panels`) theo `CHARTS` của `starter/infra/superset/register.py`; cách thêm một BQ vào code
  theo `starter/README.md`.
- Số kết quả, code trích, số bước mẫu do `tools/sync-build-data.py` sinh (cách chạy: đầu file ấy). Sửa `starter/`, hoặc mẫu
  đổi bước, thì chạy lại. Đừng sửa tay `res`, `src`, `template`, `tpl`, `tpl_titles`; không ghi tay số bước của mẫu.
- Code trên trang chỉ qua `file` + `fn`, không chép tay vào `_html`. Chỉ trích code mà chữ trang giải thích; còn lại ghi
  `file` (và `at`, tên hàm để tìm), không `fn`: trang vẽ link GitHub.
- Hình vẽ bằng SVG từ số trong JSON, không nhúng PNG. Hình kết quả ghi “Số thật”; hình giả lập ghi “minh hoạ, số giả lập”.
- Sơ đồ khai toạ độ trong `DG` của JS; chữ tràn hộp thì console báo “Chữ tràn hộp”.
- Kết luận trên biểu đồ có nhãn chữ ở mỗi thanh, không chỉ bằng màu.

### Thuật ngữ, link, câu chữ

- Chỉ trường tên kết thúc bằng `_html` được chứa HTML; JS ném lỗi nếu trường khác bị đưa vào `innerHTML`.
- Mọi thuật ngữ, viết tắt, tên công cụ hay tổ chức lạ với người mới phải có mục trong `glossary` (DMV-003).
- JS tự gắn chú giải cho lần đầu mỗi thuật ngữ trong một đoạn. Khoá có chữ hoa phải khớp đúng hoa thường.
- JS không tự gắn ở tiêu đề, link, nút, `summary`, `code`, SVG, `blockquote`, `#thuat-ngu`, `#nguon`; và không gắn cho từ dùng
  khắp trang (bốn phương pháp, lợi thế sân nhà, BQ, starter) hay ký hiệu một chữ (α, β). Cần chú giải ở đó thì bọc tay.
- Bọc tay: `<span class="term">…</span>`, thêm `data-t` khi chữ hiện khác `id`, `term`, `aliases` trong `glossary`; thiếu thì
  console báo "Thiếu thuật ngữ".
- Link sang trang môn dùng id bài (`b1`, `b2-2`, `b3`…) hoặc id mục (`b1-quy-trinh`, `b3-nifi`). Đổi id bên trang môn
  thì sửa `lessons` trong JSON và link trong HTML.
- "Chưa ai làm" thì viết "chúng tôi không tìm thấy", không khẳng định là không có.
- Câu hỏi chờ nhóm nằm ở ba chỗ: `#hoi-nhom`, `HANDOFF.md`, `starter/docs/scope.md` (O-01, O-02). Có câu trả lời thì sửa cả ba.
- Không ghi tên chủ trang, thành viên nhóm hay giảng viên; tên tác giả bài báo thì được.
- Ngày kiểm link ở trường `checked` của JSON.
