/**
 * Mobles de vida quotidiana dels monstres (joc/src/art/mobles/sales_vida.js):
 * - jac_palla (Cau): estora trenada d'espart, llit artesanal de noguera tornejada, matalàs de palla daurada, coixins i manta morellana + espelma.
 * - forn_bunyols (Forn): llar en cúpula de rajola roja, arc de boca amb foc viu, gran perol de coure/ferro amb bunyols redons bullint i tauleta amb piràmide de bunyols ensucrats.
 * - sac_jute (Sac): palet de fusta de llistons reals, sac panxut de jute amb caramels i embolcalls brillants, saquets apilats i balança de llautó.
 * - barra_bar (Bar de l'Esmorzaret): taulell amb rajoles de Manises, tamborets tornejats, bota de moscatell, porró de vidre, entrepà i cremaet flamejant.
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

/** Bunyol tornejat ben redó i esponjós amb la seua rosca. */
function afegirBunyol(p, x, y, z, color, radi = 0.062, tub = 0.028, rotZ = 0, rotX = 0) {
  p.push(prepararPeca(
    new THREE.TorusGeometry(radi, tub, 10, 14),
    color,
    CELDA_ATLES.PALLA,
    { rot: [Math.PI / 2 + rotX, 0, rotZ], pos: [x, y, z], ombraBaix: 0.06 }
  ));
}

/** Caramel embolicat tradicional (cos cilíndric brillant + dos llacets als extrems). */
function afegirCaramelEmbolicat(p, x, y, z, rotY, color) {
  const cos = prepararPeca(
    new THREE.CylinderGeometry(0.026, 0.026, 0.056, 10),
    color,
    CELDA_ATLES.CARAMELS,
    { rot: [0, 0, Math.PI / 2], ombraBaix: 0.04 }
  );
  const dreta = prepararPeca(
    new THREE.ConeGeometry(0.024, 0.032, 8),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2], pos: [0.040, 0, 0] }
  );
  const esq = prepararPeca(
    new THREE.ConeGeometry(0.024, 0.032, 8),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0, 0, -Math.PI / 2], pos: [-0.040, 0, 0] }
  );
  const conjunt = fusionarGeometries([cos, dreta, esq]);
  conjunt.rotateY(rotY);
  conjunt.translate(x, y, z);
  p.push(conjunt);
}

/** Jaç artesanal de noguera, palla i manta morellana per al Cau ('totes'). */
export function construirGeometriaJacPalla() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Estora ovalada d'espart trenat amb vorell fosc
  af(prepararPeca(
    new THREE.CylinderGeometry(0.49, 0.51, 0.028, 20),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { escala: [1.08, 1, 0.96], pos: [0, 0.014, 0.02], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.49, 0.018, 6, 20),
    PALETA.fusta_clara,
    CELDA_ATLES.ESPART,
    { escala: [1.08, 0.96, 0.7], rot: [Math.PI / 2, 0, 0], pos: [0, 0.024, 0.02] }
  ));

  // 2. Bastiment de fusta amb baranes laterals i 4 pilars tornejats amb poms de llautó
  af(prepararPeca(
    new THREE.BoxGeometry(0.84, 0.09, 0.74),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.11, 0], ombraBaix: 0.22 }
  ));
  const perfilPilar = [
    new THREE.Vector2(0.036, 0.0),
    new THREE.Vector2(0.042, 0.05),
    new THREE.Vector2(0.032, 0.16),
    new THREE.Vector2(0.044, 0.24),
    new THREE.Vector2(0.030, 0.31),
    new THREE.Vector2(0.036, 0.36),
    new THREE.Vector2(0.004, 0.39),
  ];
  const perfilPeu = [
    new THREE.Vector2(0.034, 0.0),
    new THREE.Vector2(0.040, 0.06),
    new THREE.Vector2(0.030, 0.16),
    new THREE.Vector2(0.038, 0.23),
    new THREE.Vector2(0.004, 0.26),
  ];
  for (const sx of [-1, 1]) {
    af(prepararPeca(new THREE.LatheGeometry(perfilPilar, 12), PALETA.fusta_fosca, CELDA_ATLES.FUSTA,
      { pos: [sx * 0.40, 0.03, -0.35], ombraBaix: 0.18 }));
    af(prepararPeca(new THREE.SphereGeometry(0.042, 10, 8), PALETA.or, CELDA_ATLES.METALL,
      { pos: [sx * 0.40, 0.44, -0.35], ombraBaix: 0.05 }));
    af(prepararPeca(new THREE.LatheGeometry(perfilPeu, 12), PALETA.fusta_fosca, CELDA_ATLES.FUSTA,
      { pos: [sx * 0.40, 0.03, 0.35], ombraBaix: 0.18 }));
    af(prepararPeca(new THREE.SphereGeometry(0.036, 10, 8), PALETA.or, CELDA_ATLES.METALL,
      { pos: [sx * 0.40, 0.30, 0.35], ombraBaix: 0.05 }));
  }

  // Capçal arquejat amb barrots de noguera + peuera baixa
  af(prepararPeca(
    new THREE.BoxGeometry(0.76, 0.26, 0.048),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.28, -0.35], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    tubCorbat([[-0.40, 0.38, -0.35], [-0.20, 0.45, -0.35], [0, 0.48, -0.35], [0.20, 0.45, -0.35], [0.40, 0.38, -0.35]],
      [0.026, 0.032, 0.036, 0.032, 0.026], 12, 8),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.76, 0.12, 0.044),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.20, 0.35], ombraBaix: 0.16 }
  ));

  // 3. Matalàs gruixut de palla daurada teixida (suau i acolxat)
  af(prepararPeca(
    new THREE.SphereGeometry(0.41, 18, 12),
    PALETA.caramel_groc,
    CELDA_ATLES.PALLA,
    { escala: [0.95, 0.25, 0.84], pos: [0, 0.20, 0.0], soroll: 0.008, ombraBaix: 0.12 }
  ));
  // Vora cosida del matalàs
  af(prepararPeca(
    new THREE.BoxGeometry(0.76, 0.075, 0.64),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.19, 0.0], ombraBaix: 0.14 }
  ));

  // 4. Dos coixins tous al capçal amb rivet daurat
  af(prepararPeca(
    new THREE.SphereGeometry(1, 14, 10).scale(0.24, 0.075, 0.14),
    PALETA.paper,
    CELDA_ATLES.TELA,
    { rot: [0.22, 0.06, 0], pos: [-0.15, 0.28, -0.19], ombraBaix: 0.06 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(1, 14, 10).scale(0.22, 0.068, 0.13),
    PALETA.llum,
    CELDA_ATLES.TELA,
    { rot: [0.30, -0.10, 0], pos: [0.16, 0.29, -0.18], ombraBaix: 0.06 }
  ));

  // 5. Manta morellana morada que envolta el matalàs i cau pels costats
  const plec = (x, z) => -0.11 * (x / 0.39) ** 4 + 0.010 * Math.sin(x * 24 + z * 6);
  af(prepararPeca(
    new THREE.BoxGeometry(0.78, 0.11, 0.38, 12, 1, 4),
    PALETA.monstre,
    CELDA_ATLES.TELA,
    {
      pos: [0, 0.255, 0.13],
      ombraBaix: 0.16,
      deformar: (x, y, z) => [x, y + 0.03 + plec(x, z), z],
    }
  ));
  // Doblegat superior de la flassada + ratlles tradicionals morellanes
  af(prepararPeca(
    new THREE.CylinderGeometry(0.042, 0.042, 0.77, 10),
    PALETA.magia,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.295, -0.055], ombraBaix: 0.08 }
  ));
  for (const [rx, col] of [[-0.27, PALETA.foc_palid], [-0.22, PALETA.paper], [0.22, PALETA.paper], [0.27, PALETA.foc_palid]]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.020, 0.115, 0.385, 1, 1, 4),
      col,
      CELDA_ATLES.TELA,
      {
        pos: [rx, 0.29, 0.13],
        deformar: (u, y, z) => [u, y + plec(rx + u, z), z],
      }
    ));
  }
  // Randa enrotllada als peus del llit lligada amb cordó d'or
  af(prepararPeca(
    new THREE.CylinderGeometry(0.050, 0.050, 0.56, 12),
    PALETA.morat_fosc,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.34, 0.26], ombraBaix: 0.10 }
  ));
  for (const ox of [-0.17, 0.17]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.053, 0.009, 6, 12),
      PALETA.or,
      CELDA_ATLES.METALL,
      { rot: [0, Math.PI / 2, 0], pos: [ox, 0.34, 0.26] }
    ));
  }

  // 6. Canelobre baix de llautó amb espelma càlida al capçal dret
  af(prepararPeca(
    new THREE.CylinderGeometry(0.048, 0.056, 0.018, 12),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [0.40, 0.45, -0.35] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.020, 0.022, 0.095, 10),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.40, 0.505, -0.35], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.018, 0.050, 8),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.40, 0.575, -0.35], ombraBaix: 0 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}

/** Forn tradicional valencià de bunyols de carabassa amb cúpula de rajola, oli bullint, bunyols suaus i tauleta ensucrada ('interiors'). */
export function construirGeometriaFornBunyols() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Plataforma circular de pedra ben suavitzada (18 segments)
  af(prepararPeca(
    new THREE.CylinderGeometry(0.66, 0.70, 0.06, 18),
    PALETA.pedra_mitjana,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.03, 0], ombraBaix: 0.20 }
  ));

  // 2. Cos del forn de rajola roja en cúpula bombada (LatheGeometry 18 segs)
  const perfilLlar = [
    new THREE.Vector2(0.49, 0.05),
    new THREE.Vector2(0.48, 0.24),
    new THREE.Vector2(0.45, 0.44),
    new THREE.Vector2(0.41, 0.52),
    new THREE.Vector2(0.01, 0.52),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilLlar, 18),
    PALETA.brasa,
    CELDA_ATLES.SOCARRAT,
    { pos: [-0.08, 0, -0.02], ombraBaix: 0.22 }
  ));

  // 3. Fumeral cònic de rajola amb cèrcols de pedra i barretet metàl·lic
  af(prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.165, 0.74, 14),
    PALETA.coure,
    CELDA_ATLES.SOCARRAT,
    { pos: [-0.15, 0.78, -0.34], ombraBaix: 0.16 }
  ));
  for (const [y, r] of [[0.62, 0.16], [0.88, 0.14], [1.14, 0.14]]) {
    af(prepararPeca(
      new THREE.TorusGeometry(r, 0.020, 6, 14),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [-0.15, y, -0.34] }
    ));
  }
  af(prepararPeca(
    new THREE.ConeGeometry(0.17, 0.09, 14),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.15, 1.24, -0.34] }
  ));

  // 4. Boca arquejada del fogó amb foc viu i troncs ardents
  af(prepararPeca(
    new THREE.TorusGeometry(0.16, 0.042, 8, 14, Math.PI),
    PALETA.pedra_clara,
    CELDA_ATLES.PEDRA,
    { pos: [-0.08, 0.17, 0.42], ombraBaix: 0.10 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.26, 0.18, 0.10),
    PALETA.foc,
    CELDA_ATLES.ULL_BRASA,
    { pos: [-0.08, 0.15, 0.41], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.09, 0.18, 10),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { rot: [0.30, 0, 0], pos: [-0.08, 0.18, 0.44], ombraBaix: 0 }
  ));

  // 5. Gran perol de ferro i vora de coure amb oli daurat bullint
  const perfilPerol = [
    new THREE.Vector2(0.02, 0.48),
    new THREE.Vector2(0.36, 0.49),
    new THREE.Vector2(0.45, 0.56),
    new THREE.Vector2(0.48, 0.68),
    new THREE.Vector2(0.51, 0.72),
    new THREE.Vector2(0.46, 0.72),
    new THREE.Vector2(0.43, 0.64),
    new THREE.Vector2(0.02, 0.62),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilPerol, 20),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.08, 0, -0.02], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.485, 0.028, 8, 20),
    PALETA.coure,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [-0.08, 0.71, -0.02] }
  ));
  // Nanses corbes laterals del perol
  for (const sx of [-1, 1]) {
    af(prepararPeca(
      tubCorbat([
        [-0.08 + sx * 0.45, 0.66, -0.10],
        [-0.08 + sx * 0.55, 0.68, -0.02],
        [-0.08 + sx * 0.45, 0.66, 0.06],
      ], [0.018, 0.022, 0.018], 8, 6),
      PALETA.or,
      CELDA_ATLES.METALL
    ));
  }
  // Oli daurat brillant
  af(prepararPeca(
    new THREE.CylinderGeometry(0.43, 0.43, 0.035, 20),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [-0.08, 0.655, -0.02], ombraBaix: 0 }
  ));

  // 6. Cinc bunyols daurats ben redons i suaus fregint-se dins de l'oli + escumadora de llautó
  for (const [bx, bz, col] of [
    [-0.22, 0.11, PALETA.foc],
    [0.06, 0.10, PALETA.foc_palid],
    [-0.18, -0.14, PALETA.foc_palid],
    [0.08, -0.13, PALETA.foc],
    [-0.05, -0.01, PALETA.or],
  ]) {
    afegirBunyol(p, bx, 0.685, bz, col, 0.064, 0.028);
  }
  // Escumadora recolzada al cantell del perol
  af(prepararPeca(
    new THREE.CylinderGeometry(0.016, 0.018, 0.58, 8),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { rot: [0.35, 0, -0.58], pos: [0.22, 0.85, -0.06] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.075, 0.065, 0.012, 12),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [0.35, 0, -0.58], pos: [0.02, 0.69, 0.02] }
  ));

  // 7. Tauleta artesanal de 4 potes amb safata de Manises i piràmide de bunyols ensucrats
  for (const [px, pz] of [[0.34, 0.01], [0.58, 0.01], [0.34, 0.27], [0.58, 0.27]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.024, 0.020, 0.41, 8),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [px, 0.225, pz], ombraBaix: 0.20 }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.36, 0.042, 0.36),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0.46, 0.44, 0.14], ombraBaix: 0.08 }
  ));
  // Plat ceràmic blanc i blau
  af(prepararPeca(
    new THREE.CylinderGeometry(0.165, 0.125, 0.028, 16),
    PALETA.paper,
    CELDA_ATLES.SOCARRAT,
    { pos: [0.46, 0.475, 0.14], ombraBaix: 0.04 }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.155, 0.010, 6, 16),
    PALETA.caramel_blau,
    CELDA_ATLES.SOCARRAT,
    { rot: [Math.PI / 2, 0, 0], pos: [0.46, 0.488, 0.14] }
  ));
  // Piràmide real de 7 bunyols ensucrats individuals (res de con!)
  for (const [dx, dy, dz, col] of [
    [-0.06, 0.515, 0.04, PALETA.foc_palid],
    [0.06, 0.515, 0.04, PALETA.or],
    [0.0, 0.515, -0.06, PALETA.foc_palid],
    [-0.03, 0.558, -0.01, PALETA.foc],
    [0.04, 0.558, 0.01, PALETA.foc_palid],
    [0.0, 0.598, 0.0, PALETA.paper],
  ]) {
    afegirBunyol(p, 0.46 + dx, dy, 0.14 + dz, col, 0.044, 0.021, dx * 2, dz * 2);
  }

  // 8. Pot de fang/coure amb massa de carabassa al costat del forn
  const perfilPot = [
    new THREE.Vector2(0.08, 0.05),
    new THREE.Vector2(0.125, 0.14),
    new THREE.Vector2(0.105, 0.24),
    new THREE.Vector2(0.12, 0.27),
    new THREE.Vector2(0.09, 0.27),
    new THREE.Vector2(0.085, 0.18),
    new THREE.Vector2(0.01, 0.18),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilPot, 14),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { pos: [0.54, 0, -0.24], ombraBaix: 0.14 }
  ));
  af(prepararPeca(
    new THREE.SphereGeometry(0.085, 10, 8),
    PALETA.foc,
    CELDA_ATLES.PALLA,
    { escala: [1, 0.55, 1], pos: [0.54, 0.24, -0.24], ombraBaix: 0 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}

/** Sac de jute panxut sobre palet real de llistons curull de caramels de colors i balança de llautó ('totes'). */
export function construirGeometriaSacJute() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Palet de fusta real amb 3 travessers i 5 llistons separats
  for (const tx of [-0.30, 0, 0.30]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.075, 0.035, 0.72),
      PALETA.fusta_fosca,
      CELDA_ATLES.FUSTA,
      { pos: [tx, 0.018, 0], ombraBaix: 0.22 }
    ));
  }
  for (let i = 0; i < 5; i++) {
    const lz = -0.30 + i * 0.15;
    af(prepararPeca(
      new THREE.BoxGeometry(0.76, 0.022, 0.115),
      PALETA.fusta,
      CELDA_ATLES.FUSTA,
      { pos: [0, 0.046, lz], ombraBaix: 0.12 }
    ));
  }

  // 2. Cos orgànic i suau del sac gran de jute (18 segments)
  const perfilSac = [
    new THREE.Vector2(0.06, 0.055),
    new THREE.Vector2(0.32, 0.10),
    new THREE.Vector2(0.36, 0.26),
    new THREE.Vector2(0.32, 0.42),
    new THREE.Vector2(0.18, 0.56),
    new THREE.Vector2(0.15, 0.61),
    new THREE.Vector2(0.24, 0.71),
    new THREE.Vector2(0.20, 0.72),
    new THREE.Vector2(0.14, 0.63),
    new THREE.Vector2(0.02, 0.61),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilSac, 18),
    PALETA.pedra_clara,
    CELDA_ATLES.ESPART,
    { pos: [-0.06, 0, -0.04], soroll: 0.008, ombraBaix: 0.20 }
  ));

  // Corda roja lligada amb llaçada penjant
  af(prepararPeca(
    new THREE.TorusGeometry(0.16, 0.022, 8, 16),
    PALETA.brasa,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [-0.06, 0.59, -0.04] }
  ));
  af(prepararPeca(
    tubCorbat([[-0.06, 0.59, 0.12], [-0.02, 0.52, 0.17], [0.02, 0.44, 0.18]], [0.016, 0.014, 0.010], 6, 6),
    PALETA.brasa,
    CELDA_ATLES.TELA
  ));

  // Costura lateral vertical del sac
  for (let i = 0; i < 8; i++) {
    const y = 0.14 + i * 0.046;
    const radi = y < 0.28 ? 0.34 : 0.35 - (y - 0.28) * 0.45;
    af(prepararPeca(
      new THREE.BoxGeometry(0.055, 0.012, 0.018),
      PALETA.fusta_fosca,
      CELDA_ATLES.ESPART,
      { rot: [0, 0, i % 2 ? 0.32 : -0.32], pos: [-0.06, y, radi - 0.04] }
    ));
  }

  // 3. Muntanya de caramels vius sobreeixint del coll + caramels embolicats
  af(prepararPeca(
    new THREE.IcosahedronGeometry(0.175, 1),
    PALETA.caramel_roig,
    CELDA_ATLES.CARAMELS,
    { escala: [1.10, 0.72, 1.10], pos: [-0.06, 0.69, -0.04], ombraBaix: 0 }
  ));
  for (const [cx, cy, cz, col] of [
    [-0.06, 0.80, -0.02, PALETA.caramel_groc],
    [-0.16, 0.75, 0.06, PALETA.caramel_blau],
    [0.05, 0.75, 0.05, PALETA.caramel_verd],
    [-0.02, 0.77, -0.13, PALETA.caramel_rosa],
  ]) {
    af(prepararPeca(
      new THREE.OctahedronGeometry(0.052, 0),
      col,
      CELDA_ATLES.LLUM_MAGICA,
      { pos: [cx, cy, cz], ombraBaix: 0 }
    ));
  }
  afegirCaramelEmbolicat(p, -0.18, 0.085, 0.24, 0.5, PALETA.caramel_roig);
  afegirCaramelEmbolicat(p, 0.06, 0.085, 0.27, -0.4, PALETA.caramel_blau);
  afegirCaramelEmbolicat(p, 0.24, 0.085, 0.02, 1.1, PALETA.caramel_verd);

  // 4. Segon sac gros ajagut + 3 saquets apilats darrere
  af(prepararPeca(
    new THREE.LatheGeometry(perfilSac, 14),
    PALETA.coure,
    CELDA_ATLES.ESPART,
    { escala: [0.58, 0.58, 0.58], rot: [0.22, 0.3, -0.18], pos: [0.24, 0.08, 0.16], ombraBaix: 0.18 }
  ));
  for (const [sx, sy, sz, esc] of [[0.28, 0.06, -0.22, 1], [0.46, 0.06, -0.23, 0.90], [0.37, 0.23, -0.22, 0.84]]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.095 * esc, 0.115 * esc, 0.18 * esc, 12),
      PALETA.pedra_clara,
      CELDA_ATLES.ESPART,
      { pos: [sx, sy + 0.09 * esc, sz], soroll: 0.005, ombraBaix: 0.14 }
    ));
    af(prepararPeca(
      new THREE.TorusGeometry(0.056 * esc, 0.013, 6, 12),
      PALETA.brasa,
      CELDA_ATLES.TELA,
      { rot: [Math.PI / 2, 0, 0], pos: [sx, sy + 0.175 * esc, sz] }
    ));
  }

  // 5. Balança de llautó amb peu tornejat, braç i dos plats penjats
  af(prepararPeca(
    new THREE.CylinderGeometry(0.060, 0.075, 0.025, 12),
    PALETA.or,
    CELDA_ATLES.METALL,
    { pos: [-0.34, 0.07, 0.23] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.013, 0.017, 0.28, 8),
    PALETA.pedra_fosca,
    CELDA_ATLES.METALL,
    { pos: [-0.34, 0.22, 0.23] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.30, 0.016, 0.022),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [0, 0, 0.06], pos: [-0.34, 0.36, 0.23] }
  ));
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.005, 0.005, 0.08, 4),
      PALETA.pedra,
      CELDA_ATLES.METALL,
      { pos: [-0.34 + s * 0.14, 0.31, 0.23] }
    ));
    af(prepararPeca(
      new THREE.CylinderGeometry(0.052, 0.032, 0.020, 12),
      PALETA.ull,
      CELDA_ATLES.METALL,
      { pos: [-0.34 + s * 0.14, 0.265 + (s > 0 ? 0.008 : -0.008), 0.23] }
    ));
  }

  return normalitzarBase(fusionarGeometries(p));
}

/** Barra del Bar de l'Esmorzaret amb manises valencianes, tamborets tornejats, porró de vidre, entrepà i cremaet flamejant. */
export function construirGeometriaBarraBar() {
  const p = [];
  const af = (g) => p.push(g);

  // 1. Tarima de pedra i prestatgeria posterior amb bota de vi i pissarra
  af(prepararPeca(
    new THREE.BoxGeometry(1.14, 0.038, 0.94),
    PALETA.pedra,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.019, 0.03], ombraBaix: 0.16 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.04, 0.96, 0.13),
    PALETA.fusta_fosca,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.50, -0.35], ombraBaix: 0.20 }
  ));
  // Bota panxuda de moscatell sobre cavallet
  const perfilBota = [
    new THREE.Vector2(0.01, -0.14),
    new THREE.Vector2(0.11, -0.13),
    new THREE.Vector2(0.145, 0.0),
    new THREE.Vector2(0.11, 0.13),
    new THREE.Vector2(0.01, 0.14),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilBota, 14),
    PALETA.coure,
    CELDA_ATLES.FUSTA,
    { rot: [0, 0, Math.PI / 2], pos: [-0.26, 0.88, -0.25], ombraBaix: 0.12 }
  ));
  for (const bx of [-0.34, -0.18]) {
    af(prepararPeca(
      new THREE.TorusGeometry(0.135, 0.010, 6, 14),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { rot: [0, Math.PI / 2, 0], pos: [bx, 0.88, -0.25] }
    ));
  }
  // Pissarra emmarcada amb fusta
  af(prepararPeca(
    new THREE.BoxGeometry(0.40, 0.26, 0.035),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0.24, 0.86, -0.28] }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(0.35, 0.21, 0.040),
    PALETA.nit,
    CELDA_ATLES.PEDRA,
    { pos: [0.24, 0.86, -0.275] }
  ));

  // 2. Cos de la barra amb taulell bisellat, manises i reposapeus de llautó
  af(prepararPeca(
    new THREE.BoxGeometry(1.06, 0.60, 0.40),
    PALETA.fusta,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.32, -0.02], ombraBaix: 0.22 }
  ));
  af(prepararPeca(
    new THREE.BoxGeometry(1.12, 0.075, 0.48),
    PALETA.fusta_clara,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.65, -0.02], ombraBaix: 0.06 }
  ));
  for (let i = -3; i <= 3; i++) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.125, 0.125, 0.016),
      i % 2 ? PALETA.caramel_blau : PALETA.paper,
      CELDA_ATLES.SOCARRAT,
      { pos: [i * 0.135, 0.36, 0.19] }
    ));
  }
  af(prepararPeca(
    new THREE.BoxGeometry(0.98, 0.065, 0.032),
    PALETA.caramel_blau,
    CELDA_ATLES.TELA,
    { pos: [0, 0.51, 0.185] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.016, 0.016, 1.00, 10),
    PALETA.or,
    CELDA_ATLES.METALL,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.13, 0.225] }
  ));

  // 3. Dos tamborets tornejats amb reposapeus i coixí roig bombat
  for (const sx of [-0.30, 0.30]) {
    af(prepararPeca(
      new THREE.CylinderGeometry(0.145, 0.135, 0.065, 14),
      PALETA.caramel_roig,
      CELDA_ATLES.TELA,
      { pos: [sx, 0.44, 0.35], ombraBaix: 0.06 }
    ));
    af(prepararPeca(
      new THREE.CylinderGeometry(0.032, 0.085, 0.40, 10),
      PALETA.pedra_fosca,
      CELDA_ATLES.METALL,
      { pos: [sx, 0.22, 0.35], ombraBaix: 0.18 }
    ));
    af(prepararPeca(
      new THREE.TorusGeometry(0.095, 0.011, 6, 14),
      PALETA.or,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [sx, 0.15, 0.35] }
    ));
  }

  // 4. Porró valencià de vidre amb panxa, coll i broc inclinat
  const perfilPorro = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.095, 0.02),
    new THREE.Vector2(0.10, 0.09),
    new THREE.Vector2(0.026, 0.20),
    new THREE.Vector2(0.035, 0.24),
    new THREE.Vector2(0.024, 0.24),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilPorro, 14),
    PALETA.caramel_blau,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [-0.35, 0.69, -0.02], ombraBaix: 0 }
  ));
  af(prepararPeca(
    tubCorbat([[-0.28, 0.74, -0.02], [-0.24, 0.80, 0.01], [-0.21, 0.87, 0.03]], [0.022, 0.014, 0.007], 8, 8),
    PALETA.caramel_blau,
    CELDA_ATLES.LLUM_MAGICA
  ));

  // 5. Entrepà d'esmorzaret en plat ceràmic + bol de cacauets
  af(prepararPeca(
    new THREE.CylinderGeometry(0.15, 0.12, 0.026, 16),
    PALETA.paper,
    CELDA_ATLES.OS,
    { pos: [0.0, 0.70, 0.02] }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12),
    PALETA.or,
    CELDA_ATLES.PALLA,
    { rot: [0, 0.25, Math.PI / 2], pos: [0.0, 0.74, 0.02], ombraBaix: 0.05 }
  ));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.048, 0.048, 0.19, 10),
    PALETA.caramel_verd,
    CELDA_ATLES.PALLA,
    { rot: [0, 0.25, Math.PI / 2], pos: [0.0, 0.735, 0.02], ombraBaix: 0.02 }
  ));

  // 6. Cassoleta de fang del cremaet flamejant amb brancó de canyella
  const perfilCremaet = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.062, 0.01),
    new THREE.Vector2(0.075, 0.10),
    new THREE.Vector2(0.062, 0.10),
    new THREE.Vector2(0.052, 0.03),
    new THREE.Vector2(0.01, 0.03),
  ];
  af(prepararPeca(
    new THREE.LatheGeometry(perfilCremaet, 14),
    PALETA.brasa,
    CELDA_ATLES.SOCARRAT,
    { pos: [0.34, 0.69, -0.02] }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.052, 0.14, 10),
    PALETA.ull,
    CELDA_ATLES.ULL_GROC,
    { pos: [0.34, 0.85, -0.02], ombraBaix: 0 }
  ));
  af(prepararPeca(
    new THREE.ConeGeometry(0.035, 0.09, 8),
    PALETA.caramel_blau,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0.34, 0.81, -0.02], ombraBaix: 0 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}
