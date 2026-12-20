/* llm-foundations/glossary.js — thuật ngữ riêng của khoá (tầng page: thắng thuật ngữ chung cùng khoá ở common/ui/glossary/common-terms.js).
   Khuôn mỗi mục: { en, vi?, short, more?, link?, aliases? } — link tính từ thư mục llm-foundations/ (vd 'chapters/06-transformer.html#qkv').
   Trang của khoá nạp: <script src="../glossary.js"></script> (chương) hoặc <script src="glossary.js"></script> (trang gốc khoá).
   Nguồn chữ: llm-foundations/content/glossary.md. Mục dưới đây là mẫu; người dựng trang gộp phần còn lại vào. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'self-attention': { en: 'Self-Attention', vi: 'Tự chú ý', short: 'Mỗi token so mình với mọi token khác trong câu, rồi trộn thông tin của chúng theo mức liên quan.', more: '$\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}(QK^\\top/\\sqrt{d_k})\\,V$', link: 'chapters/06-transformer.html', aliases: ['attention', 'scaled dot-product attention'] },
  'kv-cache': { en: 'KV Cache', vi: 'Bộ nhớ đệm Key–Value', short: 'Khi sinh từng token, lưu lại Key và Value của các token cũ để khỏi tính lại từ đầu mỗi bước.', link: 'chapters/10-inference-efficiency.html', aliases: ['KV caching'] },
  'quantization': { en: 'Quantization', vi: 'Lượng tử hoá', short: 'Lưu trọng số bằng ít bit hơn (16 → 8 → 4 bit) để mô hình nhẹ và chạy nhanh hơn, đổi lại sai số nhỏ.', link: 'chapters/10-inference-efficiency.html' },
  'mixture-of-experts': { en: 'Mixture of Experts (MoE)', vi: 'Hỗn hợp chuyên gia', short: 'Thay một khối lớn bằng nhiều "chuyên gia"; mỗi token chỉ đi qua vài chuyên gia do router chọn, nên nhiều tham số mà ít tính toán.', link: 'chapters/10-inference-efficiency.html', aliases: ['MoE', 'experts', 'router'] },
  'scaling-laws': { en: 'Scaling Laws', vi: 'Quy luật quy mô', short: 'Loss giảm theo luỹ thừa khi tăng tham số, dữ liệu và compute — đủ đều để dự đoán trước.', link: 'chapters/08-scaling-laws.html', aliases: ['scaling law', 'Chinchilla', 'compute-optimal'] }
});
