/* fields/cryptography/js/pubkey.js — Public-key arithmetic: RSA, Diffie–Hellman, ElGamal tính từng dòng với số nhỏ; bấm một dòng để xem bảng tính của nó. figure.k-viz.k-crypto-pubkey.
   JSON: { "scheme": "rsa", "p", "q", "e", "m", "task"?: "encrypt" | "sign" }
      | { "scheme": "dh", "p", "g", "a", "b" }
      | { "scheme": "elgamal", "p", "g", "x", "r", "m" }          "step"?: dòng mở sẵn (từ 0)
   Số nguyên tới 10^12 (nguyên tố p, q của RSA tới 10^6), sửa được ngay trong hình. Không đệm, không băm: chỉ để học. */
Kit.define('crypto-pubkey', function (Kit) {
  'use strict';
  var V = Kit.viz, h = Kit.h, C = Kit.cryptoCore, X = C.X, N = C.num, one = 1n;

  /* Bảng tính của một dòng */
  function powT(a, e, n, na, ne) {
    var s = X.powSteps(a, e, n);
    return { cap: ne + ' = ' + N(e) + ' in binary is ' + e.toString(2) + '. Start from ' + na + ', square on every row, multiply in the rows whose bit is 1.', head: ['Bit', 'Square', 'Product so far'],
      rows: s.map(function (r) { return { on: r.bit, cells: [String(r.bit), N(r.sq), r.bit ? N(r.acc) : '·'] }; }) };
  }
  function invT(e, phi) {
    var g = X.egcd(phi, e), y = g.y;
    return { cap: 'Extended Euclid. Last column times ' + N(e) + ' leaves the remainder, mod ' + N(phi) + '. The inverse is ' + N(y) + (y < 0n ? ' + ' + N(phi) + ' = ' + N(X.mod(y, phi)) : '') + '.', head: ['Division', 'Remainder', 'Coefficient'],
      rows: g.rows.map(function (r, i) { var next = g.rows[i + 1]; return { on: r.r === one, cells: [N(r.a) + ' = ' + N(r.q) + '\u00a0·\u00a0' + N(r.b), N(r.r), next ? N(next.y) : '·'] }; }) };
  }
  function mulT(list) { return { cap: '', head: ['Expression', 'Value'], rows: list.map(function (r) { return { on: r[2], cells: [r[0], N(r[1])] }; }) }; }

  function prime(v, name) { return X.isPrime(v) ? null : name + ' = ' + N(v) + ' is not prime'; }
  var S = {
    rsa: {
      keys: [['p', 'Prime p'], ['q', 'Prime q'], ['e', 'Exponent e'], ['m', 'Message m']], cap: { p: 1000000n, q: 1000000n },
      check: function (v) {
        var phi = (v.p - one) * (v.q - one);
        return prime(v.p, 'p') ? ['p', prime(v.p, 'p')] : prime(v.q, 'q') ? ['q', prime(v.q, 'q')] : v.p === v.q ? ['q', 'p and q must differ'] : phi < 4n ? ['p', 'p and q are too small: no exponent e fits'] : v.e < 3n || v.e >= phi ? ['e', 'e must lie between 3 and φ(n) = ' + N(phi)] : X.gcd(v.e, phi) !== one ? ['e', 'gcd(e, φ(n)) = ' + N(X.gcd(v.e, phi)) + ', must be 1'] : v.m >= v.p * v.q ? ['m', 'm must be smaller than n = ' + N(v.p * v.q)] : null;
      },
      lines: function (v, sign) {
        var n = v.p * v.q, phi = (v.p - one) * (v.q - one), d = X.inv(v.e, phi), c = X.pow(v.m, sign ? d : v.e, n), b = X.pow(c, sign ? v.e : d, n), L = [
          ['Two primes', 'p = ' + N(v.p) + ', q = ' + N(v.q), 's', 'Hai số nguyên tố chọn ngẫu nhiên. Thực tế mỗi số dài từ 1024 bit.', mulT([['p', v.p], ['q', v.q]])],
          ['Modulus', 'n = p · q = ' + N(n), 'p', 'Nhân thì dễ, tách n ra lại p và q thì khó. Độ an toàn dựa vào đó.', mulT([['p', v.p], ['q', v.q], ['p · q', n, 1]])],
          ['Totient', 'φ(n) = (p − 1)(q − 1) = ' + N(phi), 's', 'Biết φ(n) là tính được d, nên phải giữ kín như p và q.', mulT([['p − 1', v.p - one], ['q − 1', v.q - one], ['(p − 1)(q − 1)', phi, 1]])],
          ['Private exponent', 'd = e^{−1} mod φ(n) = ' + N(d), 's', 'd · e chia φ(n) dư 1.', invT(v.e, phi)]];
        return L.concat(sign ? [
          ['Sign', 's = m^d mod n = ' + N(c), 'p', 'Chỉ người giữ d làm được. Thực tế ký lên mã băm đã đệm, không ký thẳng m.', powT(v.m, d, n, 'm', 'd')],
          ['Verify', 's^e mod n = ' + N(b) + (b === v.m ? ' = m ✓' : ' ≠ m'), 'p', 'Ai có n và e cũng kiểm được.', powT(c, v.e, n, 's', 'e')]] : [
          ['Encrypt', 'c = m^e mod n = ' + N(c), 'p', 'Ai có n và e cũng mã hoá được. Thực tế phải đệm ngẫu nhiên (OAEP) trước khi mã hoá.', powT(v.m, v.e, n, 'm', 'e')],
          ['Decrypt', 'c^d mod n = ' + N(b) + (b === v.m ? ' = m ✓' : ' ≠ m'), 's', 'Chỉ người giữ d làm được.', powT(c, d, n, 'c', 'd')]]);
      }
    },
    dh: {
      keys: [['p', 'Prime p'], ['g', 'Generator g'], ['a', 'Alice’s secret a'], ['b', 'Bob’s secret b']],
      check: function (v) { return prime(v.p, 'p') ? ['p', prime(v.p, 'p')] : v.g < 2n || v.g >= v.p ? ['g', 'g must lie between 2 and p − 1'] : v.a < one || v.a >= v.p ? ['a', 'a must lie between 1 and p − 1'] : v.b < one || v.b >= v.p ? ['b', 'b must lie between 1 and p − 1'] : null; },
      lines: function (v) {
        var A = X.pow(v.g, v.a, v.p), B = X.pow(v.g, v.b, v.p), s = X.pow(B, v.a, v.p), t = X.pow(A, v.b, v.p);
        return [['Agree in public', 'p = ' + N(v.p) + ', g = ' + N(v.g), 'p', 'Hai số này ai cũng biết. Nhiều người dùng chung cũng được, miễn p đủ dài.', mulT([['p', v.p], ['g', v.g]])],
          ['Alice sends', 'A = g^a mod p = ' + N(A), 'p', 'Alice giữ a, chỉ gửi A.', powT(v.g, v.a, v.p, 'g', 'a')],
          ['Bob sends', 'B = g^b mod p = ' + N(B), 'p', 'Bob giữ b, chỉ gửi B.', powT(v.g, v.b, v.p, 'g', 'b')],
          ['Alice computes', 'B^a mod p = ' + N(s), 's', 'Bí mật chung, chưa từng đi qua kênh.', powT(B, v.a, v.p, 'B', 'a')],
          ['Bob computes', 'A^b mod p = ' + N(t) + (s === t ? ' ✓ same' : ''), 's', 'Bằng nhau vì (g^b)^a = (g^a)^b.', powT(A, v.b, v.p, 'A', 'b')]];
      }
    },
    elgamal: {
      keys: [['p', 'Prime p'], ['g', 'Generator g'], ['x', 'Private key x'], ['r', 'One-time r'], ['m', 'Message m']],
      check: function (v) { return prime(v.p, 'p') ? ['p', prime(v.p, 'p')] : v.g < 2n || v.g >= v.p ? ['g', 'g must lie between 2 and p − 1'] : v.x < one || v.x >= v.p ? ['x', 'x must lie between 1 and p − 1'] : v.r < one || v.r >= v.p ? ['r', 'r must lie between 1 and p − 1'] : v.m < one || v.m >= v.p ? ['m', 'm must lie between 1 and p − 1'] : null; },
      lines: function (v) {
        var y = X.pow(v.g, v.x, v.p), c = X.pow(v.g, v.r, v.p), k = X.pow(y, v.r, v.p), e = v.m * k % v.p, z = X.pow(c, v.x, v.p), i = X.inv(z, v.p), back = e * i % v.p;
        return [['Public key', 'y = g^x mod p = ' + N(y), 'p', 'Giống nửa của Bob trong Diffie–Hellman, nhưng dùng lâu dài.', powT(v.g, v.x, v.p, 'g', 'x')],
          ['First half', 'c_1 = g^r mod p = ' + N(c), 'p', 'r chọn mới cho từng thông điệp. Dùng lại r thì ai biết một thông điệp tính ra được thông điệp kia.', powT(v.g, v.r, v.p, 'g', 'r')],
          ['Shared mask', 'k = y^r mod p = ' + N(k), 's', 'Đúng là bí mật chung của Diffie–Hellman.', powT(y, v.r, v.p, 'y', 'r')],
          ['Second half', 'c_2 = m · k mod p = ' + N(e), 'p', 'Bản mã là cặp (c_1, c_2), dài gấp đôi thông điệp.', mulT([['m', v.m], ['k', k], ['m · k mod p', e, 1]])],
          ['Receiver’s mask', 'c_1^x mod p = ' + N(z) + (z === k ? ' = k ✓' : ''), 's', 'Người nhận tính lại k bằng khoá bí mật x.', powT(c, v.x, v.p, 'c_1', 'x')],
          ['Decrypt', 'c_2 · k^{−1} mod p = ' + N(back) + (back === v.m ? ' = m ✓' : ''), 's', 'Chia cho k là nhân với nghịch đảo của k.', invT(z, v.p)]];
      }
    }
  };

  return Kit.dataFigure.module('k-crypto-pubkey', function (f) {
    var d = f.data, R = S[d.scheme], v = {}, sign = d.task === 'sign', LIM = 1000000000000n;
    f.need(R, '"scheme" là rsa, dh hoặc elgamal.');
    function lim(k) { return R.cap && R.cap[k] || LIM; }
    R.keys.forEach(function (k) { v[k[0]] = C.int(f, d[k[0]], k[0]); f.need(v[k[0]] <= lim(k[0]), '"' + k[0] + '" tối đa ' + N(lim(k[0])) + ': hình này dành cho số nhỏ.'); });
    var err = R.check(v);
    f.need(!err, err && '"' + err[0] + '": ' + err[1] + '.');
    var sel = Kit.clamp(Math.round(d.step == null ? 3 : +d.step || 0), 0, 5), L;

    var list = h('div', { class: 'k-crypto-pubkey__list', role: 'group', 'aria-label': 'Steps' }), det = h('div', { class: 'k-crypto-pubkey__det' });
    f.stage.append(h('div', { class: 'k-crypto-pubkey__in' }, [list, det]));
    var NOTE = C.NOTE + '. Real keys are hundreds of digits long.', note = h('p', { class: 'k-crypto-pubkey__note', role: 'status' }, NOTE);
    var fields = {}, ctl = V.ui.controls(R.keys.map(function (k) {
      var input = h('input', { class: 'k-input', type: 'text', inputmode: 'numeric', value: String(v[k[0]]), autocomplete: 'off', oninput: read });
      fields[k[0]] = input;
      return h('label', { class: 'k-control' }, [h('span', { class: 'k-control__label' }, k[1]), input]);
    }));
    ctl.style.setProperty('--k-control-min', '130px');
    V.ui(f.fig, { head: d.scheme === 'rsa' ? [f.choice({ label: 'Use the key to', options: [[false, 'Encrypt'], [true, 'Sign']], value: sign, onChange: function (x) { sign = x; compute(); } })] : [], ui: [h('div', null, ctl), note] });

    function read() {      // chữ gõ vào → số; sai thì giữ kết quả cũ và nói sai ở đâu
      var w = {}, bad = null;
      R.keys.forEach(function (k) {
        var s = fields[k[0]].value.replace(/[\s,]/g, '');
        if (!/^\d{1,15}$/.test(s)) bad = bad || [k[0], k[1] + ' needs a whole number']; else if (BigInt(s) > lim(k[0])) bad = bad || [k[0], k[1] + ' can be at most ' + N(lim(k[0]))]; else w[k[0]] = BigInt(s);
      });
      bad = bad || R.check(w);
      R.keys.forEach(function (k) { fields[k[0]].setAttribute('aria-invalid', String(!!bad && bad[0] === k[0])); });
      note.textContent = bad ? '✗ ' + bad[1] + '. The steps above still show the last valid numbers.' : NOTE; note.classList.toggle('is-bad', !!bad);
      list.classList.toggle('is-stale', !!bad); det.classList.toggle('is-stale', !!bad);
      if (!bad) { v = w; compute(); }
    }
    var btns = [];
    function compute() {
      L = R.lines(v, sign);
      if (!btns.length) { btns = L.map(function (_, i) { return h('div', { class: 'k-crypto-pubkey__line', role: 'button', tabindex: '0', onclick: function () { sel = i; show(); }, onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = i; show(); } } }); }); list.append.apply(list, btns); }
      sel = Math.min(sel, L.length - 1);
      L.forEach(function (l, i) { btns[i].replaceChildren(h('span', { class: 'k-crypto-pubkey__n', 'aria-hidden': 'true' }, String(i + 1)), h('span', { class: 'k-crypto-pubkey__t' }, l[0]), h('span', { class: 'k-chip' + (l[2] === 'p' ? ' k-chip--outline' : ' k-chip--accent') }, l[2] === 'p' ? 'public' : 'secret'), h('span', { class: 'k-crypto-pubkey__f' }, C.rich(l[1]))); });
      show();
    }
    function show() {
      btns.forEach(function (b, i) { b.setAttribute('aria-pressed', String(i === sel)); });
      var l = L[sel], t = l[4];
      det.replaceChildren(h('p', { class: 'k-crypto-pubkey__why' }, [h('b', { lang: 'en' }, l[0]), ' ', C.rich(l[3])]),
        h('div', { class: 'k-crypto-pubkey__tab', tabindex: '0', role: 'region', 'aria-label': l[0] + ', worked table' }, [t.cap ? h('p', { class: 'k-crypto-pubkey__cap', lang: 'en' }, C.rich(t.cap)) : null, h('table', { class: 'k-table k-table--compact' }, [h('thead', null, h('tr', null, t.head.map(function (x, i) { return h('th', { class: i ? 'num' : null }, C.rich(x)); }))),
          h('tbody', null, t.rows.map(function (r) { return h('tr', { class: r.on ? 'is-hl' : null }, r.cells.map(function (x, i) { return h('td', { class: i ? 'num' : null }, C.rich(x)); })); }))])]));
    }
    compute();
    /* Thử với số dài nhất gõ được: dòng nào khi ấy xuống hàng thì chừa sẵn chỗ, gõ số ngắn hay dài khung vẫn cao như nhau. */
    V.hold(list, function (snap) {
      var fs = Kit.$$('.k-crypto-pubkey__f', list), old = fs.map(function (e) { return e.firstChild; }), big = '= 999,999,999,999';
      fs.forEach(function (e, i) { e.replaceChildren(C.rich(L[i][1].replace(/= [\d,]*\d/g, i || !R.cap ? big : '= 999,983'))); });
      snap(); fs.forEach(function (e, i) { e.replaceChildren(old[i]); });
    });
  });
});
