/* pages/js/epl-data-thinking-glossary.js — thuật ngữ riêng của pages/epl-data-thinking.html. Khuôn một mục: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'grain': { en: 'Grain', vi: 'Một dòng là gì', short: 'Câu trả lời cho "một dòng của bảng này là một cái gì?": một trận, một đội trong một trận, hay một cầu thủ.' },
  'medallion': { en: 'Medallion', vi: 'Kiến trúc ba tầng', short: 'Chia kho dữ liệu thành Bronze (giữ nguyên xi), Silver (đã rửa, đã ghép), Gold (bảng trả lời câu hỏi). Tầng sau chỉ làm từ tầng trước.' },
  'xg': { en: 'xG', vi: 'Bàn thắng kỳ vọng', short: 'Cộng độ dễ ăn của mọi cú sút. xG 2.4 nghĩa là với những cơ hội ấy, thường ghi được khoảng 2.4 bàn.' },
  'data-leakage': { en: 'Data leakage', vi: 'Rò rỉ tương lai', short: 'Dùng nhầm thứ mà lúc đó chưa ai biết. Kết quả đẹp trên giấy, dùng thật thì hỏng.', aliases: ['data leakage'] },
  'correlation': { en: 'Correlation', vi: 'Tương quan', short: 'Con số từ −1 đến 1 đo hai thứ có đi cùng nhau không. Gần 0: chẳng liên quan. Gần 1: cùng lên, cùng xuống.' },
  'z-score': { en: 'z-score', vi: 'Độ xa mức thường', short: 'Cách mức trung bình bao nhiêu lần độ lệch thông thường. 0 là bình thường; từ 2 trở lên, hoặc −2 trở xuống, là khá lạ.' },
  'anom': { en: 'ANOM', vi: 'So từng nhóm với mức chung', short: 'Vẽ mức chung và hai đường biên. Nhóm nào vượt biên thì khác thật, không phải may rủi. Càng nhiều mẫu, biên càng hẹp.', more: 'Analysis of Means.' },
  'cusum': { en: 'CUSUM', vi: 'Cộng dồn độ lệch', short: 'Cộng dồn từng chút lệch qua các trận. Tổng đầy tới ngưỡng thì báo là đã đổi.', more: 'Cumulative Sum. Ở đây mỗi trận trừ đi 0.5, ngưỡng là 5.' },
  'sprt': { en: 'SPRT', vi: 'Kiểm định từng bước', short: 'Xem từng trận một, cộng dồn chứng cứ, đủ thì dừng và kết luận, không phải chờ hết mùa.', more: 'Sequential Probability Ratio Test. Ở đây so hai giả thuyết: chủ nhà thắng 60% hay 50% số trận có thắng thua.' }
});
