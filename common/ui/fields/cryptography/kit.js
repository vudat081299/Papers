/* Bộ UI Cryptography — khai module cho kit. Trang gắn: common/ui/kit.css + kit.js, rồi kit.css + kit.js của thư mục này. Tài liệu: README.md cùng thư mục.
   Mỗi tên → js/<tên>.js, nạp khi trang có .k-crypto-<tên>. core: phần tính và phần giao diện chung, tự nạp khi component cần. */
(window.KIT_FIELDS = window.KIT_FIELDS || []).push({
  field: 'cryptography', prefix: 'crypto', src: document.currentScript.src,
  modules: [{ name: 'core', files: ['js/calc.js', 'js/base.js'] }].concat(
    ['protocol', 'xor', 'modes', 'aes', 'hash', 'modular', 'pubkey', 'curve', 'shamir'].map(function (n) { return { name: n, deps: ['crypto-core'] }; })),
  thumbs: true
});
