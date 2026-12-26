# Dựng một trang bằng UI Kit

Các bước làm. Luật: `CLAUDE.md`. Lệnh chạy từ gốc repo.

## Các file của một trang

File nào chứa gì: `CLAUDE.md`, mục Content tách khỏi code.

| File | Khuôn |
|---|---|
| `<trang>.html` | `templates/page.html`; chương của một khoá: `templates/chapter.html` |
| `data/<trang>.json` | `templates/chapter.json` |
| `js/<trang>-<hình>.js` (một hình một file) | `templates/viz.js` |
| `js/<trang>-glossary.js`, nếu có thuật ngữ riêng | README `#glossary` |

## Các bước

1. Chép khuôn, đổi tên theo ghi chú đầu file.
2. Viết JSON: chọn khối theo bảng dưới, cú pháp ở `CONTENT-SCHEMA.md`.
3. Vẽ hình: tìm loại hình ở `CATALOG.md`, chép từ `demo/snippets/`.
4. Kiểm theo mục Xong khi.

## Phần nào dùng khối nào

| Phần | Khối |
|---|---|
| tên, tên Việt, câu dẫn, sao, bài báo | `hero`: eyebrow `["Chapter NN", "<part title>"]` (page lẻ: nhãn ngắn), `title`, `vi`, `lead` (câu hỏi + chương trả lời bằng gì), `meta` |
| TL;DR + ví von | `tldr` (`big` một câu + 3 `items`), ngay sau là `callout` `kind: "analogy"`, `title: "Analogy"`, có câu "Chỗ ví von không khớp" |
| mục dễ (L1) | `section` `id: "intuition"`, `level: 1`; mục con `h3` có `id` + `toc` |
| tính tay nhiều bước | `tabs` một tab một bước; bảng tĩnh `table` `sheet: true`, `variants: ["compact"]` |
| hình | `viz` ngay sau đoạn nó minh hoạ (xem dưới) |
| cơ chế (L2) | `section` `id: "mechanism"`, `level: 2`; bước → `stepper` (`title` `N · English`); công thức → `formula` (`legend`, `say` "Đọc thành lời: …") |
| chi tiết (L3) | `section` `id: "deep-dive"`, `level: 3`; mỗi ý → `details` `deep: true` |
| hiểu lầm | `section` `id: "pitfalls"`; mỗi ý một `callout` `kind: "warn"`, `title: "Pitfall · \"<hiểu lầm bằng tiếng Việt>\""` |
| bài báo | `papers` (năm, venue, tên gốc + link chính thức, đủ tác giả, gist một câu, chip, `notes`) + `modal` (Problem / Key idea / Results / Why it matters for LLMs) |
| bảng dữ liệu | `table` `sort: true` (thêm `filter` khi > 4 hàng), không `sheet`; cột số trong `num`, ô số có `value` (số chấm); hàng nhấn `hl: true` |
| tự kiểm | `quiz` ≥ 2 câu; 3–4 lựa chọn, sai lấy từ lỗi hay gặp; `explain` nói cả vì sao phương án sai là sai |
| kết nối | `flow` `arrows: true`: Previous · This chapter (`on: true`) · Next · Later, link sang chương |
| thuật ngữ | `[[Term]]` / `[[key\|chữ]]` lần đầu mỗi mục (hero, TL;DR, mỗi section, caption viz, mỗi details); không trong code, công thức, nút, tiêu đề |

Ngôn ngữ của tiêu đề, `toc`, nhãn: `CLAUDE.md`, mục Ngôn ngữ trên trang. Trong khối, chỉ `vi` của hero, thân bài, câu quiz và câu hiểu lầm trong ngoặc kép là tiếng Việt.
Mục có ở nhiều trang dùng đúng một tên: `How it works, step by step` (toc `How it works`), `Deep dive`, `Common misconceptions` (toc `Misconceptions`),
`Paper` / `Papers`, `Data tables`, `Self-check`, `Connections`. Mục có `toc` `Intuition` thì tiêu đề là `Intuition: …`.

## Một hình

- JSON, khối `viz`: `id: "viz-<id>"`, `title` (English), `label` (`Interactive`, hoặc `Interactive · illustrative numbers` khi số đặt tay),
  `goal` (câu goal), `caption` (cách dùng + `**Để ý:**` câu notice + giới hạn), `alt` (Text version), `body` (stepper trong hình nếu có).
- JS: `KIT_READY.push(function (Kit) {…})`, tìm figure theo id, câu đầu là `V.ui(fig, {head: …, ui: …})` dựng nút / thanh trượt /
  readout (`README.md`, mục Visualization), rồi mới `fig.querySelector(...)`. Chỉ dùng `Kit.viz`, màu từ token.
  Số mặc định phải khớp số tính tay. Stepper trong hình đồng bộ bằng `Kit.on('step', …)`.

| Cần | Dùng (tra tên hàm trong `README.md`) |
|---|---|
| Nhãn tự tránh nhau | `V.labels`, mọi nhãn trong một lần gọi. Tự đặt thì thử ở giá trị nhỏ nhất: cạnh ngắn hơn nhãn thì đưa nhãn ra ngoài hoặc ẩn |
| Dấu, chấm, mũi tên cạnh chữ | cách chữ gần nhất ít nhất 4px, kể cả số trên trục |
| Nền màu trong khung bo góc | lùi vào 4px, góc trong = góc khung trừ 4px |
| Ô, vạch lặp đều | bước và khe là số nguyên điểm ảnh thật, khe ≥ 2px: `Kit.px`; svg: `Kit.snap`; CSS: `round(down, …, var(--px))` |
| Hình đi theo chuột | listener `pointermove`, `pointerenter` hỏi `Kit.follow(e)` trước (`#follow`) |
| Dòng chảy | class `k-dash-flow`; quãng trôi chia hết cho chu kỳ nét |
| Điểm đang nói tới | class `k-halo` |
| Đổi trạng thái | `transition` cho `transform`, `opacity`, `d`, `width`; thời lượng, nhịp lấy ở `css/tokens/motion.css` |
| Mô phỏng, số tính lại từng khung | `V.tween`, `V.loop` |
| `transform` trên phần tử SVG | kèm `transform-box: fill-box` và `transform-origin` |
| Điện thoại | chữ: `V.minFont`; `.k-controls` tự dính đáy màn, khối cao thì bọc `div.k-viz__dock` |

## Đưa một trang HTML cũ vào kit

1. Server ở gốc repo. `node common/ui/tools/snapshot-text.cjs <tmp>/before <trang>.html`.
2. `node common/ui/tools/html-to-content.cjs <trang>.html <data>.json --shell <trang>.html --ui <tmp>/ui.js`.
   Mount không phải `article.k-article`: thêm `--mount "div.k-article"`. Đọc lại khung ghi ra trước khi giữ.
3. Mỗi hình: dán đoạn `Kit.viz.ui(fig, …)` từ `<tmp>/ui.js` vào đầu hàm trong file JS của hình (gọn lại bằng `V.ui.btns/range/readouts` nếu muốn).
4. Đọc JSON: khối `el` nào khớp một component thì đổi sang khối đó; xoá ghi chú HTML cũ trong khung.
5. `node common/ui/tools/snapshot-text.cjs <tmp>/after …` rồi `node common/ui/tools/compare-snapshots.cjs <tmp>/before <tmp>/after` phải sạch.

## Xong khi

- [ ] `node common/ui/tools/lint.cjs` sạch: cú pháp, content tách khỏi code, chữ của khuôn còn sót.
- [ ] `node tools/check.cjs <trang>.html` sạch: lỗi console, tràn ngang ở 320 / 390 / 1280, sáng và tối, UI ngoài kit.
- [ ] Có hình: `node common/ui/tools/check-ui.cjs text <trang>.html` không báo chữ đè nhau. Nó không thấy hình quá nhỏ, chữ đè nét: xem bằng mắt.
- [ ] Chụp 1280 và 390, sáng và tối (`check-ui.cjs shot`), mở ảnh ra xem. Bấm mọi nút, kéo mọi thanh trượt, so số với số tính tay.
- [ ] Công thức hiện hết, không còn `$` thô; tooltip thuật ngữ hiện khi rê và chạm.
