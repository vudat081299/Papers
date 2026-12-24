/* llm-foundations/course.js — danh sách chương của khoá (một nguồn duy nhất). Kit đọc file này để dựng:
   lộ trình ở index.html ([data-k-roadmap]), cột trái (aside[data-k-page="course"]), Previous / Next ([data-k-pager]).
   Mỗi trang của khoá nạp file này bằng <script src="…/course.js"></script> (trước hay sau kit.js đều được).
   Thứ tự, slug, tên khớp llm-foundations/content/outline.md. Chương chưa dựng xong: ready: false. */
window.COURSE = {
  root: new URL('.', document.currentScript.src).href,   // thư mục llm-foundations/ — mọi href dưới đây tính từ đây
  home: 'index.html',
  title: 'LLM Foundations',
  parts: [
    { id: 'learn', title: 'How networks learn', desc: 'Một neuron tính gì, và cả mạng học từ sai số ra sao.' },
    { id: 'vision', title: 'Deep learning classics', desc: 'Hai đột phá trước thời LLM: nhìn ảnh bằng CNN và sinh dữ liệu bằng GAN.' },
    { id: 'language', title: 'Language models', desc: 'Biến chữ thành số, cho các từ “nhìn nhau”, rồi học bằng cách đoán từ tiếp theo.' },
    { id: 'scale', title: 'Scale, alignment & efficiency', desc: 'Lớn cỡ nào thì đủ, dạy mô hình nghe lời, và chạy nó rẻ hơn.' }
  ],
  chapters: [
    { num: '01', slug: 'neural-network', thumb: 'network', part: 'learn', href: 'chapters/01-neural-network.html', title: 'Neural Network', vi: 'Mạng neuron', blurb: 'Neuron nhân tạo: cộng có trọng số rồi “bật/tắt”.', stars: 5, ready: true },
    { num: '02', slug: 'learning', thumb: 'function', part: 'learn', href: 'chapters/02-learning.html', title: 'Gradient Descent & Backprop', vi: 'Học từ sai số', blurb: 'Học từ sai số: đi xuống dốc của loss, tính độ dốc bằng lan truyền ngược.', stars: 5, ready: true },
    { num: '03', slug: 'cnn-resnet', thumb: 'sliding-window', part: 'vision', href: 'chapters/03-cnn-resnet.html', title: 'CNN, AlexNet & ResNet', vi: 'Mạng tích chập', blurb: 'Nhìn ảnh bằng bộ lọc, đi sâu bằng lối tắt.', stars: 3, ready: true },
    { num: '04', slug: 'gan', thumb: 'distributions', part: 'vision', href: 'chapters/04-gan.html', title: 'GAN', vi: 'Mạng đối kháng', blurb: 'Hai mạng thi đấu để tạo dữ liệu mới.', stars: 2, ready: true },
    { num: '05', slug: 'tokens-embeddings', thumb: 'tokens', part: 'language', href: 'chapters/05-tokens-embeddings.html', title: 'Tokenization & Embedding', vi: 'Biến chữ thành số', blurb: 'Cắt chữ thành token, rồi đổi mỗi token thành một vector.', stars: 5, ready: true },
    { num: '06', slug: 'transformer', thumb: 'matrix-arcs', part: 'language', href: 'chapters/06-transformer.html', title: 'Self-Attention & Transformer', vi: 'Cơ chế chú ý', blurb: 'Mỗi từ tự hỏi: mình nên nhìn vào từ nào?', stars: 5, ready: true },
    { num: '07', slug: 'pretraining', thumb: 'token-states', part: 'language', href: 'chapters/07-pretraining.html', title: 'Pre-training', vi: 'Tiền huấn luyện', blurb: 'Học bằng cách đoán từ tiếp theo (GPT-1 → GPT-3).', stars: 5, ready: true },
    { num: '08', slug: 'scaling-laws', thumb: 'log-log', part: 'scale', href: 'chapters/08-scaling-laws.html', title: 'Scaling Laws', vi: 'Quy luật quy mô', blurb: 'To hơn thì giỏi hơn — nhưng to theo cách nào?', stars: 4, ready: true },
    { num: '09', slug: 'finetuning-rlhf', thumb: 'ranking', part: 'scale', href: 'chapters/09-finetuning-rlhf.html', title: 'Fine-tuning & RLHF', vi: 'Tinh chỉnh và học từ phản hồi', blurb: 'Dạy mô hình làm theo ý con người.', stars: 4, ready: true },
    { num: '10', slug: 'inference-efficiency', thumb: 'trade-off', part: 'scale', href: 'chapters/10-inference-efficiency.html', title: 'KV Cache, Quantization & MoE', vi: 'Chạy LLM nhanh và rẻ', blurb: 'Chạy LLM nhanh hơn, rẻ hơn.', stars: 4, ready: true }
  ],
  links: [{ title: 'Papers', href: 'index.html#papers' }, { title: 'Glossary', href: 'glossary.html' }]   // đứng sau các chương trong cột trái
};
