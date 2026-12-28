/* pages/js/tennis-tracking-glossary.js — thuật ngữ riêng của page Tennis Tracking. Khuôn: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'f1-score': { en: 'F1 Score', vi: 'Điểm F1', short: 'Một con số từ 0 tới 1, gộp hai câu hỏi: có bỏ sót không, và có báo nhầm không. Chỉ cao khi cả hai đều tốt.', more: '$F_1 = 2PR/(P+R)$, P là tỷ lệ báo đúng, R là tỷ lệ tìm được. Có nhiều loại thì tính riêng từng loại rồi lấy trung bình.', aliases: ['F1'] },
  'p95': { en: 'p95', vi: 'Phân vị 95', short: '95 trong 100 lần đo có sai số không quá con số này. Nó cho biết những lần tệ thì tệ tới đâu.' },
  'core-ml': { en: 'Core ML', vi: 'Thư viện chạy model của Apple', short: 'Cách đưa một model đã dạy xong vào app để chạy ngay trên máy, không cần mạng.' },
  'core-motion': { en: 'Core Motion', vi: 'Thư viện đọc cảm biến chuyển động', short: 'Phần có sẵn của Apple để app đọc gia tốc, tốc độ xoay và tư thế của thiết bị.' },
  'watchconnectivity': { en: 'WatchConnectivity', vi: 'Kênh nối Watch và iPhone', short: 'Phần có sẵn của Apple để hai app trên Watch và iPhone gửi lời nhắn và file cho nhau.' },
  'workout-session': { en: 'Workout Session', vi: 'Phiên tập luyện', short: 'Báo cho Watch biết người dùng đang tập. Nhờ vậy app được chạy tiếp và đọc cảm biến khi màn hình đã tắt.' },
  'clock-drift': { en: 'Clock Drift', vi: 'Độ trôi đồng hồ', short: 'Hai đồng hồ chạy nhanh chậm khác nhau một chút, nên khớp lúc đầu rồi vẫn lệch dần.' },
  'homography': { en: 'Homography', vi: 'Phép đổi mặt phẳng', short: 'Phép tính đổi một điểm trên ảnh thành một điểm trên mặt sân. Chỉ đúng cho những gì nằm sát mặt sân.', more: 'Là ma trận 3 × 3, có 8 ẩn số, mỗi cặp điểm cho 2 phương trình nên cần ít nhất 4 cặp.' },
  'eda': { en: 'EDA', vi: 'Khám phá dữ liệu', short: 'Exploratory Data Analysis: vẽ và đếm để hiểu dữ liệu trước khi dạy model.' },
  '1d-cnn': { en: '1D CNN', vi: 'Mạng tích chập một chiều', short: 'Mạng neuron trượt các khuôn nhỏ dọc theo thời gian để tìm những đoạn tín hiệu quen thuộc, như lúc vung vợt.' },
  'extra-trees': { en: 'Extra Trees', vi: 'Nhóm cây quyết định bỏ phiếu', short: 'Model đơn giản gồm nhiều cây câu hỏi có – không, chọn ngẫu nhiên, về vài con số tóm tắt của cú như đỉnh hay trung bình. Cả nhóm cây bỏ phiếu để gọi tên cú.' },
  'data-leakage': { en: 'Data Leakage', vi: 'Rò rỉ dữ liệu', short: 'Thông tin của bài thi lọt vào phần dạy, nên điểm thi cao giả. Ví dụ: cú của cùng một buổi nằm ở cả hai bên.' },
  'leave-one-person-out': { en: 'Leave-One-Person-Out', vi: 'Giữ lại từng người để thi', short: 'Dạy model bằng mọi người trừ một người, rồi thi trên đúng người đó. Lặp lại cho từng người.' },
  'logistic-regression': { en: 'Logistic Regression', vi: 'Hồi quy logistic', short: 'Cách ước lượng khả năng một việc xảy ra (cú hỏng) từ nhiều yếu tố cùng lúc, và cho biết riêng từng yếu tố ảnh hưởng bao nhiêu.', more: '$p = 1/(1+e^{-(b_0+b_1x_1+\\dots)})$. Hệ số $b_1$ dương: yếu tố $x_1$ làm khả năng hỏng tăng, khi các yếu tố khác giữ nguyên.' },
  'kalman-filter': { en: 'Kalman Filter', vi: 'Bộ lọc Kalman', short: 'Cách làm mượt chuỗi vị trí bị rung: đoán chỗ kế tiếp từ vận tốc hiện tại, rồi chỉnh theo vị trí vừa đo được.', more: 'Xử lý sau buổi nên chạy thêm một lượt ngược thời gian (Rauch–Tung–Striebel) cho chính xác hơn.' },
  'confidence-interval': { en: 'Confidence Interval', vi: 'Khoảng tin cậy', short: 'Khoảng giá trị hợp lý của con số cần tìm. Dữ liệu càng ít thì khoảng càng rộng, tức là càng chưa chắc.' },
  'permutation-test': { en: 'Permutation Test', vi: 'Kiểm định hoán vị', short: 'Xáo nhãn “cách cũ / cách mới” thật nhiều lần để xem chênh lệch thật có dễ xảy ra do may rủi không.' }
});
