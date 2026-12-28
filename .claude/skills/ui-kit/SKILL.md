---
name: ui-kit
description: >-
  Vẽ hình và làm giao diện bằng UI Kit (common/ui/) của repo Papers. Gọi TRƯỚC khi viết HTML, CSS, SVG hay JS của hình.
  Dùng khi được nhờ vẽ, minh hoạ, trực quan hoá, làm biểu đồ, sơ đồ, hình động, mô phỏng, hình tương tác, đổi giao diện,
  thêm hoặc sửa component, kể cả câu ngắn như "vẽ cái này", "minh hoạ các bước", "thêm chart", "làm animation"
  (draw, illustrate, visualize, chart, graph, plot, diagram, flowchart, timeline, SVG, animation, simulation, interactive figure,
  UI, restyle, add or edit a component).
  Trong repo này dùng thay cho dataviz, web-builder, cashy-ui, create-visual-explainer: chúng mang màu, class và bố cục khác.
  Không dùng cho trang cũ của step-planner/, md-annotate/, masters-degree/, cho code app ở tennis-tracking/, hay khi chỉ sửa chữ.
---

# UI Kit: đường đi

File này chỉ chỉ đường. Luật và cách làm nằm ở các file dưới; đừng làm theo trí nhớ. Lệnh và đường dẫn tính từ gốc repo.

1. Đọc `common/ui/CLAUDE.md`.
2. Mở file theo việc:

| Việc | Đọc |
|---|---|
| Vẽ, sửa một hình; làm chuyển động | `common/ui/FIGURE-GUIDE.md` |
| Thêm, sửa component của kit, bộ ngành | `common/ui/COMPONENT-GUIDE.md` |
| Hình hoặc giao diện nằm trên một trang | thêm skill `build-page`: chỗ đặt file, content tách khỏi code, ngôn ngữ |

3. Tìm cái có sẵn trước khi viết, ở cả bộ chung lẫn bộ ngành: `node common/ui/tools/kit-catalog.cjs --find '<từ khoá Việt hoặc Anh>'`.
4. Với hình, trả lời trước khi vẽ: hình trả lời câu hỏi nào; loại hình nào; tĩnh, từng bước, thanh trượt hay Play; vì sao.
5. Làm hết mục Xong khi của file đã đọc, và mở ảnh ra xem.
