/* data/collection.js — danh mục các page của repo; trang chủ (index.html) dựng từ đây ([data-k-hub]).
   Thêm một page: thêm một mục vào pages, thế là xong (bố cục, bảng phím tắt tự tính). Thứ tự trong file là thứ tự trên trang.
   Bắt buộc: section (id trong sections) · href (tính từ gốc repo) · title, kind (tiếng Anh) · desc (tiếng Việt, một câu, nói page dạy gì)
   · hint (tiếng Việt, tối đa 22 ký tự, hiện dưới tên ở chế độ Simple: nhìn là biết bên trong có gì).
   Tuỳ chọn: short: tên ngắn trên ô (title dùng cho tìm kiếm, khung mô tả) · subject: môn, page cùng môn đứng chung nhóm
   · key: một chữ / số, không trùng, trừ v (đổi chế độ xem), đừng đổi phím cũ · icon: tên ở Kit.icon · keywords: từ khoá ẩn cho ô tìm
   · course: file course.js, để tìm được từng chương · feature: ô tối dẫn đầu mục, có thể kèm art (hình), tags · ready: false khi chưa mở được.
   Mục: subjects: tên ngắn của môn (tên đầy đủ hiện ở chế độ Detailed). */
window.HUB = {
  root: new URL('../', document.currentScript.src).href,
  sections: [
    { id: 'ai-foundations', title: 'AI Foundations', desc: 'Ý tưởng nền của AI, giải thích từ bài báo gốc.', keywords: 'trí tuệ nhân tạo artificial intelligence' },
    { id: 'master-courses', title: 'Master\'s Courses', desc: 'Lịch học, ghi chép, thi thử và đồ án cao học, xếp theo môn.', keywords: 'cao học thạc sĩ master degree môn học',
      subjects: { 'Data Management and Visualization': 'Data Management', 'Big Data Storage and Processing': 'Big Data', 'Business Data Analytics': 'Business Analytics', 'System Analysis and Design': 'System Design' } },
    { id: 'data-science-path', title: 'Data Science Path', desc: 'Lộ trình tự học tới trình độ thạc sĩ.', keywords: 'cao học thạc sĩ master degree khoa học dữ liệu' },
    { id: 'master-thesis', title: 'Master\'s Thesis', desc: 'Chọn đề tài, nghiên cứu, viết luận văn.', keywords: 'cao học thạc sĩ master degree luận văn' },
    { id: 'tools', title: 'Tools', desc: 'Công cụ chạy ngay trong trình duyệt.', keywords: 'công cụ app' }
  ],
  pages: [
    {
      section: 'ai-foundations',
      href: 'llm-foundations/',
      key: 'l',
      icon: 'course',
      kind: 'Course · 10 chapters',
      title: 'LLM Foundations',
      hint: 'Học LLM từ con số 0',
      desc: 'Hiểu LLM từ con số 0: từ một neuron tới Transformer, pre-training, RLHF — qua 10 bài báo nền tảng, có hình tương tác.',
      tags: ['Neural Network', 'Transformer', 'RLHF'],
      keywords: 'large language model mô hình ngôn ngữ lớn GPT ChatGPT attention deep learning học sâu mạng nơ-ron bài báo paper',
      course: 'llm-foundations/course.js',
      art: { kind: 'attention', tokens: ['Con', 'mèo', 'ngồi', 'trên', 'thảm', 'vì', 'nó', 'mệt'], from: 6, weights: [0.06, 0.6, 0.1, 0.03, 0.08, 0.04, 0, 0.12] },
      feature: true
    },
    {
      section: 'master-courses',
      subject: 'All Courses',
      href: 'masters-degree/class-schedule/',
      key: '1',
      icon: 'calendar',
      kind: 'Schedule',
      title: 'Class Schedule',
      hint: 'Ngày, giờ, phòng học',
      desc: 'Từng buổi học của ba môn: ngày, giờ, phòng, giảng viên.',
      tags: ['Calendar', 'Courses'],
      keywords: 'lịch học thời khoá biểu timetable khoa học dữ liệu'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/data-management-visualization.html',
      key: 'w',
      icon: 'notes',
      kind: 'Course notes',
      title: 'Data Management Course Notes',
      short: 'Course Notes',
      hint: 'Kho dữ liệu, biểu đồ',
      desc: 'HDFS, OLAP, data lake, tiền xử lý, EDA, mã hoá thị giác, kể chuyện bằng dữ liệu.',
      tags: ['Data Lake', 'EDA', 'Visual Encoding'],
      keywords: 'ghi chép quản lý và trực quan hoá dữ liệu data governance file system OLTP data warehouse kho dữ liệu data integration NiFi data quality OpenRefine feature engineering marks channels biểu đồ chart heatmap graph text visualization graphical perception map storytelling ôn thi'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/mock-exam.html',
      key: 'e',
      icon: 'exam',
      kind: 'Mock exam',
      title: 'Data Management Mock Exam',
      short: 'Mock Exam',
      hint: 'Thi thử trắc nghiệm',
      desc: 'Thi thử trắc nghiệm môn Data Management and Visualization.',
      tags: ['Multiple Choice', 'Review'],
      keywords: 'ôn thi đề thi quiz test câu hỏi'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/sports-monitoring-build.html',
      key: 'm',
      icon: 'project',
      kind: 'Project',
      title: 'Sports Monitoring',
      hint: 'Đồ án: bóng đá Anh',
      desc: 'Đồ án bốn câu hỏi trên 26 mùa Premier League bằng ANOM, CUSUM, SPRT trên lakehouse.',
      tags: ['Lakehouse', 'CUSUM', 'SPRT'],
      keywords: 'ngoại lai thể thao bóng đá football outlier detection Mahalanobis MCD Benjamini-Hochberg analysis of means Wald sports analytics Zenodo Wikipedia Iceberg Polaris Dagster dbt DuckDB Superset write-audit-publish data lineage data quality'
    },
    {
      section: 'master-courses',
      subject: 'Big Data Storage and Processing',
      href: 'masters-degree/big-data-storage-processing/big-data-storage-processing.html',
      key: 'o',
      icon: 'notes',
      kind: 'Course notes',
      title: 'Big Data Course Notes',
      short: 'Course Notes',
      hint: 'Hadoop, Kafka, Spark',
      desc: 'HDFS, NoSQL và CAP, Kafka, MapReduce, Spark, kiến trúc Lambda.',
      tags: ['HDFS', 'Kafka', 'Spark'],
      keywords: 'ghi chép dữ liệu lớn lưu trữ và xử lý Hadoop distributed file system DynamoDB Presto PageRank RDD Spark Streaming Lambda architecture MLlib K-means'
    },
    {
      section: 'master-courses',
      subject: 'Business Data Analytics',
      href: 'masters-degree/business-analytics/business-analytics.html',
      key: 'a',
      icon: 'notes',
      kind: 'Course notes',
      title: 'Business Analytics Course Notes',
      short: 'Course Notes',
      hint: 'KPI, hồi quy, phân cụm',
      desc: 'CRISP-DM, KPI, EDA, hồi quy, phân loại, phân cụm, chuỗi thời gian.',
      tags: ['CRISP-DM', 'KPI', 'Regression'],
      keywords: 'ghi chép phân tích dữ liệu kinh doanh classification clustering time series'
    },
    {
      section: 'master-courses',
      subject: 'Business Data Analytics',
      href: 'masters-degree/business-analytics/fraud-detection-project.html',
      key: 'f',
      icon: 'project',
      kind: 'Project',
      title: 'Fraud Detection',
      hint: 'Đồ án: chống gian lận',
      desc: 'Đồ án phát hiện gian lận thanh toán bằng máy học, từ đề bài, EDA tới kết quả mô hình.',
      tags: ['Classification', 'PaySim', 'EDA'],
      keywords: 'payment fraud machine learning học máy'
    },
    {
      section: 'master-courses',
      subject: 'System Analysis and Design',
      href: 'masters-degree/system-analysis-design/social-housing-chatbot-project.html',
      key: 's',
      icon: 'project',
      kind: 'Project',
      title: 'Social Housing Chatbot',
      short: 'Housing Chatbot',
      hint: 'Đồ án: tư vấn nhà ở',
      desc: 'Đồ án chatbot tư vấn nhà ở xã hội với RAG, cổng DLP, chấm điểm theo luật.',
      tags: ['RAG', 'UML', 'DLP'],
      keywords: 'phân tích thiết kế hệ thống rule-based scoring khoản vay loan test case'
    },
    {
      section: 'data-science-path',
      href: 'masters-degree/data-science-roadmap/data-science-roadmap.html',
      key: 'd',
      icon: 'course',
      kind: 'Course',
      title: 'Data Science — Zero to Master\'s',
      short: 'Zero to Master\'s',
      hint: 'Khoá tự học đầy đủ',
      desc: 'Lộ trình Data Science từ pandas, SQL, feature engineering tới transformer, sản phẩm thật và luận văn.',
      tags: ['pandas', 'SQL', 'Transformer'],
      keywords: 'roadmap Colab Python thesis defense'
    },
    {
      section: 'data-science-path',
      href: 'masters-degree/data-science-roadmap/roadmap.html',
      key: 'q',
      icon: 'route',
      kind: 'Roadmap',
      title: 'Data Science Quick Roadmap',
      short: 'Quick Roadmap',
      hint: 'Bản tóm tắt học nhanh',
      desc: 'Bản học nhanh của lộ trình Data Science: tóm tắt từng bài theo thứ tự học.',
      tags: ['Data Science', 'Summary'],
      keywords: 'ôn nhanh cheat sheet'
    },
    {
      section: 'master-thesis',
      href: 'masters-degree/research-proposal-project/research-proposal-project.html',
      key: 'r',
      icon: 'compass',
      kind: 'Guide',
      title: 'Research & Thesis Guide',
      short: 'Thesis Guide',
      hint: 'Cách làm luận văn',
      desc: 'Từ câu hỏi nghiên cứu, tổng quan tài liệu, so sánh mô hình tới viết sáu chương luận văn.',
      tags: ['Research', 'Thesis'],
      keywords: 'research question literature review model comparison proposal đề cương'
    },
    {
      section: 'master-thesis',
      href: 'masters-degree/thesis-topic-selector/thesis-topic-selector.html',
      key: 't',
      icon: 'select',
      kind: 'Selector',
      title: 'Thesis Topic Selector',
      short: 'Topic Selector',
      hint: 'So sánh, chọn đề tài',
      desc: 'Bảng đề tài luận văn ứng viên, xếp theo tác động, độ khó và rủi ro dữ liệu.',
      tags: ['Thesis', 'Ranking'],
      keywords: 'chọn đề tài impact difficulty risk'
    },
    {
      section: 'tools',
      href: 'step-planner/',
      key: '4',
      icon: 'plan',
      kind: 'Planner',
      title: 'Data Science Step Planner',
      short: 'Step Planner',
      hint: 'Lập kế hoạch dự án',
      desc: 'Chia dự án dữ liệu thành bước và bước con, theo dõi trạng thái, hạn, tài liệu, bàn giao.',
      tags: ['Planning', 'Markdown', 'JSON'],
      keywords: 'kế hoạch project plan CRISP-DM checklist tiến độ'
    },
    {
      section: 'tools',
      href: 'md-annotate/',
      key: '3',
      icon: 'comment',
      kind: 'Annotation',
      title: 'Markdown Annotate',
      hint: 'Ghi nhận xét văn bản',
      desc: 'Bôi đen từng đoạn markdown để ghi nhận xét, rồi gom mọi nhận xét thành một prompt.',
      tags: ['Markdown', 'Prompt', 'Review'],
      keywords: 'comment quote trích dẫn AI prompt'
    }
  ]
};
