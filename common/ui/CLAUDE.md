# common/ui — UI Kit

Thư viện UI dùng chung, đứng riêng được: chép nguyên thư mục này sang repo khác là dùng được (`README.md`, mục Setup).
Dựng hay sửa giao diện của bất kỳ trang nào cũng theo file này. File chỉ ghi luật; phần còn lại:

| Cần | Đọc |
|---|---|
| Chọn component | `CATALOG.md` |
| Dựng một trang từ đầu tới xong | `PAGE-GUIDE.md` |
| Cú pháp khối của file nội dung | `CONTENT-SCHEMA.md` |
| HTML, thuộc tính, hàm JS của một component | `README.md`: `grep -n '#<neo>' common/ui/README.md` rồi đọc từ dòng ấy, đừng đọc cả file |
| Bộ theo ngành | `fields/CLAUDE.md` |

## Trước khi viết UI

- Mở `CATALOG.md`, tìm component có sẵn. Có thì dùng, gần đúng thì thêm tuỳ chọn cho nó, không có mới làm thêm.
- Mọi trang mới gắn kit và tách content khỏi code ngay từ đầu. Không có ngoại lệ cho trang mới.
- Lệnh trong tài liệu của kit chạy từ gốc repo.

## Content tách khỏi code

- Chữ của mọi page (đoạn văn, tiêu đề, bảng, quiz, callout, thẻ bài báo, lời giải thích của hình) nằm ở file JSON trong thư mục
  `data/` của page đó: `<page>/data/<tên>.json`; page một file: `pages/data/<tên>.json`. Định dạng: `CONTENT-SCHEMA.md`.
- HTML chỉ là khung: `<head>` (title, description), thanh trên, mount `data-k-content="…json"`, mục lục, pager, chân trang, `<script>`.
  Không viết chữ nội dung trong HTML.
- JS chỉ là hành vi: vẽ hình, tính số, nhãn của nút / thanh trượt / readout (dựng bằng `Kit.viz.ui`). Lời giải thích không nằm trong JS;
  lời đổi theo trạng thái của hình đặt ở trường `texts` của khối `viz`, JS lấy bằng `Kit.viz.ui.text(fig, key)`.
- Sửa chữ: chỉ mở file JSON. Sửa giao diện, hành vi: chỉ mở HTML / CSS / JS, không cần đọc JSON.
- Kit dựng nội dung (`js/components/content.js`) trước mọi component khác; viz JS chạy trong `KIT_READY` nên luôn thấy chỗ gắn hình.
- Trang nội dung cần HTTP (`python3 -m http.server` hoặc GitHub Pages); `file://` không tải được JSON.
- Chữ trong JSON không có HTML: dùng cú pháp trong dòng của `CONTENT-SCHEMA.md` (`**đậm**`, `[[Term]]`, `$TeX$`, `[chữ](url)`…).
  Khối không khớp component nào thì dùng khối `el`; mẫu lặp lại thì thêm loại khối vào kit.
- `node common/ui/tools/lint.cjs` kiểm các luật trên.

## Giao diện

- Chỉ dùng component của kit. Thiếu component thì thêm vào kit, làm đủ các bước ở mục "Thêm hoặc sửa component chung";
  đừng viết riêng trong một page. Khung HTML không có `<style>`; CSS riêng (hiếm) ở file `css/` của page, chỉ dùng token.
  Giữ chỗ chống nhảy trang (CLS) cho phần JS dựng muộn: `css/utilities/reserve.css`.
- Component chỉ một ngành cần thì vào `fields/<ngành>/`, không vào `kit.css` / `MANIFEST`; nhiều ngành dùng được thì thuộc bộ chung (`kit.html`).
  Trang ngành (`kits/`) không lặp lại thứ bộ chung đã có: nút, thẻ, bảng, sidebar, mục lục.
- Mọi page gắn đúng hai file kit bằng đường dẫn tương đối, `kit.js` trong `<head>`, không `defer`. Không đường dẫn tuyệt đối `/…`.
- Màu, cỡ, bo góc, khoảng cách: chỉ dùng token (`css/tokens/`). Không mã màu thô trong component hay page.
- Theme lần đầu theo hệ điều hành; nút theme lưu lựa chọn ở `localStorage['hub-theme']` và lựa chọn ấy thắng.
- Vạch chỉ ở một hoặc hai cạnh thì góc vuông; viền đủ bốn cạnh thì bo góc.
- Thư viện, font ngoài (CDN, Google Fonts) được dùng khi tiện và có ích. Mỗi cái khai báo một lần ở `js/core/libs.js`:
  ghim version, có SRI `integrity` (sha384) khi provider cho phép.
- Nạp qua adapter `Kit.lib(name)` / `Kit.font(name)`. Page và component không ghi URL ngoài; thiếu thì thêm mục vào `libs.js`.
- Thư viện ngoài nạp hỏng thì trang vẫn đọc được (lùi về chữ thô, báo ở console). Cách dùng: `README.md`, mục External libraries.
- Không build, không framework. JS thường (không ES module). Trang nội dung cần HTTP (xem "Content tách khỏi code").
- Truy cập: tương phản đủ, có vòng focus, vùng chạm ≥ 44px trên màn cảm ứng, SVG có `role="img"` và `aria-label`,
  có `prefers-reduced-motion`.
- Không tràn ngang ở 320 / 390 / 1280px, sáng và tối. Bảng, công thức rộng thì cuộn ngang trong khung (kit tự thêm gợi ý mờ mép).
- Hình tương tác trên điện thoại: chữ SVG ≥ 11px thật (`V.minFont` / `data-k-minfont`, hoặc vẽ lại ở bề rộng thật); điều khiển phải thấy được
  khi kéo (kit tự dính `.k-controls` đáy màn; khối cao thì `div.k-viz__dock`). Chi tiết: `README.md`, mục Visualization.

## Ngôn ngữ trên trang

- Chữ điều hướng bằng tiếng Anh: `<title>`, thanh trên, mục lục, nút, nhãn, tiêu đề popup, tiêu đề cột bảng tra.
- Tiêu đề trong nội dung bằng tiếng Anh, sentence case: section, h3, h4 (cả trong popup, tab), `summary` khối gập, tiêu đề cột bảng, nhãn callout.
- Tiêu đề và nhãn `toc` nói cùng một thứ: giống nhau, hoặc `toc` là bản ngắn của tiêu đề.
- Thân trang tiếng Việt.
- Tên khái niệm giữ nguyên tiếng Anh (Embedding, Self-Attention, Learning Rate…), bọc `[[Term]]` trong JSON (thành `<span class="term" data-term="…">`) để có
  tooltip giải thích tiếng Việt. Lần đầu khái niệm xuất hiện trong một mục thì bọc; không cần bọc mọi lần.
- Chữ tiếng Anh trong thân trang tiếng Việt mang `lang="en"` khi là cụm dài (tên bài báo, tiêu đề tiếng Anh).
- Khái niệm đã có trong glossary thì viết đúng tên tiếng Anh ở mọi chỗ: neuron, vector, token, weight, parameter, layer… (không "nơ-ron", "véc-tơ").
- Số: dấu chấm thập phân, dấu phẩy ngăn hàng nghìn (0.823, 617,558,016) — trong chữ, bảng, quiz, hình, glossary.
- Không để lọt ghi chú quy trình ("chưa kiểm PDF"…). Nguồn ngoài bài báo chính: ghi chú "Nguồn" cho người đọc.

## Nội dung: đơn giản trước, chi tiết sau

- Thứ người đọc thấy đầu tiên phải đơn giản mà đủ: hero một câu, TL;DR đọc xong là nắm ý chính.
- Đi từ dễ tới khó. Chi tiết sâu nằm ngay sau ý nó mở rộng, trong `details.k-details`, popup `.k-modal`, hoặc bảng `.k-table`.
- Phần mở đầu của mỗi mục đọc được bởi học sinh phổ thông; công thức, chứng minh, số liệu bài báo để ở lớp sâu cho người đã biết.
- Ý nào visualize được thì visualize. Mọi con số trong hình tương tác phải tính thật, và hình làm đúng điều lời văn hứa.
- Kiến thức, số liệu, công thức: tự tra bài báo gốc và làm cho đúng; ghi nguồn. Không bịa số.
- Không câu độn, không câu tự khen trang, không câu nói với người đặt trang.

## Glossary

- Thuật ngữ chung mọi page: `glossary/common-terms.js`. Thuật ngữ riêng: `<page>/glossary.js` (tầng page thắng khi trùng).
- Mỗi `.term` trên trang phải có mục trong glossary; thiếu thì kit gạch đỏ khi chạy ở máy và báo ở console.
- Khuôn một mục: `README.md`, mục Glossary.

## Dáng chuẩn

- Hình mini trong `kit.html` là chuẩn về màu, nét, độ chi tiết. Hình mở ra phải khớp hình mini của nó, đẹp ngang nhau.
- Mỗi hình một màu điểm, chỉ cho thứ đang nói tới; phần còn lại dùng thang ngọc và xám.
- Một vai trò một kiểu: ô đánh dấu, nút, chip, bảng… luôn dùng component có sẵn, kể cả bên trong component khác.

## Chuyển động

- Nên kết hợp hình SVG với chuyển động của web. Kết hợp thế nào thì tự chọn theo hình: CSS, JS, Web Animations, hay cả ba; đẹp, mượt, đúng nghĩa là được.
- Hình nào có dòng chảy, hướng đi, trạng thái thì nên có chuyển động.
- Có sẵn trong kit, dùng lại khi hợp:
  - Dòng chảy: nét đứt trôi theo chiều vẽ (`stroke-dashoffset`), class `k-dash-flow`; trong hình mini là `k-th-flow`.
  - Điểm đang nói tới: quầng nở nhẹ khi rê chuột (`transform: scale`), class `k-halo`; trong hình mini là `k-th-halo`.
  - Đổi trạng thái: `transition` cho `transform`, `opacity`, `d`, `width`, để phần tử trượt tới chỗ mới thay vì nhảy.
  - Số tính lại từng khung hình, mô phỏng: `V.tween`, `V.loop`.
- Chuyển động phải nói một điều của nội dung: chiều dữ liệu đi, điểm đang chọn, cái gì vừa đổi. Vạch trục, vạch tham chiếu đứng yên.
- Trang trí chỉ chạy khi rê chuột, chậm và nhẹ. Mô phỏng dài thì chỉ chạy khi bấm Play.
- Thời lượng và nhịp lấy từ `css/tokens/motion.css` (`--dur`, `--ease`). Vòng lặp nét đứt: quãng trôi chia hết cho chu kỳ nét để không giật.
- `transform` trên phần tử SVG cần `transform-box: fill-box` và `transform-origin`.
- Tôn trọng `prefers-reduced-motion`; tắt chuyển động thì hình vẫn đủ nghĩa.
- Chuyển động không làm đổi chiều cao khung hay đẩy phần tử khác.

## Hình đi theo chuột

- Listener `pointermove`, `pointerenter` làm hình đổi phải hỏi `Kit.follow(e)` trước, để trang hay người đọc tắt được việc lướt chuột là hình chạy. README `#follow`.

## Khung và điểm ảnh

- Dấu, chấm, mũi tên cách chữ gần nhất ít nhất 4px, kể cả số trên trục. Nền màu nằm trong khung bo góc: lùi vào 4px, góc trong = góc khung trừ 4px.
- Bấm nút, đổi lựa chọn, mở code: tấm chi tiết giữ nguyên chiều cao, nút không rời khỏi con trỏ.
- Ô, đoạn, vạch lặp đều: bước và khe là số nguyên điểm ảnh thật (`Kit.px(v)`; svg: `Kit.snap(svg, bước)`; CSS: `round(down, …, var(--px))`), khe ≥ 2px, phần dư để ở lề.
  Khe lẻ điểm ảnh sẽ hiện chỗ to chỗ nhỏ.
- Chú thích, thanh nút không có nội dung thì không vẽ khung.

## Hình tự vẽ

- Tỉ lệ: lấy miền giá trị lớn nhất mà thanh trượt cho phép, rồi vẽ vừa khít khung. Hình ở giá trị mặc định chiếm ít nhất nửa khung.
- Nhãn: đặt bằng `V.labels` (tự tránh nhau, tránh nét). Tự đặt thì thử ở giá trị nhỏ nhất: cạnh ngắn hơn nhãn thì đưa nhãn ra ngoài hoặc ẩn.
- `node common/ui/tools/check-ui.cjs text <trang>` báo chữ đè nhau ở năm mức của mỗi thanh trượt. Nó không thấy hình quá nhỏ, chữ đè nét: chụp rồi xem ảnh.

## Thêm hoặc sửa component chung

- Sửa: mở đúng cặp `css/components/<tên>.css` + `js/components/<tên>.js` (cột File của `CATALOG.md`), đọc mục README của nó. Đổi HTML hay API thì sửa cả README và ô trong `kit.html`.
- Thêm, khi `CATALOG.md` không có thứ cần:
  1. `css/components/<tên>.css` + một dòng `@import` ở `kit.css`.
  2. Có hành vi: `js/components/<tên>.js` gọi `Kit.define`, + một dòng `MANIFEST` ở `js/core/loader.js` (tên, file, selector, `deps`). Khuôn: README `#loader`; thêm dòng vào bảng ở đó.
     Chữ kit tự viết ra: `Kit.t`, README `#strings`. Hình nhận dữ liệu: `Kit.dataFigure`, README `#data-figure`.
  3. Dùng được trong bài viết JSON: trong `js/components/content.js` thêm hàm vào bảng `R` và trường bắt buộc vào `NEED`; mục ở `CONTENT-SCHEMA.md`;
     một khối mẫu ở `demo/content-demo.json`.
  4. `kit.html`: một `<template id data-title data-thumb data-keywords>` trong nhóm hợp (nhóm trong `CATALOG.md`; hình ở Visualization); câu đầu tiên nói dùng khi nào; `.k-specimen[data-files]`; link `kit-reference.html#<neo>`.
  5. Hình mini cùng tên `data-thumb`: `js/components/ui-thumbs.js` (giao diện) hoặc `gallery-thumbs.js` (hình vẽ).
  6. README: mục `### Tên — css, js <!-- #neo -->` có câu dùng khi nào, HTML, bảng thuộc tính.
  7. Trạng thái hay nét chỉ phân biệt bằng màu nền: thêm vào `css/utilities/forced-colors.css`. Có phần ẩn, cuộn, nút bấm: thêm vào `print.css` cùng chỗ.
  8. `node common/ui/tools/kit-catalog.cjs` ghi lại `CATALOG.md`; nó báo bước nào còn thiếu.
- Kiểm: `node tools/check.cjs --since HEAD`. Đang sửa dở thì đo riêng ô ấy: `node common/ui/tools/check-ui.cjs sheet common/ui/kit.html --only <id>`; chụp: `… shot 'common/ui/kit.html#<id>' x.png --sheet`.
- Sửa kit thì mở `kit.html` và vài trang đại diện, sáng và tối, máy tính và điện thoại.
- `node common/ui/tools/ui-audit.cjs <trang>` phải sạch: nút, ô tích, ô nhập, bảng đều lấy từ kit. Khác có chủ ý thì khai báo trong `OK` ở đầu file, kèm lý do.
