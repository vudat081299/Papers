/* Bộ UI Biology — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-bio-<tên>. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'biology', prefix: 'bio', src: document.currentScript.src,
  modules: ['punnett'],
  thumbs: true
});
