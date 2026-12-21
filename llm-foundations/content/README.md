# `content/` — tư liệu của khoá

| File | Dùng để |
|---|---|
| `outline.md` | mục tiêu đầu ra, thứ tự, slug, tên chương |
| `sources.md` | nguồn của từng con số; trỏ tới `verify/` |
| `glossary.md` | nguồn sinh `../glossary.js` (`node llm-foundations/tools/build-glossary.cjs`) |
| `verify/` | biên bản đối chiếu bài báo |

Chữ của trang không nằm ở đây: sửa `../data/NN-slug.json` (định dạng `../../common/ui/CONTENT-SCHEMA.md`).
