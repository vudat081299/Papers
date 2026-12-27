/* pages/js/victsd-leakage-glossary.js — thuật ngữ riêng của page ViCTSD Leakage. Khuôn: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'victsd': { en: 'ViCTSD', vi: 'Bộ bình luận tiếng Việt có nhãn', short: '10,000 bình luận trên VnExpress, mỗi câu có hai nhãn: có độc hại không, có đóng góp không.' },
  'train': { en: 'Training set', vi: 'Phần để học', short: 'Phần dữ liệu mô hình được xem cả câu lẫn đáp án.', aliases: ['training set'] },
  'test': { en: 'Test set', vi: 'Phần để chấm', short: 'Phần dữ liệu giữ lại, chỉ dùng để chấm điểm sau khi học xong.', aliases: ['test set'] },
  'data-leakage': { en: 'Data leakage', vi: 'Rò rỉ dữ liệu', short: 'Phần chấm có thông tin dính với phần học, nên điểm chấm cao hơn điểm lúc dùng thật.', more: 'Ở trang này là rò rỉ theo nhóm: hai bình luận khác chữ nhưng chung một bài báo nằm ở hai phía.', aliases: ['leakage'] },
  'kappa': { en: 'Fleiss’ kappa', vi: 'Độ đồng thuận kappa', short: 'Đo mức đồng ý giữa những người gán nhãn, đã trừ phần trùng do may rủi. 0 là như may rủi, 1 là luôn đồng ý.', aliases: ['Fleiss kappa'] },
  'precision': { en: 'Precision', vi: 'Độ chính xác khi báo', short: 'Trong các câu bị đánh dấu toxic, bao nhiêu phần là toxic thật.' },
  'recall': { en: 'Recall', vi: 'Độ bao phủ', short: 'Trong các câu toxic thật, mô hình bắt được bao nhiêu phần.' },
  'f1': { en: 'F1 score', vi: 'Điểm F1', short: 'Gộp precision và recall thành một số từ 0 đến 1. Một trong hai thấp thì F1 thấp.', more: '$F_1 = 2\\,TP / (2\\,TP + FP + FN)$.' },
  'macro-f1': { en: 'Macro F1', vi: 'F1 trung bình các lớp', short: 'Tính F1 riêng cho từng lớp rồi lấy trung bình cộng.' },
  'auc': { en: 'ROC AUC', vi: 'Diện tích dưới đường ROC', short: 'Lấy một câu toxic và một câu không toxic: xác suất mô hình cho câu toxic điểm cao hơn. 0.5 là đoán mò, 1 là luôn đúng.', aliases: ['ROC-AUC'] },
  'confidence-interval': { en: '95% confidence interval', vi: 'Khoảng tin cậy 95%', short: 'Khoảng cho biết con số có thể xê dịch tới đâu nếu gom lại dữ liệu theo cách cũ.', more: 'Khoảng của một hiệu chứa số 0 thì chưa nói được bên nào hơn.' },
  'bootstrap': { en: 'Bootstrap', vi: 'Bốc lại mẫu', short: 'Bốc lại dữ liệu có hoàn lại nhiều lần, tính lại con số mỗi lần, rồi xem nó xê dịch bao nhiêu.', more: 'Ở trang này mỗi lần bốc nguyên cả bài báo, vì bình luận cùng bài không độc lập.' },
  'icc': { en: 'Intraclass correlation (ICC)', vi: 'Tương quan trong nhóm', short: 'Hai bình luận cùng bài giống nhãn nhau hơn hai bình luận bất kỳ tới mức nào. 0 là không giống hơn, 1 là luôn giống.' },
  'design-effect': { en: 'Design effect', vi: 'Hệ số thiết kế', short: 'Phương sai thật lớn gấp mấy lần phương sai tính khi coi mọi bình luận là độc lập.' },
  'tf-idf': { en: 'TF-IDF', vi: 'Đếm từ có trọng số', short: 'Biến một câu thành dãy số bằng cách đếm từ; từ nào câu nào cũng có thì nhẹ đi.', more: 'Ở đây đếm từ, cặp từ liền nhau và mẩu 2–4 ký tự, rồi đưa vào hồi quy logistic. Mô hình không hiểu nghĩa của câu.' },
  'e5': { en: 'multilingual-e5-base', vi: 'Mô hình ngôn ngữ E5', short: 'Mô hình ngôn ngữ đa ngữ đã huấn luyện sẵn, biến câu thành vector.', more: 'Ở trang này E5 dùng nguyên, không huấn luyện thêm; chỉ lớp hồi quy logistic phía trên được học.' },
  'phobert': { en: 'PhoBERT', vi: 'Mô hình ngôn ngữ tiếng Việt', short: 'Mô hình ngôn ngữ huấn luyện sẵn trên văn bản tiếng Việt, là mốc so quen dùng của các paper về tiếng Việt.' },
  'seed': { en: 'Seed', vi: 'Hạt giống ngẫu nhiên', short: 'Con số quyết định lần xáo ngẫu nhiên. Đổi seed là chia lại dữ liệu theo cách khác.' },
  'shortcut-learning': { en: 'Shortcut learning', vi: 'Học tắt', short: 'Mô hình dựa vào một dấu hiệu dễ, đúng trên bộ dữ liệu này nhưng hỏng khi ra ngoài.', aliases: ['shortcut'] },
  'cross-validation': { en: 'Cross-validation', vi: 'Chấm chéo', short: 'Cắt dữ liệu thành năm phần; lần lượt học trên bốn phần, chấm trên phần còn lại. Bình luận nào cũng được chấm đúng một lần.' }
});
