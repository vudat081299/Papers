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
| `glossary.js` | thuật ngữ riêng của khoá (`window.GLOSSARY`) |
| `content/` | nội dung nguồn: `outline.md` (dàn ý, thứ tự chương, lý do gộp), `chapters/*.md`, `sources.md` (nguồn từng con số), `glossary.md` |
| `tools/` | cổng kiểm riêng của khoá (tính lại số trong chương) |

Luật riêng: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md). Luật chung của repo: [`../CLAUDE.md`](../CLAUDE.md).

## Chạy

```bash
cd ..   # gốc repo
python3 -m http.server 8000      # mở http://localhost:8000/llm-foundations/
node tools/smoke.cjs llm-foundations/index.html llm-foundations/chapters/01-neural-network.html
```

## Thêm hoặc dựng một chương

1. Nội dung nguồn ở `content/chapters/NN-slug.md` (đã có dàn ý và lời giải thích theo lớp).
2. Chép `../templates/chapter.html` thành `chapters/NN-slug.html`, đổi `<title>`, hero, điền các mục theo đúng thứ tự trong file nội dung.
3. Mỗi thuật ngữ mới bọc `.term` và có mục trong `glossary.js`.
4. Trong `course.js`, đổi `ready: true` cho chương ấy (thẻ lộ trình và Previous / Next mới trỏ tới nó).
5. Chạy `node ../tools/smoke.cjs` qua HTTP; bấm thử mọi hình tương tác.
