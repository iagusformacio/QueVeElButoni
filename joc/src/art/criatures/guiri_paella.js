/**
 * Model 3D procedimental i animacions del Guiri de la Paella amb Xoriço (joc/src/art/criatures/guiri_paella.js).
 * Desmoralitzador culinari del cau (alçada 0,8 m):
 * turista cremat pel sol roig com una gamba, samarreta de tirants, ronyonera fluorescent,
 * calcetins blancs amb sandàlies, barret de palla de record i una paella fumejant davant seu
 * plena d'arròs groc i rodanxes roges de xoriço ben visibles que espanten qualsevol monstre valencià!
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

const ALCADA_CANONICA = 0.8;

const VARIANTS_GUIRI = [
  { pellGamba: 0xf26468, tirants: 0xf5f5fa, pantalo: 0x269ed9, ronyonera: 0xff2ea6 },
  { pellGamba: 0xeb5b63, tirants: 0xffe252, pantalo: 0x2ec486, ronyonera: 0x7b3fa0 },
  { pellGamba: 0xf5706c, tirants: 0x52dcff, pantalo: 0xf27d29, ronyonera: 0x36e636 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.31, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.015, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.275, 0.01] },
  { nom: 'paella', pare: 'cos', pos: [0, 0.09, 0.24] },
  { nom: 'fumPaella', pare: 'paella', pos: [0, 0.06, 0] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.145, 0.23, 0], rot: [-0.62, 0.22, 0.15] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.015, -0.12, 0.02], rot: [-0.72, 0.2, 0.1] },
  { nom: 'bracDret', pare: 'cos', pos: [0.145, 0.23, 0], rot: [-0.62, -0.22, -0.15] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.015, -0.12, 0.02], rot: [-0.72, -0.2, -0.1] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.072, -0.02, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.072, -0.02, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaGuiri(variantIdx) {
  const pal = VARIANTS_GUIRI[variantIdx % VARIANTS_GUIRI.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. PANXETA DE TURISTA AMB SAMARRETA DE TIRANTS, RONYONERA I BERMUDES
  const perfilTors = [
    new THREE.Vector2(0.115, -0.01),
    new THREE.Vector2(0.135, 0.09),
    new THREE.Vector2(0.132, 0.2),
    new THREE.Vector2(0.112, 0.265),
    new THREE.Vector2(0.045, 0.275),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilTors, 16),
    0x4cd6d1,
    CELDA_ATLES.BATA_FLORS,
    { escala: [1.06, 1, 0.94], ombraBaix: 0.16 }
  ));

  // Espatles i escot cremats pel sol («roig com una gamba!»)
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.118, 0.122, 0.065, 12),
    pal.pellGamba,
    CELDA_ATLES.PELL,
    { escala: [1.14, 1, 0.88], pos: [0, 0.238, 0] }
  ));

  // Bermudes d'estiu + ronyonera cridanera a la cintura
  afegir('maluc', prepararPeca(
    new THREE.CylinderGeometry(0.12, 0.128, 0.11, 8),
    pal.pantalo,
    CELDA_ATLES.TELA,
    { escala: [1.05, 1, 0.92], pos: [0, -0.035, 0] }
  ));
  afegir('maluc', prepararPeca(
    new THREE.BoxGeometry(0.13, 0.062, 0.058),
    pal.ronyonera,
    CELDA_ATLES.TELA,
    { pos: [0.025, 0.018, 0.118] }
  ));

  // 2. CARA ROJA COM UNA GAMBA, ULLERES DE SOL I BARRET DE PALLA DE RECORD (fins a y = 0,80 m)
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.084, 1),
    pal.pellGamba,
    CELDA_ATLES.PELL,
    { escala: [1.02, 1.04, 0.98], pos: [0, 0.08, 0.008] }
  ));
  // Marca blanca còmica de les ulleres de sol + ulleres fosques
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.032, 0.009, 0.024),
    0x181622,
    CELDA_ATLES.METALL,
    { pos: [0, 0.092, 0.078] }
  ));
  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.018, 0.044, 4),
    0xff3d4d,
    CELDA_ATLES.PELL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.072, 0.092] }
  ));
  // Barret de palla de souvenir amb cinta roja i groga (arriba a y ≈ 0,80 m)
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.165, 0.172, 0.014, 10),
    0xe6c86e,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.145, 0] }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.088, 0.098, 0.068, 8),
    0xe6c86e,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.18, 0] }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.099, 0.1, 0.02, 8),
    0xd92b2b,
    CELDA_ATLES.TELA,
    { pos: [0, 0.158, 0] }
  ));

  // 3. LA PAELLA AMB XORIÇO FUMEJANT (subjectada amb les dues mans davant del pit!)
  afegir('paella', prepararPeca(
    new THREE.CylinderGeometry(0.175, 0.145, 0.036, 10),
    0x292b33,
    CELDA_ATLES.METALL,
    { ombraBaix: 0.2 }
  ));
  // Dues nanses de ferro de la paella
  for (const s of [-1, 1]) {
    afegir('paella', prepararPeca(
      new THREE.TorusGeometry(0.032, 0.008, 4, 6, Math.PI),
      0x292b33,
      CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, -s * Math.PI / 2], pos: [s * 0.17, 0.008, 0] }
    ));
  }
  // Capa d'arròs groc ben visible dins de la paella
  afegir('paella', prepararPeca(
    new THREE.CylinderGeometry(0.162, 0.15, 0.018, 8),
    0xf5c828,
    CELDA_ATLES.PALLA,
    { pos: [0, 0.016, 0], ombraBaix: 0.04 }
  ));
  // Sis rodanxes grosses de xoriço roig ben visibles al damunt!
  const posXoric = [
    [0, 0], [-0.075, 0.045], [0.075, 0.045],
    [-0.075, -0.05], [0.075, -0.05], [0, 0.088],
  ];
  for (const [xx, xz] of posXoric) {
    afegir('paella', prepararPeca(
      new THREE.CylinderGeometry(0.032, 0.032, 0.014, 5),
      0xc9221e,
      CELDA_ATLES.PELL,
      { pos: [xx, 0.028, xz], ombraBaix: 0.04 }
    ));
  }
  // Fum espés sospitós de l'aura d'horror culinari!
  afegir('fumPaella', prepararPeca(
    new THREE.IcosahedronGeometry(0.028, 0),
    0x9eb88a,
    CELDA_ATLES.TELA,
    { pos: [-0.02, 0.02, 0.01], ombraBaix: 0.06 }
  ));
  afegir('fumPaella', prepararPeca(
    new THREE.IcosahedronGeometry(0.022, 0),
    0xb8cfa3,
    CELDA_ATLES.TELA,
    { pos: [0.025, 0.055, -0.015], ombraBaix: 0.04 }
  ));

  // 4. BRAÇOS ROJOS CREMATS PEL SOL
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.034, [s * 0.015, -0.12, 0.02], 'muscle'),
      pal.pellGamba, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.028, [0, -0.115, 0.016], 'puny'),
      pal.pellGamba, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.026, s),
      pal.pellGamba,
      CELDA_ATLES.PELL,
      { pos: [0, -0.115, 0.018] }
    ));
  }

  // 5. CAMES ROJES AMB CALCETINS BLANCS ALTS I SANDÀLIES MARRONS! (sola a y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.038, [0, -0.18, 0], 'cama'),
      pal.pellGamba, CELDA_ATLES.PELL, { ombraBaix: 0.25 }
    ));
    // Calcetí blanc pujat fins a mitja canyella!
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.034, 0.033, 0.105, 6),
      0xf5f5fa,
      CELDA_ATLES.TELA,
      { pos: [0, -0.215, 0], ombraBaix: 0.06 }
    ));
    // Sandàlia marró de tires deixant veure el calcetí blanc per davant!
    afegir(nomOs, prepararPeca(
      calcer(0.068, 0.024, 0.128),
      0x6b3e22,
      CELDA_ATLES.PELL,
      { pos: [0, -0.278, 0.022], ombraBaix: 0.2 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.058, 0.028, 0.095),
      0xf5f5fa,
      CELDA_ATLES.TELA,
      { pos: [0, -0.262, 0.02], ombraBaix: 0.05 }
    ));
    afegir(nomOs, prepararPeca(
      new THREE.BoxGeometry(0.07, 0.018, 0.028),
      0x59321b,
      CELDA_ATLES.PELL,
      { pos: [0, -0.256, 0.038] }
    ));
  }

  // Hibiscos de la camisa hawaiana.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.OctahedronGeometry(0.026), 0xff7252, CELDA_ATLES.TELA,
      { pos: [costat * 0.065, 0.201, 0.115], ombraBaix: 0.13, escala: [1, 1, 0.4] }));
    afegir('cos', prepararPeca(new THREE.OctahedronGeometry(0.026), 0x26bcb6, CELDA_ATLES.TELA,
      { pos: [costat * 0.035, 0.15, 0.115], ombraBaix: 0.13, escala: [1, 1, 0.4] }));
  }

  // Somriure innocent de turista orgullós de l'atemptat culinari
  const { relleu, traç } = taller(afegir);
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.035, 0.092, 0.082], [0.038, 0.028, 0.012], 0x321727);
    relleu('cap', [s * 0.035, 0.092, 0.089], [0.034, 0.023, 0.009], 0x136971, CELDA_ATLES.METALL);
    traç('cap', [[s * 0.035 - 0.015, 0.087, 0.098], [s * 0.035, 0.102, 0.097]],
      [0.002, 0.004], 0x9fe5dc);
    traç('cap', [[s * 0.066, 0.092, 0.081], [s * 0.084, 0.092, 0]],
      [0.005, 0.003], 0x321727);
  }
  traç('cap', [[-0.037, 0.054, 0.071], [0, 0.04, 0.084], [0.036, 0.057, 0.071]],
    [0.002, 0.009, 0.002], 0xfff0cc, CELDA_ATLES.OS);

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_GUIRI = {
  // Presumix orgullós oferint la paella amb xoriço fumejant!
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.1);
    const cicleFum = (t * 0.75) % 1;
    p.pos('maluc', 0, Math.abs(r) * 0.008, 0);
    p.rot('cos', -0.04 + r * 0.03, Math.sin(t * 1.1) * 0.1, 0);
    p.rot('cap', -0.05, Math.sin(t * 1.4) * 0.16, 0);
    p.pos('paella', 0, r * 0.012, 0);
    p.pos('fumPaella', Math.sin(t * 4) * 0.015, cicleFum * 0.065, 0);
    p.escala('fumPaella', 1 + cicleFum * 0.35, 1 - cicleFum * 0.4, 1 + cicleFum * 0.35);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 5.4;
    const s = Math.sin(f);
    p.pos('maluc', s * 0.02, Math.abs(Math.cos(f)) * 0.024, 0);
    p.rot('maluc', 0, s * 0.08, s * 0.05);
    p.rot('cos', -0.04, -s * 0.09, 0);
    p.rot('paella', Math.abs(s) * 0.08, s * 0.08, -s * 0.05);
    p.rot('camaEsq', s * 0.52, 0, 0);
    p.rot('camaDreta', -s * 0.52, 0, 0);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_GUIRI[ANIM.CAMINAR](t * 1.65, p);
  },

  // Acosta la paella amb xoriço als nassos del monstre (atac d'horror culinari!)
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 1.5) % 1;
    const espenta = cicle < 0.5 ? Math.sin((cicle / 0.5) * Math.PI) : 0;
    p.pos('maluc', 0, 0, espenta * 0.06);
    p.rot('cos', 0.18 * espenta, 0, 0);
    p.pos('paella', 0, 0.05 * espenta, 0.12 * espenta);
    p.rot('paella', 0.32 * espenta, 0, 0);
    p.rot('bracEsq', -0.35 * espenta, 0, 0);
    p.rot('bracDret', -0.35 * espenta, 0, 0);
  },

  [ANIM.ESPECIAL](t, p) {
    const f = t * 4.5;
    p.rot('cos', -0.1, Math.sin(f * 0.5) * 0.25, 0);
    p.pos('paella', 0, 0.08 + Math.sin(f) * 0.02, 0.06);
    p.escala('fumPaella', 1.6);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 11.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.036, 0);
    p.rot('cos', -0.12, s * 0.16, 0);
    p.pos('paella', 0, 0.12, -0.04);
    p.rot('paella', -0.45, 0, s * 0.2);
    p.rot('camaEsq', s * 0.85, 0, 0);
    p.rot('camaDreta', -s * 0.85, 0, 0);
    p.rot('bracEsq', -0.8, 0, 0.2);
    p.rot('bracDret', -0.8, 0, -0.2);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 6.5));
    p.rot('cos', 0.3 + sg * 0.08, 0, 0);
    p.rot('cap', 0.36 + sg * 0.1, Math.sin(t * 8) * 0.14, 0);
    p.pos('paella', 0, -0.08, -0.02);
    p.rot('paella', 0.45, 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * x);
    p.rot('cos', -0.35 * x, 0, 0);
    p.rot('paella', -0.4 * x, 0, 0.25 * x);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.15, 0, Math.cos(t * 4) * 0.15);
    p.rot('cap', 0.14, Math.sin(t * 5.5) * 0.25, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.15, 0);
    p.rot('maluc', -1.18, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3) * 0.2, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 10);
    p.rot('maluc', 0.1, f * 0.16, f * 0.1);
    p.rot('camaEsq', 0.3 + f * 0.52, 0, 0);
    p.rot('camaDreta', 0.3 - f * 0.52, 0, 0);
    p.rot('paella', 0.3, 0, f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.0;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.065, 0);
    p.pos('paella', 0, 0.16, 0);
    p.rot('bracEsq', -0.95, 0, 0.2);
    p.rot('bracDret', -0.95, 0, -0.2);
  },
};

/**
 * Crea una instància Visual completa del Guiri de la Paella amb Xoriço.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearGuiriPaella({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.guiri_paella;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.25;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_GUIRI.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaGuiri(idx));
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
    anims: ANIMS_GUIRI,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.14, -0.15],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau del Guiri de la Paella. */
export function alliberarGuiriPaella() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
