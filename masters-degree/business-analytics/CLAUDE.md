# `masters-degree/business-analytics/` — môn Business Data Analytics

Hai trang HTML tự chứa (CSS, JS nằm trong file), không build, mở thẳng là chạy.

| File | Là gì |
|---|---|
| `business-analytics.html` | trang học cả môn: bốn tầng phân tích, CRISP-DM, KPI tree, chất lượng dữ liệu và feature engineering, EDA, hồi quy, đánh giá phân loại, phân cụm, chuỗi thời gian, dự án môn học, bài tập kèm lời giải |
| `fraud-detection-project.html` | giải thích đồ án môn, đọc trước khi thuyết trình: phát hiện gian lận trên PaySim cộng các đặc trưng tổng hợp, từ đề bài, EDA tới kết quả mô hình |

- Chỉ nạp font Google; `business-analytics.html` nạp thêm KaTeX từ jsDelivr.
- Theme và tiến độ đọc lưu ở `localStorage`, mỗi trang một bộ khoá.
- Có mục trên trang chủ (mục Master's Courses).
- `fraud-detection-project.html` link tới `../data-science-roadmap/data-science-roadmap.html#/d-data`.
- Đổi tên hay dời một trang thì `grep -rn '<tên file>'` cả repo và sửa mọi chỗ trỏ tới nó.
- Không có cổng riêng. Kiểm, từ gốc repo: `node tools/check.cjs masters-degree/business-analytics/<trang>`.
