/* fields/chemistry/js/elements.js — 118 nguyên tố, dữ liệu chung của mọi component Chemistry. Kit.chemElements.
   Mỗi dòng: "ký hiệu tên khối_lượng độ_âm_điện IE₁ bán_kính|cấu hình electron"; "-" = chưa có số.
   Nguồn: khối lượng nguyên tử: IUPAC / CIAAW 2021, rút gọn 5 chữ số, kèm bản sửa 2024 cho Zr, Gd, Lu; [A] = số khối của một đồng vị sống lâu (nguyên tố không có khối lượng chuẩn).
   Độ âm điện Pauling: CRC Handbook. IE₁ (kJ/mol) và cấu hình trạng thái cơ bản: NIST Atomic Spectra Database; từ Z = 104 cấu hình là dự đoán lý thuyết.
   Bán kính cộng hoá trị (pm): Cordero và cộng sự, Dalton Trans. 2008, 2832 (C sp³; Mn, Fe, Co spin thấp).
   Bố cục theo bảng IUPAC: La–Lu và Ac–Lr đứng riêng. list[i] = {z, sym, name, mass, a (số để tính), en, ie, r, conf, period, group, block, cat, state}. */
Kit.define('chem-elements', function () {
  'use strict';
  var ROWS = [
    'H Hydrogen 1.0080 2.20 1312 31|1s1',
    'He Helium 4.0026 - 2372 28|1s2',
    'Li Lithium 6.94 0.98 520 128|[He] 2s1',
    'Be Beryllium 9.0122 1.57 900 96|[He] 2s2',
    'B Boron 10.81 2.04 801 84|[He] 2s2 2p1',
    'C Carbon 12.011 2.55 1086 76|[He] 2s2 2p2',
    'N Nitrogen 14.007 3.04 1402 71|[He] 2s2 2p3',
    'O Oxygen 15.999 3.44 1314 66|[He] 2s2 2p4',
    'F Fluorine 18.998 3.98 1681 57|[He] 2s2 2p5',
    'Ne Neon 20.180 - 2081 58|[He] 2s2 2p6',
    'Na Sodium 22.990 0.93 496 166|[Ne] 3s1',
    'Mg Magnesium 24.305 1.31 738 141|[Ne] 3s2',
    'Al Aluminium 26.982 1.61 578 121|[Ne] 3s2 3p1',
    'Si Silicon 28.085 1.90 787 111|[Ne] 3s2 3p2',
    'P Phosphorus 30.974 2.19 1012 107|[Ne] 3s2 3p3',
    'S Sulfur 32.06 2.58 1000 105|[Ne] 3s2 3p4',
    'Cl Chlorine 35.45 3.16 1251 102|[Ne] 3s2 3p5',
    'Ar Argon 39.95 - 1521 106|[Ne] 3s2 3p6',
    'K Potassium 39.098 0.82 419 203|[Ar] 4s1',
    'Ca Calcium 40.078 1.00 590 176|[Ar] 4s2',
    'Sc Scandium 44.956 1.36 633 170|[Ar] 3d1 4s2',
    'Ti Titanium 47.867 1.54 659 160|[Ar] 3d2 4s2',
    'V Vanadium 50.942 1.63 651 153|[Ar] 3d3 4s2',
    'Cr Chromium 51.996 1.66 653 139|[Ar] 3d5 4s1',
    'Mn Manganese 54.938 1.55 717 139|[Ar] 3d5 4s2',
    'Fe Iron 55.845 1.83 762 132|[Ar] 3d6 4s2',
    'Co Cobalt 58.933 1.88 760 126|[Ar] 3d7 4s2',
    'Ni Nickel 58.693 1.91 737 124|[Ar] 3d8 4s2',
    'Cu Copper 63.546 1.90 745 132|[Ar] 3d10 4s1',
    'Zn Zinc 65.38 1.65 906 122|[Ar] 3d10 4s2',
    'Ga Gallium 69.723 1.81 579 122|[Ar] 3d10 4s2 4p1',
    'Ge Germanium 72.630 2.01 762 120|[Ar] 3d10 4s2 4p2',
    'As Arsenic 74.922 2.18 944 119|[Ar] 3d10 4s2 4p3',
    'Se Selenium 78.971 2.55 941 120|[Ar] 3d10 4s2 4p4',
    'Br Bromine 79.904 2.96 1140 120|[Ar] 3d10 4s2 4p5',
    'Kr Krypton 83.798 - 1351 116|[Ar] 3d10 4s2 4p6',
    'Rb Rubidium 85.468 0.82 403 220|[Kr] 5s1',
    'Sr Strontium 87.62 0.95 549 195|[Kr] 5s2',
    'Y Yttrium 88.906 1.22 600 190|[Kr] 4d1 5s2',
    'Zr Zirconium 91.222 1.33 640 175|[Kr] 4d2 5s2',
    'Nb Niobium 92.906 1.60 652 164|[Kr] 4d4 5s1',
    'Mo Molybdenum 95.95 2.16 684 154|[Kr] 4d5 5s1',
    'Tc Technetium [97] 2.10 687 147|[Kr] 4d5 5s2',
    'Ru Ruthenium 101.07 2.20 710 146|[Kr] 4d7 5s1',
    'Rh Rhodium 102.91 2.28 720 142|[Kr] 4d8 5s1',
    'Pd Palladium 106.42 2.20 804 139|[Kr] 4d10',
    'Ag Silver 107.87 1.93 731 145|[Kr] 4d10 5s1',
    'Cd Cadmium 112.41 1.69 868 144|[Kr] 4d10 5s2',
    'In Indium 114.82 1.78 558 142|[Kr] 4d10 5s2 5p1',
    'Sn Tin 118.71 1.96 709 139|[Kr] 4d10 5s2 5p2',
    'Sb Antimony 121.76 2.05 831 139|[Kr] 4d10 5s2 5p3',
    'Te Tellurium 127.60 2.10 869 138|[Kr] 4d10 5s2 5p4',
    'I Iodine 126.90 2.66 1008 139|[Kr] 4d10 5s2 5p5',
    'Xe Xenon 131.29 2.60 1170 140|[Kr] 4d10 5s2 5p6',
    'Cs Caesium 132.91 0.79 376 244|[Xe] 6s1',
    'Ba Barium 137.33 0.89 503 215|[Xe] 6s2',
    'La Lanthanum 138.91 1.10 538 207|[Xe] 5d1 6s2',
    'Ce Cerium 140.12 1.12 534 204|[Xe] 4f1 5d1 6s2',
    'Pr Praseodymium 140.91 1.13 528 203|[Xe] 4f3 6s2',
    'Nd Neodymium 144.24 1.14 533 201|[Xe] 4f4 6s2',
    'Pm Promethium [145] - 539 199|[Xe] 4f5 6s2',
    'Sm Samarium 150.36 1.17 545 198|[Xe] 4f6 6s2',
    'Eu Europium 151.96 - 547 198|[Xe] 4f7 6s2',
    'Gd Gadolinium 157.25 1.20 593 196|[Xe] 4f7 5d1 6s2',
    'Tb Terbium 158.93 - 566 194|[Xe] 4f9 6s2',
    'Dy Dysprosium 162.50 1.22 573 192|[Xe] 4f10 6s2',
    'Ho Holmium 164.93 1.23 581 192|[Xe] 4f11 6s2',
    'Er Erbium 167.26 1.24 589 189|[Xe] 4f12 6s2',
    'Tm Thulium 168.93 1.25 597 190|[Xe] 4f13 6s2',
    'Yb Ytterbium 173.05 - 603 187|[Xe] 4f14 6s2',
    'Lu Lutetium 174.97 1.00 524 187|[Xe] 4f14 5d1 6s2',
    'Hf Hafnium 178.49 1.30 659 175|[Xe] 4f14 5d2 6s2',
    'Ta Tantalum 180.95 1.50 728 170|[Xe] 4f14 5d3 6s2',
    'W Tungsten 183.84 1.70 759 162|[Xe] 4f14 5d4 6s2',
    'Re Rhenium 186.21 1.90 756 151|[Xe] 4f14 5d5 6s2',
    'Os Osmium 190.23 2.20 814 144|[Xe] 4f14 5d6 6s2',
    'Ir Iridium 192.22 2.20 865 141|[Xe] 4f14 5d7 6s2',
    'Pt Platinum 195.08 2.20 864 136|[Xe] 4f14 5d9 6s1',
    'Au Gold 196.97 2.40 890 136|[Xe] 4f14 5d10 6s1',
    'Hg Mercury 200.59 1.90 1007 132|[Xe] 4f14 5d10 6s2',
    'Tl Thallium 204.38 1.80 589 145|[Xe] 4f14 5d10 6s2 6p1',
    'Pb Lead 207.2 1.80 716 146|[Xe] 4f14 5d10 6s2 6p2',
    'Bi Bismuth 208.98 1.90 703 148|[Xe] 4f14 5d10 6s2 6p3',
    'Po Polonium [209] 2.00 812 140|[Xe] 4f14 5d10 6s2 6p4',
    'At Astatine [210] 2.20 899 150|[Xe] 4f14 5d10 6s2 6p5',
    'Rn Radon [222] - 1037 150|[Xe] 4f14 5d10 6s2 6p6',
    'Fr Francium [223] 0.70 393 260|[Rn] 7s1',
    'Ra Radium [226] 0.90 509 221|[Rn] 7s2',
    'Ac Actinium [227] 1.10 519 215|[Rn] 6d1 7s2',
    'Th Thorium 232.04 1.30 609 206|[Rn] 6d2 7s2',
    'Pa Protactinium 231.04 1.50 568 200|[Rn] 5f2 6d1 7s2',
    'U Uranium 238.03 1.70 598 196|[Rn] 5f3 6d1 7s2',
    'Np Neptunium [237] 1.30 605 190|[Rn] 5f4 6d1 7s2',
    'Pu Plutonium [244] 1.30 581 187|[Rn] 5f6 7s2',
    'Am Americium [243] - 576 180|[Rn] 5f7 7s2',
    'Cm Curium [247] - 578 169|[Rn] 5f7 6d1 7s2',
    'Bk Berkelium [247] - 598 -|[Rn] 5f9 7s2',
    'Cf Californium [251] - 606 -|[Rn] 5f10 7s2',
    'Es Einsteinium [252] - 614 -|[Rn] 5f11 7s2',
    'Fm Fermium [257] - 627 -|[Rn] 5f12 7s2',
    'Md Mendelevium [258] - 635 -|[Rn] 5f13 7s2',
    'No Nobelium [259] - 639 -|[Rn] 5f14 7s2',
    'Lr Lawrencium [262] - 479 -|[Rn] 5f14 7s2 7p1',
    'Rf Rutherfordium [267] - - -|[Rn] 5f14 6d2 7s2',
    'Db Dubnium [268] - - -|[Rn] 5f14 6d3 7s2',
    'Sg Seaborgium [269] - - -|[Rn] 5f14 6d4 7s2',
    'Bh Bohrium [270] - - -|[Rn] 5f14 6d5 7s2',
    'Hs Hassium [269] - - -|[Rn] 5f14 6d6 7s2',
    'Mt Meitnerium [277] - - -|[Rn] 5f14 6d7 7s2',
    'Ds Darmstadtium [281] - - -|[Rn] 5f14 6d8 7s2',
    'Rg Roentgenium [282] - - -|[Rn] 5f14 6d9 7s2',
    'Cn Copernicium [285] - - -|[Rn] 5f14 6d10 7s2',
    'Nh Nihonium [286] - - -|[Rn] 5f14 6d10 7s2 7p1',
    'Fl Flerovium [290] - - -|[Rn] 5f14 6d10 7s2 7p2',
    'Mc Moscovium [290] - - -|[Rn] 5f14 6d10 7s2 7p3',
    'Lv Livermorium [293] - - -|[Rn] 5f14 6d10 7s2 7p4',
    'Ts Tennessine [294] - - -|[Rn] 5f14 6d10 7s2 7p5',
    'Og Oganesson [294] - - -|[Rn] 5f14 6d10 7s2 7p6'
  ];
  var CATS = {
    alkali: 'Alkali metals', alkaline: 'Alkaline earth metals', transition: 'Transition metals', lanthanoid: 'Lanthanoids', actinoid: 'Actinoids',
    metal: 'Other metals', metalloid: 'Metalloids', nonmetal: 'Reactive nonmetals', halogen: 'Halogens', noble: 'Noble gases'
  };
  var NOBLE = [2, 10, 18, 36, 54, 86, 118], bySym = {};
  function num(s) { return s === '-' ? null : +s; }
  var list = ROWS.map(function (row, i) {
    var z = i + 1, p = row.split('|'), q = p[0].split(' '), e = { z: z, sym: q[0], name: q[1], mass: q[2], a: +q[2].replace(/[\[\]]/g, ''), en: num(q[3]), ie: num(q[4]), r: num(q[5]), conf: p[1] };
    e.period = NOBLE.findIndex(function (n) { return z <= n; }) + 1;
    var last = NOBLE[e.period - 1], first = e.period === 1 ? 1 : NOBLE[e.period - 2] + 1, k = z - first + 1;
    if (e.period >= 6 && k >= 3 && k <= 17) { e.group = null; e.block = 'f'; }
    else { e.group = z === last ? 18 : k <= 2 ? k : 18 - (last - z); e.block = z === 2 || e.group <= 2 ? 's' : e.group <= 12 ? 'd' : 'p'; }
    e.cat = z >= 57 && z <= 71 ? 'lanthanoid' : z >= 89 && z <= 103 ? 'actinoid' : e.group === 18 ? 'noble' : e.group === 17 ? 'halogen' :
      ' H C N O P S Se '.indexOf(' ' + e.sym + ' ') >= 0 ? 'nonmetal' : ' B Si Ge As Sb Te '.indexOf(' ' + e.sym + ' ') >= 0 ? 'metalloid' :
      e.group === 1 ? 'alkali' : e.group === 2 ? 'alkaline' : e.block === 'd' ? 'transition' : 'metal';
    e.state = z > 99 ? null : ' H He N O F Ne Cl Ar Kr Xe Rn '.indexOf(' ' + e.sym + ' ') >= 0 ? 'Gas' : e.sym === 'Br' || e.sym === 'Hg' ? 'Liquid' : 'Solid';
    bySym[e.sym] = e;
    return e;
  });
  return { list: list, by: bySym, cats: CATS, noble: NOBLE, get: function (x) { return typeof x === 'number' ? list[x - 1] : bySym[x]; } };
});
