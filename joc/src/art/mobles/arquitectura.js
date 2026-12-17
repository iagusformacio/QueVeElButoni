/**
 * Elements arquitectònics i fites de València (joc/src/art/mobles/arquitectura.js):
 * - torxa: aplic de ferro forjat amb voluta corba, cassoleta acanalada de 14 segs i flama viva triple.
 * - columna_romana: plint motllurat, fust estriat real (16 segs), capitell jònic amb volutes i tambor caigut.
 * - micalet: campanar octogonal gòtic de la Seu de València amb finestrals ogivals, gàrgoles i campana de bronze!
 * Tots els colors pertanyen a PALETA (C15 / V-04).
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries, tubCorbat } from '../esquelet.js';

/** C16 · Fa que tota peça d'arquitectura es reconega de lluny (basa fosca, cornisa i arestes). */
function llegibleDeLluny(peces, { radi, alcada, arestes = 2, corona = 0.06 }) {
  peces.push(prepararPeca(
    new THREE.CylinderGeometry(radi * 1.22, radi * 1.30, 0.10, 12),
    PALETA.fosca,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.05, 0], ombraBaix: 0 }
  ));
  peces.push(prepararPeca(
    new THREE.CylinderGeometry(radi * 0.98, radi * 1.08, corona, 12),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { pos: [0, alcada * 0.70, 0], ombraBaix: 0.10 }
  ));
  for (let i = 0; i < arestes; i++) {
    const a = (i / arestes) * Math.PI * 2 + Math.PI / arestes;
    peces.push(prepararPeca(
      new THREE.BoxGeometry(0.05, alcada * 0.80, 0.05),
      PALETA.llum,
      CELDA_ATLES.PEDRA,
      { pos: [Math.cos(a) * radi * 1.0, alcada * 0.42, Math.sin(a) * radi * 1.0], ombraBaix: 0 }
    ));
  }
}

function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}

/** Torxa de paret amb aplic valencià de forja, voluta corba, cassoleta de bronze i flama triple suau. */
export function construirGeometriaTorxa() {
  const p = [];
  const af = (g) => p.push(g);

  // Placa forjada a la paret amb quatre reblons i voluta decorativa
  af(prepararPeca(
    new THREE.BoxGeometry(0.125, 0.30, 0.036),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [0, 0.15, -0.10], ombraBaix: 0.20 }
  ));
  for (const [rx, ry] of [[-0.042, 0.04], [0.042, 0.04], [-0.042, 0.26], [0.042, 0.26]]) {
    af(prepararPeca(
      new THREE.SphereGeometry(0.012, 8, 6),
      PALETA.or,
      CELDA_ATLES.METALL,
      { pos: [rx, ry, -0.08] }
    ));
  }
  af(prepararPeca(
    tubCorbat([[0, 0.06, -0.08], [0, 0.12, 0.02], [0, 0.20, 0.05]], [0.016, 0.018, 0.014], 8, 6),
    PALETA.pedra_mitjana,
    CELDA_ATLES.METALL
  ));

  // Mànec de fusta tornejat + cassoleta acanalada de ferro i anell de llautó
  af(prepararPeca(
    new THREE.CylinderGeometry(0.046, 0.024, 0.40, 12),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { rot: [0.32, 0, 0], pos: [0, 0.27, 0.07], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.092, 0.048, 0.075, 14),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { rot: [0.32, 0, 0], pos: [0, 0.43, 0.11] }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.088, 0.013, 8, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [0, 0.455, 0.123], rot: [Math.PI / 2 + 0.32, 0, 0] }
  ));

  // Flama triple suau taronja, daurada i corba viva
  af(prepararPeca(
    new THREE.ConeGeometry(0.094, 0.26, 12),
    PALETA.foc,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0, 0.57, 0.13], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.058, 0.17, 10),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0, 0.60, 0.14], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.048, 0.19, 10),
    PALETA.foc_palid,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0.024, 0.615, 0.148], rot: [0.12, 0, -0.34], ombraBaix: 0 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}

/** Columna romana estriada i erosionada de l'Almoina amb capitell jònic i tambor caigut. */
export function construirGeometriaColumnaRomana() {
  const p = [];
  const af = (g) => p.push(g);

  // Plint quadrat amb motlura i dos toros clàssics
  af(prepararPeca(
    new THREE.BoxGeometry(0.70, 0.11, 0.70),
    PALETA.pedra,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.055, 0], ombraBaix: 0.24 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.285, 0.036, 8, 18),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.135, 0], ombraBaix: 0.12 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.245, 0.028, 8, 18),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.185, 0], ombraBaix: 0.10 }
  ));

  // Fust estriat real (16 estries marcades amb cosinus) en dos trams
  const estries = (x, y, z) => {
    const f = 1 + 0.055 * Math.cos(Math.atan2(z, x) * 16);
    return [x * f, y, z * f];
  };
  af(prepararPeca(
    new THREE.CylinderGeometry(0.225, 0.248, 0.48, 24, 1),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.44, 0], soroll: 0.004, ombraBaix: 0.14, deformar: estries }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.205, 0.225, 0.38, 24, 1),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [0.035, 0, -0.025], pos: [0.01, 0.86, 0], soroll: 0.006, deformar: estries }
  ));

  // Capitell jònic amb àbac i dues volutes clàssiques laterals
  af(prepararPeca(
    new THREE.TorusGeometry(0.22, 0.026, 8, 18),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { rot: [Math.PI / 2, 0, 0], pos: [0.01, 1.05, 0], ombraBaix: 0.10 }
  ));
  for (const sx of [-1, 1]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.085, 0.085, 0.44, 14),
      PALETA.llum,
      CELDA_ATLES.PEDRA,
      { rot: [Math.PI / 2, 0.12, 0], pos: [0.01 + sx * 0.22, 1.11, 0], ombraBaix: 0.10 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.56, 0.095, 0.54),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { rot: [0.035, 0.12, -0.025], pos: [0.01, 1.18, 0], ombraBaix: 0.08 }
  ));

  // Tambor caigut estriat arran de terra
  af(prepararPeca(
    new THREE.CylinderGeometry(0.16, 0.16, 0.26, 18),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [0.2, 0.4, Math.PI / 2 - 0.15], pos: [0.24, 0.15, 0.22], ombraBaix: 0.20, deformar: estries }
  ));

  llegibleDeLluny(p, { radi: 0.30, alcada: 1.14, arestes: 4 });

  return normalitzarBase(fusionarGeometries(p));
}

/** El Micalet: campanar octogonal gòtic de la Seu de València amb finestrals, gàrgoles i campana de bronze! */
export function construirGeometriaMicalet() {
  const p = [];
  const af = (g) => p.push(g);

  const cossos = [
    [0.56, 0.62, 0.68, 0.34, PALETA.pedra],
    [0.52, 0.55, 0.62, 0.99, PALETA.pedra_clara],
    [0.49, 0.51, 0.58, 1.59, PALETA.pedra_clara],
    [0.46, 0.48, 0.56, 2.16, PALETA.llum],
  ];
  for (const [rt, rb, alt, yy, col] of cossos) {
    af(prepararPeca(
      new THREE.CylinderGeometry(rt, rb, alt, 8),
      col,
      CELDA_ATLES.PEDRA,
      { pos: [0, yy, 0], ombraBaix: 0.20 }
    ));
    af(prepararPeca(
      new THREE.CylinderGeometry(rt + 0.038, rt + 0.032, 0.048, 8),
      PALETA.paper,
      CELDA_ATLES.PEDRA,
      { pos: [0, yy + alt * 0.5, 0] }
    ));
  }

  // Huit finestres ogivals amb brancals i gàrgoles sortints a les cantonades
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + Math.PI / 8;
    const posicio = (x, y, z) => [Math.sin(angle) * z + Math.cos(angle) * x,
      y, Math.cos(angle) * z - Math.sin(angle) * x];
    af(prepararPeca(new THREE.BoxGeometry(0.162, 0.27, 0.026),
      i % 2 ? PALETA.foc_palid : PALETA.pedra_fosca,
      i % 2 ? CELDA_ATLES.ULL_BRASA : CELDA_ATLES.PEDRA,
      { pos: posicio(0, 2.135, 0.435), rot: [0, angle, 0], ombraBaix: 0.08 }));
    for (const costat of [-1, 1]) {
      af(prepararPeca(new THREE.BoxGeometry(0.033, 0.28, 0.048), PALETA.paper,
        CELDA_ATLES.PEDRA, { pos: posicio(costat * 0.094, 2.135, 0.44), rot: [0, angle, 0] }));
      af(prepararPeca(new THREE.BoxGeometry(0.034, 0.146, 0.05), PALETA.paper,
        CELDA_ATLES.PEDRA, { pos: posicio(costat * 0.048, 2.32, 0.44), rot: [0, angle, costat * 0.74] }));
    }
    if (i % 2 === 0) {
      af(prepararPeca(new THREE.BoxGeometry(0.045, 0.055, 0.12), PALETA.pedra_clara,
        CELDA_ATLES.PEDRA, { pos: posicio(0, 2.48, 0.52), rot: [0, angle, 0] }));
    }
  }

  af(prepararPeca(
    new THREE.CylinderGeometry(0.495, 0.495, 0.10, 8),
    PALETA.llum,
    CELDA_ATLES.SOCARRAT,
    { pos: [0, 2.50, 0] }
  ));
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.085, 0.38, 0.085),
      PALETA.pedra_clara,
      CELDA_ATLES.PEDRA,
      { pos: [s * 0.14, 2.70, 0] }
    ));
  }
  af(prepararPeca(
    new THREE.ConeGeometry(0.24, 0.18, 4),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { rot: [0, Math.PI / 4, 0], pos: [0, 2.95, 0] }
  ));
  // Campana de bronze tornejada en LatheGeometry amb batall
  const perfilCampana = [
    new THREE.Vector2(0.005, 0.0),
    new THREE.Vector2(0.095, 0.015),
    new THREE.Vector2(0.068, 0.08),
    new THREE.Vector2(0.056, 0.15),
    new THREE.Vector2(0.015, 0.175),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilCampana, 14),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [0, 2.64, 0], ombraBaix: 0.10 }
  ));

  llegibleDeLluny(p, { radi: 0.58, alcada: 3.10, arestes: 4, corona: 0.08 });

  return normalitzarBase(fusionarGeometries(p));
}
