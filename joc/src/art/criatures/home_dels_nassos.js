/**
 * Model 3D procedimental i animacions de l'Home dels Nassos (joc/src/art/criatures/home_dels_nassos.js).
 * Home menut i grassonet (alçada 0,7 m) amb barret de copa vell, abric curt amb armilla
 * i la cara i el cap plens de nassos (la nit de Tots Sants queden 61 dies d'any!) que
 * es belluguen sense parar mentre ensuma els invasors de lluny.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  maTancada,
  taller,
  membre,
  calcer,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.7;

const VARIANTS_NASSOS = [
  { abric: 0x4f3b2f, armilla: 0x9c6b30, barret: 0x262028, pell: 0xe0b192, nas: 0xd4856e },
  { abric: 0x2b3a5c, armilla: 0xa8382c, barret: 0x1d2230, pell: 0xc98f68, nas: 0xbe7259 },
  { abric: 0x1c4d57, armilla: 0xd2a63a, barret: 0x15191f, pell: 0xd49a6a, nas: 0xbf5f45 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.21, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.015, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.225, 0.015] },
  { nom: 'nasGran', pare: 'cap', pos: [0, 0.068, 0.092] },
  { nom: 'grupNassos', pare: 'cap', pos: [0, 0.072, 0.01] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.135, 0.18, 0.01], rot: [0.1, 0, 0.2] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.015, -0.1, 0.02], rot: [-0.45, 0, 0.08] },
  { nom: 'bracDret', pare: 'cos', pos: [0.135, 0.18, 0.01], rot: [-0.22, 0, -0.2] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.015, -0.1, 0.02], rot: [-0.55, 0, -0.08] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.068, -0.02, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.068, -0.02, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaHomeNassos(variantIdx) {
  const pal = VARIANTS_NASSOS[variantIdx % VARIANTS_NASSOS.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. PANXETA GRASSONETA AMB ARMILLA DE BOTONS I ABRIC CURT VUITCENTISTA
  const perfilCos = [
    new THREE.Vector2(0.115, -0.02),
    new THREE.Vector2(0.148, 0.065),
    new THREE.Vector2(0.145, 0.155),
    new THREE.Vector2(0.105, 0.22),
    new THREE.Vector2(0.04, 0.235),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilCos, 9),
    pal.abric,
    CELDA_ATLES.TELA,
    { escala: [1.05, 1, 0.98], soroll: 0.003, llavor: 17 + variantIdx, ombraBaix: 0.22 }
  ));

  // Armilla davantera i faldons curts posteriors de l'abric
  afegir('cos', prepararPeca(
    new THREE.SphereGeometry(0.115, 7, 6),
    pal.armilla,
    CELDA_ATLES.TELA,
    { escala: [0.85, 0.95, 0.55], pos: [0, 0.095, 0.098], ombraBaix: 0.12 }
  ));
  afegir('maluc', prepararPeca(
    new THREE.BoxGeometry(0.21, 0.11, 0.045),
    pal.abric,
    CELDA_ATLES.TELA,
    { rot: [0.22, 0, 0], pos: [0, -0.035, -0.115] }
  ));

  // 2. CAP RODÓ PLE DE NASSOS DE TOTES LES MIDES + BARRET DE COPA VELL
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.095, 1),
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.04, 0.98, 1.02], pos: [0, 0.072, 0.008], soroll: 0.002, llavor: 31 }
  ));

  // Ulls menuts i vius mig amagats entre tants nassos
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.015, 5, 4),
      0x1f1622,
      CELDA_ATLES.PELL,
      { pos: [s * 0.036, 0.095, 0.088] }
    ));
  }

  // Nas central principal ben gran i carnós (amb os propi per ensumar)
  afegir('nasGran', prepararPeca(
    new THREE.ConeGeometry(0.028, 0.078, 6),
    pal.nas,
    CELDA_ATLES.PELL,
    { escala: [0.95, 1, 1.1], rot: [Math.PI / 2 + 0.12, 0, 0], pos: [0, 0, 0.032] }
  ));
  afegir('nasGran', prepararPeca(
    new THREE.SphereGeometry(0.024, 5, 4),
    pal.nas,
    CELDA_ATLES.PELL,
    { pos: [0, -0.006, 0.056] }
  ));

  // Corona i eixam de 18 nassos repartits per galtes, front, barbeta, orelles i clatell!
  const nassosExtra = [
    [-0.048, 0.002, 0.078, 0, -0.45, 1.0],
    [0.048, 0.002, 0.078, 0, 0.45, 1.0],
    [-0.078, -0.012, 0.048, 0.1, -0.95, 0.92],
    [0.078, -0.012, 0.048, 0.1, 0.95, 0.92],
    [0, 0.046, 0.082, -0.35, 0, 0.85],
    [-0.036, 0.042, 0.076, -0.3, -0.38, 0.8],
    [0.036, 0.042, 0.076, -0.3, 0.38, 0.8],
    [-0.028, -0.038, 0.074, 0.35, -0.25, 0.85],
    [0.028, -0.038, 0.074, 0.35, 0.25, 0.85],
    [0, -0.046, 0.078, 0.42, 0, 0.88],
    [-0.095, 0.008, 0.004, 0, -1.52, 0.95],
    [0.095, 0.008, 0.004, 0, 1.52, 0.95],
    [-0.082, 0.038, -0.025, -0.15, -1.85, 0.82],
    [0.082, 0.038, -0.025, -0.15, 1.85, 0.82],
    [-0.055, 0.012, -0.068, 0.1, -2.55, 0.85],
    [0.055, 0.012, -0.068, 0.1, 2.55, 0.85],
    [0, 0.028, -0.084, 0, Math.PI, 0.9],
    [0.022, 0.064, 0.072, -0.45, 0.2, 0.75],
  ];
  for (let i = 0; i < nassosExtra.length; i++) {
    const [nx, ny, nz, rx, ry, esc] = nassosExtra[i];
    afegir('grupNassos', prepararPeca(
      new THREE.SphereGeometry(0.022 * esc, 6, 4).scale(0.84, 1.64, 0.88),
      i % 2 === 0 ? 0xd16854 : pal.nas,
      CELDA_ATLES.PELL,
      {
        rot: [Math.PI / 2 + rx, 0, -ry],
        pos: [nx, ny, nz],
        ombraBaix: 0.14,
      }
    ));
  }

  // Barret de copa vell i abonyegat (arriba exactament a y ≈ 0,70 m)
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.132, 0.138, 0.016, 9),
    pal.barret,
    CELDA_ATLES.TELA,
    { rot: [-0.08, 0, 0.06], pos: [0, 0.136, -0.004] }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.094, 0.082, 0.115, 8),
    pal.barret,
    CELDA_ATLES.TELA,
    {
      rot: [-0.08, 0, 0.06],
      pos: [0.005, 0.194, -0.01],
      soroll: 0.003,
      llavor: 67,
    }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.085, 0.084, 0.022, 8),
    pal.armilla,
    CELDA_ATLES.TELA,
    { rot: [-0.08, 0, 0.06], pos: [0.002, 0.15, -0.006] }
  ));

  // 3. BRAÇOS I BASTÓ DE PASSEIG A LA MÀ DRETA
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.034, [s * 0.015, -0.1, 0.02], 'muscle'),
      pal.abric, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.028, [0, -0.095, 0.016], 'puny'),
      pal.abric, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.025, s),
      pal.pell,
      CELDA_ATLES.PELL,
      { pos: [0, -0.096, 0.016] }
    ));
  }
  // Bastonet de fusta amb pom de llautó (sospés per no baixar de y = 0)
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.008, 0.006, 0.25, 5),
    0x6b3e22,
    CELDA_ATLES.FUSTA,
    { rot: [0.65, 0, 0], pos: [0, -0.125, 0.065] }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.SphereGeometry(0.015, 5, 4),
    0xdba834,
    CELDA_ATLES.METALL,
    { pos: [0, -0.092, 0.018] }
  ));

  // 4. CAMES CURTES AMB POLAINES I SABATES ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.036, [0, -0.1555, 0], 'cama'),
      0x2e2a36, CELDA_ATLES.TELA, { ombraBaix: 0.25 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.062, 0.042, 0.108),
      0x241b18,
      CELDA_ATLES.PELL,
      { pos: [0, -0.169, 0.02], ombraBaix: 0.24 }
    ));
  }

  // Ploma de paó al barret de copa.
  for (let i = 0; i < 3; i++) {
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.019), i === 2 ? 0xf2bc43 : 0x3daba2, CELDA_ATLES.TELA,
      { pos: [0.088 + i * 0.009, 0.172 + i * 0.022, 0.032], ombraBaix: 0.13, escala: [0.77, 1.44, 0.5] }));
  }

  const { relleu, traç } = taller(afegir);
  for (const s of [-1, 1]) {
    traç('cap', [[s * 0.018, 0.112, 0.093], [s * 0.04, 0.119, 0.082],
      [s * 0.065, 0.105, 0.068]], [0.006, 0.009, 0.001], 0x452a24, CELDA_ATLES.PEL);
    relleu('cap', [s * 0.033, 0.1, 0.101], [0.004, 0.005, 0.003], 0xfff1cf);
    relleu('nasGran', [s * 0.016, -0.015, 0.073], [0.006, 0.004, 0.004], 0x6a2f28);
  }

  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_NASSOS = {
  // Ensuma sense parar: tots els nassos bateguen ràpidament!
  [ANIM.REPOS](t, p) {
    const ensumar = Math.sin(t * 14.0);
    const gir = Math.sin(t * 1.7);
    p.pos('maluc', 0, Math.sin(t * 2.4) * 0.006, 0);
    p.rot('cos', 0.04, gir * 0.08, 0);
    p.rot('cap', -0.08 + Math.sin(t * 3.4) * 0.08, gir * 0.22, 0);
    p.escala('nasGran', 1 + ensumar * 0.14, 1 - ensumar * 0.08, 1 + ensumar * 0.18);
    p.escala('grupNassos', 1 + ensumar * 0.07, 1, 1 + ensumar * 0.07);
    p.rot('nasGran', ensumar * 0.12, 0, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 6.2;
    const s = Math.sin(f);
    const ensumar = Math.sin(t * 16.0);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.022, 0);
    p.rot('maluc', 0, s * 0.08, s * 0.06);
    p.rot('cos', 0.1, -s * 0.1, 0);
    p.rot('cap', -0.1, Math.sin(t * 3.1) * 0.2, 0);
    p.escala('nasGran', 1 + ensumar * 0.15, 1, 1 + ensumar * 0.2);
    p.escala('grupNassos', 1 + ensumar * 0.08);
    p.rot('camaEsq', s * 0.52, 0, 0);
    p.rot('camaDreta', -s * 0.52, 0, 0);
    p.rot('bracEsq', -s * 0.4, 0, 0.1);
    p.rot('bracDret', s * 0.35, 0, -0.1);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.032, 0);
    p.rot('cos', 0.22, -s * 0.12, 0);
    p.rot('cap', -0.18, 0, 0);
    p.escala('nasGran', 1.2, 1, 1.3);
    p.rot('camaEsq', s * 0.76, 0, 0);
    p.rot('camaDreta', -s * 0.76, 0, 0);
  },

  // Bastonada ràpida
  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ inflat: 0.18, salt: 0.038 }),

  // L'Ensumada: tres grans inspiracions alçant el cap i assenyalant per on vénen!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 0.95) % 1;
    const inspirar = Math.abs(Math.sin(cicle * Math.PI * 3));
    p.pos('maluc', 0, inspirar * 0.018, 0);
    p.rot('cos', -0.14 * inspirar, Math.sin(cicle * Math.PI * 2) * 0.28, 0);
    p.rot('cap', -0.26 * inspirar, Math.sin(cicle * Math.PI * 2) * 0.35, 0);
    p.escala('nasGran', 1 + inspirar * 0.42, 1 + inspirar * 0.2, 1 + inspirar * 0.55);
    p.escala('grupNassos', 1 + inspirar * 0.18);
    p.rot('bracDret', -1.35 * (cicle > 0.6 ? 1 : 0), 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.04 * x);
    p.rot('cos', -0.32 * x, 0, Math.sin(t * 24) * 0.14 * x);
    p.escala('nasGran', 1 + 0.35 * x);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.11, 0);
    p.rot('maluc', -1.18, 0, 0.14);
    p.rot('cap', 0.2, Math.sin(t * 3.5) * 0.24, 0);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.6);
    p.pos('maluc', 0, -0.1, 0);
    p.rot('maluc', 0, 0, 1.24);
    p.escala('nasGran', 1 + Math.max(0, r) * 0.25);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 11.5);
    p.rot('maluc', 0.1, f * 0.18, f * 0.12);
    p.rot('camaEsq', 0.35 + f * 0.5, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.5, 0, 0);
    p.rot('bracEsq', -1.75, 0, 0.28 + f * 0.2);
    p.rot('bracDret', -1.75, 0, -0.28 + f * 0.2);
    p.escala('grupNassos', 1.12);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 6.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.06, 0);
    p.rot('cos', 0, Math.sin(f * 0.5) * 0.28, 0);
    p.rot('bracEsq', -2.15, 0, 0.3);
    p.rot('bracDret', -2.15, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa de l'Home dels Nassos.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearHomeDelsNassos({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.home_dels_nassos;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.25;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_NASSOS.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaHomeNassos(idx));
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
    anims: ANIMS_NASSOS,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.12, -0.14],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau de l'Home dels Nassos. */
export function alliberarHomeDelsNassos() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
