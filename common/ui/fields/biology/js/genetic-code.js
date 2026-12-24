/* fields/biology/js/genetic-code.js — bảng mã di truyền chuẩn (NCBI table 1) và 20 amino acid; sequence.js và codons.js dùng chung qua Kit.bioCode. */
Kit.define('bio-code', function () {
  'use strict';
  var AA = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', B = 'TCAG';
  var N = { A: 'Ala Alanine n', R: 'Arg Arginine b', N: 'Asn Asparagine p', D: 'Asp Aspartic_acid a', C: 'Cys Cysteine p', Q: 'Gln Glutamine p', E: 'Glu Glutamic_acid a', G: 'Gly Glycine n', H: 'His Histidine b', I: 'Ile Isoleucine n',
    L: 'Leu Leucine n', K: 'Lys Lysine b', M: 'Met Methionine n', F: 'Phe Phenylalanine n', P: 'Pro Proline n', S: 'Ser Serine p', T: 'Thr Threonine p', W: 'Trp Tryptophan n', Y: 'Tyr Tyrosine p', V: 'Val Valine n', '*': 'Stop Stop s' };
  var GROUP = { n: 'Nonpolar', p: 'Polar', a: 'Acidic', b: 'Basic', s: 'Stop' }, code = {}, aa = {};
  Object.keys(N).forEach(function (k) { var x = N[k].split(' '); aa[k] = { one: k, abbr: x[0], name: x[1].replace('_', ' '), g: x[2], group: GROUP[x[2]] }; });
  for (var i = 0; i < 64; i++) code[B[i >> 4] + B[(i >> 2) & 3] + B[i & 3]] = AA[i];
  return {
    aa: aa, group: GROUP, code: code,
    of: function (codon) { return aa[code[codon.toUpperCase().replace(/U/g, 'T')]]; },              // 'GAG' | 'gag' | 'AUG' → {one, abbr, name, g, group}
    same: function (one) { return Object.keys(code).filter(function (c) { return code[c] === one; }).map(function (c) { return c.replace(/T/g, 'U'); }); },
    legend: function (Kit) { return Kit.h('ul', { class: 'k-legend k-legend--stage', lang: 'en' }, Object.keys(GROUP).map(function (g) { return Kit.h('li', null, [Kit.h('i', { class: 'k-bio-aa', 'data-g': g, 'aria-hidden': 'true' }), GROUP[g]]); })); }
  };
});
