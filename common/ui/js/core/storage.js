/* core/storage.js — localStorage bọc try/catch (trình duyệt chặn bộ nhớ thì im lặng). Xuất: Kit.store.get / set / remove. */
(function (Kit) {
  'use strict';
  Kit.store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) { /* bỏ qua */ } },
    remove: function (k) { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } }
  };
})(window.Kit);
