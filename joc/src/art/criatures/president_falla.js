/**
 * Model 3D procedimental i animacions del President de Falla (joc/src/art/criatures/president_falla.js).
 * Comandant pompós d'onada (alçada 0,8 m), personatge 100 % fictici i arquetípic (sense cap nom
 * de falla real ni semblança amb cap persona real): americana fosca amb insígnia daurada,
 * banda festiva creuada al pit, bigot, puret encés a la comissura, carpeta d'actes a l'esquerra
 * i petard de mà (masclet) a la dreta.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  tubCorbat,
  prepararPeca,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';

const ALCADA_CANONICA = 0.8;

const VARIANTS_PRESIDENT = [
  { americana: 0x283d66, bandaA: 0xe62935, bandaB: 0xf7ce3e, corbata: 0xb82234 },
  { americana: 0x3b374a, bandaA: 0x2880d9, bandaB: 0xf7ce3e, corbata: 0x2880d9 },
  { americana: 0x4d352c, bandaA: 0x2aa85b, bandaB: 0xf7ce3e, corbata: 0xd98729 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.31, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.015, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.285, 0.01] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.15, 0.235, 0], rot: [-0.25, 0.15, 0.14] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.125, 0.015], rot: [-0.85, 0.25, 0.15] },
  { nom: 'bracDret', pare: 'cos', pos: [0.15, 0.235, 0], rot: [-0.35, -0.1, -0.16] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.125, 0.015], rot: [-0.65, 0, -0.1] },
  { nom: 'petard', pare: 'avantbracDret', pos: [0, -0.115, 0.03] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.072, -0.02, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.072, -0.02, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaPresident(variantIdx) {
  const pal = VARIANTS_PRESIDENT[variantIdx % VARIANTS_PRESIDENT.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. AMERICANA DE GALA, CAMISA BLANCA AMB CORBATA I BANDA CREUADA DE PRESIDENT!
  const perfilAmericana = [
    new THREE.Vector2(0.132, -0.03),
    new THREE.Vector2(0.148, 0.09),
    new THREE.Vector2(0.146, 0.21),
    new THREE.Vector2(0.118, 0.275),
    new THREE.Vector2(0.045, 0.288),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilAmericana, 9),
    pal.americana,
    CELDA_ATLES.TELA,
    { escala: [1.08, 1, 0.94], ombraBaix: 0.2 }
  ));

  // Camisa blanca en V, corbata i insígnia daurada genèrica a la solapa
  afegir('cos', prepararPeca(
    new THREE.ConeGeometry(0.055, 0.14, 3),
    0xf5f5fa,
    CELDA_ATLES.TELA,
    { escala: [1, 1, 0.35], rot: [Math.PI, 0, 0], pos: [0, 0.215, 0.122] }
  ));
  afegir('cos', prepararPeca(
    new THREE.BoxGeometry(0.024, 0.11, 0.014),
    pal.corbata,
    CELDA_ATLES.TELA,
    { pos: [0, 0.2, 0.132] }
  ));
  afegir('cos', prepararPeca(
    new THREE.OctahedronGeometry(0.018, 0),
    0xf2c636,
    CELDA_ATLES.METALL,
    { pos: [-0.068, 0.215, 0.128], ombraBaix: 0 }
  ));

  // Banda de president creuada en diagonal ben visible sobre el pit i l'esquena (sense cap nom ni escut real!)
  const bandaDav = tubCorbat(
    [
      [0.105, 0.278, 0.04],
      [0.035, 0.165, 0.156],
      [-0.135, 0.025, 0.115],
      [-0.04, 0.165, -0.152],
      [0.105, 0.278, -0.03],
    ],
    () => 0.03,
    8,
    4
  );
  afegir('cos', prepararPeca(bandaDav, pal.bandaA, CELDA_ATLES.TELA, { ombraBaix: 0.04 }));
  const bandaVora = tubCorbat(
    [
      [0.118, 0.282, 0.045],
      [0.052, 0.172, 0.162],
      [-0.122, 0.032, 0.122],
    ],
    () => 0.013,
    5,
    4
  );
  afegir('cos', prepararPeca(bandaVora, pal.bandaB, CELDA_ATLES.METALL, { ombraBaix: 0 }));
  afegir('cos', prepararPeca(
    new THREE.ConeGeometry(0.028, 0.068, 5),
    0xf7ce3e,
    CELDA_ATLES.PALLA,
    { rot: [Math.PI, 0, -0.22], pos: [-0.155, -0.015, 0.085], ombraBaix: 0 }
  ));

  // 2. CAP PENTINAT CAP ENRERE AMB CABELL GRISENC, BIGOT I PURET ENCÉS! (fins a y ≈ 0,80 m)
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.088, 1),
    0xdfa888,
    CELDA_ATLES.PELL,
    { escala: [1.02, 1.08, 0.98], pos: [0, 0.09, 0.008] }
  ));
  // Pentinat clàssic amb clenxa i polsos argentats (arriba a y ≈ 0,80 m)
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.092, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
    0x45424a,
    CELDA_ATLES.PEL,
    { escala: [1.04, 1.05, 1.04], rot: [-0.28, 0, 0], pos: [0, 0.102, -0.006] }
  ));

  // Celles arquejades, ulls i bigot poblat
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.013, 5, 4),
      0x1a1420,
      CELDA_ATLES.PELL,
      { pos: [s * 0.03, 0.098, 0.08] }
    ));
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.03, 0.01, 0.016),
      0x38353d,
      CELDA_ATLES.PEL,
      { rot: [0, 0, -s * 0.12], pos: [s * 0.03, 0.114, 0.082] }
    ));
  }
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.064, 0.018, 0.024),
    0x38353d,
    CELDA_ATLES.PEL,
    { pos: [0, 0.062, 0.084] }
  ));

  // Puret marró amb punta de brasa encesa a la comissura!
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.011, 0.01, 0.072, 5),
    0x6e3d1e,
    CELDA_ATLES.FUSTA,
    { rot: [Math.PI / 2 + 0.18, 0, -0.32], pos: [0.032, 0.046, 0.108] }
  ));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.012, 5, 4),
    0xff6e24,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0.044, 0.04, 0.142], ombraBaix: 0 }
  ));

  // 3. BRAÇOS + CARPETA D'ACTES (ESQUERRA) + PETARD DE MÀ / MASCLET (DRETA)
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      new THREE.CylinderGeometry(0.038, 0.034, 0.135, 6),
      pal.americana,
      CELDA_ATLES.TELA,
      { pos: [s * 0.008, -0.065, 0] }
    ));
    afegir(osInf, prepararPeca(
      new THREE.CylinderGeometry(0.033, 0.03, 0.12, 6),
      pal.americana,
      CELDA_ATLES.TELA,
      { pos: [0, -0.058, 0.008] }
    ));
    afegir(osInf, prepararPeca(
      new THREE.IcosahedronGeometry(0.026, 0),
      0xdfa888,
      CELDA_ATLES.PELL,
      { pos: [0, -0.12, 0.018] }
    ));
  }

  // Carpeta grossa de pell sota el braç esquerre
  afegir('avantbracEsq', prepararPeca(
    new THREE.BoxGeometry(0.032, 0.15, 0.12),
    0x592e1c,
    CELDA_ATLES.PELL,
    { pos: [0.025, -0.08, 0.025] }
  ));

  // Petard de mà gros (masclet verd i cartró amb espurna!) a la mà dreta
  afegir('petard', prepararPeca(
    new THREE.CylinderGeometry(0.02, 0.02, 0.078, 6),
    0x2fa848,
    CELDA_ATLES.ESPART,
    { rot: [0.3, 0, 0], pos: [0, 0.01, 0.01] }
  ));
  afegir('petard', prepararPeca(
    new THREE.IcosahedronGeometry(0.018, 0),
    0xffe84d,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0, 0.052, 0.024], ombraBaix: 0 }
  ));

  // 4. PANTALONS DE VESTIR I SABATES LLUENTES ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.044, 0.036, 0.22, 6),
      pal.americana,
      CELDA_ATLES.TELA,
      { pos: [0, -0.14, 0] }
    ));
    afegir(nomOs, prepararPeca(
      new THREE.BoxGeometry(0.068, 0.044, 0.125),
      0x17141c,
      CELDA_ATLES.PELL,
      { pos: [0, -0.268, 0.022], ombraBaix: 0.22 }
    ));
  }

  // Solapes de setí amb vora daurada.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.BoxGeometry(0.012, 0.118, 0.012), 0xe4b55c, CELDA_ATLES.METALL,
      { pos: [costat * 0.054, 0.219, 0.12], ombraBaix: 0.13, rot: [0, 0, -costat * 0.54] }));
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_PRESIDENT = {
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.0);
    p.pos('maluc', 0, Math.abs(r) * 0.006, 0);
    p.rot('cos', -0.05 + r * 0.02, Math.sin(t * 1.1) * 0.08, 0);
    p.rot('cap', -0.04, Math.sin(t * 1.4) * 0.14, 0);
    p.escala('petard', 0.92 + Math.sin(t * 24) * 0.15);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 5.2;
    const s = Math.sin(f);
    p.pos('maluc', s * 0.018, Math.abs(Math.cos(f)) * 0.022, 0);
    p.rot('cos', -0.04, -s * 0.1, s * 0.04);
    p.rot('cap', -0.04, s * 0.08, 0);
    p.rot('camaEsq', s * 0.48, 0, 0);
    p.rot('camaDreta', -s * 0.48, 0, 0);
    p.rot('bracDret', -0.15 + s * 0.38, 0, -0.08);
    p.rot('bracEsq', -0.1 - s * 0.2, 0, 0.08);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_PRESIDENT[ANIM.CAMINAR](t * 1.7, p);
  },

  // Carpetada d'autoritat!
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 1.6) % 1;
    const colp = cicle < 0.45 ? Math.sin((cicle / 0.45) * Math.PI) : 0;
    p.pos('maluc', 0, 0, colp * 0.05);
    p.rot('cos', 0.2 * colp, 0.32 * colp, 0);
    p.rot('bracEsq', -1.25 * colp, -0.25 * colp, 0);
  },

  // Llança el petard de mà (masclet) amb gest solemne!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.25) % 1;
    const prep = cicle < 0.4 ? Math.sin((cicle / 0.4) * (Math.PI / 2)) : 0;
    const llan = cicle >= 0.4 ? Math.sin(((cicle - 0.4) / 0.6) * Math.PI) : 0;
    p.rot('cos', -0.15 * prep + 0.28 * llan, -0.35 * prep + 0.4 * llan, 0);
    p.rot('bracDret', -1.85 * prep - 0.85 * llan, 0, -0.2 * prep);
    p.escala('petard', cicle > 0.62 ? 0.01 : 1.25);
  },

  [ANIM.DISPARAR](t, p) {
    ANIMS_PRESIDENT[ANIM.ESPECIAL](t, p);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 11.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.036, 0);
    p.rot('cos', -0.1, s * 0.16, 0);
    p.rot('camaEsq', s * 0.84, 0, 0);
    p.rot('camaDreta', -s * 0.84, 0, 0);
    p.rot('bracDret', -2.1 + s * 0.35, 0, -0.3);
    p.rot('bracEsq', -1.65 - s * 0.3, 0, 0.25);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 6.5));
    p.rot('cos', 0.28 + sg * 0.08, 0, 0);
    p.rot('cap', 0.34 + sg * 0.1, Math.sin(t * 8) * 0.14, 0);
    p.rot('bracDret', -1.75, -0.4, 0.2);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * x);
    p.rot('cos', -0.34 * x, 0, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.15, 0, Math.cos(t * 4) * 0.15);
    p.rot('cap', 0.14, Math.sin(t * 5) * 0.25, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.15, 0);
    p.rot('maluc', -1.18, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3) * 0.2, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 10);
    p.rot('maluc', 0.1, f * 0.16, f * 0.1);
    p.rot('camaEsq', 0.3 + f * 0.5, 0, 0);
    p.rot('camaDreta', 0.3 - f * 0.5, 0, 0);
    p.rot('bracDret', -1.7, 0, -0.25 + f * 0.18);
    p.rot('bracEsq', -1.5, 0, 0.25 + f * 0.18);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.0;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.065, 0);
    p.rot('bracDret', -2.25, 0, -0.25);
    p.rot('bracEsq', -1.95, 0, 0.25);
  },
};

/**
 * Crea una instància Visual completa del President de Falla.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearPresidentFalla({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.president_falla;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.25;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_PRESIDENT.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaPresident(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialCriatura();
  const inst = instanciarPlantillaRigida(plantilla, mat);

  const factorEscala = alcada / ALCADA_CANONICA;
  if (Math.abs(factorEscala - 1) > 1e-4) {
    inst.malla.scale.setScalar(factorEscala);
    inst.grup.updateMatrixWorld(true);
  }

  return crearControladorVisual({
    grup: inst.grup,
    malla: inst.malla,
    esquelet: inst.esquelet,
    ossos: inst.ossos,
    especOssos: ESPEC_OSSOS,
    anims: ANIMS_PRESIDENT,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.14, -0.15],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau del President de Falla. */
export function alliberarPresidentFalla() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
