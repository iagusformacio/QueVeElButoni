/**
 * Elements arquitectònics i fites de València (joc/src/art/mobles/arquitectura.js):
 * - torxa: aplic de ferro forjat per a les parets colonitzades amb flama càlida taronja/groga.
 * - columna_romana: fust estriat erosionat de l'Almoina (TERRENY.RUINA) amb capitell i tambor caigut.
 * - micalet: el campanar octogonal gòtic de la Seu de València amb l'espadanya i la campana al cim!
 * Tots els colors pertanyen a PALETA (C15 / V-04).
 */
import * as THREE from 'three';
import { CELDA_ATLES } from '../textures.js';
import { PALETA } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';

/**
 * C16 · «vistos de lluny»: una peça d'arquitectura ha de dir QUÈ és a 30 caselles,
 * on el detall ja no es veu. Les tres regles que s'apliquen ací:
 *
 *   1. **Basa fosca**: un peu més ample i fosc que separa la peça del sòl (si no,
 *      la pedra i el terra es fonen en una taca).
 *   2. **Corona clara**: l'últim tros, amb `PALETA.paper` (el to més clar de la
 *      paleta), perquè la silueta tinga un cim llegible contra la roca fosca.
 *   3. **Aristes verticals**: dues o quatre tires clares en altura que, a 30
 *      caselles, es lliguen com una ratlla vertical: així se sap que allò és una
 *      torre o una columna i no un bony del sostre.
 *
 * Cost: 3-9 peces de 12 triangles cada una, tot dins de la mateixa geometria
 * fusionada: **0 crides noves**.
 *
 * @param {THREE.BufferGeometry[]} peces llista on s'afigen les peces
 * @param {{radi:number, alcada:number, arestes?:number, corona?:number}} mida
 */
function llegibleDeLluny(peces, { radi, alcada, arestes = 2, corona = 0.06 }) {
  // 1 · basa fosca (separa del sòl)
  peces.push(prepararPeca(
    new THREE.CylinderGeometry(radi * 1.22, radi * 1.30, 0.10, 10),
    PALETA.fosca,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.05, 0], ombraBaix: 0 }
  ));
  // 2 · cornisa clara a dos terços d'altura: una ratlla horitzontal que es veu
  //     de lluny i que **no tapa el cim** de la peça (al Micalet, el cim és
  //     l'espadanya i la campana: tapar-lo seria pitjor que no fer res).
  peces.push(prepararPeca(
    new THREE.CylinderGeometry(radi * 0.98, radi * 1.08, corona, 10),
    PALETA.paper,
    CELDA_ATLES.PEDRA,
    { pos: [0, alcada * 0.70, 0], ombraBaix: 0.10 }
  ));
  // 3 · arestes verticals clares (la ratlla que es veu de lluny)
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

/** Torxa de paret amb suport valencià de ferro forjat i flama emissiva (base a y = 0). */
export function construirGeometriaTorxa() {
  const p = [];
  const af = (g) => p.push(g);

  af(prepararPeca(
    new THREE.BoxGeometry(0.11, 0.28, 0.04),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [0, 0.14, -0.10], ombraBaix: 0.20 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.05, 0.05, 0.20),
    PALETA.pedra_mitjana,
    CELDA_ATLES.METALL,
    { rot: [-0.35, 0, 0], pos: [0, 0.16, -0.02] }
  ));

  af(prepararPeca(
    new THREE.CylinderGeometry(0.048, 0.026, 0.38, 6),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { rot: [0.32, 0, 0], pos: [0, 0.27, 0.07], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.088, 0.050, 0.07, 7),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { rot: [0.32, 0, 0], pos: [0, 0.42, 0.11] }
  ));

  // Flama doble taronja i groga ben viva (#FF8A1F + #FFD84A)
  af(prepararPeca(
    new THREE.ConeGeometry(0.095, 0.25, 6),
    PALETA.foc,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0, 0.56, 0.13], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.058, 0.16, 5),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0, 0.59, 0.14], ombraBaix: 0 }
  ));

  // La punta es corba sobre la metxa. El nucli queda visible inclús des de dalt.
  af(prepararPeca(new THREE.ConeGeometry(0.049, 0.19, 7), PALETA.foc_palid,
    CELDA_ATLES.ULL_BRASA, { pos: [0.026, 0.609, 0.148], rot: [0.13, 0, -0.36], ombraBaix: 0 }));
  af(prepararPeca(new THREE.TorusGeometry(0.084, 0.012, 4, 9), PALETA.or,
    CELDA_ATLES.METALL, { pos: [0, 0.45, 0.123], rot: [Math.PI / 2 + 0.32, 0, 0] }));

  return normalitzarBase(fusionarGeometries(p));
}

/** Columna romana truncada i erosionada de les ruïnes de l'Almoina (TERRENY.RUINA). */
export function construirGeometriaColumnaRomana() {
  const p = [];
  const af = (g) => p.push(g);

  af(prepararPeca(
    new THREE.BoxGeometry(0.68, 0.12, 0.68),
    PALETA.pedra,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.06, 0], ombraBaix: 0.24 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.28, 0.32, 0.10, 10),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.17, 0], ombraBaix: 0.12 }
  ));

  af(prepararPeca(
    new THREE.CylinderGeometry(0.23, 0.25, 0.48, 10),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.46, 0], soroll: 0.006, ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.21, 0.23, 0.38, 10),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [0.04, 0, -0.03], pos: [0.01, 0.88, 0], soroll: 0.008 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.54, 0.13, 0.54),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { rot: [0.04, 0.12, -0.03], pos: [0.01, 1.12, 0], ombraBaix: 0.08 }
  ));

  af(prepararPeca(
    new THREE.CylinderGeometry(0.16, 0.16, 0.25, 8),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { rot: [0.2, 0.4, Math.PI / 2 - 0.15], pos: [0.24, 0.15, 0.22], ombraBaix: 0.20 }
  ));

  // C16: a 13 caselles la columna era una pedra més; ara té basa, corona i arestes.
  llegibleDeLluny(p, { radi: 0.30, alcada: 1.12, arestes: 4 });

  // Motlura de l’equí i filet de la basa.
  for (const [y, radi] of [[0.227, 0.257], [1.035, 0.237]]) {
    af(prepararPeca(new THREE.CylinderGeometry(radi, radi - 0.02, 0.052, 12, 1, true),
      PALETA.paper, CELDA_ATLES.PEDRA, { pos: [0, y, 0], ombraBaix: 0.28 }));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** El Micalet: campanar octogonal gòtic de la Seu de València amb l'espadanya i la campana! */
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
      new THREE.CylinderGeometry(rt + 0.035, rt + 0.03, 0.045, 8),
      PALETA.paper,
      CELDA_ATLES.PEDRA,
      { pos: [0, yy + alt * 0.5, 0] }
    ));
  }

  // Huit finestres ogivals amb brancals calcaris i llum de campanar.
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
  }

  af(prepararPeca(
    new THREE.CylinderGeometry(0.49, 0.49, 0.10, 8),
    PALETA.llum,
    CELDA_ATLES.SOCARRAT,
    { pos: [0, 2.50, 0] }
  ));
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.08, 0.36, 0.08),
      PALETA.pedra_clara,
      CELDA_ATLES.PEDRA,
      { pos: [s * 0.14, 2.70, 0] }
    ));
  }
  af(prepararPeca(
    new THREE.ConeGeometry(0.24, 0.18, 4),
    PALETA.llum,
    CELDA_ATLES.PEDRA,
    { rot: [0, Math.PI / 4, 0], pos: [0, 2.94, 0] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.09, 0.16, 7),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [0, 2.72, 0], ombraBaix: 0.10 }
  ));

  // C16: el campanar és la fita més alta del mapa; ha de cantar des de 30 caselles.
  llegibleDeLluny(p, { radi: 0.58, alcada: 3.10, arestes: 4, corona: 0.08 });

  return normalitzarBase(fusionarGeometries(p));
}
