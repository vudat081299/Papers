/* components/media.js — video, audio, video nhúng từ nơi khác (css/components/media.css).
   figure.k-media > video[controls] | audio[controls], rồi figcaption, rồi bản chữ ol.k-media__text > li[data-t="0:03"] (tuỳ chọn).
   Bản chữ: bấm một dòng thì phát từ đó, dòng đang phát sáng lên. Audio: kit dựng thanh phát cùng dáng với nút, thanh trượt.
   Nhúng: figure.k-media[data-k-embed="youtube"][data-id="…"][data-title="…"] > img (ảnh bìa). Chưa bấm thì không tải gì từ ngoài.
   Nơi nhúng được phép khai ở js/core/libs.js (EMBEDS). Mỗi lúc chỉ một video / audio chạy. */
Kit.define('media', function (Kit) {
  'use strict';
  function sec(s) { return String(s || 0).split(':').reduce(function (n, p) { return n * 60 + (+p || 0); }, 0); }
  function clock(t) { t = Math.max(0, Math.floor(t || 0)); var h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(t % 60).padStart(2, '0'); }

  /** Tới giây t. Máy chủ không trả từng đoạn (python3 -m http.server không có Range) thì trình duyệt không nhảy được:
      tải trọn file một lần rồi phát từ bộ nhớ. */
  function seek(m, t, then) {
    then = then || function () {};
    function go() { m.currentTime = t; then(); }
    if (m.readyState < 1) {
      m.addEventListener('loadedmetadata', function () { seek(m, t, then); }, { once: true });
      if (m.networkState !== 2) { m.preload = 'metadata'; m.load(); }
      return;
    }
    if (t < .05 || (m.seekable.length && m.seekable.end(m.seekable.length - 1) >= Math.min(t, m.duration - .1)) || /^blob:/.test(m.currentSrc)) return go();
    if (m._kWant) { m._kWant = [t, then]; return; }
    m._kWant = [t, then];
    fetch(m.currentSrc).then(function (r) { return r.blob(); }).then(function (b) {
      m.addEventListener('loadedmetadata', function () { var w = m._kWant; m._kWant = null; m.currentTime = w[0]; w[1](); }, { once: true });
      m.src = URL.createObjectURL(b);
    }).catch(function () { m._kWant = null; go(); });
  }
  function play(m) { var p = m.play(); if (p) p.catch(function () { /* trình duyệt chặn, hoặc bị dừng ngay sau đó */ }); }

  function audio(f, a) {
    var btn = Kit.h('button', { class: 'k-icbtn k-media__play', type: 'button', 'aria-label': Kit.t('Play') });
    var bar = Kit.h('input', { class: 'k-range', type: 'range', min: 0, max: 100, step: .1, value: 0, 'data-k-range': 'off', 'aria-label': Kit.t('Position') });
    var now = Kit.h('span', { class: 'k-media__time' }), len = sec(f.getAttribute('data-length'));
    function total() { return isFinite(a.duration) && a.duration ? a.duration : len; }
    function sync() {
      var d = total(), t = a.currentTime;
      bar.max = d || 1; bar.value = t;
      bar.style.setProperty('--k-fill', (d ? 100 * t / d : 0) + '%');
      bar.setAttribute('aria-valuetext', clock(t) + ' of ' + clock(d));
      now.textContent = clock(t) + ' / ' + clock(d);
    }
    function icon() { btn.innerHTML = Kit.icon(a.paused ? 'play' : 'pause'); btn.setAttribute('aria-label', Kit.t(a.paused ? 'Play' : 'Pause')); }
    btn.addEventListener('click', function () { if (a.paused) play(a); else a.pause(); });
    bar.addEventListener('input', function () { var t = +bar.value; bar.style.setProperty('--k-fill', 100 * t / bar.max + '%'); seek(a, t, sync); });
    ['timeupdate', 'loadedmetadata', 'seeked'].forEach(function (e) { a.addEventListener(e, sync); });
    ['play', 'pause', 'ended'].forEach(function (e) { a.addEventListener(e, icon); });
    function dead() { now.textContent = Kit.t('Audio not available'); btn.disabled = bar.disabled = true; }
    a.addEventListener('error', dead, true);
    a.removeAttribute('controls');
    a.after(Kit.h('div', { class: 'k-media__bar' }, [btn, bar, now]));
    icon(); sync();
  }
  function script(f, m) {
    var rows = Kit.$$('.k-media__text > [data-t]', f);
    rows.forEach(function (li) {
      var b = Kit.h('button', { class: 'k-media__cue', type: 'button' }, Kit.h('span', { class: 'k-media__t' }, clock(sec(li.getAttribute('data-t'))))), t = Kit.h('span');
      while (li.firstChild) t.appendChild(li.firstChild);
      b.appendChild(t); li.appendChild(b);
      b.addEventListener('click', function () { seek(m, sec(li.getAttribute('data-t')), function () { mark(); play(m); }); });
    });
    function mark() {
      var t = m.currentTime + .05, on = -1;
      if (t > .06 || !m.paused) rows.forEach(function (li, i) { if (sec(li.getAttribute('data-t')) <= t) on = i; });
      rows.forEach(function (li, i) { li.classList.toggle('is-on', i === on); if (i === on) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); });
    }
    if (rows.length) ['timeupdate', 'play', 'seeked'].forEach(function (e) { m.addEventListener(e, mark); });
  }
  function embed(f) {
    var name = f.getAttribute('data-k-embed'), E = Kit.embeds && Kit.embeds[name], id = f.getAttribute('data-id'), img = Kit.$(':scope > img, :scope > svg', f);
    if (!E || !id) { console.error('Kit.media: unknown embed "' + name + '" (declare it in common/ui/js/core/libs.js) or missing data-id'); return; }
    var title = f.getAttribute('data-title') || (img && img.getAttribute('alt')) || 'Video';
    var btn = Kit.h('button', { class: 'k-media__poster', type: 'button', 'aria-label': Kit.t('Play') + ': ' + title });
    f.insertBefore(btn, f.firstChild);
    if (img) btn.appendChild(img);
    btn.appendChild(Kit.h('span', { class: 'k-media__go', 'aria-hidden': 'true', html: Kit.icon('play') }));
    btn.appendChild(Kit.h('span', { class: 'k-chip k-chip--float k-media__host' }, Kit.t('Loads from {host}', { host: E.host })));
    btn.addEventListener('click', function () {
      var fr = Kit.h('iframe', { src: E.url(id), title: title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', referrerpolicy: 'strict-origin-when-cross-origin' });
      btn.replaceWith(fr);
      fr.focus();
    });
  }
  function setup(f) {
    if (f._kDone) return;
    f._kDone = true;
    if (f.hasAttribute('data-k-embed')) return embed(f);
    var m = Kit.$('video, audio', f);
    if (!m) return;
    if (m.error) m.load();   // sinh ra trong <template> (lưới ô mẫu): lần tải đầu bị trình duyệt chặn; file hỏng thật thì báo lỗi lại
    if (m.tagName === 'AUDIO') { f.classList.add('k-media--audio'); audio(f, m); }
    script(f, m);
    m.addEventListener('play', function () { Kit.$$('.k-media :is(video, audio)').forEach(function (o) { if (o !== m) o.pause(); }); });
  }
  function all(root) { Kit.$$('.k-media', root).forEach(setup); }
  /* Đóng popup, sang ô khác của lưới: dừng phát. */
  function quiet() { Kit.$$('.k-media :is(video, audio)').forEach(function (m) { if (!m.paused && !m.getClientRects().length && !(m.nextElementSibling || m).getClientRects().length) m.pause(); }); }
  return { init: function () { all(); Kit.on('modal', quiet); Kit.on('gallery', quiet); }, mount: all };
});
