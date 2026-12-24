/* Bộ UI Biology — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-bio-<tên>. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'biology', prefix: 'bio', src: document.currentScript.src,
  modules: [
    'punnett', 'pedigree', 'phylo', 'cycle', 'foodweb', 'taxa',
    { name: 'sequence', files: ['js/genetic-code.js', 'js/sequence.js'] },
    { name: 'codons', files: ['js/genetic-code.js', 'js/codons.js'] }
  ],
  thumbs: true
});
