/**
 * Mobles d'entrenament, recerca, fabricació i reforma (joc/src/art/mobles/sales_oficis.js):
 * - paret_trinquet (Trinquet): frontó blanc amb ratlla roja, tamborí negre, escala de 3 graons, corda i pilotes de vaqueta.
 * - prestatgeria (Sala de Rondalles): llibreria alta amb lloms vius, faristol amb rondalla oberta, ciri encés i balancí de la iaia.
 * - banc_taller (Taller de Pirotècnia): banc amb rastellera de coets voladors, masclets, carcassa amb metxa viva i barril de pólvora.
 * - cadira_raco (Racó de Càstig): cadireta valenciana de bova amb capell cònic d'escarment («cucurulla») i pissarreta sobre tamboret.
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

/** Paret emblanquinada de trinquet valencià amb ratlla roja, tamborí, escala de pedra i pilotes de vaqueta. */
export function construirGeometriaParetTrinquet() {
  const p = [];
  const af = (g) => p.push(g);

  // Lloses clares del canxo de joc amb línia de falta roja al terra
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 0.05, 1.04),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.025, 0.04], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.12, 0.02, 0.05),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [0, 0.055, 0.24], ombraBaix: 0 }
  ));

  // Frontó alt emblanquinat al fons (-Z) amb ratlla roja reglamentària i bisell fosc del tamborí!
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 1.08, 0.16),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.56, -0.40], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.18, 0.085, 0.18),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [0, 0.64, -0.40], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 0.18, 0.18),
    PALETA.nit,
    CELDA_ATLES.METALL,
    { rot: [0.78, 0, 0], pos: [0, 0.11, -0.28], ombraBaix: 0.14 }
  ));

  // Escala lateral de 3 graons de pedra del trinquet (-X)
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.14, 0.11 * (i + 1), 0.78),
      i % 2 === 0 ? PALETA.llum : PALETA.pedra_clara,
      CELDA_ATLES.PEDRA,
      { pos: [-0.48 + (2 - i) * 0.12, 0.05 + 0.055 * (i + 1), 0.12], ombraBaix: 0.12 }
    ));
  }

  // Dues pilotes blanques de vaqueta + didals/guant roig d'entrenament al canxo
  for (const [px, pz, r] of [[0.18, 0.16, 0.085], [0.36, 0.34, 0.072]]) {
    af(prepararPeca(
      new THREE.IcosahedronGeometry(r, 0),
      PALETA.paper,
      CELDA_ATLES.OS,
      { pos: [px, 0.05 + r, pz], ombraBaix: 0.06 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.16, 0.05, 0.12),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { rot: [0, 0.35, 0], pos: [0.02, 0.075, 0.36], ombraBaix: 0.06 }
  ));

    // V-12 · el trinquet en joc: quatre detalls més.
  // 1) Paleta de fusta de jugador recolzada a la paret.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.085, 0.085, 0.018, 12),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.22, 0, 0.12], pos: [-0.52, 0.42, 0.28], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.020, 0.024, 0.20, 6),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { rot: [0.22, 0, 0.12], pos: [-0.52, 0.24, 0.29] }
  ));
  // 2) Tres pilotes blancues més amb la costura roja, escampades pel canxo.
  const pilotesMes = [[-0.30, 0.34], [0.16, -0.10], [0.38, 0.30]];
  pilotesMes.forEach(([px, pz], i) => {
    af(prepararPeca(
      new THREE.SphereGeometry(0.062, 16, 12),
      PALETA.paper,
      CELDA_ATLES.OS,
      { pos: [px, 0.062, pz], ombraBaix: 0.10 }
    ));
    af(prepararPeca(
      new THREE.TorusGeometry(0.062, 0.006, 4, 14),
      PALETA.brasa,
      CELDA_ATLES.TELA,
      { rot: [1.2 + i * 0.4, i * 0.8, 0], pos: [px, 0.062, pz] }
    ));
  });
  // 3) Marcador de fusta amb dos discs penjat al frontó.
  af(prepararPeca(
    new THREE.BoxGeometry(0.40, 0.12, 0.026),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.30, 0.78, -0.52], ombraBaix: 0.08 }
  ));
  for (const [i, col] of [PALETA.caramel_roig, PALETA.caramel_blau].entries()) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.040, 0.040, 0.014, 12),
      col,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [0.40 - i * 0.10, 0.78, -0.502], ombraBaix: 0 }
    ));
  }
  // 4) Banca del públic a un costat del canxo.
  af(prepararPeca(
    new THREE.BoxGeometry(0.52, 0.05, 0.16),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [-0.10, 0.24, 0.52], ombraBaix: 0.14 }
  ));
  for (const cx of [-0.30, 0.10]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.05, 0.24, 0.14),
      PALETA.fusta,
      CELDA_ATLES.FUSTA,
      { pos: [cx, 0.12, 0.52], ombraBaix: 0.10 }
    ));
  }

  // Taulells de Manises davall de la ratlla.
  for (let i = -4; i <= 4; i++) {
    af(prepararPeca(new THREE.BoxGeometry(0.117, 0.107, 0.012),
      i % 2 ? PALETA.paper : PALETA.caramel_blau, CELDA_ATLES.SOCARRAT,
      { pos: [i * 0.123, 0.503, -0.315] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Prestatgeria alta plena de rondalles amb faristol de llibre obert, ciri encés i balancí de la iaia. */
export function construirGeometriaPrestatgeria() {
  const p = [];
  const af = (g) => p.push(g);

  // Catifa morada circular de lectura davall del conjunt
  af(prepararPeca(
    new THREE.CylinderGeometry(0.58, 0.60, 0.03, 9),
    PALETA.morat_fosc,
    CELDA_ATLES.TELA,
    { pos: [0, 0.015, 0.04], ombraBaix: 0.14 }
  ));

  // Gran llibreria de noguera càlida al fons (-Z)
  af(prepararPeca(
    new THREE.BoxGeometry(0.84, 1.12, 0.28),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [-0.14, 0.58, -0.28], ombraBaix: 0.20 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.90, 0.07, 0.32),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [-0.14, 1.16, -0.28] }
  ));

  // Tres prestatges amb lloms diferenciats de llibres de rondalles en colors vius de PALETA
  const llibres = [
    [-0.36, 0.28, PALETA.caramel_roig, 0.16, 0.21],
    [-0.16, 0.29, PALETA.or, 0.18, 0.23],
    [0.05, 0.27, PALETA.caramel_blau, 0.17, 0.20],
    [-0.34, 0.60, PALETA.caramel_verd, 0.18, 0.22],
    [-0.12, 0.61, PALETA.magia, 0.19, 0.24],
    [0.08, 0.59, PALETA.foc, 0.16, 0.20],
    [-0.32, 0.92, PALETA.caramel_blau, 0.17, 0.21],
    [-0.10, 0.93, PALETA.caramel_roig, 0.19, 0.23],
    [0.09, 0.91, PALETA.or, 0.15, 0.19],
  ];
  for (const [lx, ly, col, w, h] of llibres) {
    af(prepararPeca(
      new THREE.BoxGeometry(w, h, 0.24),
      col,
      CELDA_ATLES.TELA,
      { pos: [lx, ly, -0.22], ombraBaix: 0.05 }
    ));
  }

  // Ciri gros de cera amb flama brillant al capdamunt de la llibreria
  af(prepararPeca(
    new THREE.CylinderGeometry(0.052, 0.062, 0.18, 6),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [-0.42, 1.28, -0.26] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.052, 0.14, 5),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [-0.42, 1.43, -0.26], ombraBaix: 0 }
  ));

  // Faristol de lectura amb un gran LLIBRE OBERT il·luminat davant a l'esquerra
  af(prepararPeca(
    new THREE.CylinderGeometry(0.04, 0.08, 0.56, 6),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [-0.26, 0.29, 0.22], ombraBaix: 0.18 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.34, 0.05, 0.26),
    PALETA.paper,
    CELDA_ATLES.OS,
    { rot: [0.42, 0.18, 0], pos: [-0.26, 0.59, 0.22], ombraBaix: 0 }
  ));

  // Balancí valencià de fusta i bova de la Iaia a la dreta (+X)
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.04, 0.045, 0.48),
      PALETA.fusta_clara,
      CELDA_ATLES.FUSTA,
      { rot: [-0.08, 0, 0], pos: [0.30 + s * 0.15, 0.05, 0.16] }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.06, 0.30),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { pos: [0.30, 0.28, 0.16], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.42, 0.05),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [-0.18, 0, 0], pos: [0.30, 0.49, 0.01] }
  ));

    // V-12 · la Sala de Rondalles, de nit: quatre detalls més.
  // 1) Dos ciris més: una fila de llum al llarg de la llibreria.
  for (const cx of [-0.30, 0.06]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.030, 0.034, 0.16, 8),
      PALETA.paper,
      CELDA_ATLES.OS,
      { pos: [cx, 0.66, -0.30], ombraBaix: 0.05 }
    ));
    af(prepararPeca(
      new THREE.ConeGeometry(0.020, 0.055, 6),
      PALETA.ull,
      CELDA_ATLES.ULL_GROC,
      { pos: [cx, 0.765, -0.30], ombraBaix: 0 }
    ));
  }
  // 2) Pergamí desenrotllat damunt de la taula.
  af(prepararPeca(
    new THREE.BoxGeometry(0.26, 0.012, 0.17),
    PALETA.paper,
    CELDA_ATLES.OS,
    { rot: [0, 0.14, 0], pos: [0.02, 0.52, 0.22], ombraBaix: 0.04 }
  ));
  for (const rx of [-0.13, 0.13]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.016, 0.016, 0.18, 8),
      PALETA.foc_palid,
      CELDA_ATLES.OS,
      { rot: [Math.PI / 2, 0, 0], pos: [rx + 0.02, 0.53, 0.22], ombraBaix: 0 }
    ));
  }
  // 3) Calavera de Tots Sants damunt d'un prestatge (la rondalla favorita).
  af(prepararPeca(
    new THREE.SphereGeometry(0.062, 16, 12),
    PALETA.paper,
    CELDA_ATLES.OS,
    { escala: [1, 0.95, 1.05], pos: [-0.34, 0.95, -0.34], ombraBaix: 0.08 }
  ));
  for (const ox of [-0.024, 0.024]) {
    af(prepararPeca(
      new THREE.SphereGeometry(0.017, 12, 9),
      PALETA.nit,
      CELDA_ATLES.PELL,
      { pos: [-0.34 + ox, 0.955, -0.29], ombraBaix: 0 }
    ));
  }
  // 4) Torre torta de llibres a terra (la que sempre cau).
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.20 - i * 0.015, 0.030, 0.15 + i * 0.010),
      [PALETA.caramel_roig, PALETA.caramel_blau, PALETA.caramel_verd][i],
      CELDA_ATLES.TELA,
      { rot: [0, 0.10 * i, 0.02 * i], pos: [0.44, 0.016 + i * 0.032, 0.26], ombraBaix: 0.06 }
    ));
  }

  // Nervis daurats dels lloms i lleixes amb cantell de noguera.
  for (const [x, y, , ample, alt] of llibres) {
    for (const signe of [-1, 1]) {
      af(prepararPeca(new THREE.BoxGeometry(ample * 0.91, 0.012, 0.009), PALETA.or,
        CELDA_ATLES.METALL, { pos: [x, y + signe * alt * 0.32, -0.098] }));
    }
  }
  for (const y of [0.146, 0.465, 0.783]) {
    af(prepararPeca(new THREE.BoxGeometry(0.84, 0.036, 0.084), PALETA.fusta_clara,
      CELDA_ATLES.FUSTA, { pos: [-0.14, y, -0.106] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Banc del Taller de Pirotècnia amb rastellera de coets voladors, masclets, carcassa amb metxa i pólvora. */
export function construirGeometriaBancTaller() {
  const p = [];
  const af = (g) => p.push(g);

  // Taulell massís de fuster i quatre potes robustes
  af(prepararPeca(
    new THREE.BoxGeometry(1.06, 0.09, 0.58),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.52, -0.04], ombraBaix: 0.10 }
  ));
  for (const [lx, lz] of [[-0.44, -0.26], [0.44, -0.26], [-0.44, 0.18], [0.44, 0.18]]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.09, 0.50, 0.09),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [lx, 0.25, lz], ombraBaix: 0.22 }
    ));
  }

  // RASTELLERA DE TRES COETS VOLADORS amb caputxó cònic roig/groc a l'esquerra (-X, -Z): icona immediata!
  for (let i = 0; i < 3; i++) {
    const rx = -0.36 + i * 0.16;
    af(prepararPeca(
      new THREE.CylinderGeometry(0.048, 0.048, 0.34, 6),
      i === 1 ? PALETA.or : PALETA.paper,
      CELDA_ATLES.TELA,
      { rot: [0, 0, -0.08 + i * 0.06], pos: [rx, 0.74, -0.18] }
    ));
    af(prepararPeca(
      new THREE.ConeGeometry(0.072, 0.16, 6),
      PALETA.caramel_roig,
      CELDA_ATLES.SOCARRAT,
      { rot: [0, 0, -0.08 + i * 0.06], pos: [rx, 0.98, -0.18], ombraBaix: 0 }
    ));
  }

  // Gran carcassa pirotècnica esfèrica amb espurna viva + masclets verds i rojos sobre la taula
  af(prepararPeca(
    new THREE.IcosahedronGeometry(0.15, 0),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { pos: [0.14, 0.69, 0.02], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.OctahedronGeometry(0.075, 0),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.14, 0.89, 0.02], ombraBaix: 0 }
  ));
  for (const [mx, mz, col] of [[0.36, 0.08, PALETA.caramel_roig], [0.42, -0.08, PALETA.caramel_verd]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.055, 0.055, 0.20, 6),
      col,
      CELDA_ATLES.SOCARRAT,
      { pos: [mx, 0.66, mz] }
    ));
  }

  // Barril gros de pólvora amb cèrcols de ferro i franja roja d'alerta davant del banc (+Z)
  af(prepararPeca(
    new THREE.CylinderGeometry(0.20, 0.22, 0.38, 8),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [-0.20, 0.19, 0.28], ombraBaix: 0.20 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.215, 0.215, 0.07, 8),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [-0.20, 0.22, 0.28], ombraBaix: 0 }
  ));

    // V-12 · el Taller de Pirotècnia, amb feina a dins: tres detalls més.
  // 1) Tauler d'eines a la paret del fons: martell, serra i claus.
  af(prepararPeca(
    new THREE.BoxGeometry(0.62, 0.30, 0.035),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.10, 0.86, -0.30], ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.030, 0.20, 0.030),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [-0.10, 0.86, -0.27] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.115, 0.055, 0.030),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.10, 0.955, -0.27] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.24, 0.075, 0.012),
    PALETA.pedra_clara,
    CELDA_ATLES.METALL,
    { rot: [0, 0, -0.12], pos: [0.24, 0.90, -0.28] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.075, 0.075, 0.035),
    PALETA.brasa,
    CELDA_ATLES.FUSTA,
    { pos: [0.34, 0.86, -0.27] }
  ));
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.007, 0.007, 0.045, 5),
      PALETA.pedra_clara,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [0.02 + i * 0.045, 0.79, -0.28] }
    ));
  }
  // 2) Cistella d'espart amb coets menuts acabats de carregar.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.085, 0.11, 10),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { pos: [0.44, 0.055, 0.20], soroll: 0.005, ombraBaix: 0.12 }
  ));
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.022, 0.022, 0.20, 5),
      i === 1 ? PALETA.caramel_groc : PALETA.paper,
      CELDA_ATLES.TELA,
      { rot: [0.20 - i * 0.16, i * 0.7, 0.10 * i], pos: [0.44 + (i - 1) * 0.035, 0.16, 0.20] }
    ));
  }
  // 3) Plànol de la carcassa clavado a la paret, amb marques de llapis.
  af(prepararPeca(
    new THREE.BoxGeometry(0.26, 0.20, 0.010),
    PALETA.paper,
    CELDA_ATLES.OS,
    { rot: [0, 0.10, 0.02], pos: [-0.34, 0.80, -0.32], ombraBaix: 0.03 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.045, 0.008, 4, 10),
    PALETA.brasa,
    CELDA_ATLES.METALL,
    { rot: [0, 0, 0], pos: [-0.34, 0.82, -0.31], ombraBaix: 0 }
  ));

  // Reforços de ferro forjat amb cabotes de llautó.
  for (const costat of [-1, 1]) {
    af(prepararPeca(new THREE.BoxGeometry(0.078, 0.096, 0.59), PALETA.pedra_mitjana,
      CELDA_ATLES.METALL, { pos: [costat * 0.461, 0.52, -0.04] }));
    af(prepararPeca(new THREE.OctahedronGeometry(0.027), PALETA.or,
      CELDA_ATLES.METALL, { pos: [costat * 0.461, 0.52, 0.259] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Cadireta valenciana de bova per al Racó de Càstig amb capell cònic d'escarment («cucurulla») i estora ('totes'). */
export function construirGeometriaCadiraRaco() {
  const p = [];
  const af = (g) => p.push(g);

  // Estora redona clara d'espart ben visible contra el sòl fosc del Racó
  af(prepararPeca(
    new THREE.CylinderGeometry(0.40, 0.42, 0.032, 9),
    PALETA.pedra_clara,
    CELDA_ATLES.ESPART,
    { pos: [0, 0.016, 0], ombraBaix: 0.14 }
  ));

  // Quatre potes i seient quadrat trenat de bova daurada
  for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.032, 0.028, 0.34, 5),
      PALETA.fusta,
      CELDA_ATLES.FUSTA,
      { pos: [lx, 0.18, lz], ombraBaix: 0.18 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.42, 0.06, 0.42),
    PALETA.caramel_groc,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.36, 0], ombraBaix: 0.06 }
  ));

  // Respatler alt tradicional amb dos muntants i dues travesses
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.03, 0.032, 0.42, 5),
      PALETA.fusta,
      CELDA_ATLES.FUSTA,
      { pos: [s * 0.17, 0.58, -0.17] }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.40, 0.07, 0.04),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.72, -0.17] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.38, 0.055, 0.04),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.54, -0.17] }
  ));

  // Capell cònic alt blanc i morat («cucurulla» del Racó de Càstig) damunt del seient!
  af(prepararPeca(
    new THREE.ConeGeometry(0.13, 0.36, 7),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0.08, 0, -0.10], pos: [0.02, 0.56, 0.02], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.11, 0.022, 4, 7),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2 + 0.08, 0, -0.10], pos: [0.01, 0.43, 0.01], ombraBaix: 0 }
  ));

    // V-12 · el Racó de Càstig, amb memòria: tres detalls més.
  // 1) Grillons penjats del respatler (anella + cadena curta).
  af(prepararPeca(
    new THREE.TorusGeometry(0.050, 0.011, 5, 10),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { rot: [0, 0, 0.2], pos: [-0.14, 0.60, -0.20], ombraBaix: 0.03 }
  ));
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.021, 0.007, 4, 8),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { rot: [i % 2 ? Math.PI / 2 : 0, 0, 0.2], pos: [-0.14, 0.53 - i * 0.038, -0.20], ombraBaix: 0 }
    ));
  }
  // 2) Pissarra de les marques al costat, amb cinc ratlles de guix.
  af(prepararPeca(
    new THREE.BoxGeometry(0.030, 0.26, 0.20),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [0.40, 0.14, -0.06], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.012, 0.20, 0.15),
    PALETA.nit,
    CELDA_ATLES.SOCARRAT,
    { pos: [0.386, 0.15, -0.06], ombraBaix: 0 }
  ));
  for (let i = 0; i < 5; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.006, 0.070, 0.008),
      PALETA.paper,
      CELDA_ATLES.OS,
      { rot: [0, 0, i === 4 ? 0.9 : 0], pos: [0.378, 0.17, -0.12 + i * 0.030], ombraBaix: 0 }
    ));
  }
  // 3) Cistella de carbó per a la cara dels qui no escolten.
  af(prepararPeca(
    new THREE.CylinderGeometry(0.095, 0.070, 0.10, 10),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { pos: [-0.36, 0.05, 0.24], soroll: 0.006, ombraBaix: 0.12 }
  ));
  for (let i = 0; i < 4; i++) {
    const ang = i * 1.7;
    af(prepararPeca(
      new THREE.IcosahedronGeometry(0.032, 0),
      PALETA.pedra_fosca,
      CELDA_ATLES.PEDRA,
      { rot: [ang, ang * 0.7, 0], pos: [-0.36 + Math.cos(ang) * 0.045, 0.115, 0.24 + Math.sin(ang) * 0.045], ombraBaix: 0.03 }
    ));
  }

  for (const costat of [-1, 1]) {
    af(prepararPeca(new THREE.SphereGeometry(0.04, 7, 5), PALETA.fusta_clara,
      CELDA_ATLES.FUSTA, { pos: [costat * 0.17, 0.795, -0.17] }));
  }

  return normalitzarBase(fusionarGeometries(p));
}
