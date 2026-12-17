/**
 * Model 3D procedimental i animacions de la Monitora de l'Esplai (joc/src/art/criatures/monitora_esplai.js).
 * Sanadora i organitzadora de la colla d'invasors (alçada 0,75 m):
 * samarreta viva de colors, mocador triangular de l'esplai al coll, motxilla d'excursió enorme
 * amb esterilla enrotllada, xiulet platejat penjant, carpeta amb la llista a l'esquerra
 * i entrepà de tonyina envoltat en paper de plata a la dreta per a curar la xicalla!
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  tubCorbat,
  prepararPeca,
  maTancada,
  taller,
  membre,
  calcer,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';

const ALCADA_CANONICA = 0.75;

const VARIANTS_MONITORA = [
  { samarreta: 0x28b868, mocador: 0xffd629, motxilla: 0xd94528, cabell: 0x5c341d },
  { samarreta: 0x268fd9, mocador: 0xff5938, motxilla: 0x6c429e, cabell: 0x291c18 },
  { samarreta: 0xf28d24, mocador: 0x2cc990, motxilla: 0x2c6eb8, cabell: 0x9e5e2b },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.29, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.015, 0] },
  { nom: 'motxilla', pare: 'cos', pos: [0, 0.14, -0.11] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.255, 0.008] },
  { nom: 'cuaCabell', pare: 'cap', pos: [0, 0.1, -0.075] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.125, 0.215, 0.01], rot: [-0.35, 0.15, 0.16] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.115, 0.015], rot: [-0.78, 0.2, 0.12] },
  { nom: 'bracDret', pare: 'cos', pos: [0.125, 0.215, 0.01], rot: [-0.22, -0.1, -0.16] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.115, 0.015], rot: [-0.55, 0, -0.1] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.062, -0.015, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.062, -0.015, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaMonitora(variantIdx) {
  const pal = VARIANTS_MONITORA[variantIdx % VARIANTS_MONITORA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. SAMARRETA DE COLORS, PANTALÓ CURT D'EXCURSIÓ I MOCADOR DE L'ESPLAI AL COLL
  const perfilTors = [
    new THREE.Vector2(0.095, -0.01),
    new THREE.Vector2(0.105, 0.09),
    new THREE.Vector2(0.118, 0.195),
    new THREE.Vector2(0.095, 0.245),
    new THREE.Vector2(0.036, 0.255),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilTors, 8),
    pal.samarreta,
    CELDA_ATLES.TELA,
    { escala: [1.04, 1, 0.88], ombraBaix: 0.18 }
  ));

  // Pantaló curt caqui d'acampada
  afegir('maluc', prepararPeca(
    new THREE.CylinderGeometry(0.102, 0.112, 0.095, 8),
    0x8c7754,
    CELDA_ATLES.TELA,
    { escala: [1.04, 1, 0.9], pos: [0, -0.025, 0] }
  ));

  // Mocador (foulard) triangular de l'esplai al coll + cordó roig i xiulet metàl·lic al pit!
  afegir('cos', prepararPeca(
    new THREE.TorusGeometry(0.066, 0.016, 4, 7),
    pal.mocador,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2 + 0.15, 0, 0], pos: [0, 0.238, 0.008] }
  ));
  afegir('cos', prepararPeca(
    new THREE.ConeGeometry(0.052, 0.085, 3),
    pal.mocador,
    CELDA_ATLES.TELA,
    { escala: [1, 1, 0.35], rot: [Math.PI - 0.25, 0, 0], pos: [0, 0.195, 0.086] }
  ));
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.013, 0.013, 0.034, 6),
    0xd8e0eb,
    CELDA_ATLES.METALL,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.155, 0.105] }
  ));

  // 2. MOTXILLA D'EXCURSIÓ ENORME AMB ESTERILLA ENROTLLADA AL CAPDAMUNT!
  afegir('motxilla', prepararPeca(
    new THREE.BoxGeometry(0.23, 0.29, 0.15, 2, 2, 1),
    pal.motxilla,
    CELDA_ATLES.TELA,
    { pos: [0, 0, -0.04], soroll: 0.004, llavor: 41, ombraBaix: 0.22 }
  ));
  // Butxaca exterior i esterilla groga dalt de la motxilla
  afegir('motxilla', prepararPeca(
    new THREE.BoxGeometry(0.17, 0.13, 0.045),
    pal.mocador,
    CELDA_ATLES.TELA,
    { pos: [0, -0.045, -0.125] }
  ));
  afegir('motxilla', prepararPeca(
    new THREE.CylinderGeometry(0.042, 0.042, 0.25, 7),
    0x45c4af,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2], pos: [0, 0.168, -0.04] }
  ));

  // 3. CAP JOVE AMB CUA DE CABELL ALTA (arriba a y ≈ 0,75 m)
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.078, 1),
    0xe0b292,
    CELDA_ATLES.PELL,
    { escala: [0.95, 1.04, 0.96], pos: [0, 0.072, 0.008] }
  ));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.082, 7, 6, 0, Math.PI * 2, 0, Math.PI * 0.62),
    pal.cabell,
    CELDA_ATLES.PEL,
    { rot: [-0.22, 0, 0], pos: [0, 0.082, -0.004] }
  ));
  // Diadema/goma del pèl (corona a y ≈ 0,75 m) i cua de cabell articulada
  afegir('cap', prepararPeca(
    new THREE.TorusGeometry(0.024, 0.009, 4, 6),
    pal.mocador,
    CELDA_ATLES.TELA,
    { pos: [0, 0.155, -0.045] }
  ));
  const cuaPel = tubCorbat(
    [
      [0, 0.045, 0.025],
      [0, 0.065, -0.035],
      [0, -0.015, -0.075],
    ],
    (t) => 0.032 * (1 - t * 0.45),
    4,
    5
  );
  afegir('cuaCabell', prepararPeca(cuaPel, pal.cabell, CELDA_ATLES.PEL));


  // 4. BRAÇOS + CARPETA AMB LA LLISTA (ESQUERRA) + ENTREPÀ DE TONYINA (DRETA)
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.028, [s * 0.012, -0.115, 0.015], 'muscle'),
      0xe0b292, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.023, [0, -0.105, 0.016], 'puny'),
      0xe0b292, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.024, s),
      0xe0b292,
      CELDA_ATLES.PELL,
      { pos: [0, -0.105, 0.016] }
    ));
  }

  // Carpeta marró amb full blanc de llista i pinça metàl·lica a la mà esquerra
  afegir('avantbracEsq', prepararPeca(
    new THREE.BoxGeometry(0.11, 0.145, 0.012),
    0x7c4e2b,
    CELDA_ATLES.FUSTA,
    { rot: [0.95, 0.2, 0], pos: [0.015, -0.11, 0.055] }
  ));
  afegir('avantbracEsq', prepararPeca(
    new THREE.BoxGeometry(0.092, 0.122, 0.014),
    0xf5f2ea,
    CELDA_ATLES.TELA,
    { rot: [0.95, 0.2, 0], pos: [0.015, -0.11, 0.058] }
  ));

  // Entrepà de tonyina amb paper d'alumini a la mà dreta!
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.022, 0.022, 0.11, 6),
    0xdba258,
    CELDA_ATLES.ESPART,
    { escala: [1.1, 1, 0.72], rot: [0, 0, Math.PI / 2], pos: [0, -0.11, 0.032] }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.024, 0.024, 0.058, 6),
    0xdce4ed,
    CELDA_ATLES.METALL,
    { escala: [1.1, 1, 0.75], rot: [0, 0, Math.PI / 2], pos: [0.024, -0.11, 0.032] }
  ));

  // 5. CAMES AMB MITJONS ALTS I BOTES DE MUNTANYA ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.034, [0, -0.2075, 0], 'cama'),
      0xe0b292, CELDA_ATLES.PELL, { ombraBaix: 0.25 }
    ));
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.031, 0.03, 0.065, 6),
      0xf2eee6,
      CELDA_ATLES.TELA,
      { pos: [0, -0.205, 0] }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.064, 0.046, 0.118),
      0x5e3c26,
      CELDA_ATLES.PELL,
      { pos: [0, -0.252, 0.02], ombraBaix: 0.22 }
    ));
  }

  // Mocador de dos colors i reflexos als ulls.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.BoxGeometry(0.022, 0.086, 0.011), 0xffce47, CELDA_ATLES.TELA,
      { pos: [costat * 0.032, 0.207, 0.089], ombraBaix: 0.13, rot: [0, 0, -costat * 0.74] }));
  }

  const { traç, faccions } = taller(afegir);
  faccions(0.026, 0.078, 0.075, 0.012, 0xe79c79, pal.cabell, 0.2);
  traç('cap', [[-0.022, 0.053, 0.074], [0, 0.047, 0.081],
    [0.021, 0.055, 0.075]], [0.001, 0.005, 0.001], 0x942d47);
  for (const s of [-1, 1]) {
    traç('cos', [[s * 0.095, 0.185, -0.04], [s * 0.089, 0.236, 0.037],
      [s * 0.086, 0.158, 0.092], [s * 0.099, 0.054, 0.07]], [0.012, 0.017, 0.012], 0x693d24);
  }
  traç('cos', [[0, 0.172, 0.12], [0.01, 0.133, 0.12], [0.01, 0.105, 0.12]],
    [0.004, 0.004, 0.012], 0xf1c251, CELDA_ATLES.METALL);

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_MONITORA = {
  // Passa llista mirant la carpeta i girant el cap per comptar xiquets!
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.2);
    p.pos('maluc', 0, Math.abs(r) * 0.007, 0);
    p.rot('cos', 0.04, Math.sin(t * 1.1) * 0.09, 0);
    p.rot('cap', 0.12 + Math.sin(t * 2.6) * 0.1, Math.sin(t * 1.3) * 0.22, 0);
    p.rot('cuaCabell', Math.abs(r) * 0.12, 0, 0);
    p.rot('bracEsq', -0.2 + r * 0.06, 0, 0);
    p.rot('bracDret', -0.15 - r * 0.08, 0, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 6.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.026, 0);
    p.rot('cos', 0.09, -s * 0.11, s * 0.04);
    p.rot('motxilla', Math.abs(s) * 0.08, s * 0.06, 0);
    p.rot('cuaCabell', -0.18 - Math.abs(s) * 0.22, s * 0.14, 0);
    p.rot('camaEsq', s * 0.56, 0, 0);
    p.rot('camaDreta', -s * 0.56, 0, 0);
    p.rot('bracEsq', -0.2 - s * 0.25, 0, 0.08);
    p.rot('bracDret', -0.1 + s * 0.45, 0, -0.08);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.036, 0);
    p.rot('cos', 0.22, -s * 0.14, 0);
    p.rot('motxilla', 0.12 + Math.sin(f * 2) * 0.1, 0, 0);
    p.rot('cuaCabell', -0.45, 0, 0);
    p.rot('camaEsq', s * 0.82, 0, 0);
    p.rot('camaDreta', -s * 0.82, 0, 0);
    p.rot('bracDret', -0.35 + s * 0.55, 0, -0.1);
  },

  // Colpet de carpeta per posar ordre!
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 1.7) % 1;
    const colp = cicle < 0.45 ? Math.sin((cicle / 0.45) * Math.PI) : 0;
    p.pos('maluc', 0, 0, colp * 0.05);
    p.rot('cos', 0.22 * colp, 0.28 * colp, 0);
    p.rot('bracEsq', -1.25 * colp, -0.2 * colp, 0);
  },

  // Entrepà de tonyina i xiulet: alça l'entrepà de plata ben amunt per repartir berenar!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.2) % 1;
    const alcar = Math.sin(cicle * Math.PI);
    p.pos('maluc', 0, alcar * 0.025, 0);
    p.rot('cos', -0.12 * alcar, Math.sin(t * 5) * 0.15, 0);
    p.rot('cap', -0.18 * alcar, 0, 0);
    p.rot('bracDret', -2.15 * alcar, 0, -0.15);
    p.rot('avantbracDret', 0.35 * alcar, 0, 0);
    p.rot('bracEsq', -0.55 * alcar, 0.25 * alcar, 0);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 12.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.04, 0);
    p.rot('cos', -0.08, s * 0.16, 0);
    p.rot('motxilla', 0.18 * Math.abs(s), s * 0.12, 0);
    p.rot('camaEsq', s * 0.9, 0, 0);
    p.rot('camaDreta', -s * 0.9, 0, 0);
    p.rot('bracEsq', -1.95 + s * 0.3, 0, 0.3);
    p.rot('bracDret', -2.05 - s * 0.3, 0, -0.3);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 6.5));
    p.rot('cos', 0.3 + sg * 0.07, 0, 0);
    p.rot('cap', 0.36 + sg * 0.1, Math.sin(t * 8) * 0.12, 0);
    p.rot('bracDret', -1.75, -0.4, 0.2);
    p.rot('bracEsq', -1.45, 0.35, -0.15);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * x);
    p.rot('cos', -0.32 * x, 0, 0);
    p.rot('motxilla', -0.28 * x, 0, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.14, 0, Math.cos(t * 4) * 0.14);
    p.rot('cap', 0.15, Math.sin(t * 5.5) * 0.25, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.14, 0);
    p.rot('maluc', 1.15, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3) * 0.2, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 10);
    p.rot('maluc', 0.1, f * 0.16, f * 0.1);
    p.rot('camaEsq', 0.3 + f * 0.5, 0, 0);
    p.rot('camaDreta', 0.3 - f * 0.5, 0, 0);
    p.rot('bracEsq', -1.7, 0, 0.25 + f * 0.18);
    p.rot('bracDret', -1.7, 0, -0.25 + f * 0.18);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.0;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.065, 0);
    p.rot('bracEsq', -2.15, 0, 0.3);
    p.rot('bracDret', -2.25, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa de la Monitora de l'Esplai.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearMonitoraEsplai({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.monitora_esplai;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.22;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_MONITORA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaMonitora(idx));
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
    anims: ANIMS_MONITORA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'motxilla',
    offsetPortar: [0, -0.05, -0.16],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau de la Monitora de l'Esplai. */
export function alliberarMonitoraEsplai() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
