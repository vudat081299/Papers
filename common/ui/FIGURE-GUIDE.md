# Vẽ một hình tương tác

Các bước làm. Luật: `CLAUDE.md`, mục Hình. Lệnh chạy từ gốc repo; đường dẫn file tính từ `common/ui/`.

Sửa hình đang có: file JS của nó là `grep -rln '<id của khối viz>' --include='*.js' .` Không ra thì xem các `<script src>` cuối trang.

## Các bước

1. Tìm hình gần giống: `grep -in '<từ khoá tiếng Anh>' common/ui/CATALOG.md`. Mở file `demo/snippets/…` ghi ở cột cuối, chỉ lấy phần JS trong `<script>`; lời của nó chuyển sang JSON (bước 2), nút và thanh trượt chuyển sang `V.ui` (bước 3). Không có hình gần giống thì chép `templates/viz.js`.
2. Trong file JSON, thêm một khối `viz` có `id: "viz-<tên>"`, chứa mọi lời của hình. Các trường: `grep -n '#viz' common/ui/CONTENT-SCHEMA.md`.
3. Viết JS trong `KIT_READY.push(function (Kit) {…})`:
   - Tìm figure theo `id`.
   - Gọi `V.ui(fig, {head: …, ui: …})` để dựng nút, thanh trượt, số đọc ra. Sau đó mới `fig.querySelector(...)`. Mẫu: `grep -n '#visualization' common/ui/README.md`.
   - Chỉ vẽ bằng `Kit.viz`. Màu lấy từ token.
   - Hình đi cùng một stepper thì nghe `Kit.on('step', …)`.
   - Gắn file JS bằng một thẻ `<script src>` ở cuối trang.
4. Số lúc mới mở hình phải khớp số tính tay trong bài.

## Cần gì, dùng gì

Tra một hàm (tên không kèm `V.`): `grep -nE '\b<tên>\(' common/ui/README.md`.

| Cần | Dùng |
|---|---|
| Nhãn tự tránh nhau | `V.labels`, đưa mọi nhãn vào một lần gọi. Tự đặt nhãn thì thử ở giá trị nhỏ nhất; không đủ chỗ thì đưa nhãn ra ngoài hoặc ẩn đi |
| Dấu, chấm, mũi tên cạnh chữ | cách chữ gần nhất ít nhất 4px, kể cả số trên trục |
| Nền màu trong khung bo góc | lùi vào 4px, góc trong = góc khung trừ 4px |
| Ô, vạch lặp đều | bước và khe là số nguyên điểm ảnh thật, khe ≥ 2px: `Kit.px`; svg: `Kit.snap`; CSS: `round(down, …, var(--px))` |
| Hình đi theo chuột | listener `pointermove`, `pointerenter` hỏi `Kit.follow(e)` trước (`#follow`) |
| Dòng chảy | class `k-dash-flow`; quãng trôi chia hết cho chu kỳ nét |
| Điểm đang nói tới | class `k-halo` |
| Đổi trạng thái | `transition`, thời lượng và nhịp lấy ở `css/tokens/motion.css` |
| Mô phỏng, số tính lại từng khung | `V.tween`, `V.loop` |
| `transform` trên phần tử SVG | kèm `transform-box: fill-box` và `transform-origin` |
| Điện thoại | chữ: `V.minFont`; `.k-controls` tự dính đáy màn, khối cao thì bọc `div.k-viz__dock` |

## Xong khi

- [ ] Trang chứa hình qua hết các lệnh kiểm (`grep -n '#tools' common/ui/README.md`). Repo có lệnh gộp thì dùng lệnh ấy.
- [ ] Chụp hình ở 1280 và 390, sáng và tối, mở ảnh ra xem: hình quá nhỏ, chữ đè nét thì máy không thấy.
- [ ] Bấm mọi nút, kéo mọi thanh trượt, so số với số tính tay.
