# HANDOFF — data-management-visualization

Chỉ việc còn dở. Xong việc nào thì xoá nó khỏi đây.

## CHƯA LÀM

- Hình và panel chưa đạt luật biểu đồ của chính starter (`starter/docs/chart-rules.md`, bảng ở mục
  Check of the current CHARTS): 6 PNG ở `starter/results/fig/` và panel ở `starter/infra/superset/register.py` thiếu tiêu đề
  là câu trả lời, dòng nguồn, dòng nói độ bất định, nhãn số thật. Làm sau khi chủ trang chốt phạm vi.
- `starter/docs/data-freeze.md` chưa chốt xong: còn một lượt `make run` (cần Docker) cho thay đổi của BQ-4, rồi ghi id mới, cả ở `sources.md` và `data-model.md` cạnh nó.

## NỢ

- `starter/` không có lệnh xoá riêng trạng thái luồng (checkpoint, topic): hiện chỉ `make clean`.
  Giới hạn đã chấp nhận của hệ: `starter/report/limitations.md` (S-xx).

## CHỜ CHỦ TRANG

- Phạm vi đồ án: đề bài có bắt buộc dựng cả hệ kho dữ liệu trên Docker (lakehouse) và luồng dữ liệu trực tiếp (streaming)
  không? Chưa rõ thì hỏi giảng viên.
  - Vì sao hỏi: trang và `starter/` dồn phần lớn công vào hạ tầng và thống kê nâng cao; trực quan hoá, nửa môn học, lại
    mỏng nhất. Đề bài của nhóm (Part 1) chỉ ghi DuckDB; chỉ một bảng nháp của nhóm đòi lakehouse.
  - Có bắt: giữ hệ hiện tại, làm tiếp phần hình ở CHƯA LÀM.
  - Không bắt: chạy bằng `run_local` và DuckDB là đường chính, hệ Docker thành phụ lục gập, bỏ luồng và bước bảo trì bảng
    (`iceberg_maintenance`). Tầng Silver chỉ giữ một bản code (đang có hai: dbt và `silver.py`). Thống kê sâu đưa vào khối
    gập, phần luôn hiện của trang giảm từ khoảng 13.000 còn khoảng 8.000 chữ. Dồn công vào hình.
    Sửa `starter/` trước, rồi trang, rồi mẫu trong `step-planner/`; khoảng 2–4 phiên.
- Hỏi nhóm: có làm phần cầu thủ FPL không, và làm gì với xG bị sai? Nội dung: `starter/docs/scope.md`, O-01 và O-02.
- `project/data-handoff/` còn dùng không? Tài liệu nhóm (v0.7.0) đã có sổ nguồn, luật chất lượng, mô hình dữ liệu riêng, mã
  khác với gói này. Hết dùng thì xoá thư mục và dòng của nó trong `CLAUDE.md`.
- Hỏi giảng viên: hạn nộp, thời lượng demo, sản phẩm nộp (`starter/docs/scope.md`, bảng TBD).
