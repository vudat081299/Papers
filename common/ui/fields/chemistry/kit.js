/* Bộ UI Chemistry — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-chem-<tên>. elements, core: dữ liệu nguyên tố và phần tính, tự nạp khi component cần. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'chemistry', prefix: 'chem', src: document.currentScript.src,
  modules: [
    { name: 'core', files: ['js/elements.js', 'js/chem.js'] },
    { name: 'periodic', deps: ['chem-core'] },
    { name: 'molecule', files: ['js/smiles.js', 'js/molecule.js'], deps: ['chem-core'] },
    { name: 'equation', deps: ['chem-core'] },
    { name: 'electrons', deps: ['chem-core'] },
    { name: 'energy', deps: ['chem-core'] },
    { name: 'titration', deps: ['chem-core'] },
    { name: 'hazard', files: ['js/ghs.js', 'js/hazard.js'], deps: ['chem-core'] },
    { name: 'phase' }
  ],
  thumbs: true
});
