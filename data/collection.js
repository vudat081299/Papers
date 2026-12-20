/* data/collection.js — danh mục các page của repo, trang chủ (index.html) dựng thẻ từ đây ([data-k-collection]).
   Thêm một page: thêm một mục vào pages. href tính từ gốc repo. title tiếng Anh; desc tiếng Việt, một câu, nói page dạy gì.
   section: mục trên trang chủ (bỏ trống = 'main'); mỗi mục có một div[data-k-collection="<mục>"] trong data/hub.json. */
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
      href: 'pages/thesis-compass.html',
      kind: 'Master thesis · Plan',
      title: 'Thesis Compass',
      desc: 'Kế hoạch luận văn so sánh ARIMA, Prophet và LSTM: vì sao chọn hướng này, cổng quyết định sau hai tuần, lộ trình 26 tuần và lập luận khi còn phân vân.',
      tags: ['Forecasting', 'Research design', 'Thesis plan'],
      section: 'master-thesis'
    }
  ]
};
