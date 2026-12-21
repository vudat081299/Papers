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
    },
    {
      href: 'step-planner/',
      kind: 'Tool · Planner',
      title: 'Data Science Step Planner',
      desc: 'Chia dự án (ưu tiên dự án dữ liệu) thành bước và bước con, theo dõi trạng thái, hạn, tài liệu, bàn giao; xuất / nhập Markdown và JSON.',
      tags: ['Planning', 'Markdown', 'JSON']
    },
    {
      href: 'md-annotate/',
      kind: 'Tool · Annotation',
      title: 'Markdown Annotate',
      desc: 'Dán văn bản markdown, bôi đen từng đoạn để ghi nhận xét, rồi gom mọi nhận xét thành một prompt theo thứ tự trong văn bản.',
      tags: ['Markdown', 'Prompt', 'Review']
    }
  ]
};
