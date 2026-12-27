# Khuôn một chương

Các phần của một chương theo thứ tự, và khối JSON của từng phần. Page lẻ chỉ lấy phần cần.
Cách viết một khối: `grep -n '#<type>' common/ui/CONTENT-SCHEMA.md`.

| Phần | Khối | Viết gì |
|---|---|---|
| Đầu trang | `hero` | `eyebrow`: `["Chapter NN", "<tên phần của khoá>"]`, page lẻ thì một nhãn ngắn. `title`, `vi` (tên tiếng Việt), `lead` (câu hỏi, và chương trả lời bằng gì), `meta` (sao, bài báo) |
| Ý chính | `tldr` | `big` một câu, `items` ba ý |
| Ví von | `callout`, `kind: "analogy"` | `title: "Analogy"`; có câu "Chỗ ví von không khớp" |
| Mục dễ | `section`, `id: "intuition"`, `level: 1` | mục con là `h3` có `id` và `toc` |
| Cơ chế | `section`, `id: "mechanism"`, `level: 2` | các bước: `stepper`, mỗi `title` dạng `1 · Input`. Công thức: `formula`, có `legend` và `say` ("Đọc thành lời: …") |
| Chi tiết | `section`, `id: "deep-dive"`, `level: 3` | mỗi ý một `details`, `deep: true` |
| Hiểu lầm hay gặp | `section`, `id: "pitfalls"` | mỗi ý một `callout`, `kind: "warn"`, `title: "Pitfall · \"<hiểu lầm bằng tiếng Việt>\""` |
| Bài báo | `section`, `id: "papers"` | `papers`: năm, nơi đăng, tên gốc và link chính thức, đủ tác giả, đóng góp trong một câu. Mỗi bài có một `modal` gồm Problem, Key idea, Results, Why it matters; nối bằng trường `notes` |
| Bảng số liệu | `section`, `id: "tables"` | `table`, `sort: true`, không `sheet`. Trên 4 hàng thì thêm `filter`. Cột số khai ở `num`, ô số có `value` viết bằng dấu chấm. Hàng cần nhấn: `hl: true` |
| Tự kiểm | `section`, `id: "quiz"` | ít nhất 2 `quiz`, mỗi câu 3–4 lựa chọn. Phương án sai lấy từ lỗi hay gặp; `explain` nói cả vì sao nó sai |
| Kết nối | `section`, `id: "connections"` | `flow`, `arrows: true`: Previous, This chapter (`on: true`), Next, Later; có link sang chương |

Dùng ở phần nào cũng được:

- Hình: khối `viz`, đặt ngay sau đoạn nó minh hoạ.
  - `title`: tiếng Anh. `label`: `Interactive`; số tự đặt thì `Interactive · illustrative numbers`.
  - `goal`: một câu, chơi với hình xong thì thấy được gì.
  - `caption`: cách dùng, `**Để ý:**` điều cần nhận ra, giới hạn của hình.
  - `alt`: hình nói gì, viết thành chữ.
- Tính tay nhiều bước: `tabs`, mỗi tab một bước. Bảng tĩnh đi kèm: `table`, `sheet: true`, `variants: ["compact"]`.
- Thuật ngữ: `[[Term]]` ở lần đầu trong hero, TL;DR, mỗi section, mỗi `details`, mỗi caption của hình. Không đặt trong code, công thức, nút, tiêu đề.

Tên chuẩn của các mục, giống nhau ở mọi trang trừ trang tóm tắt sách (trong ngoặc là `toc`):

- `Intuition: …` (`Intuition`)
- `How it works, step by step` (`How it works`)
- `Deep dive`
- `Common misconceptions` (`Misconceptions`)
- `Paper` hoặc `Papers`
- `Data tables`
- `Self-check`
- `Connections`
