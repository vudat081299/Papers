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
    }
  ]
};
