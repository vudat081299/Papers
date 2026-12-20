# `llm-foundations/` — LLM Foundations

Khoá *Hiểu LLM từ con số 0*: 10 chương đi từ dễ tới khó, từ một nơ-ron tới Transformer, Pre-training, Scaling Laws, RLHF,
KV Cache, Quantization, MoE — dựa trên 10 bài báo nền tảng (1986 → 2022).

Live: <https://vudat081299.github.io/Papers/llm-foundations/>

## Cấu trúc

| Đường dẫn | Việc |
|---|---|
| `index.html` | trang khoá: lộ trình chương (dựng từ `course.js`), dòng thời gian bài báo |
| `chapters/NN-slug.html` | một chương một file, chép từ `../templates/chapter.html` |
| `glossary.html` | bảng mọi thuật ngữ, dựng từ glossary (không viết tay) |
| `course.js` | danh sách chương (`window.COURSE`): một nguồn cho lộ trình, menu Chapters, Previous / Next |
| `glossary.js` | thuật ngữ riêng của khoá (`window.GLOSSARY`), **sinh** từ `content/glossary.md` bằng `tools/build-glossary.cjs` |
| `js/chNN-<viz>.js` | JS của một hình tương tác trong chương NN, một hình một file |
| `css/` | CSS riêng của chương, chỉ khi không thể đưa vào kit (hiện trống) |
| `content/` | nội dung nguồn: `outline.md` (dàn ý, thứ tự chương, lý do gộp), `chapters/*.md`, `sources.md` (nguồn từng con số), `glossary.md` |
| `tools/` | `build-glossary.cjs` (sinh `glossary.js`), `check-glossary.cjs` (mọi `data-term` có trong glossary); sau này: script tính lại số |

Luật riêng: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md). Luật chung của repo: [`../CLAUDE.md`](../CLAUDE.md).

## Chạy

```bash
cd ..   # gốc repo
python3 -m http.server 8000      # mở http://localhost:8000/llm-foundations/
node tools/smoke.cjs llm-foundations/index.html llm-foundations/chapters/06-transformer.html
node llm-foundations/tools/build-glossary.cjs   # sau khi sửa content/glossary.md
node llm-foundations/tools/check-glossary.cjs   # mọi data-term có trong glossary
```

## Thêm hoặc dựng một chương

Làm theo mục "Chapter page recipe" trong [CLAUDE.md](CLAUDE.md). Chương mẫu: `chapters/06-transformer.html`.
