/* Bộ UI History — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-hist-<tên>. years: phép tính niên đại dùng chung (Kit.histYears), nạp theo component cần nó. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'history', prefix: 'hist', src: document.currentScript.src,
  modules: [
    { name: 'years' },
    { name: 'timeline', deps: ['hist-years'] },
    { name: 'eras', deps: ['hist-years'] },
    { name: 'map', files: ['js/land.js', 'js/map.js'], deps: ['hist-years'] },
    'source',
    { name: 'versions', deps: ['hist-years'] },
    'causes',
    { name: 'lineage', deps: ['hist-years'] },
    { name: 'person', deps: ['hist-years'] }
  ],
  thumbs: true
});
