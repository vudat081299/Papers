/* fields/languages/js/base.js — mảnh dùng chung: Kit.langBase.
   words(chữ, lang)            → [Node] chữ có ruby và **đậm**; bật tắt cách đọc bằng class k-lang-noread trên khung bao
   line(tag, class, chữ, lang) → phần tử mang lang và dir đúng cho đoạn chữ ấy
   say(chữ, lang, nhãn)        → nút đọc bằng giọng của máy; máy không có giọng của tiếng ấy thì nút ẩn (vẫn giữ chỗ, trang không nhảy)
   press(el, fn)               → chữ bấm được mà vẫn bôi đen, chép được: nút theo chuột, chạm, Enter, Space */
Kit.define('lang-base', function (Kit) {
  'use strict';
  var P = Kit.langParse, RTL = /^(ar|arc|dv|fa|he|ku|ps|sd|syr|ug|ur|yi)\b/i, synth = window.speechSynthesis, buttons = [], playing = null;
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11"/></svg>';

  function words(s, lang) {
    var out = [];
    function part(t) { return P.ruby(t).map(function (p) { return p.r ? Kit.h('ruby', null, [p.t, Kit.h('rp', null, '('), Kit.h('rt', { lang: /^zh/.test(lang || '') ? 'zh-Latn' : null }, p.r), Kit.h('rp', null, ')')]) : p.t; }); }
    String(s).split('**').forEach(function (t, i) { if (t) { if (i % 2) out.push(Kit.h('b', null, part(t))); else out = out.concat(part(t)); } });
    return out;
  }
  function rtl(lang) { return RTL.test(lang || ''); }
  function line(tag, cls, s, lang) { return Kit.h(tag, { class: cls || null, lang: lang || null, dir: rtl(lang) ? 'rtl' : lang ? 'ltr' : null }, words(s, lang)); }

  /** Giọng hợp nhất: đúng mã (en-GB), rồi cùng tiếng (en); ưu tiên giọng có sẵn trên máy. */
  function voice(lang) {
    var all = synth ? synth.getVoices() : [], want = String(lang || '').toLowerCase().replace('_', '-'), base = want.split('-')[0];
    function code(v) { return v.lang.toLowerCase().replace('_', '-'); }
    var same = all.filter(function (v) { return code(v) === want; }), near = all.filter(function (v) { return code(v).split('-')[0] === base; });
    var pool = same.length ? same : near;
    return pool.filter(function (v) { return v.localService; })[0] || pool[0] || null;
  }
  function refresh() { buttons = buttons.filter(function (b) { return b.isConnected || !b.__seen; }); buttons.forEach(function (b) { b.__seen = b.isConnected; b.classList.toggle('is-off', !voice(b.__lang)); }); }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', refresh);
  function stop() { if (playing) playing.classList.remove('is-on'); playing = null; if (synth) synth.cancel(); }
  function say(s, lang, label) {
    var b = Kit.h('button', { class: 'k-icbtn k-icbtn--ghost k-lang-say', type: 'button', 'aria-label': label || 'Listen', title: 'Listen', html: ICON });
    b.__lang = lang; b.classList.toggle('is-off', !voice(lang)); buttons.push(b);
    b.addEventListener('click', function (e) {
      e.stopPropagation();
      var again = playing === b; stop();
      if (again) return;
      var u = new SpeechSynthesisUtterance(P.plain(s)), v = voice(b.__lang);
      if (!v) return;
      u.voice = v; u.lang = v.lang; u.rate = .9;
      u.onend = u.onerror = function () { if (playing === b) { b.classList.remove('is-on'); playing = null; } };
      playing = b; b.classList.add('is-on'); synth.speak(u);
    });
    return b;
  }

  function press(el, fn) {
    el.setAttribute('role', 'button'); el.setAttribute('tabindex', '0'); el.classList.add('k-lang-press');
    el.addEventListener('click', function () { var s = getSelection(); if (s && !s.isCollapsed && s.toString().trim()) return; fn(); });      // vừa quét chọn chữ: không tính là bấm
    el.addEventListener('keydown', function (e) { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); fn(); } });
    return el;
  }
  return { words: words, line: line, say: say, press: press, rtl: rtl, voice: voice };
});
