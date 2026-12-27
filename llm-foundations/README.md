# `llm-foundations/` — LLM Foundations

Khoá *Hiểu LLM từ con số 0*: 10 chương đi từ dễ tới khó, từ một neuron tới Transformer, Pre-training, Scaling Laws, RLHF,
KV Cache, Quantization, MoE — dựa trên 10 bài báo nền tảng (1986 → 2022).

Live: <https://vudat081299.github.io/Papers/llm-foundations/>

## Cấu trúc

| Đường dẫn | Việc |
|---|---|
| `index.html` | trang khoá: lộ trình chương (dựng từ `course.js`), dòng thời gian bài báo |
| `chapters/NN-slug.html` | khung của một chương (chép từ `../common/ui/templates/chapter.html`); chữ nạp từ `data/NN-slug.json` |
| `data/NN-slug.json` | **chữ** của chương: mọi đoạn, bảng, quiz, thẻ bài báo, lời của hình (định dạng `../common/ui/CONTENT-SCHEMA.md`) |
| `data/home.json`, `data/glossary-page.json` | chữ của `index.html`, `glossary.html` |
| `glossary.html` | bảng mọi thuật ngữ, dựng từ glossary (không viết tay) |
| `course.js` | danh sách chương (`window.COURSE`): một nguồn cho lộ trình, menu Chapters, Previous / Next |
| `glossary.js` | thuật ngữ riêng của khoá (`window.GLOSSARY`), **sinh** từ `content/glossary.md` bằng `tools/build-glossary.cjs` |
| `js/chNN-<viz>.js` | JS của một hình tương tác trong chương NN, một hình một file: logic + nhãn điều khiển |
| `content/` | tư liệu để viết và kiểm chương: `outline.md` (dàn ý, thứ tự chương), `sources.md` (nguồn từng con số), `glossary.md` (thuật ngữ, nguồn sinh `glossary.js`), `verify/` (bằng chứng đối chiếu) |
| `tools/` | `build-glossary.cjs` (sinh `glossary.js`); `verify-numbers.py` (tính lại số của từng chương, phép tính ở `numbers/chNN.py`) |

Luật riêng: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md). Luật chung của repo: [`../CLAUDE.md`](../CLAUDE.md).

## Chạy

```bash
cd ..   # gốc repo
python3 -m http.server 8000      # mở http://localhost:8000/llm-foundations/
node tools/check.cjs llm-foundations/chapters/06-transformer.html
node llm-foundations/tools/build-glossary.cjs   # sau khi sửa content/glossary.md
python3 llm-foundations/tools/verify-numbers.py 06   # sau khi sửa số của chương 06; bỏ số chương: cả khoá
node common/ui/tools/lint.cjs                   # thuật ngữ có trong glossary, content tách khỏi code
```

## Thêm hoặc dựng một chương

Làm theo skill [`build-page`](../.claude/skills/build-page/SKILL.md) và mục Khung một chương trong [CLAUDE.md](CLAUDE.md).
