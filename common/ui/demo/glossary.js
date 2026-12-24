/* demo/glossary.js — thuật ngữ riêng của trang mẫu, ngoài glossary/common-terms.js. Page thật có file riêng cùng khuôn này. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'self-attention': { en: 'Self-Attention', vi: 'Tự chú ý', short: 'Cơ chế cho mỗi token nhìn mọi token trong cùng chuỗi và lấy trung bình có trọng số thông tin của chúng.', more: '$\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}(QK^\\top/\\sqrt{d_k})\\,V$', aliases: ['scaled dot-product'] }
});
