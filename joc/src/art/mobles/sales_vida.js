/**
 * Mobles de vida quotidiana dels monstres (joc/src/art/mobles/sales_vida.js):
 * - jac_palla (Cau): llit rústic de fusta i palla daurada amb coixí blanc i flassada morada apedaçada.
 * - forn_bunyols (Forn): llar de rajola amb fumeral alt, boca de foc viva, perol d'oli, bunyols i safata ensucrada.
 * - sac_jute (Sac): palet de fusta amb sac gros de jute curull de caramels vius, segon sac i muntó vessat.
 * - barra_bar (Bar de l'Esmorzaret): barra gran amb taulellets valencians, 2 tamborets, porró, entrepà, cacau i cremaet flamejant!
 * Tots els colors pertanyen a PALETA (C15 / V-04) i cada geometria té 50-400 triangles.
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';

function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}

/** Jaç de palla i fusta per al Cau ('totes', ~0,86 x 0,74 m, ben llegible al costat dels Butonis). */
export function construirGeometriaJacPalla() {
  const p = [];
  const af = (g) => p.push(g);

  // Estora ampla d'espart + bastiment de fusta amb 4 potes curtes
  af(prepararPeca(
    new THREE.BoxGeometry(0.86, 0.05, 0.74),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { pos: [0, 0.025, 0], ombraBaix: 0.18 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.82, 0.10, 0.68),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.09, 0], ombraBaix: 0.20 }
  ));
  // Capçal alt de fusta rústica al darrere (-Z) amb bola/pom tornejat
  af(prepararPeca(
    new THREE.BoxGeometry(0.82, 0.34, 0.07),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.24, -0.32], ombraBaix: 0.14 }
  ));

  // Matalàs esponjós de palla daurada viva + coixí blanc gran + flassada morada amb vora màgica
  af(prepararPeca(
    new THREE.IcosahedronGeometry(0.36, 1),
    PALETA.caramel_groc,
    CELDA_ATLES.PALLA,
    { escala: [1.08, 0.38, 0.88], pos: [0, 0.19, 0.02], soroll: 0.012, ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(1, 10, 6).scale(0.267, 0.079, 0.154),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0.16, 0, 0], pos: [0, 0.27, -0.17], ombraBaix: 0.05 }
  ));
  const plec = (x, z) => -0.13 * (x / 0.37) ** 4 + 0.013 * Math.sin(x * 29 + z * 7);
  af(prepararPeca(
    new THREE.BoxGeometry(0.74, 0.10, 0.34, 10, 1, 3),
    PALETA.monstre,
    CELDA_ATLES.TELA,
    { pos: [0, 0.265, 0.14], ombraBaix: 0.19, deformar: (x, y, z) => [
      x, y + 0.035 + plec(x, z), z,
    ] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.75, 0.04, 0.08, 10, 1, 1),
    PALETA.magia,
    CELDA_ATLES.TELA,
    { pos: [0, 0.339, 0.0], ombraBaix: 0.12, deformar: (x, y, z) => [x, y + plec(x, z), z] }
  ));

    // V-12 · el Cau és un dormitori de veritat: tres detalls més, damunt del jaç.
  // 1) Flassada enrotllada als peus del llit, lligada amb un cordó daurat.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.055, 0.055, 0.52, 8),
    PALETA.morat_fosc,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.379, 0.27], soroll: 0.004, ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.058, 0.010, 4, 10),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [0, Math.PI / 2, 0], pos: [0.16, 0.379, 0.27] }
  ));
  // 2) Coixinet extra recolzat al capçal, amb rivet de caramel.
  af(prepararPeca(
    new THREE.BoxGeometry(0.30, 0.09, 0.15),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0.55, 0.12, 0], pos: [-0.20, 0.33, -0.24], ombraBaix: 0.05 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.31, 0.02, 0.05),
    PALETA.caramel_rosa,
    CELDA_ATLES.TELA,
    { rot: [0.55, 0.12, 0], pos: [-0.20, 0.375, -0.24] }
  ));
  // 3) Espelma curta al pom del capçal: la llum de nit del Cau.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.020, 0.023, 0.09, 8),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.34, 0.44, -0.32], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.016, 0.045, 6),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.34, 0.505, -0.32], ombraBaix: 0 }
  ));

  // Ratlles de la manta morellana que giren pel peu del jaç.
  for (const x of [-0.276, -0.24, 0.24, 0.276]) {
    af(prepararPeca(new THREE.BoxGeometry(0.016, 0.11, 0.345, 1, 1, 3),
      Math.abs(x) > 0.26 ? PALETA.foc_palid : PALETA.paper, CELDA_ATLES.TELA,
      { pos: [x, 0.30, 0.14], deformar: (u, y, z) => {
        // Seguim les cares planes entre dos plecs perquè el rivet no s'enfonse.
        const pas = 0.074;
        const inici = Math.floor((x + u) / pas) * pas;
        const fraccio = (x + u - inici) / pas;
        return [u, y + THREE.MathUtils.lerp(plec(inici, z), plec(inici + pas, z), fraccio), z];
      } }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Forn tradicional valencià de bunyols de carabassa amb fumeral, foc viu, perol d'oli i safata ('interiors'). */
export function construirGeometriaFornBunyols() {
  const p = [];
  const af = (g) => p.push(g);

  // Plataforma empedrada circular davall del fogó i taula auxiliar
  af(prepararPeca(
    new THREE.CylinderGeometry(0.68, 0.72, 0.06, 7),
    PALETA.pedra_mitjana,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.03, 0], ombraBaix: 0.20 }
  ));

  // Llar massissa de rajola roja (socarrat) + FUMERAL alt de rajola al darrere (-Z)
  af(prepararPeca(
    new THREE.CylinderGeometry(0.46, 0.50, 0.48, 7),
    PALETA.brasa,
    CELDA_ATLES.SOCARRAT,
    { pos: [-0.08, 0.28, -0.02], ombraBaix: 0.22 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.13, 0.18, 0.78, 6),
    PALETA.coure,
    CELDA_ATLES.SOCARRAT,
    { pos: [-0.14, 0.76, -0.34], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.18, 0.15, 0.07, 6),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.14, 1.15, -0.34] }
  ));

  // Boca ampla del fogó encarada a càmera (+Z) amb brasa i flama viva!
  af(prepararPeca(
    new THREE.BoxGeometry(0.32, 0.24, 0.14),
    PALETA.foc,
    CELDA_ATLES.ULL_BRASA,
    { pos: [-0.08, 0.18, 0.44], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.12, 0.20, 5),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { rot: [0.35, 0, 0], pos: [-0.08, 0.19, 0.49], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.38, 0.07, 0.15),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { pos: [-0.08, 0.33, 0.44] }
  ));

  // Gran perol negre de ferro amb oli daurat bullint
  af(prepararPeca(
    new THREE.CylinderGeometry(0.50, 0.39, 0.21, 7),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.08, 0.58, -0.02], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.45, 0.45, 0.04, 7),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [-0.08, 0.67, -0.02], ombraBaix: 0 }
  ));

  // Quatre bunyols daurats amb forat surant dins de l'oli + escumadora llarga
  for (const [bx, bz] of [[-0.22, 0.08], [0.09, 0.09], [-0.17, -0.15], [0.08, -0.14]]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.078, 0.034, 3, 5),
      PALETA.foc,
      CELDA_ATLES.PALLA,
      { rot: [Math.PI / 2, 0, 0], pos: [bx, 0.70, bz], ombraBaix: 0.02 }
    ));
  }
  af(prepararPeca(
    new THREE.CylinderGeometry(0.022, 0.022, 0.64, 5),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.35, 0, -0.55], pos: [0.22, 0.84, -0.06] }
  ));

  // Tauleta lateral amb safata blanca plena de bunyols ensucrats
  af(prepararPeca(
    new THREE.BoxGeometry(0.34, 0.42, 0.34),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.46, 0.24, 0.14], ombraBaix: 0.22 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.18, 0.15, 0.05, 7),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.46, 0.47, 0.14] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.15, 0.18, 6),
    PALETA.foc_palid,
    CELDA_ATLES.PALLA,
    { pos: [0.46, 0.56, 0.14], ombraBaix: 0.05 }
  ));

    // V-12 · el Forn fa olor des de fora: quatre detalls més.
  // 1) Fum de bunyol sortint del fumeral.
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.SphereGeometry(0.062 + i * 0.030, 14, 10),
      PALETA.paper,
      CELDA_ATLES.OS,
      { escala: [1, 0.82, 1], pos: [-0.14 - i * 0.035, 1.26 + i * 0.10, -0.34 - i * 0.02], ombraBaix: 0.04 }
    ));
  }
  // 2) Ristra de bunyols penjada de la paret.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.005, 0.005, 0.20, 4),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { pos: [-0.60, 0.92, 0.20] }
  ));
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.055, 0.026, 4, 7),
      PALETA.foc,
      CELDA_ATLES.PALLA,
      { rot: [Math.PI / 2, 0, 0], pos: [-0.60, 0.80 - i * 0.11, 0.20], ombraBaix: 0.04 }
    ));
  }
  // 3) Piló de bunyols ensucrats damunt de la tauleta (segona tongada).
  const pilaBunyols = [[0.40, 0.51], [0.52, 0.51], [0.46, 0.51], [0.46, 0.575]];
  for (const [px, py] of pilaBunyols) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.048, 0.023, 4, 7),
      PALETA.foc_palid,
      CELDA_ATLES.PALLA,
      { rot: [Math.PI / 2, 0, 0], pos: [px, py, 0.14], ombraBaix: 0.03 }
    ));
  }
  // 4) Sac de sucre obert i vessat al costat.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.070, 0.098, 0.14, 10),
    PALETA.paper,
    CELDA_ATLES.ESPART,
    { pos: [0.62, 0.07, -0.20], soroll: 0.005, ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.052, 12, 8),
    PALETA.paper,
    CELDA_ATLES.OS,
    { escala: [1, 0.42, 1], pos: [0.62, 0.135, -0.20], ombraBaix: 0 }
  ));

  for (const y of [0.68, 0.88, 1.07]) {
    const radi = 0.178 - (y - 0.5) * 0.064;
    af(prepararPeca(new THREE.CylinderGeometry(radi, radi + 0.006, 0.036, 6, 1, true),
      PALETA.brasa, CELDA_ATLES.PEDRA, { pos: [-0.14, y, -0.34] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Sac de jute panxut sobre palet de fusta curull de caramels de colors ('totes'). */
export function construirGeometriaSacJute() {
  const p = [];
  const af = (g) => p.push(g);

  // Palet rústic de llistons de fusta a la base perquè el Rebost tinga textura de magatzem
  af(prepararPeca(
    new THREE.BoxGeometry(0.76, 0.055, 0.72),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.028, 0], ombraBaix: 0.20 }
  ));

  // Cos gran i panxut del sac principal de jute clar
  const perfilSac = [
    new THREE.Vector2(0.08, 0.05),
    new THREE.Vector2(0.34, 0.11),
    new THREE.Vector2(0.36, 0.31),
    new THREE.Vector2(0.26, 0.50),
    new THREE.Vector2(0.16, 0.59),
    new THREE.Vector2(0.25, 0.70),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilSac, 8),
    PALETA.pedra_clara,
    CELDA_ATLES.ESPART,
    { pos: [-0.05, 0, -0.03], soroll: 0.012, ombraBaix: 0.22 }
  ));

  // Corda roja/daurada lligada al coll del sac
  af(prepararPeca(
    new THREE.TorusGeometry(0.17, 0.028, 4, 8),
    PALETA.brasa,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [-0.05, 0.58, -0.03] }
  ));

  // Muntanya de caramels vius al coll obert + saquet secundari recolzat + caramels pel terra
  af(prepararPeca(
    new THREE.IcosahedronGeometry(0.19, 0),
    0xffffff,
    CELDA_ATLES.CARAMELS,
    { escala: [1.12, 0.72, 1.12], pos: [-0.05, 0.70, -0.03], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.IcosahedronGeometry(0.17, 0),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { escala: [1.05, 1.22, 1.0], pos: [0.24, 0.22, 0.16], ombraBaix: 0.18 }
  ));
  for (const [cx, cy, cz, col] of [
    [-0.05, 0.82, -0.01, PALETA.caramel_roig],
    [-0.16, 0.76, 0.08, PALETA.caramel_groc],
    [0.07, 0.75, 0.06, PALETA.caramel_blau],
    [-0.24, 0.09, 0.24, PALETA.caramel_rosa],
    [0.08, 0.09, 0.29, PALETA.caramel_verd],
  ]) {
    af(prepararPeca(
      new THREE.OctahedronGeometry(0.062, 0),
      col,
      CELDA_ATLES.LLUM_MAGICA,
      { pos: [cx, cy, cz], ombraBaix: 0 }
    ));
  }

    // V-12 · el Rebost és un magatzem: quatre detalls més.
  // 1) Tres sacs xicotets apilats darrere.
  for (const [sx, sy, sz, esc] of [[0.44, 0.10, -0.28, 1], [0.60, 0.10, -0.30, 0.92], [0.52, 0.26, -0.29, 0.86]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.105 * esc, 0.125 * esc, 0.20 * esc, 10),
      PALETA.pedra_clara,
      CELDA_ATLES.ESPART,
      { pos: [sx, sy, sz], soroll: 0.006, ombraBaix: 0.14 }
    ));
    af(prepararPeca(
      new THREE.TorusGeometry(0.062 * esc, 0.014, 4, 9),
      PALETA.brasa,
      CELDA_ATLES.TELA,
      { rot: [Math.PI / 2, 0, 0], pos: [sx, sy + 0.085 * esc, sz] }
    ));
  }
  // 2) Balança de dos plats per a pesar els caramels.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.012, 0.016, 0.30, 6),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.46, 0.15, 0.24] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.34, 0.016, 0.024),
    PALETA.ull,
    CELDA_ATLES.METALL,
    { pos: [-0.46, 0.31, 0.24] }
  ));
  for (const costa of [-1, 1]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.050, 0.032, 0.020, 10),
      PALETA.ull,
      CELDA_ATLES.METALL,
      { pos: [-0.46 + costa * 0.16, 0.26, 0.24] }
    ));
  }
  // 3) Caramels escampats pel palet, dels colors del cistell del Butoni.
  const caramelsTerra = [
    [0.30, 0.34, PALETA.caramel_roig], [-0.34, 0.30, PALETA.caramel_groc],
    [0.18, -0.36, PALETA.caramel_verd], [-0.28, -0.34, PALETA.caramel_rosa],
    [0.38, 0.02, PALETA.caramel_blau],
  ];
  caramelsTerra.forEach(([cx, cz, col], i) => {
    af(prepararPeca(
      new THREE.IcosahedronGeometry(0.030, 1),
      col,
      CELDA_ATLES.OS,
      { escala: [1.35, 0.9, 1], rot: [0, i * 1.1, 0], pos: [cx, 0.075, cz], ombraBaix: 0.05 }
    ));
  });
  // 4) Pissarra del preu, clavada al palet.
  af(prepararPeca(
    new THREE.BoxGeometry(0.030, 0.22, 0.20),
    PALETA.pedra_fosca,
    CELDA_ATLES.SOCARRAT,
    { pos: [-0.40, 0.16, -0.40], ombraBaix: 0.10 }
  ));

  // Costura d’espiga de la cara davantera.
  for (let i = 0; i < 9; i++) {
    const y = 0.14 + i * 0.039;
    const radi = y < 0.31 ? 0.34 + (y - 0.11) * 0.1 : 0.36 - (y - 0.31) * 0.526;
    af(prepararPeca(new THREE.BoxGeometry(0.068, 0.012, 0.022), PALETA.fusta_fosca,
      CELDA_ATLES.ESPART, { rot: [0, 0, i % 2 ? 0.36 : -0.36], pos: [-0.05, y, radi - 0.03] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Barra del Bar de l'Esmorzaret amb taulellets valencians, 2 tamborets, entrepà, cacau, porró i cremaet! */
export function construirGeometriaBarraBar() {
  const p = [];
  const af = (g) => p.push(g);

  // Catifa de rajola hidràulica davall de la barra + prestatge alt posterior amb bota de vi
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 0.04, 0.96),
    PALETA.pedra,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.02, 0.04], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.06, 0.98, 0.14),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.51, -0.34], ombraBaix: 0.20 }
  ));
  // Bota petita de vi moscatell i pissarra del dia («ESMORZARET») dalt del prestatge posterior
  af(prepararPeca(
    new THREE.CylinderGeometry(0.12, 0.14, 0.28, 7),
    PALETA.coure,
    CELDA_ATLES.FUSTA,
    { rot: [0, 0, Math.PI / 2], pos: [-0.26, 0.88, -0.26], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.38, 0.24, 0.04),
    PALETA.nit,
    CELDA_ATLES.PEDRA,
    { pos: [0.24, 0.86, -0.26] }
  ));

  // Cos de la barra amb frontal blanc i blau/roig de manises valencianes i taulell de fusta clara
  af(prepararPeca(
    new THREE.BoxGeometry(1.08, 0.62, 0.42),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.33, -0.02], ombraBaix: 0.22 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.98, 0.46, 0.04),
    PALETA.paper,
    CELDA_ATLES.SOCARRAT,
    { pos: [0, 0.33, 0.20], ombraBaix: 0.06 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.98, 0.08, 0.05),
    PALETA.caramel_blau,
    CELDA_ATLES.TELA,
    { pos: [0, 0.52, 0.20], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.14, 0.08, 0.50),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.67, -0.02], ombraBaix: 0.06 }
  ));

  // Dos tamborets rojos de bar al davant (+Z)
  for (const sx of [-0.30, 0.30]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.14, 0.14, 0.06, 7),
      PALETA.caramel_roig,
      CELDA_ATLES.TELA,
      { pos: [sx, 0.44, 0.36], ombraBaix: 0.06 }
    ));
    af(prepararPeca(
      new THREE.CylinderGeometry(0.04, 0.09, 0.40, 6),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { pos: [sx, 0.22, 0.36], ombraBaix: 0.18 }
    ));
  }

  // 1) Porró brillant de vidre + 2) Gran entrepà d'esmorzaret i plat de cacau + 3) Cremaet flamejant!
  af(prepararPeca(
    new THREE.ConeGeometry(0.10, 0.24, 7),
    PALETA.caramel_blau,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [-0.34, 0.83, -0.02], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.15, 0.12, 0.04, 7),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.0, 0.73, 0.0] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.26, 0.095, 0.12),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { rot: [0, 0.22, 0], pos: [0.0, 0.79, 0.0], ombraBaix: 0.05 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.07, 0.058, 0.13, 7),
    PALETA.brasa,
    CELDA_ATLES.SOCARRAT,
    { pos: [0.34, 0.77, -0.02] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.062, 0.16, 6),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.34, 0.91, -0.02], ombraBaix: 0 }
  ));

    // V-12 · el bar a hora punta: tres detalls més.
  // 1) Rellotge octogonal de paret amb agulla (l'hora del tancament).
  af(prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.115, 0.020, 8),
    PALETA.paper,
    CELDA_ATLES.OS,
    { rot: [Math.PI / 2, 0, 0], pos: [0.52, 0.86, -0.46], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.010, 0.070, 0.012),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [0.52, 0.885, -0.446] }
  ));
  // 2) Plat de melindros per acompanyar el cacau.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.090, 0.078, 0.016, 12),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [-0.34, 0.60, 0.16], ombraBaix: 0.06 }
  ));
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.020, 0.026, 0.075, 7),
      PALETA.foc_palid,
      CELDA_ATLES.PALLA,
      { rot: [1.32, i * 0.7, 0.3 - i * 0.3], pos: [-0.34 + (i - 1) * 0.040, 0.625, 0.16 + (i - 1) * 0.018] }
    ));
  }
  // 3) Monedes de caramel damunt del taulell (el canvi del dia).
  for (let i = 0; i < 4; i++) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.017, 0.017, 0.008, 8),
      i % 2 ? PALETA.caramel_groc : PALETA.ull,
      CELDA_ATLES.METALL,
      { pos: [0.12 + i * 0.030, 0.588, 0.20 - i * 0.022], ombraBaix: 0.03 }
    ));
  }

  for (let i = -3; i <= 3; i++) {
    af(prepararPeca(new THREE.BoxGeometry(0.128, 0.128, 0.012), PALETA.paper,
      CELDA_ATLES.SOCARRAT, { pos: [i * 0.136, 0.333, 0.224], rot: [0, 0, i * Math.PI / 2] }));
  }
  af(prepararPeca(new THREE.CylinderGeometry(0.017, 0.017, 1.02, 8), PALETA.or,
    CELDA_ATLES.METALL, { pos: [0, 0.144, 0.232], rot: [0, 0, Math.PI / 2] }));

  return normalitzarBase(fusionarGeometries(p));
}
