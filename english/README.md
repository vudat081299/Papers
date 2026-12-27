# `english/` — English From the Ground Up

Khoá tiếng Anh cho người học cao học: từ vựng, câu, động từ, rồi đọc bài báo, viết luận văn, email và trình bày. Tám chương, lịch học, bảng tra, và bảng 2,415 câu để học rồi kiểm tra.

Live: <https://vudat081299.github.io/Papers/english/>

## Cấu trúc

| Đường dẫn | Việc |
|---|---|
| `index.html` | trang khoá: chọn đường đi, lộ trình chương (dựng từ `course.js`) |
| `chapters/NN-slug.html` | khung một chương; chữ ở `data/NN-slug.json` |
| `plan.html` | lịch 30 ngày, 12 tháng, nhật ký đo |
| `reference.html` | bảng tra: lỗi, từ dễ lẫn, khung câu, động từ |
| `sentences.html` | Sentence bank: Study (bảng câu kèm từ, ngữ pháp) và Test (dịch Việt → Anh, máy chấm) |
| `glossary.html` | bảng thuật ngữ, dựng từ `glossary.js` |
| `course.js`, `glossary.js` | danh sách chương; thuật ngữ riêng của khoá |
| `data/*.json` | chữ của từng trang; `sentences.json` là file sinh |
| `js/` | một hình một file (`chNN-<viz>.js`, `plan-…`); `sentences-*.js` là app của Sentence bank |
| `css/sentences.css` | CSS riêng của Sentence bank |
| `content/` | `sentences.md` (bộ câu), `sentence-notes.txt` (từ và khuôn ngữ pháp của từng câu) |
| `tools/` | `build-sentences.py` (sinh `sentences.json`), `grammar_groups.py` (xếp khuôn câu vào nhóm ngữ pháp), `test-score.cjs` (thử thuật toán chấm) |

Luật riêng: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md). Luật chung: [`../CLAUDE.md`](../CLAUDE.md).

## Chạy

```bash
python3 -m http.server 8000                    # ở gốc repo, mở http://localhost:8000/english/
node tools/check.cjs english/plan.html
python3 english/tools/build-sentences.py       # sau khi sửa content/
node english/tools/test-score.cjs              # sau khi sửa js/sentences-score.js
```
