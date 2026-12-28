/* pages/js/phone-elo-ranking-glossary.js — thuật ngữ riêng của page Phone Elo Ranking. Khuôn: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'independent': { en: 'Independent', vi: 'Độc lập', short: 'Biết kết quả này không giúp đoán thêm gì về kết quả kia. Hai lần tung đồng xu là độc lập.' },
  'confidence-interval': { en: '95% confidence interval', vi: 'Khoảng tin cậy 95%', short: 'Khoảng được tính sao cho nếu làm lại nhiều lần, khoảng 95% số lần nó chứa giá trị thật.', more: 'Khoảng của một hiệu chứa số 0 thì chưa nói được bên nào hơn.' },
  'coverage': { en: 'Coverage', vi: 'Độ phủ', short: 'Tỉ lệ số lần khoảng tin cậy thật sự chứa giá trị thật. Khoảng 95% tốt thì độ phủ gần 95%.' },
  'elo': { en: 'Elo rating', vi: 'Điểm Elo', short: 'Điểm sức mạnh tính từ thắng thua. Hiệu điểm của hai bên cho biết xác suất thắng.', more: 'Vốn dùng cho cờ vua. Hơn 400 điểm thì thắng khoảng 10 trên 11 trận.' },
  'bradley-terry': { en: 'Bradley–Terry', vi: 'Cách tính Bradley–Terry', short: 'Tìm một lượt bộ điểm khớp nhất với mọi trận đấu, theo cùng cách hiểu điểm như Elo.', more: 'Về mặt tính toán, đó là hồi quy logistic trên hiệu điểm của hai bên.' },
  'glicko-2': { en: 'Glicko-2', vi: 'Cách tính điểm Glicko-2', short: 'Như Elo, nhưng mỗi bên có thêm sai số của điểm (RD) và mức dao động. Cập nhật sau mỗi kỳ đấu.', more: 'Ở bảng điện thoại, mỗi mô hình AI là một kỳ đấu.' },
  'rd': { en: 'Rating deviation (RD)', vi: 'Sai số của điểm', short: 'Độ lệch chuẩn của điểm: điểm có thể sai chừng bao nhiêu. Điểm 1500, RD 30 thì khoảng 95% là 1440–1560.' },
  'volatility': { en: 'Volatility', vi: 'Độ dao động', short: 'Glicko-2 cho rằng sức mạnh có thể đổi theo thời gian, nên sau mỗi kỳ cộng thêm một chút sai số. Độ dao động là cỡ của khoản cộng ấy.' },
  'pseudoreplication': { en: 'Pseudoreplication', vi: 'Đếm lặp bằng chứng', short: 'Coi nhiều con số sinh ra từ cùng một lần đo là nhiều bằng chứng riêng.' },
  'bootstrap': { en: 'Bootstrap', vi: 'Bốc lại mẫu', short: 'Bốc lại dữ liệu có hoàn lại nhiều lần, tính lại kết quả mỗi lần, rồi xem nó xê dịch bao nhiêu.', more: 'Dữ liệu dính nhau theo nhóm thì phải bốc cả nhóm.' },
  'wilcoxon': { en: 'Wilcoxon signed-rank test', vi: 'Phép thử hạng có dấu Wilcoxon', short: 'So hai bên đo theo cặp bằng thứ hạng của các mức chênh, nên một mức chênh quá lớn không kéo lệch kết quả.' }
});
