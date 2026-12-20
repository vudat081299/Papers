# `content/` — tư liệu của khoá

| File | Trạng thái |
|---|---|
| `chapters/*.md`, `00-home.md` | **Lưu trữ.** Bản nháp đã dùng để dựng trang lần đầu. Không còn là nguồn sự thật: chữ trên trang nằm ở `../data/*.json`. Không sửa file này để đổi trang; không cần đồng bộ ngược. |
| `outline.md` | Đang dùng: mục tiêu đầu ra, thứ tự, slug, tên chương. |
| `sources.md` | Đang dùng: nguồn của từng con số. |
| `glossary.md` | Đang dùng: nguồn sinh `../glossary.js` (`node llm-foundations/tools/build-glossary.cjs`). |
| `verify/` | Đang dùng: biên bản đối chiếu bài báo. |

Đổi chữ của một chương: sửa `../data/NN-slug.json` (định dạng `../../common/ui/CONTENT-SCHEMA.md`).
