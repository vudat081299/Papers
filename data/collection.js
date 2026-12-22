/* data/collection.js — danh mục các page của repo, trang chủ (index.html) dựng thẻ từ đây ([data-k-collection]).
   Thêm một page: thêm một mục vào pages. href tính từ gốc repo. title tiếng Anh; desc tiếng Việt, một câu, nói page dạy gì. */
window.HUB = {
  root: new URL('../', document.currentScript.src).href,
  pages: [
    {
      href: 'llm-foundations/',
      kind: 'Course · 10 chapters',
      title: 'LLM Foundations',
      desc: 'Hiểu LLM từ con số 0: từ một neuron tới Transformer, pre-training, RLHF — qua 10 bài báo nền tảng, có hình tương tác.',
      tags: ['Neural Network', 'Transformer', 'RLHF'],
      feature: true
    },
    {
      href: 'step-planner/',
      kind: 'Tool · Planner',
      title: 'Data Science Step Planner',
      desc: 'Chia dự án (ưu tiên dự án dữ liệu) thành bước và bước con, theo dõi trạng thái, hạn, tài liệu, bàn giao; xuất / nhập Markdown và JSON.',
      tags: ['Planning', 'Markdown', 'JSON']
    },
    {
      href: 'md-annotate/',
      kind: 'Tool · Annotation',
      title: 'Markdown Annotate',
      desc: 'Dán văn bản markdown, bôi đen từng đoạn để ghi nhận xét, rồi gom mọi nhận xét thành một prompt theo thứ tự trong văn bản.',
      tags: ['Markdown', 'Prompt', 'Review']
    },
    {
      href: 'masters-degree/class-schedule/',
      kind: 'Master\'s · Schedule',
      title: 'Class Schedule',
      desc: 'Lịch học cao học Khoa học dữ liệu: từng buổi của ba môn, ngày, giờ, phòng, giảng viên.',
      tags: ['Calendar', 'Courses']
    },
    {
      href: 'masters-degree/data-science-roadmap/data-science-roadmap.html',
      kind: 'Master\'s · Course',
      title: 'Data Science — Zero to Master\'s',
      desc: 'Lộ trình Data Science từ pandas, SQL, feature engineering tới transformer, sản phẩm thật và luận văn.',
      tags: ['pandas', 'SQL', 'Transformer']
    },
    {
      href: 'masters-degree/data-science-roadmap/roadmap.html',
      kind: 'Master\'s · Roadmap',
      title: 'Data Science Quick Roadmap',
      desc: 'Bản học nhanh của lộ trình Data Science: tóm tắt từng bài theo thứ tự học.',
      tags: ['Data Science', 'Summary']
    },
    {
      href: 'masters-degree/business-analytics/business-analytics.html',
      kind: 'Master\'s · Course notes',
      title: 'Business Data Analytics',
      desc: 'Ghi chép môn học: CRISP-DM, KPI, EDA, hồi quy, phân loại, phân cụm, chuỗi thời gian.',
      tags: ['CRISP-DM', 'KPI', 'Regression']
    },
    {
      href: 'masters-degree/business-analytics/fraud-detection-project.html',
      kind: 'Master\'s · Project',
      title: 'Fraud Detection',
      desc: 'Đồ án phát hiện gian lận thanh toán bằng máy học, từ đề bài, EDA tới kết quả mô hình.',
      tags: ['Classification', 'PaySim', 'EDA']
    },
    {
      href: 'masters-degree/data-management-visualization/data-management-visualization.html',
      kind: 'Master\'s · Course notes',
      title: 'Data Management and Visualization',
      desc: 'Ghi chép môn học: HDFS, OLAP, data lake, tiền xử lý, EDA, mã hoá thị giác, kể chuyện bằng dữ liệu.',
      tags: ['Data Lake', 'EDA', 'Visual Encoding']
    },
    {
      href: 'masters-degree/data-management-visualization/mock-exam.html',
      kind: 'Master\'s · Mock exam',
      title: 'Data Management Mock Exam',
      desc: 'Thi thử trắc nghiệm môn Data Management and Visualization.',
      tags: ['Multiple Choice', 'Review']
    },
    {
      href: 'masters-degree/data-management-visualization/sports-monitoring-build.html',
      kind: 'Master\'s · Project',
      title: 'Sports Monitoring',
      desc: 'Đồ án bốn câu hỏi trên 26 mùa Premier League, dùng ngoại lai, ANOM, CUSUM, SPRT trên lakehouse.',
      tags: ['Lakehouse', 'CUSUM', 'SPRT']
    },
    {
      href: 'masters-degree/big-data-storage-processing/big-data-storage-processing.html',
      kind: 'Master\'s · Course notes',
      title: 'Big Data Storage and Processing',
      desc: 'Ghi chép môn học: HDFS, NoSQL và CAP, Kafka, MapReduce, Spark, kiến trúc Lambda.',
      tags: ['HDFS', 'Kafka', 'Spark']
    },
    {
      href: 'masters-degree/system-analysis-design/social-housing-chatbot-project.html',
      kind: 'Master\'s · Project',
      title: 'Social Housing Chatbot',
      desc: 'Đồ án Phân tích thiết kế hệ thống: chatbot tư vấn nhà ở xã hội với RAG, cổng DLP, chấm điểm theo luật.',
      tags: ['RAG', 'UML', 'DLP']
    },
    {
      href: 'masters-degree/research-proposal-project/research-proposal-project.html',
      kind: 'Master\'s · Guide',
      title: 'Research & Thesis Guide',
      desc: 'Từ câu hỏi nghiên cứu, tổng quan tài liệu, so sánh mô hình tới viết sáu chương luận văn.',
      tags: ['Research', 'Thesis']
    },
    {
      href: 'masters-degree/thesis-topic-selector/thesis-topic-selector.html',
      kind: 'Master\'s · Tool',
      title: 'Thesis Topic Selector',
      desc: 'Bảng đề tài luận văn ứng viên, xếp theo tác động, độ khó và rủi ro dữ liệu.',
      tags: ['Thesis', 'Ranking']
    }
  ]
};
