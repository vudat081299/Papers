/* Bộ UI Languages — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-lang-<tên>. parse.js: đọc cú pháp, tính toán; base.js: ruby, nút đọc, chữ bấm được. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'languages', prefix: 'lang', src: document.currentScript.src,
  modules: ['vocab', 'parallel', 'annotated', 'verse', 'gloss', 'tree', 'paradigm', 'tones'].map(function (n) {
    return { name: n, files: ['js/parse.js', 'js/base.js', 'js/' + n + '.js'] };
  }),
  thumbs: true
});
