/* pages/js/tennis-dashboard-health-zones.js — thẻ “Time in each heart rate zone” của trang Health, và nhịp tim tối đa.
   TD.ownMax: get() → số người xem đã gõ hoặc null; set(số | null). Chỉ nằm trong localStorage của trình duyệt này; số đi kèm file hay tài khoản luôn được ưu tiên.
   TD.ui.zones(đã đổi số) → {el, update(số của TD.health, nhịp tối đa đang dùng, số ấy từ app?, vì sao không có nhịp tim, ngôn ngữ của lời ấy)}. */
(function () {
  'use strict';
  var TD = window.TD, U = TD.ui, KEY = 'tennis-dashboard-heart-max', typed = null;
  function read() { try { return TD.heartMax(+localStorage.getItem(KEY)); } catch (e) { return typed; } }
  TD.ownMax = {
    get: read,
    set: function (v) {
      typed = v;
      try { if (v) localStorage.setItem(KEY, String(v)); else localStorage.removeItem(KEY); } catch (e) { /* bị chặn: chỉ nhớ tới khi đóng trang */ }
    }
  };

  U.zones = function (changed) {
    var h = U.h, L = U.T.health, card = U.card('Time in each heart rate zone', { cls: 'td-7' }), list = h('dl', { class: 'td-zones', lang: 'en' });
    var box = h('input', { class: 'k-input k-input--sm', id: 'td-hr-max', type: 'number', inputmode: 'numeric', min: 120, max: 230, step: 1, 'aria-describedby': 'td-hr-say' }),
      say = h('p', { class: 'td-hrmax__say', id: 'td-hr-say', role: 'status' });
    var form = h('form', { class: 'td-hrmax', novalidate: true, onsubmit: function (e) { e.preventDefault(); save(); } }, [
      h('label', { for: 'td-hr-max', lang: 'en' }, 'Your max heart rate'), box, h('span', { class: 'td-mute', lang: 'en' }, 'bpm'),
      h('button', { class: 'k-btn k-btn--sm', type: 'submit' }, 'Save'), say
    ]);
    function told(bad) { say.textContent = bad ? L.maxBad : L.maxOwn; say.classList.toggle('is-bad', !!bad); box.setAttribute('aria-invalid', String(!!bad)); }
    function save() {
      var v = TD.heartMax(+box.value), empty = !box.value.trim() && !box.validity.badInput;
      if (!v && !empty) { told(true); return; }
      TD.ownMax.set(empty ? null : v); told(); changed();
    }
    function rows(zones, max) {
      var low = TD.health.floors(max), all = zones.reduce(function (a, x) { return a + x; }, 0), top = Math.max.apply(null, zones);
      return [5, 4, 3, 2, 1, 0].map(function (z) {
        var bar = h('i'); bar.style.width = top ? 100 * zones[z] / top + '%' : '0'; bar.style.background = U.V.css(z ? 'viz-4' : 'viz-mute');
        return h('div', { class: 'td-zones__row' }, [
          h('dt', null, [h('b', null, z ? 'Zone ' + z : 'Below zone 1'), h('small', null, z === 5 ? 'from ' + low[4] + ' bpm' : z ? low[z - 1] + '–' + (low[z] - 1) + ' bpm' : 'under ' + low[0] + ' bpm')]),
          h('dd', { class: 'td-zones__bar', 'aria-hidden': 'true' }, bar),
          h('dd', { class: 'td-zones__time' }, [h('b', null, U.shortTime(zones[z])), h('small', null, all ? U.pct(zones[z] / all) : '')])
        ]);
      });
    }
    return { el: card.el, update: function (r, max, fromApp, why, lang) {
      if (r.zones) { list.replaceChildren.apply(list, rows(r.zones, max)); if (list.parentNode !== card.stage) card.stage.replaceChildren(list); }
      else card.stage.replaceChildren(h('p', { class: 'td-none', lang: r.mean == null ? lang : null }, r.mean == null ? why : L.noMax));
      if (fromApp) card.foot.replaceChildren(h('p', { class: 'td-fine' }, U.say(L.maxApp, { n: max })));
      else {
        if (form.parentNode !== card.foot) card.foot.replaceChildren(form);
        if (document.activeElement !== box) { box.value = max || ''; told(); }
      }
      card.note(r.zones ? L.zones : '');
    } };
  };
})();
