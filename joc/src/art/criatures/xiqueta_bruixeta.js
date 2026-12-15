/**
 * Model 3D procedimental i animacions de la Xiqueta Bruixeta (joc/src/art/criatures/xiqueta_bruixeta.js).
 * Atacant a distància de la colla de Halloween (alçada 0,5 m):
 * barret punxegut de basar morat i taronja ple de lluentons (tot el contrari de la nostra Bruixa
 * de rondalla!), dues trenes que boten, capa brillant de polièster i un tiragoma rosa per a disparar caramels.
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

const ALCADA_CANONICA = 0.5;

const VARIANTS_BRUIXETA = [
  { barret: 0x6e2ca8, cinta: 0xff8a1f, cabell: 0x8f4822, capa: 0x562288, tiragoma: 0xff4fa8 },
  { barret: 0x262138, cinta: 0xff62b0, cabell: 0xd99b38, capa: 0x3b265e, tiragoma: 0xff6ec4 },
  { barret: 0x85267a, cinta: 0xffa61f, cabell: 0x36221c, capa: 0x6e1f68, tiragoma: 0xff3b94 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.145, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.01, 0] },
  { nom: 'capa', pare: 'cos', pos: [0, 0.14, -0.05] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.15, 0.005] },
  { nom: 'trenaEsq', pare: 'cap', pos: [-0.072, 0.042, -0.01] },
  { nom: 'trenaDreta', pare: 'cap', pos: [0.072, 0.042, -0.01] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.085, 0.13, 0.01], rot: [-0.55, 0.1, 0.15] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.01, -0.068, 0.015], rot: [-0.65, 0, 0.1] },
  { nom: 'bracDret', pare: 'cos', pos: [0.085, 0.13, 0.01], rot: [-0.35, -0.1, -0.18] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.01, -0.068, 0.015], rot: [-0.6, 0, -0.1] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.045, -0.015, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.045, -0.015, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaBruixeta(variantIdx) {
  const pal = VARIANTS_BRUIXETA[variantIdx % VARIANTS_BRUIXETA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. VESTIDET DE TUL TARONJA I MORAT AMB CAPA CURTA DE POLIÈSTER
  const perfilVestit = [
    new THREE.Vector2(0.118, -0.045),
    new THREE.Vector2(0.095, 0.02),
    new THREE.Vector2(0.076, 0.085),
    new THREE.Vector2(0.068, 0.145),
    new THREE.Vector2(0.025, 0.155),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilVestit, 8),
    pal.barret,
    CELDA_ATLES.TELA,
    { ombraBaix: 0.18 }
  ));
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.098, 0.126, 0.036, 8),
    pal.cinta,
    CELDA_ATLES.TELA,
    { pos: [0, -0.032, 0] }
  ));

  // Capa sintètica de polièster amb pics a la vora
  afegir('capa', prepararPeca(
    new THREE.ConeGeometry(0.135, 0.21, 5, 1, true, Math.PI * 0.65, Math.PI * 0.7),
    pal.capa,
    CELDA_ATLES.TELA,
    { rot: [0.22, Math.PI, 0], pos: [0, -0.09, 0.02], ombraBaix: 0.15 }
  ));

  // 2. CAP DE XIQUETA AMB DUES TRENES I BARRET PUNXEGUT DE BASAR AMB LLUENTONS (fins a y = 0,50 m)
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.072, 1),
    0xe8be9e,
    CELDA_ATLES.PELL,
    { escala: [1.02, 0.98, 0.98], pos: [0, 0.055, 0.008] }
  ));

  // Ulls vius i somriure entremaliat
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.013, 5, 4),
      0x1e1526,
      CELDA_ATLES.PELL,
      { pos: [s * 0.028, 0.062, 0.068] }
    ));
  }
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.028, 0.008, 0.012),
    0xd4526e,
    CELDA_ATLES.PELL,
    { pos: [0, 0.034, 0.07] }
  ));

  // Dues trenes amb llaç taronja als costats
  for (const [nomOs, s] of [['trenaEsq', -1], ['trenaDreta', 1]]) {
    const trena = tubCorbat(
      [
        [0, 0, 0],
        [s * 0.032, -0.042, -0.008],
        [s * 0.048, -0.088, 0.006],
      ],
      (t) => 0.018 * (1 - t * 0.35),
      4,
      4
    );
    afegir(nomOs, prepararPeca(trena, pal.cabell, CELDA_ATLES.PEL));
    afegir(nomOs, prepararPeca(
      new THREE.BoxGeometry(0.022, 0.014, 0.018),
      pal.cinta,
      CELDA_ATLES.TELA,
      { pos: [s * 0.042, -0.072, 0.004] }
    ));
  }

  // Barret punxegut de basar: ala circular + cinta taronja amb sivella + con alt amb lluentons!
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.135, 0.142, 0.012, 9),
    pal.barret,
    CELDA_ATLES.TELA,
    { rot: [-0.08, 0, 0.05], pos: [0, 0.095, 0] }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.078, 0.084, 0.024, 8),
    pal.cinta,
    CELDA_ATLES.TELA,
    { pos: [0, 0.108, 0] }
  ));
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.028, 0.026, 0.014),
    0xffdf42,
    CELDA_ATLES.METALL,
    { pos: [0, 0.108, 0.082] }
  ));
  const conBarret = tubCorbat(
    [
      [0, 0.115, 0],
      [0.006, 0.165, -0.008],
      [-0.018, 0.194, -0.032],
    ],
    (t) => 0.076 * (1 - t * 0.88) + 0.004,
    5,
    6
  );
  afegir('cap', prepararPeca(conBarret, pal.barret, CELDA_ATLES.TELA));

  // Lluentons brillants de colors pegats al barret de basar!
  for (const [lx, ly, lz] of [
    [-0.038, 0.138, 0.042],
    [0.036, 0.148, 0.035],
    [0.004, 0.166, 0.024],
    [-0.025, 0.155, -0.038],
  ]) {
    afegir('cap', prepararPeca(
      new THREE.OctahedronGeometry(0.011, 0),
      0xffe84d,
      CELDA_ATLES.CARAMELS,
      { pos: [lx, ly, lz], ombraBaix: 0 }
    ));
  }

  // 3. BRAÇOS I TIRAGOMA ROSA A LA MÀ ESQUERRA!
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      new THREE.CylinderGeometry(0.021, 0.019, 0.072, 5),
      pal.barret,
      CELDA_ATLES.TELA,
      { pos: [s * 0.005, -0.034, 0] }
    ));
    afegir(osInf, prepararPeca(
      new THREE.CylinderGeometry(0.018, 0.016, 0.068, 5),
      0xe8be9e,
      CELDA_ATLES.PELL,
      { pos: [0, -0.032, 0.008] }
    ));
    afegir(osInf, prepararPeca(
      new THREE.IcosahedronGeometry(0.02, 0),
      0xe8be9e,
      CELDA_ATLES.PELL,
      { pos: [0, -0.068, 0.016] }
    ));
  }

  // Tiragoma rosa ben dret en forma de Y a la mà esquerra + goma groga + caramel dur llest per disparar!
  afegir('avantbracEsq', prepararPeca(
    new THREE.CylinderGeometry(0.009, 0.01, 0.068, 5),
    pal.tiragoma,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [0.75, 0, 0], pos: [0, -0.058, 0.038], ombraBaix: 0.04 }
  ));
  for (const s of [-1, 1]) {
    afegir('avantbracEsq', prepararPeca(
      new THREE.CylinderGeometry(0.008, 0.008, 0.062, 4),
      pal.tiragoma,
      CELDA_ATLES.LLUM_MAGICA,
      { rot: [0.75, 0, -s * 0.52], pos: [s * 0.024, -0.03, 0.068], ombraBaix: 0.04 }
    ));
  }
  afegir('avantbracEsq', prepararPeca(
    new THREE.BoxGeometry(0.06, 0.008, 0.038),
    0xffe042,
    CELDA_ATLES.TELA,
    { rot: [0.75, 0, 0], pos: [0, -0.018, 0.072], ombraBaix: 0 }
  ));
  afegir('avantbracEsq', prepararPeca(
    new THREE.IcosahedronGeometry(0.016, 0),
    0x42f5ff,
    CELDA_ATLES.ULL_GROC,
    { pos: [0, -0.024, 0.062], ombraBaix: 0 }
  ));

  // 4. MITGES DE RATLLES TARONGES I BOTINS ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.022, 0.019, 0.095, 5),
      pal.cinta,
      CELDA_ATLES.TELA,
      { pos: [0, -0.06, 0] }
    ));
    afegir(nomOs, prepararPeca(
      new THREE.BoxGeometry(0.048, 0.03, 0.088),
      0x261d2e,
      CELDA_ATLES.TELA,
      { pos: [0, -0.115, 0.015], ombraBaix: 0.2 }
    ));
  }

  // Estreles d’or suspeses de l’ala del barret.
  for (const costat of [-1, 1]) {
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.015), 0xffcf70, CELDA_ATLES.METALL,
      { pos: [costat * 0.115, 0.081, 0.048], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.004), 0xfffcf0, CELDA_ATLES.OS,
      { pos: [costat * 0.028, 0.066, 0.08], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_BRUIXETA = {
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.8);
    p.pos('maluc', 0, Math.abs(r) * 0.008, 0);
    p.rot('cos', 0.02, Math.sin(t * 1.5) * 0.08, 0);
    p.rot('cap', r * 0.04, Math.sin(t * 1.9) * 0.12, 0);
    p.rot('trenaEsq', 0, 0, -0.08 + r * 0.08);
    p.rot('trenaDreta', 0, 0, 0.08 - r * 0.08);
    p.rot('bracEsq', -0.15 + r * 0.08, 0, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 7.6;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.026, 0);
    p.rot('cos', 0.08, -s * 0.12, s * 0.05);
    p.rot('capa', 0.18 + Math.abs(s) * 0.1, 0, 0);
    p.rot('trenaEsq', -Math.abs(s) * 0.22, 0, -0.12);
    p.rot('trenaDreta', -Math.abs(s) * 0.22, 0, 0.12);
    p.rot('camaEsq', s * 0.62, 0, 0);
    p.rot('camaDreta', -s * 0.62, 0, 0);
    p.rot('bracEsq', -0.2 - s * 0.35, 0, 0.1);
    p.rot('bracDret', -0.2 + s * 0.4, 0, -0.1);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 11.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.036, 0);
    p.rot('cos', 0.22, -s * 0.14, 0);
    p.rot('capa', 0.48, 0, 0);
    p.rot('trenaEsq', -0.45, 0, -0.2);
    p.rot('trenaDreta', -0.45, 0, 0.2);
    p.rot('camaEsq', s * 0.85, 0, 0);
    p.rot('camaDreta', -s * 0.85, 0, 0);
  },

  // Estira la goma del tiragoma rosa i dispara un caramel dur!
  [ANIM.DISPARAR](t, p) {
    const cicle = (t * 1.5) % 1;
    const tensar = cicle < 0.65 ? Math.sin((cicle / 0.65) * (Math.PI / 2)) : 0;
    const soltar = cicle >= 0.65 ? Math.sin(((cicle - 0.65) / 0.35) * Math.PI) : 0;
    p.rot('cos', 0, -0.35 * tensar + 0.15 * soltar, 0);
    p.rot('cap', -0.08 * tensar, 0.32 * tensar, 0);
    p.rot('bracEsq', -0.95 * tensar - 0.4 * soltar, 0.2 * tensar, 0);
    p.rot('avantbracEsq', 0.45 * tensar, 0, 0);
    p.rot('bracDret', -1.05 * tensar + 0.3 * soltar, -0.35 * tensar, 0.25 * tensar);
    p.rot('avantbracDret', -0.55 * tensar, 0, 0);
  },

  [ANIM.ATACAR](t, p) {
    ANIMS_BRUIXETA[ANIM.DISPARAR](t, p);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 14.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.038, 0);
    p.rot('cos', -0.1, s * 0.18, 0);
    p.rot('capa', 0.55, 0, 0);
    p.rot('trenaEsq', -0.65, 0, -0.35);
    p.rot('trenaDreta', -0.65, 0, 0.35);
    p.rot('camaEsq', s * 0.95, 0, 0);
    p.rot('camaDreta', -s * 0.95, 0, 0);
    p.rot('bracEsq', -2.25 + s * 0.35, 0, 0.32);
    p.rot('bracDret', -2.25 - s * 0.35, 0, -0.32);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 7.8));
    const pas = Math.sin(t * 4.5);
    p.pos('maluc', 0, sg * 0.014, 0);
    p.rot('cos', 0.28 + sg * 0.08, 0, pas * 0.06);
    p.rot('cap', 0.34 + sg * 0.12, Math.sin(t * 9) * 0.14, 0);
    p.rot('bracEsq', -1.75, 0.42, -0.2);
    p.rot('bracDret', -1.75, -0.42, 0.2);
    p.rot('camaEsq', pas * 0.32, 0, 0);
    p.rot('camaDreta', -pas * 0.32, 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.045 * x);
    p.rot('cos', -0.35 * x, 0, 0);
    p.rot('trenaEsq', -0.5 * x, 0, -0.4 * x);
    p.rot('trenaDreta', -0.5 * x, 0, 0.4 * x);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.15, 0, Math.cos(t * 4) * 0.15);
    p.rot('cap', 0.12, Math.sin(t * 6) * 0.3, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.085, 0);
    p.rot('maluc', -1.18, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3.5) * 0.24, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 12.5);
    p.rot('maluc', 0.1, f * 0.2, f * 0.14);
    p.rot('camaEsq', 0.35 + f * 0.6, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.6, 0, 0);
    p.rot('bracEsq', -1.85, 0, 0.3 + f * 0.2);
    p.rot('bracDret', -1.85, 0, -0.3 + f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.075, 0);
    p.rot('bracEsq', -2.3, 0, 0.3);
    p.rot('bracDret', -2.3, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa de la Xiqueta Bruixeta.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearXiquetaBruixeta({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.xiqueta_bruixeta;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.18;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_BRUIXETA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaBruixeta(idx));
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
    anims: ANIMS_BRUIXETA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.08, -0.1],
    escalaPortar: 0.88,
  });
}

/** Allibera les plantilles en memòria cau de la Xiqueta Bruixeta. */
export function alliberarXiquetaBruixeta() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
