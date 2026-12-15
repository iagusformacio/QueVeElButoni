/**
 * moro_mussa.js — Model 3D procedimental i animacions del Moro Mussa
 * (joc/src/art/criatures/moro_mussa.js).
 *
 * El monstre moro de la comparsa cristiana: **torre blanca**, no campana. La
 * silueta està pensada per a distingir-se de lluny i de nit, i per a no
 * confondre's amb cap altra criatura del bestiari:
 *
 *  · **TORRE**: 1,00 m d'alçada per 0,47 m d'amplada (2,1 : 1). La Fallera
 *    Embutida és una campana d'1,19 × 1,02: ací, la relació és al revés.
 *  · **TURBANT AMPLE**: el punt més ample de tot el cos és el turbant (0,47 m),
 *    més ample que les espatles. De lluny el cap és un «T»: una barra horitzontal
 *    blanca sobre un tronc vertical.
 *  · **MITJA LLUNA D'OR** dreta damunt del turbant: la marca que cap altra
 *    criatura té, i que es veu a 20 m encara que el cos s'empaste.
 *  · **CIMITARRA** corba en alt: una diagonal d'acer que trenca la vertical.
 *  · **CAPA DE TRES PANYS** darrere: dona color sense engrandir la taca.
 *  · **BLANC IVORI + OR + GRANAT** (o morat, o verd fosc, segons la variant)
 *    enfront dels espolins saturats de colors de la Fallera.
 *
 * Tot el model és procedimental, sense cap recurs extern ni cap text: colors de
 * vèrtex, atles pixelat de 64×64 i cares planes, com la resta del bestiari.
 * Personatge de ficció còmica (cap semblança amb cap persona real).
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  membre,
  prepararPeca,
  taller,
  tubCorbat,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
/** Alçada canònica del model (la de la fitxa si l'equilibri no diu res). */
const ALCADA_CANONICA = 1.0;
/** Radi de col·lisió per defecte. */
const RADI_CANONIC = 0.42;

/** Ivori de la túnica i blanc del turbant: els tons clars que el fan llegible. */
const IVORI = 0xede3d1;
const BLANC = 0xfff4dc;
const OR = 0xffd23f;
const PELL = 0xb8733a;
const PEL_FOSC = 0x2a1a12;
const ACER = 0xb9ad98;
const SABATA = 0x2a1a12;

/**
 * Tres comparces: canvien la capa i la faixa; la túnica, el turbant i l'or no
 * (són la marca del personatge).
 */
const VARIANTS_MORO = [
  { capa: 0xd0451b, faixa: 0xe8344a }, // granat, la de sempre
  { capa: 0x3b1f55, faixa: 0x7b3fa0 }, // morat
  { capa: 0x3fd08a, faixa: 0x4fc86b }, // verd moro
];

/**
 * L'esquelet: arrel → maluc → (túnica, capa, cos → cap → turbant → mitja lluna)
 * i els dos braços, amb la cimitarra penjada de l'avantbraç dret.
 */
const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.42, 0] },
  { nom: 'tunica', pare: 'maluc', pos: [0, 0, 0] },
  { nom: 'capa', pare: 'maluc', pos: [0, 0.03, -0.07] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.06, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.245, 0.012] },
  { nom: 'turbant', pare: 'cap', pos: [0, 0.128, 0] },
  { nom: 'mitjalluna', pare: 'turbant', pos: [0, 0.088, 0] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.128, 0.170, 0.005], rot: [-0.15, 0.1, 0.32] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.01, -0.125, 0.015], rot: [-0.62, 0.2, 0.12] },
  { nom: 'bracDret', pare: 'cos', pos: [0.128, 0.170, 0.005], rot: [-0.55, -0.15, -0.28] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.125, 0.02], rot: [-0.85, 0, -0.1] },
  { nom: 'cimitarra', pare: 'avantbracDret', pos: [0, -0.10, 0.02], rot: [0, 0, 0.42] },
];

const cachePlantilles = new Map();

/**
 * La fulla de la cimitarra: una corba que puja i es tanca cap arrere. Tres
 * segments llargs i tres de tall: prou per a llegir-se com un sabre corb.
 * @returns {THREE.BufferGeometry}
 */
function fullaCimitarra() {
  const punts = [
    [0, 0, 0],
    [0.010, 0.098, 0.004],
    [0.040, 0.180, 0.006],
    [0.086, 0.232, 0.004],
    [0.134, 0.248, 0],
  ];
  const radis = [0.019, 0.023, 0.019, 0.012, 0.003];
  return tubCorbat(punts, radis, 8, 5);
}

/**
 * La mitja lluna d'or del turbant: un arc de 160 graus en el pla frontal, amb
 * les puntes cap amunt. És el tret que identifica el personatge de lluny.
 * @returns {THREE.BufferGeometry}
 */
function mitjaLluna() {
  const punts = [];
  const radis = [];
  const n = 8;
  const inici = Math.PI * 0.94;
  const final = Math.PI * 0.06;
  for (let i = 0; i <= n; i++) {
    const a = inici + (final - inici) * (i / n);
    punts.push([Math.cos(a) * 0.088, Math.sin(a) * 0.088, 0]);
    radis.push(0.008 + Math.sin((i / n) * Math.PI) * 0.012);
  }
  return tubCorbat(punts, radis, 10, 5);
}

/**
 * Munta la plantilla rígida d'una variant: geometria fusionada per os.
 * @param {number} variantIdx
 * @returns {object} plantilla
 */
function construirPlantillaMoro(variantIdx) {
  const pal = VARIANTS_MORO[variantIdx % VARIANTS_MORO.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  /* ── 1. LA TORRE: túnica ivori, vora d'or i faixa de la comparsa (suau DK2) ── */
  afegir('tunica', prepararPeca(
    new THREE.CylinderGeometry(0.118, 0.158, 0.44, 30, 1, true),
    IVORI,
    CELDA_ATLES.TELA,
    { pos: [0, -0.20, 0], ombraBaix: 0.10 }
  ));
  afegir('tunica', prepararPeca(
    new THREE.CylinderGeometry(0.160, 0.165, 0.030, 30, 1, true),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0, -0.400, 0] }
  ));
  afegir('tunica', prepararPeca(
    new THREE.CylinderGeometry(0.126, 0.134, 0.075, 30, 1, true),
    pal.faixa,
    CELDA_ATLES.TELA,
    { pos: [0, 0.055, 0], ombraBaix: 0.06 }
  ));
  afegir('tunica', prepararPeca(
    new THREE.BoxGeometry(0.026, 0.40, 0.012),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0, -0.19, 0.152], rot: [0.1, 0, 0] }
  ));

  /* ── 2. EL PIT I LES ESPATLES (més estret que el turbant, a posta) ── */
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.112, 0.126, 0.26, 30, 1, true),
    IVORI,
    CELDA_ATLES.TELA,
    { pos: [0, 0.13, 0], ombraBaix: 0.08 }
  ));
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.124, 0.084, 0.075, 30, 1, true),
    IVORI,
    CELDA_ATLES.TELA,
    { pos: [0, 0.285, 0] }
  ));
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.052, 0.052, 0.016, 30, 1, false),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0, 0.16, 0.116], rot: [Math.PI / 2, 0, 0] }
  ));

  /* ── 3. EL CAP: pell fosca esculpida, barba i ulls grocs ── */
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.104, 16, 12),
    PELL,
    CELDA_ATLES.PELL,
    { ombraBaix: 0.12 }
  ));
  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.078, 0.150, 24, 1, false),
    PEL_FOSC,
    CELDA_ATLES.PEL,
    { pos: [0, -0.105, 0.020], rot: [Math.PI, 0, 0] }
  ));
  for (const costat of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0215, 12, 8),
      OR,
      CELDA_ATLES.ULL_GROC,
      { escala: [1, 1, 0.9], pos: [costat * 0.042, 0.018, 0.090], ombraBaix: 0 }
    ));
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.040, 0.009, 0.014),
      PEL_FOSC,
      CELDA_ATLES.PEL,
      { rot: [0.1, 0, -costat * 0.16], pos: [costat * 0.042, 0.043, 0.088] }
    ));
  }

  /* ── 4. EL TURBANT: la barra horitzontal del «T» esculpida amb plecs suaus ── */
  afegir('turbant', prepararPeca(
    new THREE.CylinderGeometry(0.160, 0.196, 0.122, 30, 1, false),
    BLANC,
    CELDA_ATLES.TELA,
    { ombraBaix: 0.14 }
  ));
  afegir('turbant', prepararPeca(
    new THREE.CylinderGeometry(0.198, 0.200, 0.024, 30, 1, true),
    pal.faixa,
    CELDA_ATLES.TELA,
    { pos: [0, -0.055, 0] }
  ));
  // Plecs de seda creuats i robí central.
  for (let i = 0; i < 3; i++) {
    afegir('turbant', prepararPeca(new THREE.TorusGeometry(0.181 - i * 0.011, 0.022, 6, 22),
      i === 1 ? IVORI : BLANC, CELDA_ATLES.TELA,
      { pos: [0, -0.023 + i * 0.032, 0], rot: [Math.PI / 2, 0, (i - 1) * 0.12] }));
  }
  afegir('turbant', prepararPeca(new THREE.OctahedronGeometry(0.036), 0xce2447,
    CELDA_ATLES.METALL, { pos: [0, -0.012, 0.196], escala: [0.85, 1.38, 0.64] }));

  // Cim del turbant: un pinacle d'or que puja fins a la mitja lluna. No és
  // decoració gratuïta: sense ell l'arc quedaria flotant i de lluny es veuria
  // un forat (un model trencat).
  afegir('turbant', prepararPeca(
    new THREE.CylinderGeometry(0.062, 0.080, 0.022, 16, 1, false),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0, 0.072, 0] }
  ));
  afegir('turbant', prepararPeca(
    new THREE.ConeGeometry(0.030, 0.075, 14, 1, true),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0, 0.112, 0] }
  ));

  /* ── 5. LA MITJA LLUNA: la marca del personatge ── */
  afegir('mitjalluna', prepararPeca(
    mitjaLluna(),
    OR,
    CELDA_ATLES.METALL,
    { ombraBaix: 0 }
  ));

  /* ── 6. LA CAPA: tres panys plans darrere (color de la variant) ── */
  for (let i = -1; i <= 1; i++) {
    afegir('capa', prepararPeca(
      new THREE.BoxGeometry(0.078, 0.355, 0.016),
      i === 0 ? pal.capa : IVORI,
      i === 0 ? CELDA_ATLES.TELA : CELDA_ATLES.TELA,
      {
        pos: [i * 0.054, -0.190, -0.016 - Math.abs(i) * 0.020],
        rot: [0.05, i * 0.30, i * 0.05],
        deformar: (x, y) => [x * (1 + (0.5 - y) * 0.35), y, 0],
      }
    ));
  }

  /* ── 7. ELS BRAÇOS, LES MANS I LA CIMITARRA ── */
  for (const [os, costat] of [['bracEsq', -1], ['bracDret', 1]]) {
    afegir(os, prepararPeca(
      membre(0.043, [costat * 0.01, -0.125, 0.015], 'muscle'),
      IVORI,
      CELDA_ATLES.TELA,
      { ombraBaix: 0.25 }
    ));
  }
  for (const os of ['avantbracEsq', 'avantbracDret']) {
    afegir(os, prepararPeca(
      membre(0.033, [0, -0.135, 0], 'puny'),
      PELL,
      CELDA_ATLES.PELL,
      { ombraBaix: 0.26 }
    ));
    afegir(os, prepararPeca(
      new THREE.IcosahedronGeometry(0.040, 1),
      PELL,
      CELDA_ATLES.PELL,
      { pos: [0, -0.135, 0], ombraBaix: 0.1 }
    ));
  }
  // Puny, guarda i fulla de la cimitarra (la diagonal d'acer).
  afegir('cimitarra', prepararPeca(
    new THREE.CylinderGeometry(0.016, 0.018, 0.075, 16, 1, true),
    PEL_FOSC,
    CELDA_ATLES.FUSTA,
    { pos: [0, 0.020, 0] }
  ));
  afegir('cimitarra', prepararPeca(
    new THREE.BoxGeometry(0.115, 0.020, 0.032),
    OR,
    CELDA_ATLES.METALL,
    { pos: [0.018, 0.062, 0] }
  ));
  afegir('cimitarra', prepararPeca(
    fullaCimitarra(),
    ACER,
    CELDA_ATLES.METALL,
    { pos: [0.030, 0.070, 0] }
  ));

  /* ── 8. LES SABATES: el contacte amb el sòl, base a y = 0 ── */
  for (const costat of [-1, 1]) {
    afegir('tunica', prepararPeca(
      new THREE.BoxGeometry(0.068, 0.045, 0.135),
      SABATA,
      CELDA_ATLES.FUSTA,
      { pos: [costat * 0.062, -0.3975, 0.022] }
    ));
  }

  // Orfebreria de la túnica amb pedres de turquesa.
  for (let i = 0; i < 4; i++) {
    afegir('tunica', prepararPeca(new THREE.OctahedronGeometry(0.022), 0x35b9be, CELDA_ATLES.METALL,
      { pos: [0, -0.065 - i * 0.092, 0.156 + i * 0.006], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
  }

  const { relleu, traç } = taller(afegir);
  relleu('cap', [0, -0.009, 0.104], [0.018, 0.031, 0.021], PELL);
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.041, 0.019, 0.109], [0.007, 0.012, 0.003], PEL_FOSC);
    traç('cap', [[s * 0.075, -0.009, 0.062], [s * 0.056, -0.07, 0.081],
      [s * 0.015, -0.144, 0.06]], [0.016, 0.033, 0.003], PEL_FOSC, CELDA_ATLES.PEL);
    traç('cap', [[0, -0.028, 0.112], [s * 0.036, -0.035, 0.105],
      [s * 0.072, -0.025, 0.073]], [0.012, 0.014, 0.002], PEL_FOSC, CELDA_ATLES.PEL);
  }
  for (const os of ['avantbracEsq', 'avantbracDret']) {
    afegir(os, prepararPeca(new THREE.CylinderGeometry(0.038, 0.033, 0.044, 10),
      OR, CELDA_ATLES.METALL, { pos: [0, -0.093, 0] }));
  }

  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_MORO = {
  // Quiet, però gens parat: la capa oneja i la cimitarra respira.
  [ANIM.REPOS](t, p) {
    const ona = Math.sin(t * 2.1);
    p.pos('maluc', 0, ona * 0.006, 0);
    p.rot('cos', -0.03, Math.sin(t * 0.9) * 0.08, 0);
    p.rot('capa', 0.02 + ona * 0.03, Math.sin(t * 1.4) * 0.06, 0);
    p.rot('cap', -0.02, Math.sin(t * 1.2) * 0.12, 0);
    p.rot('bracDret', -0.1 + ona * 0.05, 0, 0);
  },

  // Passa de comparsa: recte, amb la cimitarra marcada.
  [ANIM.CAMINAR](t, p) {
    const f = t * 8.0;
    const s = Math.sin(f);
    p.pos('maluc', s * 0.012, Math.abs(Math.cos(f)) * 0.012, 0);
    p.rot('tunica', 0, s * 0.10, -s * 0.04);
    p.rot('capa', 0.06, -s * 0.10, s * 0.05);
    p.rot('cos', -0.03, -s * 0.06, s * 0.02);
    p.rot('bracEsq', -s * 0.45, 0, 0);
    p.rot('bracDret', -0.25 + s * 0.2, 0, 0);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_MORO[ANIM.CAMINAR](t * 1.6, p);
    p.rot('cos', -0.10, 0, 0);
    p.rot('capa', 0.22, 0, 0);
  },

  // El colp de cimitarra: la diagonal que el fa inconfusible en combat.
  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ inflat: 0.16, salt: 0.036 }),

  // Música i voltes: la mitja lluna al vent, com una bandera.
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.0) % 1;
    const ona = Math.sin(cicle * Math.PI);
    p.pos('maluc', 0, ona * 0.035, 0);
    p.rot('maluc', 0, cicle * Math.PI * 2, 0);
    p.rot('capa', 0.18 * ona, 0, 0);
    p.rot('cos', -0.05, 0, 0);
    p.rot('bracEsq', -1.6 * ona, 0, 0.35);
    p.rot('bracDret', -2.2 * ona, 0, -0.35);
    p.escala('turbant', 1 + ona * 0.06);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.045 * x);
    p.rot('cos', -0.26 * x, 0, 0.08 * x);
    p.rot('capa', -0.12 * x, 0, 0);
    p.rot('cap', 0.10 * x, 0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.20, -0.10);
    p.rot('maluc', -0.35, Math.sin(t * 1.5) * 0.10, 0);
    p.rot('cos', 0.45, 0, 0.22);
    p.rot('cap', 0.28, Math.sin(t * 2.4) * 0.2, 0);
    p.rot('capa', 0.30, 0, 0);
    p.escala('tunica', 1.06, 0.94, 1.06);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 7.0);
    p.rot('maluc', 0.10, f * 0.14, f * 0.07);
    p.rot('capa', -0.22, -f * 0.12, 0);
    p.rot('bracEsq', -1.35, 0, 0.30 + f * 0.12);
    p.rot('bracDret', -1.35, 0, -0.30 + f * 0.12);
    p.rot('cap', 0.14, f * 0.18, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 3.4) * 0.14, 0, Math.cos(t * 3.4) * 0.14);
    p.rot('cap', 0.14, Math.sin(t * 4.6) * 0.22, 0);
    p.rot('turbant', 0, 0, Math.sin(t * 3) * 0.10);
    p.rot('capa', 0.04, Math.sin(t * 2) * 0.1, 0);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 5.0));
    p.rot('cos', 0.20 + sg * 0.05, 0, 0);
    p.rot('cap', 0.26 + sg * 0.07, Math.sin(t * 6.5) * 0.1, 0);
    p.rot('bracDret', -1.2, 0.3, 0);
  },

  [ANIM.CELEBRAR](t, p) {
    ANIMS_MORO[ANIM.ESPECIAL](t * 0.85, p);
    p.escala('mitjalluna', 1.25);
  },

  [ANIM.FUGIR](t, p) {
    ANIMS_MORO[ANIM.CAMINAR](t * 1.5, p);
    p.rot('cos', -0.18, 0, 0);
    p.rot('capa', 0.26, 0, 0);
  },

  [ANIM.DORMIR](t, p) {
    p.pos('maluc', 0, -0.30, 0);
    p.rot('maluc', -0.9, 0.4, 0);
    p.rot('cos', 0.5, 0, 0);
    p.rot('cap', 0.2, 0, 0.3);
    p.rot('capa', 0.5, 0, 0);
  },

  [ANIM.MENJAR](t, p) {
    const m = Math.abs(Math.sin(t * 3.2));
    p.rot('bracEsq', -0.9 - m * 0.35, 0, 0.2);
    p.rot('avantbracEsq', -0.6 + m * 0.5, 0, 0);
    p.rot('cap', 0.10 + m * 0.08, 0, 0);
  },

  [ANIM.ENTRENAR](t, p) {
    ANIMS_MORO[ANIM.ATACAR](t * 0.8, p);
  },

  [ANIM.LLEGIR](t, p) {
    p.rot('bracEsq', -1.15, 0.25, 0.3);
    p.rot('avantbracEsq', -0.85, 0, 0);
    p.rot('bracDret', -1.15, -0.25, -0.3);
    p.rot('avantbracDret', -0.85, 0, 0);
    p.rot('cap', 0.16 + Math.sin(t * 2) * 0.05, 0, 0);
  },

  [ANIM.TREBALLAR](t, p) {
    const f = Math.sin(t * 5.5);
    p.rot('cos', 0.12 + f * 0.06, 0, 0);
    p.rot('bracDret', -0.7 + f * 0.5, 0, 0);
    p.rot('avantbracDret', -0.4 - f * 0.35, 0, 0);
  },

  [ANIM.CAVAR](t, p) {
    ANIMS_MORO[ANIM.TREBALLAR](t * 1.3, p);
    p.rot('capa', 0.16, 0, 0);
  },

  [ANIM.PORTAR](t, p) {
    ANIMS_MORO[ANIM.CAMINAR](t, p);
    p.rot('bracEsq', -1.1, 0, 0.15);
    p.rot('bracDret', -1.1, 0, -0.15);
  },

  [ANIM.DISPARAR](t, p) {
    const x = Math.max(0, Math.sin((t * 1.4) % 1 * Math.PI));
    p.rot('bracDret', -1.9 * x, -0.25, -0.2);
    p.rot('avantbracDret', -0.35 * x, 0, 0);
    p.rot('cos', -0.12 * x, 0.2 * x, 0);
  },
};

/**
 * Crea una instància visual completa del Moro Mussa.
 *
 * Mateixa API que la resta de criatures: `crearMoroMussa({ variant }, equilibri)`
 * torna la interfície Visual del contracte (`objecte`, `alcada`, `radi`,
 * `actualitzar`, `flash`, `destruir`).
 *
 * @param {object} [opcions] `{ variant }` (0, 1 o 2).
 * @param {object} [equilibri] dades d'equilibri del joc.
 * @returns {object} interfície Visual
 */
export function crearMoroMussa({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.moro_mussa ?? equilibri?.moro_mussa;
  const alcada = Number.isFinite(conf?.alcada) ? conf.alcada : ALCADA_CANONICA;
  const radi = Number.isFinite(conf?.radi) ? conf.radi : RADI_CANONIC;
  const idx = (Math.abs(Math.round(variant)) || 0) % VARIANTS_MORO.length;

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaMoro(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialCriatura({ suau: true });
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
    anims: ANIMS_MORO,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.10, -0.20],
    escalaPortar: 1.05,
  });
}

/** Allibera les plantilles en memòria cau del Moro Mussa. */
export function alliberarMoroMussa() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
