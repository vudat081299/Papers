/* demo/course.js — khoá mẫu cho trang mẫu của kit (lộ trình, menu Chapters, Previous / Next). Khoá thật có course.js riêng cùng khuôn này. */
window.COURSE = {
  root: new URL('../', document.currentScript.src).href,
  home: 'kit.html',
  title: 'Sample course',
  parts: [
    { id: 'learn', title: 'How networks learn', desc: 'Một neuron tính gì, và cả mạng học từ sai số ra sao.' },
    { id: 'language', title: 'Language models', desc: 'Biến chữ thành số, rồi học bằng cách đoán từ tiếp theo.' }
  ],
  chapters: [
    { num: '01', slug: 'neural-network', thumb: 'network', part: 'learn', href: 'kit.html#demo-neural-net', title: 'Neural Network', vi: 'Mạng neuron', blurb: 'Cộng có trọng số rồi bật hoặc tắt.', stars: 5, ready: true },
    { num: '02', slug: 'learning', thumb: 'function', part: 'learn', href: 'kit.html#demo-gd', title: 'Gradient Descent', vi: 'Học từ sai số', blurb: 'Nhìn độ dốc, bước một bước nhỏ xuống dốc.', stars: 5, ready: true },
    { num: '03', slug: 'tokens', thumb: 'tokens', part: 'language', href: 'kit.html#demo-tokens', title: 'Tokens', vi: 'Mảnh chữ', blurb: 'Cắt câu thành mảnh, đổi mỗi mảnh thành một số.', stars: 4, ready: true },
    { num: '04', slug: 'attention', thumb: 'matrix-arcs', part: 'language', href: 'kit.html#demo-attention', title: 'Attention', vi: 'Cơ chế chú ý', blurb: 'Mỗi token lấy thông tin từ những token liên quan.', stars: 5, ready: false }
  ]
};
