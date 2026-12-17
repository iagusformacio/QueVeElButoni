/**
 * Mobles d'entrenament, recerca, fabricació i reforma (joc/src/art/mobles/sales_oficis.js):
 * - paret_trinquet (Trinquet): frontó blanc amb cornisa i sòcol de manises, ratlla roja, tamborí, escala de pedra, corda i pilotes de vaqueta.
 * - prestatgeria (Sala de Rondalles): catifa morada amb vora d'or, llibreria alta amb cornisa i nervis daurats, faristol amb llibre obert i balancí corbat de la iaia.
 * - banc_taller (Taller de Pirotècnia): banc de fuster amb ferro i reblons, rastellera de 4 coets voladors, carcassa esfèrica suau, traca enrotllada i barril tornejat de pólvora.
 * - cadira_raco (Racó de Càstig): estora d'espart trenat, cadireta valenciana de bova amb barrots tornejats, cucurulla suau, pissarra i cistella de carbó.
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries, tubCorbat } from '../esquelet.js';

function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}

/** Paret emblanquinada de trinquet valencià amb ratlla roja, sòcol de manises, tamborí, escala i pilotes de vaqueta. */
export function construirGeometriaParetTrinquet() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Lloses clares del canxo de joc i línia de falta roja
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 0.048, 1.04),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.024, 0.04], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.12, 0.016, 0.048),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [0, 0.052, 0.24], ombraBaix: 0 }
  ));

  // 2. Frontó alt emblanquinat amb cornisa de pedra, ratlla roja i sòcol de rajoles de Manises
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 1.08, 0.15),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.56, -0.40], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.22, 0.06, 0.19),
    PALETA.pedra,
    CELDA_ATLES.PEDRA,
    { pos: [0, 1.11, -0.40], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.18, 0.08, 0.17),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [0, 0.64, -0.40], ombraBaix: 0 }
  ));
  for (let i = -4; i <= 4; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.118, 0.118, 0.014),
      i % 2 ? PALETA.paper : PALETA.caramel_blau,
      CELDA_ATLES.SOCARRAT,
      { pos: [i * 0.124, 0.49, -0.32] }
    ));
  }
  // Tamborí fosc inclinat a la base del frontó
  af(prepararPeca(
    new THREE.BoxGeometry(1.16, 0.18, 0.18),
    PALETA.nit,
    CELDA_ATLES.METALL,
    { rot: [0.78, 0, 0], pos: [0, 0.11, -0.28], ombraBaix: 0.14 }
  ));

  // 3. Escala lateral de 3 graons de pedra (-X) + banca del públic davant
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.14, 0.11 * (i + 1), 0.76),
      i % 2 === 0 ? PALETA.llum : PALETA.pedra_clara,
      CELDA_ATLES.PEDRA,
      { pos: [-0.48 + (2 - i) * 0.12, 0.048 + 0.055 * (i + 1), 0.10], ombraBaix: 0.12 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.52, 0.044, 0.16),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0.16, 0.22, 0.48], ombraBaix: 0.12 }
  ));
  for (const cx of [-0.04, 0.36]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.05, 0.22, 0.14),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [cx, 0.11, 0.48], ombraBaix: 0.14 }
    ));
  }

  // 4. Paleta de fusta tornejada + guant roig + 4 pilotes de vaqueta amb costura roja
  af(prepararPeca(
    new THREE.CylinderGeometry(0.085, 0.085, 0.018, 16),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.22, 0, 0.12], pos: [-0.48, 0.56, 0.24], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.018, 0.024, 0.20, 8),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { rot: [0.22, 0, 0.12], pos: [-0.48, 0.38, 0.25] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.15, 0.045, 0.11),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { rot: [0, 0.35, 0], pos: [0.12, 0.265, 0.48], ombraBaix: 0.06 }
  ));
  const posPilotes = [[0.22, 0.16, 0.072], [0.40, 0.32, 0.064], [-0.14, 0.34, 0.060], [0.08, -0.08, 0.062]];
  posPilotes.forEach(([px, pz, r], i) => {
    af(prepararPeca(
      new THREE.SphereGeometry(r, 16, 12),
      PALETA.paper,
      CELDA_ATLES.OS,
      { pos: [px, 0.048 + r, pz], ombraBaix: 0.08 }
    ));
    af(prepararPeca(
      new THREE.TorusGeometry(r * 0.99, 0.006, 5, 16),
      PALETA.brasa,
      CELDA_ATLES.TELA,
      { rot: [1.1 + i * 0.35, i * 0.8, 0], pos: [px, 0.048 + r, pz] }
    ));
  });

  // 5. Marcador de fusta amb dos discs al frontó
  af(prepararPeca(
    new THREE.BoxGeometry(0.40, 0.12, 0.026),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.30, 0.82, -0.315], ombraBaix: 0.08 }
  ));
  for (const [i, col] of [PALETA.caramel_roig, PALETA.caramel_blau].entries()) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.038, 0.038, 0.014, 14),
      col,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [0.38 - i * 0.12, 0.82, -0.298], ombraBaix: 0 }
    ));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Prestatgeria alta plena de rondalles amb faristol de llibre obert, ciris i balancí valencià corbat de la iaia. */
export function construirGeometriaPrestatgeria() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Catifa morada redona amb rivet daurat
  af(prepararPeca(
    new THREE.CylinderGeometry(0.58, 0.60, 0.024, 22),
    PALETA.morat_fosc,
    CELDA_ATLES.TELA,
    { pos: [0, 0.012, 0.04], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.57, 0.012, 6, 22),
    PALETA.or,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.024, 0.04] }
  ));

  // 2. Gran llibreria de noguera amb cornisa motllurada i lleixes visibles
  af(prepararPeca(
    new THREE.BoxGeometry(0.84, 1.12, 0.26),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [-0.14, 0.58, -0.28], ombraBaix: 0.20 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.92, 0.075, 0.32),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [-0.14, 1.16, -0.27] }
  ));
  for (const y of [0.15, 0.47, 0.79]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.84, 0.034, 0.08),
      PALETA.fusta_clara,
      CELDA_ATLES.FUSTA,
      { pos: [-0.14, y, -0.11] }
    ));
  }

  // Llibres de colors vius amb nervis daurats als lloms
  const llibres = [
    [-0.42, 0.27, PALETA.caramel_roig, 0.13, 0.20],
    [-0.27, 0.28, PALETA.or, 0.14, 0.22],
    [-0.10, 0.26, PALETA.caramel_blau, 0.15, 0.18],
    [0.08, 0.28, PALETA.magia, 0.14, 0.21],
    [-0.40, 0.59, PALETA.caramel_verd, 0.14, 0.21],
    [-0.22, 0.60, PALETA.magia, 0.15, 0.23],
    [-0.04, 0.58, PALETA.foc, 0.14, 0.19],
    [0.12, 0.59, PALETA.caramel_roig, 0.13, 0.20],
    [-0.36, 0.91, PALETA.caramel_blau, 0.15, 0.21],
    [-0.16, 0.92, PALETA.caramel_roig, 0.16, 0.22],
    [0.04, 0.90, PALETA.or, 0.15, 0.19],
  ];
  for (const [lx, ly, col, w, h] of llibres) {
    af(prepararPeca(
      new THREE.BoxGeometry(w, h, 0.22),
      col,
      CELDA_ATLES.TELA,
      { pos: [lx, ly, -0.21], ombraBaix: 0.05 }
    ));
    for (const signe of [-1, 1]) {
      af(prepararPeca(
        new THREE.BoxGeometry(w * 0.88, 0.012, 0.010),
        PALETA.or,
        CELDA_ATLES.METALL,
        { pos: [lx, ly + signe * h * 0.30, -0.095] }
      ));
    }
  }

  // 3. Canelobre d'or amb ciri gros al capdamunt
  af(prepararPeca(
    new THREE.CylinderGeometry(0.068, 0.052, 0.020, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [-0.40, 1.21, -0.26] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.036, 0.042, 0.16, 12),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [-0.40, 1.30, -0.26] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.032, 0.11, 10),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [-0.40, 1.43, -0.26], ombraBaix: 0 }
  ));

  // 4. Faristol tornejat amb llibre obert de pàgines arquejades
  const perfilFaristol = [
    new THREE.Vector2(0.14, 0.02),
    new THREE.Vector2(0.06, 0.07),
    new THREE.Vector2(0.032, 0.28),
    new THREE.Vector2(0.045, 0.44),
    new THREE.Vector2(0.030, 0.54),
    new THREE.Vector2(0.050, 0.57),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilFaristol, 12),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [-0.26, 0, 0.22], ombraBaix: 0.18 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.025, 0.26),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.42, 0.18, 0], pos: [-0.26, 0.58, 0.22], ombraBaix: 0.06 }
  ));
  // Dues fulles obertes formant una V suau
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.15, 0.022, 0.22),
      PALETA.paper,
      CELDA_ATLES.OS,
      { rot: [0.42, 0.18, s * 0.16], pos: [-0.26 + s * 0.072, 0.605, 0.225], ombraBaix: 0.02 }
    ));
  }

  // 5. Balancí tradicional valencià amb patins corbats de fusta (tubCorbat) i seient de bova
  for (const s of [-1, 1]) {
    const xP = 0.30 + s * 0.15;
    af(prepararPeca(
      tubCorbat([[xP, 0.055, -0.08], [xP, 0.025, 0.16], [xP, 0.055, 0.40]], [0.022, 0.024, 0.022], 10, 8),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { ombraBaix: 0.14 }
    ));
    for (const pz of [0.04, 0.28]) {
      af(prepararPeca(
        new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8),
        PALETA.fusta,
        CELDA_ATLES.FUSTA,
        { pos: [xP, 0.16, pz], ombraBaix: 0.12 }
      ));
    }
    // Braços laterals del balancí
    af(prepararPeca(
      tubCorbat([[xP, 0.45, 0.02], [xP, 0.44, 0.18], [xP, 0.40, 0.30]], [0.018, 0.020, 0.016], 8, 6),
      PALETA.fusta_clara,
      CELDA_ATLES.FUSTA
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.052, 0.30),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { pos: [0.30, 0.28, 0.16], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.44, 0.045),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [-0.18, 0, 0], pos: [0.30, 0.50, 0.01], ombraBaix: 0.08 }
  ));

  // 6. Pila de llibres escampats a terra
  for (let i = 0; i < 3; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.19 - i * 0.015, 0.032, 0.15 + i * 0.010),
      [PALETA.caramel_roig, PALETA.caramel_blau, PALETA.caramel_verd][i],
      CELDA_ATLES.TELA,
      { rot: [0, 0.14 * i, 0], pos: [0.04, 0.04 + i * 0.034, 0.42], ombraBaix: 0.06 }
    ));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Banc del Taller de Pirotècnia amb 4 coets voladors, carcassa esfèrica suau, traca enrotllada i barril tornejat de pólvora. */
export function construirGeometriaBancTaller() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Taulell massís de fuster amb reforços de ferro i reblons d'or
  af(prepararPeca(
    new THREE.BoxGeometry(1.06, 0.085, 0.58),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.52, -0.04], ombraBaix: 0.10 }
  ));
  for (const [lx, lz] of [[-0.44, -0.26], [0.44, -0.26], [-0.44, 0.18], [0.44, 0.18]]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.085, 0.50, 0.085),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [lx, 0.25, lz], ombraBaix: 0.22 }
    ));
  }
  for (const costat of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.075, 0.095, 0.59),
      PALETA.pedra_mitjana,
      CELDA_ATLES.METALL,
      { pos: [costat * 0.46, 0.52, -0.04] }
    ));
    af(prepararPeca(
      new THREE.SphereGeometry(0.025, 8, 6),
      PALETA.or,
      CELDA_ATLES.METALL,
      { pos: [costat * 0.46, 0.52, 0.26] }
    ));
  }

  // 2. Rastellera de 4 coets voladors tradicionals (canya, cartutx roig/groc i caputxó)
  af(prepararPeca(
    new THREE.BoxGeometry(0.56, 0.04, 0.08),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [-0.22, 0.66, -0.20] }
  ));
  for (let i = 0; i < 4; i++) {
    const rx = -0.40 + i * 0.12;
    const tilt = -0.08 + i * 0.05;
    af(prepararPeca(
      new THREE.CylinderGeometry(0.010, 0.010, 0.34, 6),
      PALETA.fusta_clara,
      CELDA_ATLES.PALLA,
      { rot: [0, 0, tilt], pos: [rx, 0.70, -0.20] }
    ));
    af(prepararPeca(
      new THREE.CylinderGeometry(0.042, 0.042, 0.24, 12),
      i % 2 ? PALETA.or : PALETA.paper,
      CELDA_ATLES.TELA,
      { rot: [0, 0, tilt], pos: [rx, 0.78, -0.20] }
    ));
    af(prepararPeca(
      new THREE.ConeGeometry(0.064, 0.14, 12),
      PALETA.caramel_roig,
      CELDA_ATLES.SOCARRAT,
      { rot: [0, 0, tilt], pos: [rx, 0.96, -0.20], ombraBaix: 0 }
    ));
  }

  // 3. Carcassa pirotècnica esfèrica suau (14 segs) lligada amb corda, metxa corbada i espurna + masclets
  af(prepararPeca(
    new THREE.SphereGeometry(0.145, 16, 12),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { pos: [0.16, 0.70, 0.02], ombraBaix: 0.08 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.145, 0.012, 6, 16),
    PALETA.brasa,
    CELDA_ATLES.TELA,
    { pos: [0.16, 0.70, 0.02] }
  ));
  af(prepararPeca(
    tubCorbat([[0.16, 0.84, 0.02], [0.18, 0.92, 0.05], [0.22, 0.96, 0.04]], [0.012, 0.010, 0.008], 6, 6),
    PALETA.paper,
    CELDA_ATLES.ESPART
  ));
  af(prepararPeca(
    new THREE.OctahedronGeometry(0.055, 0),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.23, 0.97, 0.04], ombraBaix: 0 }
  ));
  for (const [mx, mz, col] of [[0.38, 0.09, PALETA.caramel_roig], [0.43, -0.09, PALETA.caramel_verd]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.048, 0.048, 0.18, 12),
      col,
      CELDA_ATLES.SOCARRAT,
      { pos: [mx, 0.655, mz] }
    ));
  }
  // Traca enrotllada davant de la carcassa
  af(prepararPeca(
    new THREE.TorusGeometry(0.10, 0.022, 8, 16),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [-0.14, 0.585, 0.10] }
  ));

  // 4. Barril panxut de pólvora (LatheGeometry 16 segs) amb cèrcols de ferro i banda roja
  const perfilBarril = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.175, 0.01),
    new THREE.Vector2(0.22, 0.19),
    new THREE.Vector2(0.175, 0.37),
    new THREE.Vector2(0.01, 0.38),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilBarril, 16),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [-0.20, 0, 0.28], ombraBaix: 0.20 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.224, 0.224, 0.065, 16),
    PALETA.caramel_roig,
    CELDA_ATLES.TELA,
    { pos: [-0.20, 0.19, 0.28], ombraBaix: 0 }
  ));
  for (const cy of [0.06, 0.32]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.19, 0.012, 6, 16),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [-0.20, cy, 0.28] }
    ));
  }

  // 5. Tauler d'eines al fons + cistella d'espart
  af(prepararPeca(
    new THREE.BoxGeometry(0.62, 0.28, 0.032),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0.10, 0.86, -0.30], ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.085, 0.11, 14),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { pos: [0.42, 0.055, 0.22], soroll: 0.004, ombraBaix: 0.12 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}

/** Cadireta valenciana de bova per al Racó de Càstig amb barrots tornejats, cucurulla suau, pissarra i cistella de carbó ('totes'). */
export function construirGeometriaCadiraRaco() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Estora redona d'espart trenat amb vorell
  af(prepararPeca(
    new THREE.CylinderGeometry(0.41, 0.43, 0.026, 20),
    PALETA.pedra_clara,
    CELDA_ATLES.ESPART,
    { pos: [0, 0.013, 0], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.41, 0.014, 6, 20),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.022, 0] }
  ));

  // 2. Quatre potes tornejades i seient de bova trenada daurada
  for (const [lx, lz] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.028, 0.024, 0.34, 10),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [lx, 0.18, lz], ombraBaix: 0.18 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.42, 0.055, 0.42),
    PALETA.caramel_groc,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.36, 0], ombraBaix: 0.06 }
  ));

  // Respatler tradicional amb dos muntants i poms + travesses
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.026, 0.028, 0.44, 10),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [s * 0.17, 0.59, -0.17] }
    ));
    af(prepararPeca(
      new THREE.SphereGeometry(0.032, 8, 6),
      PALETA.or,
      CELDA_ATLES.METALL,
      { pos: [s * 0.17, 0.82, -0.17] }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.40, 0.07, 0.038),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.73, -0.17] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.38, 0.052, 0.036),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.54, -0.17] }
  ));

  // 3. Cucurulla suau (16 segments) blanc i banda màgica morada amb borla daurada
  af(prepararPeca(
    new THREE.ConeGeometry(0.135, 0.38, 16),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0.06, 0, -0.08], pos: [0.02, 0.57, 0.02], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.125, 0.022, 8, 16),
    PALETA.magia,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2 + 0.06, 0, -0.08], pos: [0.01, 0.42, 0.01], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.028, 8, 6),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [0.048, 0.76, 0.035] }
  ));

  // 4. Pissarra sobre cavallet amb ratlles de guix + cistella de carbó
  af(prepararPeca(
    new THREE.BoxGeometry(0.030, 0.28, 0.22),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [0.40, 0.16, -0.06], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.012, 0.21, 0.16),
    PALETA.nit,
    CELDA_ATLES.SOCARRAT,
    { pos: [0.386, 0.17, -0.06], ombraBaix: 0 }
  ));
  for (let i = 0; i < 5; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.006, 0.075, 0.008),
      PALETA.paper,
      CELDA_ATLES.OS,
      { rot: [0, 0, i === 4 ? 0.9 : 0], pos: [0.378, 0.18, -0.12 + i * 0.030], ombraBaix: 0 }
    ));
  }
  af(prepararPeca(
    new THREE.CylinderGeometry(0.095, 0.070, 0.105, 14),
    PALETA.or,
    CELDA_ATLES.ESPART,
    { pos: [-0.36, 0.052, 0.24], soroll: 0.004, ombraBaix: 0.12 }
  ));
  for (let i = 0; i < 5; i++) {
    const ang = i * 1.3;
    af(prepararPeca(
      new THREE.IcosahedronGeometry(0.030, 0),
      PALETA.pedra_fosca,
      CELDA_ATLES.PEDRA,
      { rot: [ang, ang * 0.7, 0], pos: [-0.36 + Math.cos(ang) * 0.042, 0.115, 0.24 + Math.sin(ang) * 0.042], ombraBaix: 0.03 }
    ));
  }

  return normalitzarBase(fusionarGeometries(p));
}
