/* data/collection.js — danh mục các page của repo; trang chủ (index.html) dựng từ đây ([data-k-hub]).
   Thêm một page: thêm một mục vào pages, thế là xong (số thứ tự, số đếm, mục lục, bảng phím tắt tự tính). Thứ tự trong file là thứ tự trên trang.
   Page, bắt buộc: section (id trong sections) · href (tính từ gốc repo) · title, kind (tiếng Anh) · desc (tiếng Việt, một hai câu, nói page dạy gì)
   · hint (tiếng Việt, tối đa 22 ký tự, đứng cùng dòng với tên ở chế độ Simple: nhìn là biết bên trong có gì).
   Tuỳ chọn: short: tên ngắn trên hàng, là một phần của title (title dùng cho tìm kiếm, khung mô tả) · subject: môn, page cùng môn đứng chung nhóm
   · key: một chữ / số, không trùng, trừ v (đổi chế độ xem), đừng đổi phím cũ · tags, keywords: từ khoá ẩn cho ô tìm
   · course: file course.js, để tìm được từng chương
   · cover: bìa ở mục dạng kệ sách { by: tác giả, tone, art } (tone, art: ghi chú đầu common/ui/js/components/cover.js) · art: hình dưới hàng (caption hiện ở chế độ Detailed) · ready: false khi chưa mở được.
   Danh sách ẩn (hold): page không muốn bày trên trang chủ. Chỉ hiện khi bấm ? (Shift + /) hoặc gõ đúng ? vào ô tìm; ai có link vẫn mở được.
     Mục: href, title (tiếng Anh), hint (một câu tiếng Việt), thumb (tên hình nhỏ của kit); không có section, key.
     Tên thumb: giá trị data-thumb của các ô trong common/ui/kit.html, hình vẽ ở common/ui/js/components/ui-thumbs.js và gallery-thumbs.js.
   Khu (zones): nhóm các mục; khu đầu nằm trong khung xanh. title tiếng Anh, desc tiếng Việt. Mục (sections): zone: id của khu chứa nó; shelf: true thì bày thành kệ sách; wide: true thì chạy hết bề ngang, page xếp ba cột.
   Page mới: chọn mục có sẵn hợp nhất. Chỉ thêm mục khi chủ đề không thuộc mục nào và sẽ còn page cùng loại; chưa chắc thì hỏi chủ trang.
   Khu 'coursework' chỉ cho việc của chương trình cao học (môn, luận văn), khu 'beyond-class' cho phần tự học: hai hàng ba mục, rồi Cooking và kệ sách chạy hết bề ngang. Thêm mục là lệch hàng: xem lại trang chủ ở 1280px và 390px. Không thêm khu. */
window.HUB = {
  root: new URL('../', document.currentScript.src).href,
  zones: [
    { id: 'coursework', title: 'Master\'s Program', desc: 'Môn học và luận văn cao học' },
    { id: 'beyond-class', title: 'Beyond class', desc: 'Khoá tự học, công cụ và sách' }
  ],
  sections: [
    { id: 'master-courses', zone: 'coursework', title: 'Courses', desc: 'Lịch học, ghi chép, thi thử và đồ án, xếp theo môn.', keywords: 'cao học thạc sĩ master degree môn học coursework' },
    { id: 'master-thesis', zone: 'coursework', title: 'Thesis', desc: 'Chọn đề tài, nghiên cứu, viết luận văn.', keywords: 'cao học thạc sĩ master degree luận văn' },
    { id: 'data-science-ai', zone: 'beyond-class', title: 'Data Science & AI', desc: 'Khoá tự học từ con số 0.', keywords: 'khoa học dữ liệu trí tuệ nhân tạo artificial intelligence cao học' },
    { id: 'science', zone: 'beyond-class', title: 'Science', desc: 'Hoá học, vật lý, mật mã, dạy lại từ số không.', keywords: 'khoa học tự nhiên hoá học vật lý mật mã' },
    { id: 'thinking', zone: 'beyond-class', title: 'Thinking & Speaking', desc: 'Lập luận, trình bày và hiểu tâm trí mình.', keywords: 'tư duy lập luận giao tiếp tâm lý thuyết trình' },
    { id: 'english', zone: 'beyond-class', title: 'English', desc: 'Đọc, viết học thuật và luyện dịch câu.', keywords: 'tiếng Anh ngoại ngữ luyện câu' },
    { id: 'money-music', zone: 'beyond-class', title: 'Money & Music', desc: 'Kinh tế, đầu tư và piano jazz.', keywords: 'kinh tế tài chính đầu tư âm nhạc jazz piano economics finance music' },
    { id: 'tools', zone: 'beyond-class', title: 'Tools', desc: 'Công cụ chạy ngay trong trình duyệt.', keywords: 'công cụ app' },
    { id: 'cooking', zone: 'beyond-class', title: 'Cooking', wide: true, desc: 'Món Việt, Hàn, Âu và kiến thức bếp nằm dưới chúng.', keywords: 'nấu ăn công thức món ăn bếp recipes food' },
    { id: 'books', zone: 'beyond-class', title: 'Book Summaries', shelf: true, desc: 'Đọc một trang thay một cuốn: giữ lập luận, ví dụ và chỗ sách bị phản biện.', keywords: 'sách tóm tắt book summary đọc sách kệ sách' }
  ],
  hold: {
    title: 'Reserved',
    pages: [
      { href: 'pages/hidden-curriculum.html', title: 'Hidden Curriculum', thumb: 'trade-off',
        hint: 'Luật về tiền, nghề, lòng người, quyền lực, yêu đương; mỗi luật có nhãn độ tin' },
      { href: 'pages/tennis-fake-iphone.html', title: 'Fake iPhone', thumb: 'chart-line', hint: 'Gửi cú tennis thật, rút ngẫu nhiên, lên máy chủ để thử Tennis Dashboard' },
      { href: 'pages/tennis-tracking-pitch.html', title: 'Tennis Tracking Pitch', thumb: 'chart-bar', hint: 'App làm được gì, người chơi nhận được gì, kiếm tiền ra sao, cần thử gì tiếp' }
    ]
  },
  pages: [
    {
      section: 'master-courses',
      subject: 'This Semester',
      href: 'masters-degree/class-schedule/',
      key: '1',
      kind: 'Schedule',
      title: 'Class Schedule',
      hint: 'Ngày, giờ, phòng học',
      desc: 'Lịch ba môn trong học kỳ này: Big Data, Data Management and Visualization, Khởi nghiệp số. Có giờ, phòng, giảng viên từng buổi.',
      tags: ['Calendar', 'Courses'],
      keywords: 'lịch học thời khoá biểu timetable khoa học dữ liệu'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/data-management-visualization.html',
      key: 'w',
      kind: 'Course notes',
      title: 'Data Management & Visualization Course Notes',
      short: 'Course Notes',
      hint: 'Kho dữ liệu, biểu đồ',
      desc: 'Ghi chép cả môn để học và ôn thi: nửa đầu về lưu trữ, làm sạch dữ liệu; nửa sau về chọn biểu đồ và kể chuyện bằng dữ liệu.',
      tags: ['Data Lake', 'EDA', 'Visual Encoding'],
      keywords: 'ghi chép quản lý và trực quan hoá dữ liệu data governance file system OLTP data warehouse kho dữ liệu data integration NiFi data quality OpenRefine feature engineering marks channels biểu đồ chart heatmap graph text visualization graphical perception map storytelling ôn thi Data Management Course Notes HDFS OLAP tiền xử lý mã hoá thị giác kể chuyện'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/mock-exam.html',
      key: 'e',
      kind: 'Mock exam',
      title: 'Data Management & Visualization Mock Exam',
      short: 'Mock Exam',
      hint: '10 đề, có lời giải',
      desc: '10 đề trắc nghiệm tiếng Anh, mỗi đề 100 câu, hoặc luyện theo chương. Nộp bài là có điểm và lời giải tiếng Việt.',
      tags: ['Multiple Choice', 'Review'],
      keywords: 'ôn thi đề thi quiz test câu hỏi Data Management Mock Exam thi thử'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'masters-degree/data-management-visualization/sports-monitoring-build.html',
      key: 'm',
      kind: 'Project',
      title: 'Premier League Monitoring Project',
      short: 'Premier League',
      hint: 'Đồ án: bóng đá Anh',
      desc: 'Hướng dẫn làm đồ án: dựng lakehouse cho 26 mùa bóng đá Anh, rồi dùng thống kê tìm trận, trọng tài và phong độ bất thường.',
      tags: ['Lakehouse', 'CUSUM', 'SPRT'],
      keywords: 'ngoại lai thể thao bóng đá football outlier detection Mahalanobis MCD Benjamini-Hochberg analysis of means Wald sports analytics Zenodo Wikipedia Iceberg Polaris Dagster dbt DuckDB Superset write-audit-publish data lineage data quality Sports Monitoring ANOM Premier League lợi thế sân nhà bốn câu hỏi'
    },
    {
      section: 'master-courses',
      subject: 'Data Management and Visualization',
      href: 'pages/epl-data-thinking.html',
      key: 'h',
      kind: 'Walkthrough',
      title: 'Inside a Data Scientist\'s Head',
      short: 'Data Scientist\'s Head',
      hint: 'Từ file thô ra số',
      desc: 'Đi theo từng câu tự hỏi của người làm dữ liệu trên 26 mùa Ngoại hạng Anh: mở file 85 cột, bôi đỏ cột sai, sửa, rồi mới tính.',
      tags: ['Data Quality', 'EDA', 'Premier League'],
      keywords: 'tư duy dữ liệu làm sạch data cleaning cột sai bóng đá anh quarantine gold dashboard ds head'
    },
    {
      section: 'master-courses',
      subject: 'Big Data Storage and Processing',
      href: 'masters-degree/big-data-storage-processing/big-data-storage-processing.html',
      key: 'o',
      kind: 'Course notes',
      title: 'Big Data Course Notes',
      short: 'Course Notes',
      hint: 'Hadoop, Kafka, Spark',
      desc: 'Ghi chép cả môn theo thứ tự slide: lưu dữ liệu trên nhiều máy (HDFS, NoSQL), truyền bằng Kafka, xử lý bằng MapReduce và Spark.',
      tags: ['HDFS', 'Kafka', 'Spark'],
      keywords: 'ghi chép dữ liệu lớn lưu trữ và xử lý Hadoop distributed file system DynamoDB Presto PageRank RDD Spark Streaming Lambda architecture MLlib K-means NoSQL CAP kiến trúc Lambda'
    },
    {
      section: 'master-courses',
      subject: 'Big Data Storage and Processing',
      href: 'masters-degree/big-data-storage-processing/football-data-platform.html',
      key: 'k',
      kind: 'Project',
      title: 'Football Data Platform Project',
      short: 'Football Data',
      hint: 'Đồ án: cụm bóng đá',
      desc: 'Kể lại cả đồ án: dựng cụm Hadoop, Spark, Kafka, Cassandra trên 13.9 triệu sự kiện bóng đá để trả lời năm câu hỏi của ban huấn luyện. Có số đo, lỗi thật và câu hỏi bảo vệ.',
      tags: ['Spark', 'Kafka', 'Lambda'],
      keywords: 'đồ án dữ liệu lớn bóng đá HDFS YARN MapReduce Cassandra Trino Structured Streaming watermark StatsBomb EDA dashboard Leicester pressing phạt góc football big data project'
    },
    {
      section: 'master-courses',
      subject: 'Business Data Analytics',
      href: 'masters-degree/business-analytics/business-analytics.html',
      key: 'a',
      kind: 'Course notes',
      title: 'Business Analytics Course Notes',
      short: 'Course Notes',
      hint: 'KPI, hồi quy, phân cụm',
      desc: 'Ghi chép cả môn: từ câu hỏi kinh doanh, KPI, EDA tới hồi quy, phân cụm và chuỗi thời gian. Có 16 bài tập kèm lời giải.',
      tags: ['CRISP-DM', 'KPI', 'Regression'],
      keywords: 'ghi chép phân tích dữ liệu kinh doanh classification clustering time series CRISP-DM phân loại'
    },
    {
      section: 'master-courses',
      subject: 'Business Data Analytics',
      href: 'masters-degree/business-analytics/fraud-detection-project.html',
      key: 'f',
      kind: 'Project',
      title: 'Payment Fraud Detection Project',
      short: 'Fraud Detection',
      hint: 'Đồ án: chống gian lận',
      desc: 'Giải thích đồ án tìm giao dịch gian lận trên dữ liệu mô phỏng, từ đề bài, EDA tới kết quả mô hình. Không cần đọc code.',
      tags: ['Classification', 'PaySim', 'EDA'],
      keywords: 'payment fraud machine learning học máy phát hiện gian lận thanh toán bằng máy học PaySim'
    },
    {
      section: 'master-courses',
      subject: 'System Analysis and Design',
      href: 'masters-degree/system-analysis-design/social-housing-chatbot-project.html',
      key: 's',
      kind: 'Project',
      title: 'Social Housing Chatbot Project',
      short: 'Housing Chatbot',
      hint: 'Đồ án: tư vấn nhà ở',
      desc: 'Giải thích bản thiết kế chatbot hỏi đáp về nhà ở xã hội: RAG, bảo mật, UML, kiểm thử. Trang để đọc, không có chatbot để dùng thử.',
      tags: ['RAG', 'UML', 'DLP'],
      keywords: 'phân tích thiết kế hệ thống rule-based scoring khoản vay loan test case tư vấn nhà ở xã hội cổng DLP chấm điểm theo luật'
    },
    {
      section: 'master-thesis',
      href: 'masters-degree/thesis-topic-selector/thesis-topic-selector.html',
      key: 't',
      kind: 'Topic list',
      title: 'Thesis Topic Selector',
      short: 'Topic Selector',
      hint: 'Gần 200 đề tài để lọc',
      desc: 'Gần 200 đề tài luận văn Data Science, lọc theo lĩnh vực, tác động, độ khó và rủi ro dữ liệu. Hợp khi chưa có đề tài.',
      tags: ['Thesis', 'Ranking'],
      keywords: 'chọn đề tài impact difficulty risk Selector so sánh ứng viên bảng xếp hạng'
    },
    {
      section: 'master-thesis',
      href: 'pages/thesis-decision.html',
      key: 'n',
      kind: 'Report',
      title: 'Thesis Decision Report',
      short: 'Decision Report',
      hint: 'Đề tài và kế hoạch',
      desc: 'Báo cáo chốt đề tài luận văn: chọn đề tài nào và vì sao, bộ mô hình nên dùng, kế hoạch 12 tháng, khi nào thì dừng, kèm số liệu chạy thử.',
      tags: ['Forecasting', 'Research design', 'Thesis plan'],
      keywords: 'báo cáo quyết định chốt đề tài luận văn bán lẻ ngày bán 0 ngày hết hàng stockout sMAPE WAPE ARIMA Prophet LSTM LightGBM M5 VN1 FreshRetailNet kế hoạch 12 tháng bài báo hội nghị'
    },
    {
      section: 'master-thesis',
      href: 'pages/paper-topics.html',
      key: 'j',
      kind: 'Topic list',
      title: 'Paper Topics',
      hint: 'Đề tài viết paper',
      desc: 'Đề tài paper khoa học dữ liệu làm một mình được, dữ liệu tải thẳng. Mỗi đề tài có câu hỏi, dữ liệu, bài gần nhất, rủi ro và ý kiến phản biện; tìm và lọc được.',
      tags: ['Papers', 'Ranking'],
      keywords: 'chọn đề tài bài báo nghiên cứu paper topic dữ liệu công khai phản biện xếp hạng benchmark iOS toán thống kê machine learning'
    },
    {
      section: 'master-thesis',
      href: 'pages/victsd-leakage.html',
      kind: 'Report',
      title: 'ViCTSD Leakage',
      hint: 'Đề tài kể từ đầu',
      desc: 'Giải thích trọn một đề tài paper: bộ bình luận tiếng Việt ViCTSD để cùng một bài báo ở cả phần học lẫn phần chấm. Có số đo, hình kéo thử, kế hoạch và có nên chọn không.',
      tags: ['Papers', 'Data leakage', 'NLP'],
      keywords: 'đề tài bài báo paper ViCTSD VnExpress bình luận độc hại toxic constructive rò rỉ dữ liệu chia theo bài báo group split tiêu đề macro F1 AUC ICC PhoBERT E5 TF-IDF phản biện kế hoạch One Million Posts'
    },
    {
      section: 'master-thesis',
      href: 'pages/phone-elo-ranking.html',
      kind: 'Report',
      title: 'Phone Elo Ranking',
      hint: 'Đề tài hạng 1',
      desc: 'Giải thích trọn một đề tài paper: đổi số đo tốc độ điện thoại thành trận đấu làm khoảng tin cậy sai bao nhiêu. Có công thức, mô phỏng, số đo thật, hình kéo thử, kế hoạch và có nên chọn không.',
      tags: ['Papers', 'Statistics', 'Benchmark'],
      keywords: 'đề tài bài báo paper Elo Bradley–Terry Glicko-2 RD bảng xếp hạng điện thoại iPhone leaderboard khoảng tin cậy độ phủ bootstrap Wilcoxon log tỉ số WhisperKit PocketPal Wainer JMLR phản biện kế hoạch NEW-15'
    },
    {
      section: 'master-thesis',
      href: 'masters-degree/research-proposal-project/research-proposal-project.html',
      key: 'r',
      kind: 'Guide',
      title: 'Research & Thesis Guide',
      short: 'Thesis Guide',
      hint: 'Cách làm luận văn',
      desc: 'Biến một project thành luận văn, từ câu hỏi nghiên cứu tới phản biện, qua ví dụ dự báo nhu cầu bán lẻ (M5). Hợp khi đã có đề tài.',
      tags: ['Research', 'Thesis'],
      keywords: 'research question literature review model comparison proposal đề cương viva phản biện dự báo nhu cầu bán lẻ M5 forecasting tổng quan tài liệu so sánh mô hình kiểm định viết sáu chương luận văn'
    },
    {
      section: 'data-science-ai',
      href: 'masters-degree/data-science-roadmap/data-science-roadmap.html',
      key: 'd',
      kind: 'Course',
      title: 'Data Science Course: Zero to Master\'s',
      short: 'Zero to Master\'s',
      hint: 'Khoá tự học đầy đủ',
      desc: 'Khoá tự học 84 bài, từ pandas, SQL tới machine learning, deep learning và luận văn, xoay quanh một dự án phát hiện gian lận.',
      tags: ['pandas', 'SQL', 'Transformer'],
      keywords: 'roadmap Colab Python thesis defense Data Science — Zero to Master\'s lộ trình feature engineering transformer sản phẩm thật'
    },
    {
      section: 'data-science-ai',
      href: 'masters-degree/data-science-roadmap/roadmap.html',
      key: 'q',
      kind: 'Roadmap',
      title: 'Data Science Quick Roadmap',
      short: 'Quick Roadmap',
      hint: 'Bản tóm tắt học nhanh',
      desc: 'Bản tóm tắt khoá Zero to Master\'s: 65 bước chính, mở được đủ 84. Mỗi bước có ý chính, tiêu chí đạt, hầu hết kèm hình hoặc ví dụ.',
      tags: ['Data Science', 'Summary'],
      keywords: 'ôn nhanh xem trước tóm tắt từng bài cheat sheet lộ trình thứ tự học'
    },
    {
      section: 'data-science-ai',
      href: 'pages/probability-statistics.html',
      key: 'p',
      kind: 'Visual lab',
      title: 'Probability & Statistics Visual Lab',
      short: 'Probability & Statistics',
      hint: 'Học bằng biểu đồ',
      desc: 'Xác suất thống kê qua 73 bài, mỗi bài một biểu đồ kéo thử: từ xác suất cơ bản, phân phối, EDA tới kiểm định và đánh giá mô hình.',
      tags: ['Bayes', 'Hypothesis Testing', 'ROC'],
      keywords: 'xác suất thống kê toán math PMF PDF CDF histogram KDE box plot lag plot ACF Q-Q plot contour CLT bootstrap confidence interval khoảng tin cậy t-test ANOVA Chi-square A/B test p-value kiểm định giả thuyết confusion matrix TP FP TN FN precision recall calibration mô phỏng simulation'
    },
    {
      section: 'data-science-ai',
      href: 'llm-foundations/',
      key: 'l',
      kind: 'Course · 10 chapters',
      title: 'LLM Foundations',
      hint: 'Học LLM từ con số 0',
      desc: 'Khoá học 10 chương về mô hình ngôn ngữ lớn (LLM), từ một neuron tới Transformer và RLHF. Dựa trên bài báo gốc, có hình tương tác.',
      tags: ['Neural Network', 'Transformer', 'RLHF'],
      keywords: 'large language model mô hình ngôn ngữ lớn GPT ChatGPT attention deep learning học sâu mạng nơ-ron bài báo paper pre-training con số 0 nền tảng hiểu LLM',
      course: 'llm-foundations/course.js'
    },
    {
      section: 'data-science-ai',
      href: 'pages/tennis-tracking.html',
      key: '8',
      kind: 'App',
      title: 'Tennis Tracking',
      hint: 'App cho Watch, iPhone',
      desc: 'App theo dõi tennis bằng Apple Watch và iPhone: bạn mất bóng ở đâu, nên thử đổi gì; AI, dữ liệu và thuật toán từng khâu.',
      tags: ['Apple Watch', 'Computer Vision', 'Logistic Regression'],
      keywords: 'quần vợt thể thao sport business analysis phân tích nghiệp vụ cảm biến IMU camera homography Kalman 1D CNN Core ML Vision EDA đồng bộ thời gian clock sync'
    },
    {
      section: 'data-science-ai',
      href: 'pages/tennis-dashboard.html',
      kind: 'Dashboard',
      title: 'Tennis Dashboard',
      hint: 'Xem số liệu buổi tennis',
      desc: 'Thả file xuất từ app iPhone vào: buổi này hơn hay kém mọi khi, mất bóng ở đâu, đường chạy từng pha, cú vung 3D. Có dữ liệu mẫu để thử.',
      tags: ['Dashboard', 'Visualization', 'Tennis'],
      keywords: 'quần vợt thống kê buổi tập import JSON export iPhone Apple Watch biểu đồ nhiệt đồ forehand backhand CSV so sánh buổi'
    },
    {
      section: 'data-science-ai',
      href: 'pages/tennis-system-design.html',
      kind: 'Design doc',
      title: 'Tennis System Design',
      hint: 'Sơ đồ cả hệ thống',
      desc: 'Phân tích thiết kế hệ thống Tennis Tracking bằng sơ đồ bấm được: Watch, iPhone, BE, Dashboard gửi gì cho nhau, từng use case, từng bước, từng bảng.',
      tags: ['System design', 'UML', 'Tennis'],
      keywords: 'quần vợt kiến trúc hệ thống use case sequence diagram activity state class ER database Supabase phân tích thiết kế Apple Watch iPhone dashboard đồng bộ'
    },
    {
      section: 'science',
      href: 'pages/chemistry.html',
      key: 'c',
      kind: 'Course',
      title: 'Chemistry',
      hint: 'Nguyên tử tới hữu cơ',
      desc: 'Hoá đại cương và nhập môn hữu cơ, xoay quanh hai câu hỏi: electron đang ở đâu, năng lượng đi về đâu. Có hình tương tác, bảng tra và lộ trình 12 tuần.',
      tags: ['Bonding', 'Equilibrium', 'Organic'],
      keywords: 'hoá học hoá đại cương hữu cơ nguyên tử orbital bảng tuần hoàn liên kết VSEPR mol cân bằng Haber enthalpy entropy Gibbs động học acid base pH chuẩn độ oxi hoá khử pin điện hoá SN1 SN2 polymer sinh hoá hạt nhân phổ'
    },
    {
      section: 'science',
      href: 'pages/relativity.html',
      key: 'z',
      kind: 'Guide',
      title: 'Relativity',
      hint: 'Thời gian co giãn',
      desc: 'Thuyết tương đối từ số không: vì sao đồng hồ bay nhanh chạy chậm, vì sao hấp dẫn làm cong thời gian, lỗ đen và GPS.',
      tags: ['Physics', 'Spacetime', 'Black Hole'],
      keywords: 'thuyết tương đối einstein giãn thời gian time dilation tốc độ ánh sáng lorentz muon e=mc2 nghịch lý sinh đôi twin paradox doppler dịch chuyển đỏ redshift hấp dẫn gravity không-thời gian lỗ đen gps vật lý'
    },
    {
      section: 'science',
      href: 'pages/cryptography.html',
      key: 'x',
      kind: 'Guide',
      title: 'Cryptography',
      hint: 'AES, RSA, TLS',
      desc: 'Mật mã học kể theo bốn loại kẻ địch: nghe lén, sửa gói tin, nghe từ lúc chưa có khoá, đóng giả. Từ one-time pad tới TLS và hậu lượng tử.',
      tags: ['AES', 'RSA', 'Zero-Knowledge'],
      keywords: 'mật mã mã hoá bảo mật security cbc ctr gcm one-time pad xor hash sha-256 hmac mac padding oracle diffie-hellman elgamal chữ ký số chứng chỉ tls elliptic curve shamir mpc hậu lượng tử post-quantum ml-kem'
    },
    {
      section: 'thinking',
      href: 'pages/structured-speaking.html',
      key: '9',
      kind: 'Guide',
      title: 'Structured Speaking',
      hint: 'Chọn khung để nói',
      desc: '21 khung giao tiếp (PREP, SCQA, STAR, SBI…) xếp theo việc bạn muốn người nghe làm, có chỗ soạn nháp và bài luyện.',
      tags: ['Communication', 'Presentation', 'Feedback'],
      keywords: 'nói có cấu trúc trình bày thuyết trình giao tiếp phỏng vấn góp ý phản hồi nhờ vả BLUF AIDA PAS BAB COIN NVC DESC Monroe Pixar'
    },
    {
      section: 'thinking',
      href: 'pages/debate-argumentation.html',
      key: '7',
      kind: 'Guide',
      title: 'Debate & Argumentation',
      hint: 'Dựng, phản bác, cân',
      desc: 'Dựng một lập luận đủ bốn mảnh, phản bác bằng năm nước, rồi cân hai bên để biết ai thắng. Có bảy thể thức thi đấu và đồng hồ tập nói.',
      tags: ['Toulmin', 'Rebuttal', 'Impact Calculus'],
      keywords: 'tranh biện lập luận phản bác nguỵ biện hùng biện warrant steelman straw man burden of proof stasis framing POI British Parliamentary WSDC Lincoln-Douglas Public Forum debate'
    },
    {
      section: 'thinking',
      href: 'pages/psychology.html',
      key: 'y',
      kind: 'Guide',
      title: 'Psychology',
      hint: 'Vì sao ta làm thế',
      desc: 'Tâm lý học từ neuron tới xã hội. Mỗi phát hiện nổi tiếng có nhãn: còn đứng vững, đang tranh cãi, hay đã đổ.',
      tags: ['Cognition', 'Replication', 'Clinical'],
      keywords: 'tâm lý học não trí nhớ thiên kiến cognitive bias replication crisis Stroop Big Five heritability CBT p-hacking cách học'
    },
    {
      section: 'thinking',
      href: 'pages/philosophy-political-economy.html',
      kind: 'Guide',
      title: 'Philosophy & Political Economy',
      short: 'Political Economy',
      hint: 'Triết học, Mác, tư bản',
      desc: 'Từ Locke, Adam Smith tới triết học và kinh tế chính trị Mác – Lênin, Đổi Mới, rồi so chín hệ tư tưởng trên cùng sáu câu hỏi. Đọc được bằng tiếng Anh hoặc tiếng Việt.',
      tags: ['Philosophy', 'Political Economy', 'Marxism'],
      keywords: 'tư tưởng chính trị triết học kinh tế chính trị mác lênin marx lenin engels chủ nghĩa tư bản xã hội cộng sản tự do vật chất ý thức chất lượng thế giới quan biện chứng duy vật lưu thông giá trị thặng dư tư tưởng hồ chí minh đổi mới keynes hayek bảo thủ vô chính phủ phát xít song ngữ bilingual capitalism socialism liberalism'
    },
    {
      section: 'english',
      href: 'english/',
      key: 'g',
      kind: 'Course · 8 chapters',
      title: 'English From the Ground Up',
      short: 'From the Ground Up',
      hint: 'Đọc, viết học thuật',
      desc: 'Khoá tiếng Anh cho người học cao học: từ vựng, câu, động từ, rồi đọc bài báo, viết luận văn, email và trình bày.',
      tags: ['Academic English', 'Reading', 'Writing'],
      keywords: 'tiếng Anh học thuật academic english từ vựng ngữ pháp phát âm paraphrase abstract hedging lịch học 30 ngày destination',
      course: 'english/course.js'
    },
    {
      section: 'english',
      href: 'english/sentences.html',
      key: 'i',
      kind: 'Sentence practice',
      title: 'Sentence Bank',
      hint: 'Học, dịch 2,415 câu',
      desc: 'Bảng 2,415 câu Việt – Anh kèm từ vựng và ngữ pháp của từng câu. Học trước, rồi gõ lại câu tiếng Anh, máy chấm độ sát.',
      tags: ['Vietnamese to English', 'Vocabulary', 'Grammar'],
      keywords: 'translation drill luyện dịch câu tiếng Anh từ vựng ngữ pháp kiểm tra test học câu spreadsheet'
    },
    {
      section: 'money-music',
      href: 'pages/finance-econ-rulebook.html',
      key: '6',
      kind: 'Guide',
      title: 'Finance & Econ Rulebook',
      short: 'Finance & Econ',
      hint: 'Lãi suất, vàng, tỷ giá',
      desc: 'Lãi suất, tỷ giá, vàng, cổ phiếu, nhà đất nối với nhau ra sao và vào Việt Nam qua cửa nào. Có hình kéo thử và 82 quy tắc ghi rõ độ tin cậy.',
      tags: ['Economics', 'Finance', 'Vietnam'],
      keywords: 'kinh tế tài chính đầu tư lãi suất thực NHNN tỷ giá vàng SJC VN-Index P/E margin bất động sản lạm phát CPI Fed room tín dụng Kelly rulebook'
    },
    {
      section: 'money-music',
      href: 'pages/jazz-piano-theory.html',
      key: '0',
      kind: 'Course',
      title: 'Jazz Piano Theory',
      short: 'Jazz Piano',
      hint: 'Nhạc lý tới jazz',
      desc: 'Từ 12 nốt tới jazz: nhạc lý, đệm hát, cảm âm, hoà thanh và ngẫu hứng. Hơn 60 hình nghe được, có luyện tai và phòng tập với nhạc nền.',
      tags: ['Harmony', 'Ear Training', 'Improvisation'],
      keywords: 'âm nhạc nhạc lý hợp âm đệm hát cảm âm luyện tai voicing ii-V-I blues bebop lick swing comping reharmonisation đọc bản nhạc music piano jazz'
    },
    {
      section: 'tools',
      href: 'step-planner/',
      key: '4',
      kind: 'Planner',
      title: 'Data Science Step Planner',
      short: 'Step Planner',
      hint: 'Lập kế hoạch dự án',
      desc: 'Chia dự án dữ liệu thành bước và bước con, theo dõi trạng thái, hạn, tài liệu. Có mẫu sẵn; dữ liệu lưu trong trình duyệt.',
      tags: ['Planning', 'Markdown', 'JSON'],
      keywords: 'kế hoạch project plan CRISP-DM checklist tiến độ bàn giao handoff'
    },
    {
      section: 'tools',
      href: 'md-annotate/',
      key: '3',
      kind: 'Annotation',
      title: 'Markdown Annotate',
      hint: 'Ghi nhận xét văn bản',
      desc: 'Dán văn bản markdown, bôi đen từng đoạn để ghi nhận xét, rồi chép tất cả thành một prompt gửi cho AI.',
      tags: ['Markdown', 'Prompt', 'Review'],
      keywords: 'comment quote trích dẫn AI prompt gom nhận xét'
    },
    {
      section: 'tools',
      href: 'common/ui/kit.html',
      key: 'u',
      kind: 'Component library',
      title: 'UI Kit',
      hint: 'Mọi khối dựng trang',
      desc: 'Thư viện component dùng chung của mọi trang ở đây: xem mẫu sống, chép HTML, tra cách dùng.',
      tags: ['Components', 'HTML', 'CSS'],
      keywords: 'design system thư viện giao diện component mẫu trang template token màu biểu đồ'
    },
    {
      section: 'tools',
      href: 'pages/json-analysis.html',
      key: '5',
      kind: 'JSON tool',
      title: 'JSON Analysis',
      hint: 'Xem, sửa, so JSON',
      desc: 'Dán JSON, kể cả JSON hỏng, để xem thành cây, tìm, sửa và so hai bản. Chỉ rõ từng chỗ sai và giữ đủ chữ số của số lớn.',
      tags: ['JSON', 'Diff', 'Formatter'],
      keywords: 'json viewer beautify minify repair so sánh sửa lỗi cây regex path data'
    },
    {
      section: 'tools',
      href: 'pages/excel-to-table.html',
      key: '2',
      kind: 'Spreadsheet viewer',
      title: 'Excel to Table',
      hint: 'Mở Excel, CSV',
      desc: 'Mở file Excel hoặc CSV thành bảng ngay trong trình duyệt: chọn sheet, tìm, sắp xếp, chép, tải CSV, lấy mã HTML. File không rời khỏi máy.',
      tags: ['Excel', 'CSV', 'HTML table'],
      keywords: 'xlsx xls ods bảng tính spreadsheet viewer convert đọc file'
    },
    {
      section: 'cooking',
      href: 'cooking/vietnamese-home-cooking.html',
      kind: 'Recipes',
      title: 'Vietnamese Home Cooking',
      short: 'Vietnamese',
      hint: '86 món, 11 mâm',
      desc: 'Nấu mâm cơm Việt theo dấu hiệu nhìn thấy được, không cần cân. Lọc món theo nguyên liệu, vùng miền, độ khó; từng bước có hẹn giờ.',
      tags: ['Vietnamese', 'Recipes'],
      keywords: 'nấu ăn công thức món việt mâm cơm nước chấm kho canh lẩu'
    },
    {
      section: 'cooking',
      href: 'cooking/korean-home-cooking.html',
      kind: 'Recipes',
      title: 'Korean Home Cooking',
      short: 'Korean',
      hint: '36 công thức',
      desc: 'Nấu món Hàn từ bốn thứ nền: ớt bột, tương ớt, tương đậu, nước tương. Có bảng gia vị kèm thứ thay thế, nước chấm và mâm ráp sẵn.',
      tags: ['Korean', 'Recipes'],
      keywords: 'món hàn kimchi gochujang bulgogi tteokbokki gimbap'
    },
    {
      section: 'cooking',
      href: 'cooking/european-savoury.html',
      kind: 'Recipes',
      title: 'European Savoury',
      hint: '40 món, 17 phô mai',
      desc: 'Món Ý, Pháp, Địa Trung Hải nấu ở nhà, kèm các sốt gốc. Biết chọn phô mai theo việc và đọc độ chín của thịt bò.',
      tags: ['European', 'Recipes'],
      keywords: 'món âu mì ý pasta pizza steak bít tết phô mai cheese sốt salad'
    },
    {
      section: 'cooking',
      href: 'cooking/european-baking.html',
      kind: 'Recipes',
      title: 'European Baking',
      hint: '43 công thức bánh',
      desc: 'Làm bánh và kem kiểu Âu với cân, nhiệt kế và dấu hiệu chín. Có bảng đổi khuôn, đổi nhiệt độ và cách chữa bánh hỏng.',
      tags: ['Baking', 'Recipes'],
      keywords: 'làm bánh bánh ngọt croissant tiramisu cheesecake macaron khuôn lò nướng'
    },
    {
      section: 'cooking',
      href: 'cooking/food-fundamentals.html',
      kind: 'Guide',
      title: 'Food Fundamentals',
      hint: 'Thịt, nhiệt độ, vị',
      desc: 'Vì sao thăn áp chảo còn bắp phải hầm, mỗi khoảng nhiệt làm gì, và nấu tới bao nhiêu độ thì an toàn. Có bản đồ thịt lợn, thịt bò.',
      tags: ['Food Science', 'Food Safety'],
      keywords: 'kiến thức nấu ăn maillard an toàn thực phẩm nhiệt độ lõi phần thịt hải sản rượu cân bằng vị'
    },
    {
      section: 'books',
      href: 'pages/how-to-lie-with-statistics.html',
      kind: 'Book summary',
      title: 'How to Lie with Statistics',
      hint: 'Số liệu đánh lừa',
      desc: 'Mười cách một con số đúng vẫn đánh lừa được người đọc: chọn mẫu, chọn trung bình, cắt trục, nhầm tương quan với nhân quả. Có mô hình để tự thử.',
      cover: { by: 'Darrell Huff', tone: 'paper', art: 'bars' },
      tags: ['Statistics', 'Critical Thinking'],
      keywords: 'số liệu đánh lừa thống kê biểu đồ cắt trục mẫu lệch trung bình tương quan nhân quả 1954'
    },
    {
      section: 'books',
      href: 'pages/the-art-of-doing-science-and-engineering.html',
      kind: 'Book summary',
      title: 'The Art of Doing Science and Engineering',
      hint: 'Chọn việc đáng làm',
      desc: 'Richard Hamming dạy cách làm việc lớn: chọn bài toán quan trọng, nghi ngờ dữ liệu và mô phỏng, học cách học.',
      cover: { by: 'Richard Hamming', tone: 'ink', art: 'walk' },
      tags: ['Research', 'Career'],
      keywords: 'khoa học kỹ thuật học cách học nghiên cứu mô phỏng bài toán quan trọng 1997'
    },
    {
      section: 'books',
      href: 'pages/the-little-blue-reasoning-book.html',
      kind: 'Book summary',
      title: 'The Little Blue Reasoning Book',
      hint: '50 nguyên tắc',
      desc: 'Năm mươi nguyên tắc tư duy rõ ràng, mỗi nguyên tắc có cơ chế, ví dụ và cách áp dụng: nhìn cho đúng, mở ý, chọn, mổ xẻ lập luận, logic.',
      cover: { by: 'Brandon Royal', tone: 'sky', art: 'window' },
      tags: ['Reasoning', 'Logic'],
      keywords: 'tư duy phản biện lập luận giả định logic ra quyết định brainstorming'
    },
    {
      section: 'books',
      href: 'pages/how-to-win-every-argument.html',
      kind: 'Book summary',
      title: 'How to Win Every Argument',
      hint: '79 lối nguỵ biện',
      desc: 'Khoảng 79 lối nguỵ biện xếp thành năm nhóm: nhận ra, gọi đúng tên và gỡ khi người khác dùng với mình.',
      cover: { by: 'Madsen Pirie', tone: 'coral', art: 'talk' },
      tags: ['Fallacies', 'Debate'],
      keywords: 'ngụy biện nguỵ biện tranh luận phản biện fallacy logic'
    },
    {
      section: 'books',
      href: 'pages/how-money-works.html',
      kind: 'Book summary',
      title: 'How Money Works',
      hint: 'Tiền, thuế, nợ',
      desc: 'Tiền vận hành ra sao: doanh nghiệp, thị trường, ngân hàng trung ương, thuế và nợ công, rồi tới tài chính cá nhân.',
      cover: { by: 'DK', tone: 'forest', art: 'coins' },
      tags: ['Money', 'Economics'],
      keywords: 'tiền tài chính cá nhân kinh tế doanh nghiệp ngân hàng trung ương thuế lạm phát chứng khoán lương hưu 2017'
    },
    {
      section: 'books',
      href: 'pages/seeing-like-a-state.html',
      kind: 'Book summary',
      title: 'Seeing Like a State',
      hint: 'Quy hoạch thất bại',
      desc: 'Nhà nước đơn giản hoá xã hội để quản lý được nó, và vì sao những kế hoạch lớn nhất lại thất bại vì bỏ qua hiểu biết tại chỗ.',
      cover: { by: 'James C. Scott', tone: 'sun', art: 'trees' },
      tags: ['Politics', 'Planning'],
      keywords: 'nhà nước quy hoạch đơn giản hoá métis hiện đại cao tập thể hoá brasília 1998'
    },
    {
      section: 'books',
      href: 'pages/a-short-history-of-nearly-everything.html',
      kind: 'Book summary',
      title: 'A Short History of Nearly Everything',
      hint: 'Vũ trụ tới sự sống',
      desc: 'Vũ trụ, Trái Đất, sự sống, và câu chuyện con người tìm ra những điều ấy bằng cách nào.',
      cover: { by: 'Bill Bryson', tone: 'iris', art: 'orbit' },
      tags: ['Science', 'History'],
      keywords: 'lịch sử khoa học vũ trụ trái đất địa chất sinh học tiến hoá nguyên tử 2003'
    },
    {
      section: 'books',
      href: 'pages/books-in-brief.html',
      key: 'b',
      kind: 'Book summary',
      title: 'Books in Brief',
      hint: '12 cuốn, một trang',
      desc: 'Ý cốt lõi của mười hai cuốn về cách ta nghĩ, thuyết phục, cân bằng chứng và vì sao có nước giàu nước nghèo: Kahneman, Haidt, Cialdini, Tetlock, Diamond…',
      cover: { by: '12 authors', tone: 'mint', art: 'books' },
      tags: ['Psychology', 'Reading List'],
      keywords: 'tóm tắt nhiều sách kahneman galef manson cialdini haidt simler hanson sagan tetlock deutsch rosling diamond acemoglu tư duy nhanh và chậm súng vi trùng thép'
    }
  ]
};
