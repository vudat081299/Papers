# Papers

Trang tự học AI, data science, khoa học, tư duy, ngôn ngữ, bếp, giải thích lại cho dễ hiểu: học sinh phổ thông đọc lớp đầu là hiểu, người đã biết kéo xuống,
mở khối gập, mở popup để đọc chi tiết. Có hình tương tác, công thức, bảng tra.

Live: <https://vudat081299.github.io/Papers/>

## Cấu trúc

- `index.html`, `data/collection.js`: trang chủ và danh mục page.
- `llm-foundations/`, `english/`, `cooking/`, `pages/`: các page học và công cụ. `step-planner/`, `md-annotate/`, `masters-degree/`: app và trang độc lập.
- `tennis-tracking/`: code app Watch, iPhone và phần phân tích của page Tennis Tracking.
- `common/ui/`: UI Kit dùng chung, chép riêng ra dùng được ([README](common/ui/README.md), [trang mẫu](https://vudat081299.github.io/Papers/common/ui/kit.html)).

Bản đồ, luật chung, mỗi file md dùng để làm gì: [CLAUDE.md](CLAUDE.md). Cách thêm và sửa một page: [skill build-page](.claude/skills/build-page/SKILL.md).

## Chạy ở máy

```bash
python3 -m http.server 8000        # ở gốc repo, rồi mở http://localhost:8000/
```

Không có bước build. Chữ của trang nằm ở file JSON nên phải mở qua HTTP; `file://` chỉ hiện hướng dẫn.

## Kiểm

```bash
node common/ui/tools/lint.cjs      # vài giây: cú pháp, link, content tách khỏi code, glossary
node tools/check.cjs               # các trang bị ảnh hưởng bởi phần chưa push, đo trên trình duyệt
node tools/check.cjs --all --quick # mọi trang, mọi script kiểm; mất vài phút
```

Cần Node; `check.cjs` cần thêm Playwright (Chromium). Tuỳ chọn khác: ghi chú đầu mỗi file trong `tools/`, `common/ui/tools/`.

## Deploy

GitHub Pages phục vụ thẳng nhánh, không build: Settings → Pages → Source = *Deploy from a branch*, chọn nhánh
`main` và thư mục `/ (root)`.
File `.nojekyll` ở gốc để Pages không chạy Jekyll. Mọi đường dẫn là tương đối, nên site chạy đúng dưới `/Papers/`.
