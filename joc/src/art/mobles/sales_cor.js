/**
 * Mobles monumentals de 3x3 caselles per al cor del cau i el portal (joc/src/art/mobles/sales_cor.js · V-04 + V-06):
 * - perola: perol gegant de coure martellejat (24 segments) sobre pedestal gòtic amb brases vives,
 *   almívar morat bullint, caramels/bunyols 3D esculpits visibles damunt la superfície i halo màgic.
 * - pou: pou valencià circular (24 segments) de carreus tallats, vòrtex maragda concèntric lluminós,
 *   arc de forja amb volutes, corriola d'or i poal de roure ple de llum de portal.
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries, tubCorbat } from '../esquelet.js';

/**
 * Construeix la geometria fusionada de la Perola (peça central 3x3, ~2,5 m d'ample).
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaPerola() {
  const p = [];
  const af = (geom) => p.push(geom);

  // 1. Halo arcà arran de terra + plataforma de pedra gòtica + fogó de brases i màgia viva
  af(prepararPeca(
    new THREE.TorusGeometry(1.26, 0.036, 8, 24),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.025, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(1.18, 1.28, 0.13, 24),
    PALETA.pedra_fosca,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.065, 0], ombraBaix: 0.25 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.98, 1.10, 0.12, 24),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, 0.18, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.80, 0.94, 0.09, 24),
    PALETA.foc,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0, 0.245, 0], ombraBaix: 0 }
  ));

  // Quatre urpes de ferro forjat que abracen el perol
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    af(prepararPeca(
      new THREE.ConeGeometry(0.16, 0.42, 10),
      PALETA.nit,
      CELDA_ATLES.METALL,
      { rot: [0, a, 0], pos: [Math.sin(a) * 0.87, 0.28, Math.cos(a) * 0.87], ombraBaix: 0.18 }
    ));
  }

  // 2. Cos bombat del gran perol de coure martellejat (#B8733A) de 24 segments suaus
  const perfilPerol = [
    new THREE.Vector2(0.02, 0.20),
    new THREE.Vector2(0.54, 0.24),
    new THREE.Vector2(0.94, 0.40),
    new THREE.Vector2(1.10, 0.68),
    new THREE.Vector2(1.03, 0.94),
    new THREE.Vector2(1.07, 1.06),
    new THREE.Vector2(1.15, 1.13),
  ];
  const cosPerol = new THREE.LatheGeometry(perfilPerol, 32);
  af(prepararPeca(cosPerol, PALETA.coure, CELDA_ATLES.METALL, { ombraBaix: 0.20 }));
  af(prepararPeca(
    new THREE.TorusGeometry(1.08, 0.08, 12, 24),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 1.10, 0], ombraBaix: 0.04 }
  ));

  // Cèrcol fosc amb 12 reblons d'or + dues grans anelles laterals
  af(prepararPeca(
    new THREE.CylinderGeometry(1.10, 1.10, 0.085, 24),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [0, 0.70, 0] }
  ));
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    af(prepararPeca(
      new THREE.SphereGeometry(0.038, 8, 6),
      PALETA.or,
      CELDA_ATLES.METALL,
      { pos: [Math.sin(a) * 1.11, 0.70, Math.cos(a) * 1.11], ombraBaix: 0.05 }
    ));
  }
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.21, 0.046, 10, 18),
      PALETA.or,
      CELDA_ATLES.METALL,
      { rot: [0.35, Math.PI / 2, 0], pos: [s * 1.12, 0.70, 0] }
    ));
  }

  // Gran cullerot de fusta amb cassó submergit a l'almívar
  af(prepararPeca(
    new THREE.CylinderGeometry(0.038, 0.03, 1.18, 12),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.36, 0.25, -0.50], pos: [0.54, 1.42, 0.28], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.14, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.24, 1.17, 0.11], ombraBaix: 0.06 }
  ));

  // 3. Almívar morat bullint + anells d'escuma + 12 caramels/bunyols esculpits DAMUNT la cúpula!
  af(prepararPeca(
    new THREE.CylinderGeometry(1.02, 1.02, 0.08, 24),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, 1.06, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.94, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.34),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { escala: [1, 0.24, 1], pos: [0, 1.00, 0], ombraBaix: 0.02 }
  ));
  // L’escuma segueix el gir del cullerot i baixa cap a la vora de l’almívar.
  for (const costat of [-1, 1]) {
    const punts = [];
    for (let i = 0; i <= 12; i++) {
      const radi = 0.22 + 0.05 * i;
      const angle = 0.33 * i + 0.38;
      const y = 1.014 + 0.24 * Math.sqrt(0.94 ** 2 - radi ** 2);
      punts.push([costat * radi * Math.cos(angle), y, costat * radi * Math.sin(angle)]);
    }
    const fil = tubCorbat(punts, [0.006, 0.034, 0.023, 0.005], 22, 5);
    af(prepararPeca(fil, costat > 0 ? PALETA.caramel_rosa : PALETA.caramel_groc,
      CELDA_ATLES.LLUM_MAGICA, { ombraBaix: 0.04 }));
  }

  // Un cordó de coure trenat i grans d'esmalt entre els dos llavis.
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    af(prepararPeca(new THREE.OctahedronGeometry(0.058), i % 2 ? 0xf1ba58 : 0x49b3a5,
      CELDA_ATLES.METALL, { escala: [1.32, 0.93, 0.52], rot: [0, angle, 0],
        pos: [1.075 * Math.sin(angle), 0.923, 1.075 * Math.cos(angle)] }));
  }
  for (const sentit of [-1, 1]) {
    const volta = [];
    for (let i = 0; i <= 96; i++) {
      const a = i * Math.PI / 48, r = 1.067 + sentit * Math.cos(12 * a) * 0.016;
      volta.push([r * Math.sin(a), 0.815 + sentit * Math.sin(12 * a) * 0.016, r * Math.cos(a)]);
    }
    af(prepararPeca(tubCorbat(volta, [0.018, 0.018], 96, 4), sentit > 0 ? PALETA.or : 0xa4552b, CELDA_ATLES.METALL));
  }

  // Bunyol daurat central + caramels, massapans i bombolles brillants ben visibles per dalt!
  af(prepararPeca(
    new THREE.TorusGeometry(0.13, 0.058, 8, 16),
    PALETA.foc,
    CELDA_ATLES.PALLA,
    { rot: [Math.PI / 2 - 0.18, 0.3, 0], pos: [-0.04, 1.28, 0.02], ombraBaix: 0.06 }
  ));
  const joies = [
    [-0.46, 0.32, PALETA.caramel_roig, CELDA_ATLES.LLUM_MAGICA, 0.115],
    [0.48, 0.26, PALETA.caramel_groc, CELDA_ATLES.LLUM_MAGICA, 0.115],
    [-0.38, -0.40, PALETA.caramel_verd, CELDA_ATLES.LLUM_MAGICA, 0.115],
    [0.40, -0.38, PALETA.caramel_blau, CELDA_ATLES.LLUM_MAGICA, 0.115],
    [0.04, 0.58, PALETA.caramel_rosa, CELDA_ATLES.LLUM_MAGICA, 0.11],
    [-0.62, -0.04, PALETA.or, CELDA_ATLES.LLUM_MAGICA, 0.105],
    [0.60, -0.08, PALETA.foc, CELDA_ATLES.LLUM_MAGICA, 0.10],
    [-0.22, 0.24, PALETA.caramel_verd, CELDA_ATLES.LLUM_MAGICA, 0.095],
    [0.20, -0.22, PALETA.caramel_rosa, CELDA_ATLES.LLUM_MAGICA, 0.095],
    [-0.08, -0.56, PALETA.caramel_groc, CELDA_ATLES.LLUM_MAGICA, 0.105],
  ];
  for (const [jx, jz, col, cel, r] of joies) {
    const dist2 = Math.min(0.85, (jx * jx + jz * jz) / (0.94 * 0.94));
    const ySup = 1.00 + 0.94 * 0.24 * Math.sqrt(Math.max(0.12, 1 - dist2)) + r * 0.42;
    af(prepararPeca(
      new THREE.SphereGeometry(r, 10, 6),
      col,
      r > 0.11 ? CELDA_ATLES.OS : cel,
      { escala: [1.18, 0.78, 1.0], pos: [jx, ySup, jz], ombraBaix: 0.02 }
    ));
    // Extrems de paper arrissat als quatre caramels grans.
    if (r > 0.11) {
      for (const costat of [-1, 1]) {
        af(prepararPeca(new THREE.ConeGeometry(r * 0.64, r * 0.85, 5), col, CELDA_ATLES.TELA,
          { pos: [jx + costat * r * 1.26, ySup, jz], rot: [0, 0, costat * Math.PI / 2] }));
      }
    }
  }

    // V-12 · la Perola, amb la gent de la casa al voltant: tres detalls més,
  // penjats del cèrcol i en la cantonada lliure (el perol ocupa tot el replanell).
  // 1) Ristra de caramels penjada de l'anella del cèrcol, a un costat.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.006, 0.006, 0.26, 4),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { rot: [0.22, 0, 0.10], pos: [1.14, 0.96, 0.30] }
  ));
  const ristra = [[1.15, 0.84, PALETA.caramel_roig], [1.17, 0.76, PALETA.caramel_groc],
    [1.15, 0.68, PALETA.caramel_verd], [1.17, 0.60, PALETA.caramel_rosa]];
  ristra.forEach(([cx, cy, col], i) => {
    af(prepararPeca(
      new THREE.IcosahedronGeometry(0.036, 1),
      col,
      CELDA_ATLES.OS,
      { escala: [1, 1.25, 1], rot: [0, i * 0.8, 0], pos: [cx, cy, 0.30], ombraBaix: 0.03 }
    ));
  });
  // 2) Paleta de fusta recolzada al cos del perol, des del sòl.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.028, 0.032, 1.00, 6),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [-0.30, 0, 0], pos: [-0.44, 0.50, 1.14], ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.20, 0.20, 0.026),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { rot: [-0.30, 0.10, 0.06], pos: [-0.48, 1.02, 1.00], ombraBaix: 0.05 }
  ));
  // 3) Cistella de bunyols a la cantonada lliure, amb dos bunyols vessats.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.085, 0.085, 10),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { pos: [1.02, 0.045, 1.02], soroll: 0.005, ombraBaix: 0.12 }
  ));
  for (const [bx, bz] of [[0.98, 0.98], [1.06, 1.06]]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.042, 0.020, 3, 5),
      PALETA.foc,
      CELDA_ATLES.PALLA,
      { rot: [Math.PI / 2, 0, 0], pos: [bx, 0.10, bz], ombraBaix: 0.03 }
    ));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/**
 * Construeix la geometria fusionada del Pou de Sant Patrici (peça central 3x3, ~2,5 m d'ample).
 * @returns {THREE.BufferGeometry}
 */
export function construirGeometriaPou() {
  const p = [];
  const af = (geom) => p.push(geom);

  // 1. Halo maragda de portal a terra + esglaó empedrat suau de 24 segments
  af(prepararPeca(
    new THREE.TorusGeometry(1.26, 0.036, 8, 24),
    PALETA.pou,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.024, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(1.18, 1.28, 0.13, 24),
    PALETA.pedra_mitjana,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.065, 0], ombraBaix: 0.24 }
  ));

  // Tambor interior de pedra + 16 carreus tallats formant un brocal circular noble
  af(prepararPeca(
    new THREE.CylinderGeometry(0.95, 0.99, 0.62, 24, 1, true),
    PALETA.pedra_fosca,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.40, 0], ombraBaix: 0.22 }
  ));
  const nBlocs = 16;
  for (let i = 0; i < nBlocs; i++) {
    const a = (i / nBlocs) * Math.PI * 2;
    const to = i % 3 === 0 ? PALETA.pedra_clara : (i % 2 === 0 ? PALETA.pedra : PALETA.pedra_mitjana);
    const altBloc = i % 2 === 0 ? 0.58 : 0.55;
    af(prepararPeca(
      new THREE.BoxGeometry(0.37, altBloc, 0.22),
      to,
      CELDA_ATLES.PEDRA,
      { rot: [0, a, 0], pos: [Math.sin(a) * 0.94, 0.39, Math.cos(a) * 0.94], ombraBaix: 0.18 }
    ));
  }
  // Corona motlurada suau de pedra calcària valenciana (24 segments)
  af(prepararPeca(
    new THREE.TorusGeometry(0.92, 0.135, 12, 24),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.72, 0], ombraBaix: 0.08 }
  ));

  // Dovelles de ceràmica blava i blanca sobre el brocal, amb juntes radials.
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    const perfil = [[1.052, 0.76], [1.013, 0.828], [0.948, 0.861], [0.89, 0.861], [0.815, 0.809]];
    const dovella = new THREE.LatheGeometry(perfil.map(([r, h]) => new THREE.Vector2(r, h)), 3,
      angle + 0.009, Math.PI / 12 - 0.018);
    af(prepararPeca(dovella, i % 2 ? 0x327b9b : 0xe9d9a8, CELDA_ATLES.PEDRA, { ombraBaix: 0.18 }));
  }
  // Grapes daurades i segells de maragda en el brocal.
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const pos = [0.92 * Math.sin(angle), 0.81, 0.92 * Math.cos(angle)];
    af(prepararPeca(new THREE.BoxGeometry(0.084, 0.085, 0.251), PALETA.or, CELDA_ATLES.METALL,
      { pos, rot: [0, angle, 0] }));
    if (i % 3 === 0) af(prepararPeca(new THREE.OctahedronGeometry(0.071),
      PALETA.caramel_verd, CELDA_ATLES.LLUM_MAGICA,
      { pos: [pos[0], 0.865, pos[2]], rot: [0, angle, 0], escala: [0.74, 0.77, 1.35] }));
  }

  // 2. Vòrtex verd maragda concèntric profund dins del brocal (a distància òptima de llumSala y=0.85!)
  af(prepararPeca(
    new THREE.CylinderGeometry(0.84, 0.84, 0.08, 24),
    PALETA.pedra_fosca,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, 0.30, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.80, 24, 10, 0, Math.PI * 2, 0, Math.PI * 0.32),
    PALETA.pou,
    CELDA_ATLES.LLUM_MAGICA,
    { escala: [1, 0.16, 1], pos: [0, 0.24, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.62, 0.042, 8, 24),
    PALETA.pou,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.36, 0], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.36, 0.036, 8, 20),
    PALETA.pou,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.38, 0], ombraBaix: 0 }
  ));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    const rr = 0.34 + (i % 3) * 0.16;
    af(prepararPeca(
      new THREE.SphereGeometry(0.055 + (i % 2) * 0.02, 8, 6),
      PALETA.pou,
      CELDA_ATLES.LLUM_MAGICA,
      { pos: [Math.cos(a) * rr, 0.41 + (i % 3) * 0.05, Math.sin(a) * rr], ombraBaix: 0 }
    ));
  }

  // 3. Arc valencià de ferro forjat suau (12 trams) + corriola de llautó + poal de fusta amb aigua màgica
  const arcForja = tubCorbat(
    [
      [-0.92, 0.72, 0],
      [-0.90, 1.32, 0],
      [-0.72, 1.76, 0],
      [-0.36, 2.02, 0],
      [0, 2.10, 0],
      [0.36, 2.02, 0],
      [0.72, 1.76, 0],
      [0.90, 1.32, 0],
      [0.92, 0.72, 0],
    ],
    () => 0.052,
    12,
    8
  );
  af(prepararPeca(arcForja, PALETA.pedra_fosca, CELDA_ATLES.METALL, { ombraBaix: 0.10 }));
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.14, 0.028, 6, 14),
      PALETA.or,
      CELDA_ATLES.METALL,
      { pos: [s * 0.78, 1.50, 0] }
    ));
  }

  af(prepararPeca(
    new THREE.CylinderGeometry(0.17, 0.17, 0.065, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 1.92, 0] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.022, 0.022, 0.68, 8),
    PALETA.pedra_clara,
    CELDA_ATLES.ESPART,
    { pos: [0, 1.54, 0] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.20, 0.15, 0.30, 14),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 1.12, 0], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.185, 0.018, 6, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 1.20, 0] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.19, 0.19, 0.045, 14),
    PALETA.pou,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, 1.26, 0], ombraBaix: 0 }
  ));

    // V-12 · el Pou és el cor de la casa: quatre detalls més.
  // 1) Corda coiled i poal de fusta recolzat.
  af(prepararPeca(
    new THREE.TorusGeometry(0.10, 0.020, 5, 12),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { rot: [Math.PI / 2, 0, 0], pos: [0.34, 0.025, 0.18], ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.072, 0.058, 0.11, 12),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.52, 0.055, 0.05], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.070, 0.008, 4, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0.52, 0.108, 0.05] }
  ));
  // 2) Ferradura de bona sort clavada a la paret del pou.
  af(prepararPeca(
    new THREE.TorusGeometry(0.055, 0.011, 5, 12, Math.PI * 1.25),
    PALETA.coure,
    CELDA_ATLES.METALL,
    { rot: [0, 0.5, 2.6], pos: [-0.30, 0.42, -0.24], ombraBaix: 0.05 }
  ));
  // 3) Tres galledes petites de caramels apilades.
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.055, 0.045, 0.048, 10),
      PALETA.pedra_clara,
      CELDA_ATLES.ESPART,
      { pos: [-0.44, 0.024 + i * 0.048, 0.20], ombraBaix: 0.08 }
    ));
  }
  // 4) Fanal d'oli penjat sobre la boca del pou (la nit del joc).
  af(prepararPeca(
    new THREE.BoxGeometry(0.075, 0.105, 0.075),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.0, 0.86, 0.0], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.026, 12, 9),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.0, 0.855, 0.0], ombraBaix: 0 }
  ));
  return normalitzarBase(fusionarGeometries(p));
}

function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}
