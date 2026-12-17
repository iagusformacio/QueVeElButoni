/**
 * Model 3D procedimental i animacions del Xiquet Carabassa (joc/src/art/criatures/xiquet_carabassa.js).
 * Soldat de primera línia de la colla de Halloween (alçada 0,5 m):
 * casc gros de carabassa de plàstic taronja amb cara tallada i rabeta verda,
 * dessuadora negra amb costelles taronges serigrafiades i una espasa de plàstic verda brillant.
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

const ALCADA_CANONICA = 0.5;

const VARIANTS_CARABASSA = [
  { casc: 0xff7a12, dessuadora: 0x1e1b24, espasa: 0x2eff5e, pantalo: 0x2b364f },
  { casc: 0xd2341a, dessuadora: 0x241d2e, espasa: 0x4fc86b, pantalo: 0x3a2f2a },
  { casc: 0xffb347, dessuadora: 0x2a2434, espasa: 0x5ab0ff, pantalo: 0x26303c },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.165, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.01, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.165, 0] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.095, 0.145, 0], rot: [-0.25, 0.15, 0.22] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.075, 0.015], rot: [-0.65, 0.25, 0.1] },
  { nom: 'bracDret', pare: 'cos', pos: [0.095, 0.145, 0], rot: [-0.38, -0.1, -0.2] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.075, 0.015], rot: [-0.72, 0.44, -0.1] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.05, -0.015, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.05, -0.015, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaXiquetCarabassa(variantIdx) {
  const pal = VARIANTS_CARABASSA[variantIdx % VARIANTS_CARABASSA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. DESSUADORA NEGRA AMB CAPUTXA ARROMANGADA I COSTELLES TARONGES ESTAMPADES
  const perfilCos = [
    new THREE.Vector2(0.082, -0.015),
    new THREE.Vector2(0.092, 0.06),
    new THREE.Vector2(0.096, 0.135),
    new THREE.Vector2(0.068, 0.168),
    new THREE.Vector2(0.025, 0.175),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilCos, 18),
    pal.dessuadora,
    CELDA_ATLES.TELA,
    { escala: [1.05, 1, 0.92], ombraBaix: 0.2 }
  ));

  // Tres ratlles d'esquelet/carabassa taronges al pit de la dessuadora
  for (let i = 0; i < 3; i++) {
    afegir('cos', prepararPeca(
      new THREE.BoxGeometry(0.085 - i * 0.01, 0.013, 0.014),
      pal.casc,
      CELDA_ATLES.TELA,
      { pos: [0, 0.12 - i * 0.026, 0.084], ombraBaix: 0.05 }
    ));
  }

  // Caputxa negra plegada al clatell
  afegir('cos', prepararPeca(
    new THREE.TorusGeometry(0.068, 0.022, 8, 16),
    pal.dessuadora,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2 + 0.25, 0, 0], pos: [0, 0.158, -0.015] }
  ));

  // 2. CASC DE CARABASSA DE PLÀSTIC TARONJA GEGANT AMB CARA TALLADA (fins a y = 0,50 m)
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.118, 32, 10),
    pal.casc,
    CELDA_ATLES.PELL,
    {
      escala: [1.06, 0.88, 1.04],
      pos: [0, 0.062, 0.005],
      ombraBaix: 0.18,
      deformar: (x, y, z) => {
        const grills = 1 + Math.cos(Math.atan2(z, x) * 8) * 0.076;
        return [x * grills, y, z * grills];
      },
    }
  ));

  // Rabeta verda cargolada dalt del casc + fulla verda (corona a y ≈ 0,50 m)
  const rabeta = tubCorbat(
    [
      [0, 0.145, 0],
      [0.012, 0.172, -0.008],
      [-0.01, 0.188, -0.018],
    ],
    (t) => 0.018 * (1 - t * 0.55),
    7,
    8
  );
  afegir('cap', prepararPeca(rabeta, 0x2d8a34, CELDA_ATLES.TELA));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.022, 8, 6),
    0x4fc86b,
    CELDA_ATLES.TELA,
    { escala: [1.4, 0.22, 0.7], rot: [0.25, 0.4, 0.15], pos: [0.028, 0.156, 0.014] }
  ));

  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.014, 0.022, 3),
    0x1c1018,
    CELDA_ATLES.TELA,
    { escala: [1, 1, 0.35], pos: [0, 0.056, 0.139], ombraBaix: 0 }
  ));

  // Dentetes taronges del somriure de la carabassa
  for (const dx of [-0.022, 0.022]) {
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.014, 0.012, 0.018),
      pal.casc,
      CELDA_ATLES.PELL,
      { pos: [dx, 0.034, 0.13], ombraBaix: 0 }
    ));
  }

  // 3. BRAÇOS, ESCUDET DE TAPADORA I ESPASA DE PLÀSTIC VERDA FLUORESCENT!
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.024, [s * 0.012, -0.075, 0.015], 'muscle'),
      pal.dessuadora, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.021, [0, -0.075, 0.016], 'puny'),
      pal.dessuadora, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.022, s),
      0xe5b898,
      CELDA_ATLES.PELL,
      { pos: [0, -0.075, 0.016] }
    ));
  }

  // Espasa de plàstic verda brillant a la mà dreta (mànec, guarda redona i fulla ampla de joguet)
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.01, 0.011, 0.068, 10),
    0x2c2238,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, -0.078, 0.02] }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.BoxGeometry(0.068, 0.018, 0.018),
    pal.espasa,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, -0.078, 0.052], ombraBaix: 0 }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.BoxGeometry(0.028, 0.01, 0.21),
    pal.espasa,
    CELDA_ATLES.LLUM_MAGICA,
    { pos: [0, -0.078, 0.16], ombraBaix: 0 }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.ConeGeometry(0.02, 0.042, 6),
    pal.espasa,
    CELDA_ATLES.LLUM_MAGICA,
    { escala: [1, 1, 0.4], rot: [Math.PI / 2, 0, 0], pos: [0, -0.078, 0.285], ombraBaix: 0 }
  ));

  // Escudet casolà amb rivet daurat al braç esquerre
  afegir('avantbracEsq', prepararPeca(
    new THREE.CylinderGeometry(0.058, 0.052, 0.012, 14),
    0x6e329e,
    CELDA_ATLES.TELA,
    { rot: [0, 0, Math.PI / 2 - 0.2], pos: [-0.025, -0.055, 0.03] }
  ));
  afegir('avantbracEsq', prepararPeca(
    new THREE.SphereGeometry(0.018, 10, 8),
    0xd9a441,
    CELDA_ATLES.METALL,
    { escala: [0.45, 1, 1], rot: [0, 0, -0.2], pos: [-0.032, -0.055, 0.03] }
  ));

  // 4. PANTALONS TEXANS I ESPORTIVES ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.032, [0, -0.123, 0], 'cama'),
      pal.pantalo, CELDA_ATLES.TELA, { ombraBaix: 0.25 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.054, 0.034, 0.095),
      0x2b2430,
      CELDA_ATLES.TELA,
      { pos: [0, -0.133, 0.016], ombraBaix: 0.2 }
    ));
  }

  const { relleu, traç } = taller(afegir);
  // La boca resseguix els grills i les comissures pugen cap als ulls.
  traç('cap', [[-0.074, 0.051, 0.099], [-0.043, 0.028, 0.117], [0, 0.021, 0.13],
    [0.043, 0.028, 0.117], [0.074, 0.051, 0.099]], [0.004, 0.014, 0.016, 0.014, 0.004], 0x301420);
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.042, 0.081, 0.12], [0.028, 0.028, 0.011], 0x411524);
    relleu('cap', [s * 0.042, 0.081, 0.128], [0.016, 0.019, 0.006], 0xffc627, CELDA_ATLES.ULL_GROC);
    traç('cap', [[s * 0.018, 0.097, 0.129], [s * 0.044, 0.112, 0.113],
      [s * 0.068, 0.121, 0.084]], [0.006, 0.009, 0.001], 0x873312);
  }

  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_CARABASSA = {
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.8);
    p.pos('maluc', 0, Math.abs(r) * 0.008, 0);
    p.rot('cos', 0.04, Math.sin(t * 1.4) * 0.08, 0);
    p.rot('cap', r * 0.04, Math.sin(t * 1.8) * 0.12, Math.cos(t * 1.6) * 0.05);
    p.rot('bracDret', -0.18 + r * 0.1, 0, -0.05);
    p.rot('bracEsq', -0.12 - r * 0.06, 0.1, 0.05);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 7.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.024, 0);
    p.rot('cos', 0.1, -s * 0.12, s * 0.05);
    p.rot('cap', -0.05, s * 0.08, -s * 0.04);
    p.rot('camaEsq', s * 0.6, 0, 0);
    p.rot('camaDreta', -s * 0.6, 0, 0);
    p.rot('bracDret', -0.25 + s * 0.45, 0, -0.1);
    p.rot('bracEsq', -0.2 - s * 0.35, 0, 0.1);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 11.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.035, 0);
    p.rot('cos', 0.25, -s * 0.16, 0);
    p.rot('cap', -0.18, 0, 0);
    p.rot('camaEsq', s * 0.85, 0, 0);
    p.rot('camaDreta', -s * 0.85, 0, 0);
    p.rot('bracDret', -0.85 + s * 0.35, 0, -0.15);
    p.rot('bracEsq', -0.4 - s * 0.45, 0, 0.15);
  },

  // Espadatxí de plàstic: talls amples amb l'espasa verda!
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 1.8) % 1;
    let alcar = 0;
    let tall = 0;
    if (cicle < 0.35) {
      alcar = Math.sin((cicle / 0.35) * (Math.PI / 2));
    } else {
      tall = Math.sin(((cicle - 0.35) / 0.65) * Math.PI);
    }
    p.pos('maluc', 0, 0, tall * 0.055);
    p.rot('cos', -0.15 * alcar + 0.28 * tall, 0.35 * alcar - 0.45 * tall, 0);
    p.rot('bracDret', -1.65 * alcar - 0.65 * tall, -0.3 * alcar + 0.45 * tall, 0.3 * tall);
    p.rot('avantbracDret', 0.45 * tall, 0, 0);
  },

  // Fugir agafant-se el casc de carabassa perquè no li caiga!
  [ANIM.FUGIR](t, p) {
    const f = t * 14.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.038, 0);
    p.rot('cos', -0.12, s * 0.18, 0);
    p.rot('cap', -0.1, Math.sin(t * 20) * 0.22, 0);
    p.rot('camaEsq', s * 0.95, 0, 0);
    p.rot('camaDreta', -s * 0.95, 0, 0);
    p.rot('bracEsq', -2.1, 0.35, -0.2);
    p.rot('bracDret', -2.0 + s * 0.4, 0, -0.3);
  },

  // Plorar amb rabieta xafant fort i sacsejant el casc
  [ANIM.PLORAR](t, p) {
    const s = Math.abs(Math.sin(t * 8.0));
    const p1 = Math.sin(t * 5.0);
    p.pos('maluc', 0, s * 0.015, 0);
    p.rot('cos', 0.32 + s * 0.08, 0, p1 * 0.08);
    p.rot('cap', 0.36 + s * 0.1, Math.sin(t * 10) * 0.16, 0);
    p.rot('bracEsq', -1.65, 0.45, -0.2);
    p.rot('bracDret', -0.45, 0, -0.2);
    p.rot('camaEsq', Math.max(0, p1) * 0.45, 0, 0);
    p.rot('camaDreta', Math.max(0, -p1) * 0.45, 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * x);
    p.rot('cos', -0.35 * x, 0, 0);
    p.rot('cap', -0.3 * x, Math.sin(t * 26) * 0.25 * x, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.15, 0, Math.cos(t * 4) * 0.15);
    p.rot('cap', 0.15, t * 4.5, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.09, 0);
    p.rot('maluc', -1.2, 0, 0.14);
    p.rot('cap', 0.2, Math.sin(t * 3) * 0.28, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 12);
    p.rot('maluc', 0.12, f * 0.2, f * 0.14);
    p.rot('camaEsq', 0.35 + f * 0.6, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.6, 0, 0);
    p.rot('bracEsq', -1.8, 0, 0.3 + f * 0.2);
    p.rot('bracDret', -1.8, 0, -0.3 + f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.075, 0);
    p.rot('bracDret', -2.35, 0, -0.2);
    p.rot('bracEsq', -2.15, 0, 0.25);
  },
};

/**
 * Crea una instància Visual completa del Xiquet Carabassa.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearXiquetCarabassa({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.xiquet_carabassa;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.2;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_CARABASSA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaXiquetCarabassa(idx));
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
    anims: ANIMS_CARABASSA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.09, -0.1],
    escalaPortar: 0.9,
  });
}

/** Allibera les plantilles en memòria cau del Xiquet Carabassa. */
export function alliberarXiquetCarabassa() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
