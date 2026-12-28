# common/ui/fields — luật của bộ ngành

Mỗi thư mục là một bộ component cho một ngành. Luật chung: `../CLAUDE.md`. File này chỉ ghi luật riêng.

| Cần | Đọc |
|---|---|
| Ngành nào có component nào | `../CATALOG.md`, mục Bộ ngành |
| Các bước thêm ngành, thêm component; code mẫu | `../COMPONENT-GUIDE.md`, mục Bộ ngành |
| Cách gắn vào trang, hàm `f.…` của `Kit.dataFigure` | `../README.md`, `#field-kits`, `#data-figure` |
| Dữ liệu, thuộc tính của một component | `<ngành>/README.md` |

## Cái gì được vào đây

- Chỉ thứ người dạy ngành ấy không thể thiếu và bộ chung chưa có.
- Chỉ thêm component khi một trang đang dựng cần nó.
- Trang của ngành thứ hai cần thì chuyển lên bộ chung; trước đó chỉ mượn, bằng cách gắn hai file của ngành.
- Nút, thẻ, ô nhập, bảng, chip, mục lục: luôn dùng của bộ chung, cả trong trang `kits/`.
- Không sửa file nền của kit để phục vụ riêng một ngành.

## Dữ liệu

- Component nhận dữ liệu của người dạy (JSON trong `figure`): sửa JSON là đổi hình. Hằng số của ngành (bảng tuần hoàn, bảng mã) ở JS.
- Số liệu thật, trích dẫn, hằng số: ghi nguồn. Số tự đặt: ghi "Số minh hoạ".
- Dữ liệu sai hoặc ở biên (thiếu trường, số âm, 0, một mục, bốn mươi mục, nhãn dài) thì báo bằng `f.need`, không ngầm bỏ.
- Đưa chữ từ dữ liệu vào trang bằng `Kit.h`, không `innerHTML`.
- Phần tính để ở file riêng không đụng DOM, có `tools/check.cjs` hoặc `<tên>.test.cjs` so với đáp án tính tay hoặc thư viện khác.

## Đặt tên

`<p>` là tiền tố ngắn của ngành (`bio`, `chem`…); một tên cho mọi chỗ:

| Chỗ | Tên |
|---|---|
| file | `js/<tên>.js`, `css/<tên>.css` |
| class, phần con, `@keyframes` | `k-<p>-<tên>`, `k-<p>-<tên>__phần`, `k-<p>-<tên>-…` |
| module, hình thu nhỏ, khối JSON | `<p>-<tên>` |
| `id` ô trong trang, neo README | `<tên>` |

## Dễ sai

- Màu: `V.css('c1')`, `V.tint('c1', 16)`; không mã màu thô, không `V.colors()` cho màu tĩnh.
- Phần tử SVG bấm được luôn qua `f.hot`. Vẽ lại mà nút đang có focus thì trả focus.
- Vẽ SVG ở bề rộng thật `w`, đừng co một viewBox cố định. Dài hơn khung thì bọc `div[data-k-scroll-x]` có `overflow-x: auto`.
- Mô phỏng chỉ chạy khi bấm Play; `V.loop` luôn nhận `f.fig` làm tham số thứ hai.
- Hình đổi số phần tử thì khung giữ cỡ cố định; chữ đổi độ dài thì dùng `f.info` hoặc `V.hold`.
- `.k-article` tự thêm lề và kiểu cho `p ul li h3 table`: đặt lại trong CSS của component.
- ≤ 760px `.k-controls` dính đáy màn: tối đa hai hàng.
- `id` trong SVG (gradient, clip): `Kit.uid()`, `V.grad`, `V.clip`.
- Lưới HTML là hình: `user-select: none`; số liệu, câu chữ người đọc muốn chép thì để chọn được.
